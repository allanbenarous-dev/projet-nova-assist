-- =============================================================================
-- NOVA ASSIST — Migration 14 : messages signés par le serveur et quotas
-- -----------------------------------------------------------------------------
-- Prérequis : migrations 01 à 13 exécutées.
--
-- Corrige deux points de l'audit de sécurité :
--
--   I1. Un client pouvait insérer lui-même, avec sa session, des messages
--       « assistant » dans sa conversation (droit INSERT sur messages). Ces
--       faux messages étaient relus comme historique par le modèle et affichés
--       à l'écran. Désormais :
--         - chaque message écrit par le serveur porte une SIGNATURE (HMAC
--           calculé par Next.js avec MESSAGE_SIGNING_KEY, secret absent de la
--           base) ; le serveur ignore tout message sans signature valide, à
--           l'affichage comme dans l'historique envoyé au modèle ;
--         - les messages déjà présents avant cette migration sont marqués
--           « legacy » et restent lisibles. Un client ne peut pas poser ce
--           marqueur : il n'a de droit d'écriture que sur les colonnes
--           listées en section 2 (ni legacy, ni created_at, ni user_id).
--
--   I2. Rien ne limitait les tickets, les propositions, les aperçus, les
--       conversations et les messages créés en rafale. Des quotas par
--       utilisateur sont vérifiés EN BASE, à l'insertion (section 3). Au-delà,
--       l'insertion échoue avec le code RATE_LIMITED (HTTP 429 côté API).
--
--       Quotas (par utilisateur, fenêtre glissante) :
--         tickets            5 par heure et 20 par 24 heures
--         ticket_proposals  30 par heure
--         return_previews   60 par heure
--         conversations     50 par heure
--         messages         400 par heure (3 à 6 messages par échange)
--       Un rejeu idempotent (même clé) ne crée rien : il n'est pas compté.
--
-- Ce n'est PAS la limite de débit du chat (audit C2, avant la mise en
-- production : voir docs/MISE_EN_PRODUCTION.md). Le quota de messages borne le
-- stockage ; il n'empêche pas de nombreux appels au modèle en une heure.
--
-- À exécuter dans l'éditeur SQL de Supabase. Script RELANÇABLE, en une seule
-- transaction (tout ou rien). Déployez EN MÊME TEMPS le code qui signe les
-- messages (lib/messages.ts) et définissez MESSAGE_SIGNING_KEY.
-- =============================================================================

begin;

-- =============================================================================
-- 1. Signature des messages
-- =============================================================================

alter table public.messages add column if not exists signature text;

alter table public.messages drop constraint if exists messages_signature_format_check;
alter table public.messages add constraint messages_signature_format_check
  check (signature is null or signature ~ '^v1\.[0-9a-f]{64}$');

comment on column public.messages.signature is
  'HMAC calculé par le serveur (lib/messages.ts, MESSAGE_SIGNING_KEY). Sans signature valide, le message est ignoré.';

-- Marqueur des messages antérieurs à cette migration. Ajouté et rempli une
-- seule fois : relancer le script ne marque jamais des messages plus récents.
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'messages' and column_name = 'legacy'
  ) then
    alter table public.messages add column legacy boolean not null default false;
    update public.messages set legacy = true;
  end if;
end;
$$;

comment on column public.messages.legacy is
  'Vrai pour les messages antérieurs à la migration 14 (non signés). Jamais modifiable par un client.';

-- =============================================================================
-- 2. Droits d'écriture limités à des colonnes précises
-- =============================================================================
-- Les politiques RLS de 01-Schemas.sql restent en place (propriétaire seul).
-- Les colonnes absentes des listes (id, user_id, created_at, legacy,
-- updated_at) prennent leur valeur par défaut et ne peuvent pas être choisies
-- par un client : il ne peut ni antidater une ligne pour échapper aux quotas,
-- ni se déclarer « legacy ».

revoke insert, update on table public.messages from authenticated;
grant insert (conversation_id, role, content, tool_name, tool_payload, sources, correlation_id, signature)
  on table public.messages to authenticated;

revoke insert, update on table public.conversations from authenticated;
grant insert (title) on table public.conversations to authenticated;
grant update (title) on table public.conversations to authenticated;

