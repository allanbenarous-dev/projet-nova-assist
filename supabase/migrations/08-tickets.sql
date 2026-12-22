-- =============================================================================
-- NOVA ASSIST — Migration 08 : proposition et création d'un ticket
-- (stories 4.1 et 4.2)
-- -----------------------------------------------------------------------------
-- Prérequis : migrations 01 à 07 exécutées (tables tickets et operations déjà
-- créées par 01-Schemas.sql ; app_now() créée par 07-retours.sql).
--
-- Contenu :
--   1. ticket_proposals : la carte « Transmission à un conseiller » affichée
--      au client, enregistrée comme les aperçus de retour. Une seule carte
--      active par conversation ; une nouvelle périme la précédente.
--   2. propose_ticket() : enregistre une proposition. Ne crée aucun ticket.
--   3. decline_ticket_proposal() : bouton « Ne pas transmettre » ou refus écrit.
--   4. Preuve de l'accord du client sur chaque ticket : proposition d'origine,
--      canal (clic, « oui » tapé, API), date, et message « oui » le cas échéant.
--   5. create_ticket() : crée UN ticket (bouton ou « oui » tapé), idempotent
--      (AD-4), à partir d'une proposition active ou des paramètres du contrat
--      du kit (POST /api/tickets), et enregistre la preuve de l'accord.
--
-- Toutes les fonctions sont SECURITY DEFINER avec search_path vide (AD-3) :
-- l'identité vient de auth.uid(), jamais d'un paramètre. Erreurs : errcode
-- P0001 et code court en message (AD-12), traduits par lib/errors.ts.
--
-- À exécuter dans l'éditeur SQL de Supabase. Script RELANÇABLE, en une seule
-- transaction (tout ou rien).
-- =============================================================================

begin;

-- =============================================================================
-- 1. Propositions de ticket
-- =============================================================================

create table if not exists public.ticket_proposals (
  proposal_id      uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  client_id        text not null,
  conversation_id  uuid not null,
  category         text not null check (category in (
                     'delivery_incident', 'return_exception', 'product_issue',
                     'missing_information', 'technical_issue', 'other')),
  summary          text not null check (length(summary) between 1 and 2000),
  order_id         text,
  priority         text not null check (priority in ('normal', 'high')),
  status           text not null default 'active'
                   check (status in ('active', 'declined', 'superseded', 'consumed')),
  ticket_id        text references public.tickets (ticket_id) on delete set null,
  -- Horloge métier, comme return_previews : les deux se comparent pour savoir
  -- quelle carte a été affichée en dernier (« oui » sur la dernière carte).
  created_at       timestamptz not null,
  foreign key (user_id, client_id)         references public.client_accounts (user_id, client_id),
  foreign key (conversation_id, user_id)   references public.conversations (id, user_id) on delete cascade,
  -- MATCH SIMPLE : vérifiée seulement quand order_id est renseigné.
  foreign key (order_id, client_id)        references public.orders (order_id, client_id)
);

create index if not exists ticket_proposals_conversation_idx
  on public.ticket_proposals (conversation_id, created_at desc);

comment on table public.ticket_proposals is
  'Cartes « Transmission à un conseiller » (stories 4.1, 4.2). Écrites uniquement par propose_ticket() et create_ticket().';

-- Lecture par le propriétaire uniquement ; aucune écriture directe.
alter table public.ticket_proposals enable row level security;

drop policy if exists ticket_proposals_select_own on public.ticket_proposals;
create policy ticket_proposals_select_own on public.ticket_proposals
  for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on table public.ticket_proposals from anon, authenticated;
grant select on table public.ticket_proposals to authenticated;

-- =============================================================================
-- 1 bis. Preuve de l'accord du client (RULE-1) sur la table tickets
-- =============================================================================
-- Colonnes ajoutées sans valeur pour les éventuels tickets déjà présents ;
-- create_ticket() les renseigne toujours pour les nouveaux.

alter table public.tickets
  add column if not exists proposal_id         uuid references public.ticket_proposals (proposal_id) on delete set null,
  add column if not exists consent_channel     text,
  add column if not exists consented_at        timestamptz,
  add column if not exists consent_message_id  uuid references public.messages (id) on delete set null;

alter table public.tickets drop constraint if exists tickets_consent_channel_check;
alter table public.tickets add constraint tickets_consent_channel_check
  check (consent_channel is null or consent_channel in ('button', 'typed_yes', 'api'));

-- Un « oui » tapé est toujours prouvé par le message du client qui le contient.
alter table public.tickets drop constraint if exists tickets_typed_yes_message_check;
alter table public.tickets add constraint tickets_typed_yes_message_check
  check (consent_channel is distinct from 'typed_yes' or consent_message_id is not null);

