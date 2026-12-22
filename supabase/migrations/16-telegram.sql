-- =============================================================================
-- NOVA ASSIST — Migration 16 : canal Telegram (sans n8n, sans clé de service)
-- -----------------------------------------------------------------------------
-- Prérequis : migrations 01 à 15 exécutées.
--
-- Le webhook Telegram (app/api/telegram/route.ts) n'a pas de session Supabase,
-- et la clé secrète Supabase n'est JAMAIS sur Vercel. Il appelle donc la base
-- avec la clé publiable (rôle anon), et uniquement les fonctions telegram_*
-- ci-dessous. Chacune exige le secret serveur TELEGRAM_DB_SECRET : la base n'en
-- garde que l'empreinte SHA-256 (table telegram_config, section 7). Sans ce
-- secret, un appel anonyme reçoit FORBIDDEN et aucune donnée.
--
-- Ce que ce secret permet, et rien de plus :
--   - recevoir un message (quota, anti-doublon, historique du chat) ;
--   - lier un chat avec un code à usage unique, ou le délier ;
--   - lire les commandes DU SEUL client lié à ce chat (liste, détail) ;
--   - chercher dans les documents en vigueur (comme sur le site).
-- Aucune création de retour ni de ticket : ces actions restent sur le site,
-- par un clic du client (AD-5).
--
-- Liaison (story « Lier Telegram ») :
--   1. Dans Mon espace, le client connecté appelle telegram_creer_code() :
--      code de 8 caractères, valable 10 minutes, à usage unique. Seule son
--      empreinte est stockée.
--   2. Il envoie ce code au bot ; le webhook appelle telegram_lier().
--   3. Un compte = un chat, un chat = un compte. Lier ou délier efface
--      l'historique Telegram du chat concerné.
--   Sans lien, le bot ne répond qu'aux questions générales : les fonctions de
--   commandes lèvent UNAUTHENTICATED.
--
-- Limites (vérifiées EN BASE, avant tout appel au modèle) :
--   messages par chat        10 par minute et 100 par 24 heures
--   chats non liés (total)   300 messages par heure
--   codes erronés            5 par chat et 100 au total par heure
--   codes créés              5 par compte et par heure
-- Une mise à jour Telegram déjà reçue (même update_id) n'est jamais retraitée.
--
-- À exécuter dans l'éditeur SQL de Supabase. Script RELANÇABLE, en une seule
-- transaction (tout ou rien). Puis enregistrer l'empreinte du secret (section 7).
-- =============================================================================

begin;

-- =============================================================================
-- 1. Tables (aucun accès direct : seulement par les fonctions de la section 3)
-- =============================================================================

-- Empreinte du secret serveur TELEGRAM_DB_SECRET (une seule ligne).
create table if not exists public.telegram_config (
  id           smallint primary key default 1 check (id = 1),
  secret_hash  text not null check (secret_hash ~ '^[0-9a-f]{64}$'),
  updated_at   timestamptz not null default now()
);

-- Codes de liaison : empreinte seulement, jamais le code en clair.
create table if not exists public.telegram_link_codes (
  code_hash   text primary key check (code_hash ~ '^[0-9a-f]{64}$'),
  user_id     uuid not null references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  used_at     timestamptz
);
create index if not exists telegram_link_codes_user_id_created_at_idx
  on public.telegram_link_codes (user_id, created_at);

-- Lien chat Telegram <-> compte : un pour un.
create table if not exists public.telegram_links (
  chat_id    bigint primary key,
  user_id    uuid not null unique references auth.users (id) on delete cascade,
  linked_at  timestamptz not null default now()
);

-- Historique court du chat, contexte du modèle (non fiable, AD-15). Écrit
-- uniquement par les fonctions protégées par le secret : pas de signature.
create table if not exists public.telegram_messages (
  id          bigint generated always as identity primary key,
  chat_id     bigint not null,
  role        text not null check (role in ('user', 'assistant')),
  content     text not null check (length(content) between 1 and 4000),
  created_at  timestamptz not null default now()
);
create index if not exists telegram_messages_chat_id_created_at_idx
  on public.telegram_messages (chat_id, created_at desc);
create index if not exists telegram_messages_created_at_idx
  on public.telegram_messages (created_at);