-- =============================================================================
-- 3. Quotas d'insertion par utilisateur
-- =============================================================================
-- Arguments du déclencheur : nombre maximal, fenêtre (interval), horloge
-- ('reelle' = now(), 'metier' = app_now() pour les tables dont created_at
-- suit l'horloge métier de 07-retours.sql).

create or replace function public.enforce_insert_quota()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_max      integer  := tg_argv[0]::integer;
  v_fenetre  interval := tg_argv[1]::interval;
  v_horloge  text     := tg_argv[2];
  v_depuis   timestamptz;
  v_nombre   integer;
begin
  if new.user_id is null then
    return new;
  end if;

  -- Deux insertions simultanées du même utilisateur dans la même table
  -- passent l'une après l'autre : le quota ne peut pas être dépassé en rafale.
  perform pg_advisory_xact_lock(hashtextextended(tg_table_name || ':' || new.user_id::text, 0));

  v_depuis := (case when v_horloge = 'metier' then public.app_now() else now() end) - v_fenetre;

  execute format(
    'select count(*) from %I.%I where user_id = $1 and created_at > $2',
    tg_table_schema, tg_table_name
  )
  into v_nombre
  using new.user_id, v_depuis;

  if v_nombre >= v_max then
    raise exception using errcode = 'P0001', message = 'RATE_LIMITED';
  end if;

  return new;
end;
$$;

comment on function public.enforce_insert_quota() is
  'Quota d''insertion par utilisateur (audit I2). Lève RATE_LIMITED au-delà de tg_argv[0] lignes sur la fenêtre tg_argv[1].';

revoke all on function public.enforce_insert_quota() from public, anon, authenticated;

-- Index pour compter vite par utilisateur et par date.
create index if not exists messages_user_id_created_at_idx         on public.messages (user_id, created_at);
create index if not exists conversations_user_id_created_at_idx    on public.conversations (user_id, created_at);
create index if not exists ticket_proposals_user_id_created_at_idx on public.ticket_proposals (user_id, created_at);
create index if not exists return_previews_user_id_created_at_idx  on public.return_previews (user_id, created_at);
-- tickets : tickets_user_id_created_at_idx existe déjà (01-Schemas.sql).

drop trigger if exists tickets_quota_heure on public.tickets;
create trigger tickets_quota_heure
  before insert on public.tickets
  for each row execute function public.enforce_insert_quota('5', '1 hour', 'reelle');

drop trigger if exists tickets_quota_jour on public.tickets;
create trigger tickets_quota_jour
  before insert on public.tickets
  for each row execute function public.enforce_insert_quota('20', '24 hours', 'reelle');

drop trigger if exists ticket_proposals_quota on public.ticket_proposals;
create trigger ticket_proposals_quota
  before insert on public.ticket_proposals
  for each row execute function public.enforce_insert_quota('30', '1 hour', 'metier');

drop trigger if exists return_previews_quota on public.return_previews;
create trigger return_previews_quota
  before insert on public.return_previews
  for each row execute function public.enforce_insert_quota('60', '1 hour', 'metier');

drop trigger if exists conversations_quota on public.conversations;
create trigger conversations_quota
  before insert on public.conversations
  for each row execute function public.enforce_insert_quota('50', '1 hour', 'reelle');

drop trigger if exists messages_quota on public.messages;
create trigger messages_quota
  before insert on public.messages
  for each row execute function public.enforce_insert_quota('400', '1 hour', 'reelle');

commit;

-- =============================================================================
-- 4. Vérification
-- =============================================================================
-- a) Droits : authenticated n'a plus INSERT/UPDATE sur toute la table, seulement
--    sur les colonnes listées (attendu : false, false, true, false).
select has_table_privilege('authenticated', 'public.messages', 'insert')                     as messages_insert_table,
       has_table_privilege('authenticated', 'public.conversations', 'update')                as conversations_update_table,
       has_column_privilege('authenticated', 'public.messages', 'signature', 'insert')       as signature_insert,
       has_column_privilege('authenticated', 'public.messages', 'legacy', 'insert')          as legacy_insert;

-- b) Déclencheurs de quota en place (attendu : 6 lignes).
select tgrelid::regclass as table_, tgname
from pg_trigger
where tgname like '%quota%' and not tgisinternal
order by 1, 2;