-- Une proposition ne donne jamais plus d'un ticket.
create unique index if not exists tickets_proposal_id_key
  on public.tickets (proposal_id) where proposal_id is not null;

comment on column public.tickets.consent_channel is
  'Accord du client : button (clic « Transmettre au conseiller »), typed_yes (« oui » tapé), api (POST /api/tickets du kit).';
comment on column public.tickets.consent_message_id is
  'Pour typed_yes : le message du client contenant son « oui ».';

-- =============================================================================
-- 2. Proposition (outil proposer_ticket du modèle) — aucun ticket créé
-- =============================================================================

create or replace function public.propose_ticket(
  p_conversation_id  uuid,
  p_category         text,
  p_summary          text,
  p_order_id         text default null,
  p_priority         text default 'normal'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id    uuid := auth.uid();
  v_client_id  text;
  v_summary    text := btrim(coalesce(p_summary, ''));
  v_order_id   text := nullif(btrim(coalesce(p_order_id, '')), '');
  v_proposal   public.ticket_proposals%rowtype;
begin
  if v_user_id is null then
    raise exception using errcode = 'P0001', message = 'UNAUTHENTICATED';
  end if;

  -- Forme des entrées (déjà validée par zod côté Next.js ; revérifiée ici, RULE-10).
  if p_conversation_id is null
     or p_category is null
     or p_category not in ('delivery_incident', 'return_exception', 'product_issue',
                           'missing_information', 'technical_issue', 'other')
     or coalesce(p_priority, '') not in ('normal', 'high')
     or length(v_summary) not between 1 and 2000
     or (v_order_id is not null and v_order_id !~ '^CMD-[0-9]{4}$') then
    raise exception using errcode = 'P0001', message = 'VALIDATION_ERROR';
  end if;

  select ca.client_id into v_client_id
  from public.client_accounts as ca
  where ca.user_id = v_user_id;
  if v_client_id is null then
    raise exception using errcode = 'P0001', message = 'FORBIDDEN';
  end if;

  if not exists (
    select 1 from public.conversations as c
    where c.id = p_conversation_id and c.user_id = v_user_id
  ) then
    raise exception using errcode = 'P0001', message = 'CONVERSATION_NOT_FOUND';
  end if;

  -- Commande d'un tiers ou inexistante : même réponse (RULE-3).
  if v_order_id is not null and not exists (
    select 1 from public.orders as o
    where o.order_id = v_order_id and o.client_id = v_client_id
  ) then
    raise exception using errcode = 'P0001', message = 'ORDER_NOT_FOUND';
  end if;

  -- Une seule carte active par conversation : la nouvelle périme les autres.
  update public.ticket_proposals
  set status = 'superseded'
  where conversation_id = p_conversation_id and user_id = v_user_id and status = 'active';

  insert into public.ticket_proposals (
    user_id, client_id, conversation_id, category, summary, order_id, priority, status, created_at
  )
  values (
    v_user_id, v_client_id, p_conversation_id, p_category, v_summary, v_order_id, p_priority,
    'active', public.app_now()
  )
  returning * into v_proposal;

  return jsonb_build_object(
    'proposal_id', v_proposal.proposal_id,
    'category',    v_proposal.category,
    'summary',     v_proposal.summary,
    'order_id',    v_proposal.order_id,
    'priority',    v_proposal.priority
  );
end;
$$;

comment on function public.propose_ticket(uuid, text, text, text, text) is
  'Proposition de ticket (story 4.1) : enregistre la carte affichée. Ne crée aucun ticket.';

-- =============================================================================
-- 3. Refus (bouton « Ne pas transmettre » ou refus écrit) — story 4.2
-- =============================================================================

create or replace function public.decline_ticket_proposal(p_proposal_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_conversation_id uuid;
begin
  if auth.uid() is null then
    raise exception using errcode = 'P0001', message = 'UNAUTHENTICATED';
  end if;

  -- Proposition d'un tiers, inexistante ou déjà traitée : aucun effet.
  update public.ticket_proposals
  set status = 'declined'
  where proposal_id = p_proposal_id
    and user_id = auth.uid()
    and status = 'active'
  returning conversation_id into v_conversation_id;

  return jsonb_build_object(
    'declined',        v_conversation_id is not null,
    'conversation_id', v_conversation_id
  );
end;
$$;

-- =============================================================================
-- 4. Création d'un ticket — un seul ticket, idempotent (AD-4)
-- =============================================================================
-- Deux formes :
--   - p_proposal_id renseigné : bouton « Transmettre au conseiller » ou « oui »
--     tapé. Les paramètres sont ceux de la proposition enregistrée, jamais
--     ceux envoyés par le navigateur ou le modèle.
--   - p_proposal_id null : contrat du kit (POST /api/tickets avec category,
--     summary, order_id, priority).

-- L'ancienne signature (sans preuve d'accord) est retirée : la garder ferait
-- deux fonctions homonymes et des appels ambigus.
drop function if exists public.create_ticket(text, uuid, text, text, text, text);

create or replace function public.create_ticket(
  p_idempotency_key     text,
  p_proposal_id         uuid default null,
  p_category            text default null,
  p_summary             text default null,
  p_order_id            text default null,
  p_priority            text default 'normal',
  p_consent_channel     text default null,
  p_consent_message_id  uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id       uuid := auth.uid();
  v_client_id     text;
  v_request_hash  text;
  v_operation     public.operations%rowtype;
  v_inserted      boolean;
  v_proposal      public.ticket_proposals%rowtype;
  v_category      text;
  v_summary       text;
  v_order_id      text;
  v_priority      text;
  v_ticket_id     text;
  v_channel       text;
  v_consented_at  timestamptz := now();
  v_result        jsonb;
begin
  if v_user_id is null then
    raise exception using errcode = 'P0001', message = 'UNAUTHENTICATED';
  end if;

  if p_idempotency_key is null or length(p_idempotency_key) not between 8 and 128 then
    raise exception using errcode = 'P0001', message = 'VALIDATION_ERROR';
  end if;

  -- Canal de l'accord : fixé par le serveur (route ou chat), jamais par le
  -- navigateur. Proposition : clic ou « oui » ; sans proposition : API du kit.
  if p_proposal_id is not null then
    v_channel := coalesce(p_consent_channel, 'button');
    if v_channel not in ('button', 'typed_yes')
       or (v_channel = 'typed_yes' and p_consent_message_id is null) then
      raise exception using errcode = 'P0001', message = 'VALIDATION_ERROR';
    end if;
  else
    v_channel := 'api';
  end if;

  if p_proposal_id is not null then
    v_request_hash := encode(sha256(convert_to('ticket_create|proposal|' || p_proposal_id::text, 'UTF8')), 'hex');
  else
    v_category := p_category;
    v_summary  := btrim(coalesce(p_summary, ''));
    v_order_id := nullif(btrim(coalesce(p_order_id, '')), '');
    v_priority := coalesce(p_priority, 'normal');
    if v_category is null
       or v_category not in ('delivery_incident', 'return_exception', 'product_issue',
                             'missing_information', 'technical_issue', 'other')
       or v_priority not in ('normal', 'high')
       or length(v_summary) not between 1 and 2000
       or (v_order_id is not null and v_order_id !~ '^CMD-[0-9]{4}$') then
      raise exception using errcode = 'P0001', message = 'VALIDATION_ERROR';
    end if;
    v_request_hash := encode(sha256(convert_to(concat_ws('|',
      'ticket_create|direct', v_category, v_summary, coalesce(v_order_id, ''), v_priority
    ), 'UTF8')), 'hex');
  end if;

  -- Idempotence atomique (AD-4) : la clé primaire (user_id, idempotency_key)
  -- sérialise deux essais concurrents ; le second attend la fin du premier.
  insert into public.operations (user_id, idempotency_key, kind, request_hash, status)
  values (v_user_id, p_idempotency_key, 'ticket_create', v_request_hash, 'pending')
  on conflict (user_id, idempotency_key) do nothing
  returning true into v_inserted;

  if v_inserted is null then
    select op.* into v_operation
    from public.operations as op
    where op.user_id = v_user_id and op.idempotency_key = p_idempotency_key
    for update;

    if v_operation.kind <> 'ticket_create' or v_operation.request_hash <> v_request_hash then
      raise exception using errcode = 'P0001', message = 'IDEMPOTENCY_CONFLICT';
    end if;
    if v_operation.status = 'succeeded' then
      return v_operation.result;            -- même clé, même contenu : même résultat
    end if;
  end if;

  select ca.client_id into v_client_id
  from public.client_accounts as ca
  where ca.user_id = v_user_id;
  if v_client_id is null then
    raise exception using errcode = 'P0001', message = 'FORBIDDEN';
  end if;

  if p_proposal_id is not null then
    -- Verrou : un clic et un « oui » simultanés ne créent qu'un ticket.
    select tp.* into v_proposal
    from public.ticket_proposals as tp
    where tp.proposal_id = p_proposal_id and tp.user_id = v_user_id
    for update;
    if not found then
      raise exception using errcode = 'P0001', message = 'PROPOSAL_NOT_ACTIVE';
    end if;

    -- Proposition déjà transformée en ticket (autre clé : second clic, « oui »
    -- après le clic) : on rend le ticket existant, sans en créer un second.
    if v_proposal.status = 'consumed' and v_proposal.ticket_id is not null then
      -- Preuve d'origine conservée : celle de l'accord qui a créé le ticket.
      select jsonb_build_object(
               'ticket_id', t.ticket_id, 'status', t.status,
               'consent_channel', t.consent_channel, 'consented_at', t.consented_at)
        into v_result
      from public.tickets as t
      where t.ticket_id = v_proposal.ticket_id;
      update public.operations
      set status = 'succeeded', http_status = 201, result = v_result, updated_at = now()
      where user_id = v_user_id and idempotency_key = p_idempotency_key;
      return v_result;
    end if;

    -- Refusée, remplacée par une carte plus récente : rien n'est créé.
    if v_proposal.status <> 'active' then
      raise exception using errcode = 'P0001', message = 'PROPOSAL_NOT_ACTIVE';
    end if;

    v_category := v_proposal.category;
    v_summary  := v_proposal.summary;
    v_order_id := v_proposal.order_id;
    v_priority := v_proposal.priority;

    -- « oui » tapé : le message doit être un message DU CLIENT, dans la
    -- conversation où la carte a été affichée.
    if v_channel = 'typed_yes' and not exists (
      select 1 from public.messages as m
      where m.id = p_consent_message_id
        and m.user_id = v_user_id
        and m.conversation_id = v_proposal.conversation_id
        and m.role = 'user'
    ) then
      raise exception using errcode = 'P0001', message = 'VALIDATION_ERROR';
    end if;
  end if;

  -- Revérification de la commande au moment de la création (AD-6) :
  -- commande d'un tiers ou inexistante, même réponse (RULE-3).
  if v_order_id is not null and not exists (
    select 1 from public.orders as o
    where o.order_id = v_order_id and o.client_id = v_client_id
  ) then
    raise exception using errcode = 'P0001', message = 'ORDER_NOT_FOUND';
  end if;

  insert into public.tickets (
    user_id, client_id, order_id, category, summary, priority, status, idempotency_key,
    proposal_id, consent_channel, consented_at, consent_message_id
  )
  values (
    v_user_id, v_client_id, v_order_id, v_category, v_summary, v_priority, 'open', p_idempotency_key,
    p_proposal_id, v_channel, v_consented_at,
    case when v_channel = 'typed_yes' then p_consent_message_id end
  )
  returning ticket_id into v_ticket_id;

  if p_proposal_id is not null then
    update public.ticket_proposals
    set status = 'consumed', ticket_id = v_ticket_id
    where proposal_id = p_proposal_id;
  end if;

  v_result := jsonb_build_object(
    'ticket_id', v_ticket_id, 'status', 'open',
    'consent_channel', v_channel, 'consented_at', v_consented_at
  );

  update public.operations
  set status = 'succeeded', http_status = 201, result = v_result, updated_at = now()
  where user_id = v_user_id and idempotency_key = p_idempotency_key;

  return v_result;
end;
$$;

comment on function public.create_ticket(text, uuid, text, text, text, text, text, uuid) is
  'Crée un seul ticket après accord du client (bouton ou « oui »), idempotent (AD-4).';

-- Droits : clients connectés uniquement.
revoke all on function public.propose_ticket(uuid, text, text, text, text) from public, anon;
revoke all on function public.decline_ticket_proposal(uuid) from public, anon;
revoke all on function public.create_ticket(text, uuid, text, text, text, text, text, uuid) from public, anon;
grant execute on function public.propose_ticket(uuid, text, text, text, text) to authenticated;
grant execute on function public.decline_ticket_proposal(uuid) to authenticated;
grant execute on function public.create_ticket(text, uuid, text, text, text, text, text, uuid) to authenticated;

commit;

-- -----------------------------------------------------------------------------
-- Contrôle après exécution (facultatif) : les trois fonctions et la table.
-- -----------------------------------------------------------------------------
-- select proname from pg_proc where proname in ('propose_ticket', 'decline_ticket_proposal', 'create_ticket');
-- select count(*) from public.ticket_proposals;
--
-- Preuve de l'accord pour chaque ticket : canal, date, proposition affichée
-- et, pour un « oui », le texte exact écrit par le client.
-- select t.ticket_id, t.consent_channel, t.consented_at, t.proposal_id,
--        p.summary as carte_affichee, m.content as message_du_client
-- from public.tickets as t
-- left join public.ticket_proposals as p on p.proposal_id = t.proposal_id
-- left join public.messages as m on m.id = t.consent_message_id
-- order by t.created_at desc;