-- Compteurs des limites. Aucun texte : type d'événement et date seulement.
create table if not exists public.telegram_events (
  id          bigint generated always as identity primary key,
  chat_id     bigint not null,
  type        text not null check (type in ('message', 'link_failed', 'limited')),
  linked      boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists telegram_events_chat_id_type_created_at_idx
  on public.telegram_events (chat_id, type, created_at);
create index if not exists telegram_events_type_created_at_idx
  on public.telegram_events (type, created_at);

-- Mises à jour déjà reçues (Telegram renvoie une mise à jour non acquittée).
create table if not exists public.telegram_updates (
  update_id    bigint primary key,
  received_at  timestamptz not null default now()
);
create index if not exists telegram_updates_received_at_idx
  on public.telegram_updates (received_at);

-- RLS activée sans aucune politique, et aucun droit : ni anon ni authenticated
-- ne lisent ou n'écrivent ces tables directement.
alter table public.telegram_config     enable row level security;
alter table public.telegram_link_codes enable row level security;
alter table public.telegram_links      enable row level security;
alter table public.telegram_messages   enable row level security;
alter table public.telegram_events     enable row level security;
alter table public.telegram_updates    enable row level security;

revoke all on table public.telegram_config, public.telegram_link_codes, public.telegram_links,
                    public.telegram_messages, public.telegram_events, public.telegram_updates
  from public, anon, authenticated;

-- =============================================================================
-- 2. Fonctions internes (jamais exécutables depuis l'API)
-- =============================================================================

-- Vérifie le secret serveur. Comparaison des empreintes : le secret en clair
-- n'est jamais stocké. Secret absent, trop court ou faux : FORBIDDEN.
create or replace function public.telegram_verifier_secret(p_secret text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_secret is null or length(p_secret) < 32 or not exists (
    select 1 from public.telegram_config as c
    where c.id = 1
      and c.secret_hash = encode(extensions.digest(p_secret, 'sha256'), 'hex')
  ) then
    raise exception using errcode = 'P0001', message = 'FORBIDDEN';
  end if;
end;
$$;

-- Première réception de cette mise à jour ? (anti-doublon)
create or replace function public.telegram_premiere_reception(p_update_id bigint)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lignes integer;
begin
  insert into public.telegram_updates (update_id) values (p_update_id)
  on conflict (update_id) do nothing;
  get diagnostics v_lignes = row_count;
  return v_lignes = 1;
end;
$$;

-- Client lié à un chat (NULL si aucun lien ou compte non activé).
create or replace function public.telegram_client_du_chat(p_chat_id bigint)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select ca.client_id
  from public.telegram_links as l
  join public.client_accounts as ca on ca.user_id = l.user_id
  where l.chat_id = p_chat_id
$$;

-- Efface le lien et l'historique d'un chat (avant une nouvelle liaison, ou
-- pour délier) : un historique ne passe jamais d'un compte à un autre.
create or replace function public.telegram_effacer_chat(p_chat_id bigint)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lignes integer;
begin
  delete from public.telegram_messages where chat_id = p_chat_id;
  delete from public.telegram_links where chat_id = p_chat_id;
  get diagnostics v_lignes = row_count;
  return v_lignes > 0;
end;
$$;

revoke all on function public.telegram_verifier_secret(text)       from public, anon, authenticated;
revoke all on function public.telegram_premiere_reception(bigint)  from public, anon, authenticated;
revoke all on function public.telegram_client_du_chat(bigint)      from public, anon, authenticated;
revoke all on function public.telegram_effacer_chat(bigint)        from public, anon, authenticated;

-- =============================================================================
-- 3. Fonctions du webhook (rôle anon + secret serveur)
-- =============================================================================

-- Reçoit un message texte : anti-doublon, limites, historique, enregistrement.
-- Renvoie { statut, lie, historique } ; statut : ok | doublon | limite | invalide.
-- « limite » porte « avertir » : vrai au plus une fois par 10 minutes et par
-- chat, pour ne pas répondre à chaque message d'une rafale.
create or replace function public.telegram_recevoir(
  p_secret     text,
  p_update_id  bigint,
  p_chat_id    bigint,
  p_texte      text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lie         boolean;
  v_minute      integer;
  v_jour        integer;
  v_non_lies    integer;
  v_avertir     boolean;
  v_historique  jsonb;
begin
  perform public.telegram_verifier_secret(p_secret);
  if p_update_id is null or p_chat_id is null then
    raise exception using errcode = 'P0001', message = 'VALIDATION_ERROR';
  end if;
  if not public.telegram_premiere_reception(p_update_id) then
    return jsonb_build_object('statut', 'doublon');
  end if;

  -- Deux messages simultanés du même chat passent l'un après l'autre.
  perform pg_advisory_xact_lock(hashtextextended('telegram:' || p_chat_id::text, 0));

  -- Nettoyage occasionnel (environ un appel sur cinquante).
  if random() < 0.02 then
    delete from public.telegram_updates    where received_at < now() - interval '2 days';
    delete from public.telegram_events     where created_at  < now() - interval '2 days';
    delete from public.telegram_messages   where created_at  < now() - interval '30 days';
    delete from public.telegram_link_codes where expires_at  < now() - interval '1 day';
  end if;

  v_lie := exists (select 1 from public.telegram_links as l where l.chat_id = p_chat_id);

  select count(*) filter (where e.created_at > now() - interval '1 minute'),
         count(*)
    into v_minute, v_jour
  from public.telegram_events as e
  where e.chat_id = p_chat_id and e.type = 'message'
    and e.created_at > now() - interval '24 hours';

  if not v_lie then
    select count(*) into v_non_lies
    from public.telegram_events as e
    where e.type = 'message' and not e.linked
      and e.created_at > now() - interval '1 hour';
  end if;

  if v_minute >= 10 or v_jour >= 100 or (not v_lie and v_non_lies >= 300) then
    v_avertir := not exists (
      select 1 from public.telegram_events as e
      where e.chat_id = p_chat_id and e.type = 'limited'
        and e.created_at > now() - interval '10 minutes'
    );
    insert into public.telegram_events (chat_id, type, linked) values (p_chat_id, 'limited', v_lie);
    return jsonb_build_object('statut', 'limite', 'lie', v_lie, 'avertir', v_avertir);
  end if;

  insert into public.telegram_events (chat_id, type, linked) values (p_chat_id, 'message', v_lie);

  if p_texte is null or length(btrim(p_texte)) = 0 or length(p_texte) > 2000 then
    return jsonb_build_object('statut', 'invalide', 'lie', v_lie);
  end if;

  -- Dix derniers messages, du plus ancien au plus récent (contexte seulement).
  select coalesce(jsonb_agg(jsonb_build_object('role', m.role, 'content', m.content) order by m.created_at, m.id), '[]'::jsonb)
    into v_historique
  from (
    select tm.id, tm.role, tm.content, tm.created_at
    from public.telegram_messages as tm
    where tm.chat_id = p_chat_id
    order by tm.created_at desc, tm.id desc
    limit 10
  ) as m;

  insert into public.telegram_messages (chat_id, role, content) values (p_chat_id, 'user', btrim(p_texte));

  return jsonb_build_object('statut', 'ok', 'lie', v_lie, 'historique', v_historique);
end;
$$;

-- Lie un chat avec un code. Renvoie { statut } : lie | invalide | limite | doublon.
-- Un code faux, expiré ou déjà utilisé donne la même réponse « invalide ».
create or replace function public.telegram_lier(
  p_secret     text,
  p_update_id  bigint,
  p_chat_id    bigint,
  p_code       text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code     text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_user_id  uuid;
  v_ancien   bigint;
begin
  perform public.telegram_verifier_secret(p_secret);
  if p_update_id is null or p_chat_id is null then
    raise exception using errcode = 'P0001', message = 'VALIDATION_ERROR';
  end if;
  if not public.telegram_premiere_reception(p_update_id) then
    return jsonb_build_object('statut', 'doublon');
  end if;

  perform pg_advisory_xact_lock(hashtextextended('telegram:' || p_chat_id::text, 0));

  -- Force brute : au plus 5 codes erronés par chat et 100 au total par heure.
  if (select count(*) from public.telegram_events as e
       where e.chat_id = p_chat_id and e.type = 'link_failed'
         and e.created_at > now() - interval '1 hour') >= 5
     or (select count(*) from public.telegram_events as e
          where e.type = 'link_failed' and e.created_at > now() - interval '1 hour') >= 100 then
    return jsonb_build_object('statut', 'limite');
  end if;

  update public.telegram_link_codes as c
     set used_at = now()
   where c.code_hash = encode(extensions.digest(v_code, 'sha256'), 'hex')
     and c.used_at is null
     and c.expires_at > now()
  returning c.user_id into v_user_id;

  if v_user_id is null then
    insert into public.telegram_events (chat_id, type) values (p_chat_id, 'link_failed');
    return jsonb_build_object('statut', 'invalide');
  end if;

  -- Un compte = un chat : l'ancien chat de ce compte est délié et effacé,
  -- ainsi que l'historique de ce chat-ci (lien précédent éventuel compris).
  select l.chat_id into v_ancien from public.telegram_links as l where l.user_id = v_user_id;
  if v_ancien is not null then
    perform public.telegram_effacer_chat(v_ancien);
  end if;
  perform public.telegram_effacer_chat(p_chat_id);

  insert into public.telegram_links (chat_id, user_id) values (p_chat_id, v_user_id);

  -- Les autres codes encore valables de ce compte ne servent plus.
  update public.telegram_link_codes
     set expires_at = now()
   where user_id = v_user_id and used_at is null and expires_at > now();

  return jsonb_build_object('statut', 'lie');
end;
$$;

-- Délie un chat depuis Telegram (/delier). Renvoie { statut } : delie | non_lie | doublon.
create or replace function public.telegram_delier_chat(
  p_secret     text,
  p_update_id  bigint,
  p_chat_id    bigint
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.telegram_verifier_secret(p_secret);
  if p_update_id is null or p_chat_id is null then
    raise exception using errcode = 'P0001', message = 'VALIDATION_ERROR';
  end if;
  if not public.telegram_premiere_reception(p_update_id) then
    return jsonb_build_object('statut', 'doublon');
  end if;
  return jsonb_build_object(
    'statut', case when public.telegram_effacer_chat(p_chat_id) then 'delie' else 'non_lie' end
  );
end;
$$;

-- Enregistre la réponse envoyée au chat (historique du prochain message).
create or replace function public.telegram_enregistrer_reponse(
  p_secret   text,
  p_chat_id  bigint,
  p_texte    text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.telegram_verifier_secret(p_secret);
  if p_chat_id is null or p_texte is null or length(btrim(p_texte)) = 0 then
    raise exception using errcode = 'P0001', message = 'VALIDATION_ERROR';
  end if;
  insert into public.telegram_messages (chat_id, role, content)
  values (p_chat_id, 'assistant', left(btrim(p_texte), 4000));
end;
$$;

-- Commandes du client lié au chat, comme listOrders (lib/domain/orders.ts).
-- Chat non lié : UNAUTHENTICATED. Le client vient du lien, jamais du modèle.
create or replace function public.telegram_lister_commandes(
  p_secret   text,
  p_chat_id  bigint
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_client_id text;
begin
  perform public.telegram_verifier_secret(p_secret);
  v_client_id := public.telegram_client_du_chat(p_chat_id);
  if v_client_id is null then
    raise exception using errcode = 'P0001', message = 'UNAUTHENTICATED';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
             'order_id', o.order_id, 'ordered_at', o.ordered_at,
             'status', o.status, 'delivered_at', o.delivered_at
           ) order by o.ordered_at desc, o.order_id), '[]'::jsonb)
    from public.orders as o
    where o.client_id = v_client_id
  );
end;
$$;

-- Détail d'une commande du client lié, comme getOrder. Commande d'un tiers ou
-- inexistante : même réponse ORDER_NOT_FOUND (RULE-3).
create or replace function public.telegram_consulter_commande(
  p_secret    text,
  p_chat_id   bigint,
  p_order_id  text
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_client_id  text;
  v_detail     jsonb;
begin
  perform public.telegram_verifier_secret(p_secret);
  v_client_id := public.telegram_client_du_chat(p_chat_id);
  if v_client_id is null then
    raise exception using errcode = 'P0001', message = 'UNAUTHENTICATED';
  end if;

  select jsonb_build_object(
           'order', jsonb_build_object(
             'order_id', o.order_id, 'ordered_at', o.ordered_at, 'status', o.status,
             'delivered_at', o.delivered_at, 'shipping_eur', o.shipping_eur, 'currency', o.currency
           ),
           'items', (
             select coalesce(jsonb_agg(jsonb_build_object(
                      'item_id', i.item_id, 'product_id', i.product_id,
                      'quantity', i.quantity, 'unit_price_eur', i.unit_price_eur
                    ) order by i.item_id), '[]'::jsonb)
             from public.order_items as i
             where i.order_id = o.order_id
           ),
           'products', (
             select coalesce(jsonb_agg(jsonb_build_object(
                      'product_id', p.product_id, 'name', p.name, 'category', p.category
                    ) order by p.product_id), '[]'::jsonb)
             from public.products as p
             where p.product_id in (select i.product_id from public.order_items as i where i.order_id = o.order_id)
           )
         )
    into v_detail
  from public.orders as o
  where o.order_id = p_order_id and o.client_id = v_client_id;

  if v_detail is null then
    raise exception using errcode = 'P0001', message = 'ORDER_NOT_FOUND';
  end if;
  return v_detail;
end;
$$;

-- Recherche documentaire, identique à match_document_chunks (migration 10) :
-- documents en vigueur, archive sur demande, jamais « test ».
create or replace function public.telegram_rechercher_documents(
  p_secret          text,
  query_embedding   extensions.vector(1536),
  match_threshold   double precision default 0.40,
  match_count       integer default 5,
  include_archive   boolean default false
)
returns table (
  chunk_id    bigint,
  title       text,
  version     text,
  status      text,
  heading     text,
  content     text,
  similarity  double precision
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.telegram_verifier_secret(p_secret);
  return query
    select m.chunk_id, m.title, m.version, m.status, m.heading, m.content, m.similarity
    from public.match_document_chunks(query_embedding, match_threshold, match_count, include_archive) as m;
end;
$$;

revoke all on function public.telegram_recevoir(text, bigint, bigint, text)          from public, anon, authenticated;
revoke all on function public.telegram_lier(text, bigint, bigint, text)              from public, anon, authenticated;
revoke all on function public.telegram_delier_chat(text, bigint, bigint)             from public, anon, authenticated;
revoke all on function public.telegram_enregistrer_reponse(text, bigint, text)       from public, anon, authenticated;
revoke all on function public.telegram_lister_commandes(text, bigint)                from public, anon, authenticated;
revoke all on function public.telegram_consulter_commande(text, bigint, text)        from public, anon, authenticated;
revoke all on function public.telegram_rechercher_documents(text, extensions.vector, double precision, integer, boolean)
  from public, anon, authenticated;

grant execute on function public.telegram_recevoir(text, bigint, bigint, text)       to anon;
grant execute on function public.telegram_lier(text, bigint, bigint, text)           to anon;
grant execute on function public.telegram_delier_chat(text, bigint, bigint)          to anon;
grant execute on function public.telegram_enregistrer_reponse(text, bigint, text)    to anon;
grant execute on function public.telegram_lister_commandes(text, bigint)             to anon;
grant execute on function public.telegram_consulter_commande(text, bigint, text)     to anon;
grant execute on function public.telegram_rechercher_documents(text, extensions.vector, double precision, integer, boolean)
  to anon;

-- =============================================================================
-- 4. Fonctions de Mon espace (session du client, rôle authenticated)
-- =============================================================================

-- Crée un code de liaison : 8 caractères sans ambiguïté (ni 0/O ni 1/I),
-- valable 10 minutes. Les codes précédents encore valables sont annulés.
-- Compte non activé : FORBIDDEN. Plus de 5 codes en une heure : RATE_LIMITED.
create or replace function public.telegram_creer_code()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id   uuid := auth.uid();
  v_alphabet  constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';  -- 32 signes
  v_octets    bytea;
  v_code      text;
  v_expire    timestamptz := now() + interval '10 minutes';
  v_lignes    integer;
begin
  if v_user_id is null then
    raise exception using errcode = 'P0001', message = 'UNAUTHENTICATED';
  end if;
  if not exists (select 1 from public.client_accounts as ca where ca.user_id = v_user_id) then
    raise exception using errcode = 'P0001', message = 'FORBIDDEN';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('telegram_code:' || v_user_id::text, 0));

  if (select count(*) from public.telegram_link_codes as c
       where c.user_id = v_user_id and c.created_at > now() - interval '1 hour') >= 5 then
    raise exception using errcode = 'P0001', message = 'RATE_LIMITED';
  end if;

  update public.telegram_link_codes
     set expires_at = now()
   where user_id = v_user_id and used_at is null and expires_at > now();

  loop
    -- 256 est un multiple de 32 : chaque signe est équiprobable (40 bits).
    v_octets := extensions.gen_random_bytes(8);
    v_code := '';
    for i in 0..7 loop
      v_code := v_code || substr(v_alphabet, (get_byte(v_octets, i) % 32) + 1, 1);
    end loop;
    insert into public.telegram_link_codes (code_hash, user_id, expires_at)
    values (encode(extensions.digest(v_code, 'sha256'), 'hex'), v_user_id, v_expire)
    on conflict (code_hash) do nothing;
    get diagnostics v_lignes = row_count;
    exit when v_lignes = 1;
  end loop;

  return jsonb_build_object('code', v_code, 'expires_at', v_expire);
end;
$$;

-- État du lien du compte connecté : { lie, depuis }.
create or replace function public.telegram_etat()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('lie', l.chat_id is not null, 'depuis', l.linked_at)
  from (select 1) as un
  left join public.telegram_links as l on l.user_id = auth.uid()
$$;

-- Délie le compte connecté et efface l'historique Telegram du chat.
create or replace function public.telegram_delier()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_chat_id bigint;
begin
  if auth.uid() is null then
    raise exception using errcode = 'P0001', message = 'UNAUTHENTICATED';
  end if;
  select l.chat_id into v_chat_id from public.telegram_links as l where l.user_id = auth.uid();
  if v_chat_id is null then
    return false;
  end if;
  return public.telegram_effacer_chat(v_chat_id);
end;
$$;

revoke all on function public.telegram_creer_code() from public, anon, authenticated;
revoke all on function public.telegram_etat()       from public, anon, authenticated;
revoke all on function public.telegram_delier()     from public, anon, authenticated;
grant execute on function public.telegram_creer_code() to authenticated;
grant execute on function public.telegram_etat()       to authenticated;
grant execute on function public.telegram_delier()     to authenticated;

commit;

-- =============================================================================
-- 5. Vérification des droits
-- =============================================================================
-- a) Tables : aucun droit pour anon ni authenticated (attendu : 12 × false).
select t.table_name,
       has_table_privilege('anon',          'public.' || t.table_name, 'select') as anon_select,
       has_table_privilege('authenticated', 'public.' || t.table_name, 'select') as auth_select
from (values ('telegram_config'), ('telegram_link_codes'), ('telegram_links'),
             ('telegram_messages'), ('telegram_events'), ('telegram_updates')) as t (table_name);

-- b) Fonctions : webhook → anon seulement ; Mon espace → authenticated
--    seulement ; fonctions internes → personne.
select p.proname,
       has_function_privilege('anon', p.oid, 'execute')          as anon,
       has_function_privilege('authenticated', p.oid, 'execute') as authenticated
from pg_proc as p
join pg_namespace as n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname like 'telegram\_%'
order by 1;

-- =============================================================================
-- 6. Test rapide (sans secret enregistré, tout appel du webhook est refusé)
-- =============================================================================
-- select public.telegram_recevoir('mauvais-secret-de-plus-de-32-caracteres', 1, 1, 'test');
--   → ERROR: FORBIDDEN

-- =============================================================================
-- 7. Enregistrer l'empreinte du secret (une fois par environnement)
-- =============================================================================
-- Sur le poste, générer le secret ET son empreinte (rien n'est envoyé) :
--   node -e "const c=require('crypto');const s=c.randomBytes(32).toString('hex');console.log('TELEGRAM_DB_SECRET='+s);console.log('empreinte='+c.createHash('sha256').update(s).digest('hex'))"
-- Mettre TELEGRAM_DB_SECRET dans Vercel (et .env.local pour le local), puis
-- exécuter ici avec l'EMPREINTE seulement (jamais le secret) :
--
-- insert into public.telegram_config (id, secret_hash)
-- values (1, '<empreinte de 64 caractères hexadécimaux>')
-- on conflict (id) do update set secret_hash = excluded.secret_hash, updated_at = now();
