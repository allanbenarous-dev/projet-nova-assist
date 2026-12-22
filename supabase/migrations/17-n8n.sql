-- =============================================================================
-- NOVA ASSIST — Migration 17 : accès n8n (questions générales, sans compte)
-- -----------------------------------------------------------------------------
-- Prérequis : migrations 01 à 16 exécutées.
--
-- La route POST /api/n8n/ask (app/api/n8n/ask/route.ts) permet à un flux n8n
-- d'interroger l'agent. Elle n'a pas de session Supabase et la clé secrète
-- Supabase n'est JAMAIS sur Vercel : elle appelle la base avec la clé
-- publiable (rôle anon), et uniquement les deux fonctions n8n_* ci-dessous.
-- Chacune exige la clé N8N_API_KEY ; la base n'en garde que l'empreinte
-- SHA-256 (table n8n_config, section 5). Sans elle : FORBIDDEN, aucune donnée.
--
-- Ce que cette clé permet, et rien de plus :
--   - compter un appel dans les limites ;
--   - chercher dans les documents en vigueur (comme sur le site).
-- Aucune commande, aucun compte client, aucun retour, aucun ticket.
--
-- Limites (vérifiées EN BASE, avant tout appel au modèle ; n8n est un seul
-- appelant, elles sont donc globales) :
--   20 questions par minute, 300 par heure, 2 000 par 24 heures.
--
-- À exécuter dans l'éditeur SQL de Supabase. Script RELANÇABLE, en une seule
-- transaction (tout ou rien). Puis enregistrer l'empreinte de la clé (section 5).
-- =============================================================================

begin;

-- 1. Tables (aucun accès direct) ---------------------------------------------
-- Empreinte de N8N_API_KEY (une seule ligne).
create table if not exists public.n8n_config (
  id           smallint primary key default 1 check (id = 1),
  secret_hash  text not null check (secret_hash ~ '^[0-9a-f]{64}$'),
  updated_at   timestamptz not null default now()
);

-- Compteur des limites : type et date seulement, jamais le texte des questions.
create table if not exists public.n8n_events (
  id          bigint generated always as identity primary key,
  type        text not null check (type in ('question', 'limited')),
  created_at  timestamptz not null default now()
);
create index if not exists n8n_events_type_created_at_idx
  on public.n8n_events (type, created_at);

alter table public.n8n_config enable row level security;
alter table public.n8n_events enable row level security;
revoke all on table public.n8n_config, public.n8n_events from public, anon, authenticated;

-- 2. Fonction interne : vérification de la clé --------------------------------
create or replace function public.n8n_verifier_secret(p_secret text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_secret is null or length(p_secret) < 32 or not exists (
    select 1 from public.n8n_config as c
    where c.id = 1
      and c.secret_hash = encode(extensions.digest(p_secret, 'sha256'), 'hex')
  ) then
    raise exception using errcode = 'P0001', message = 'FORBIDDEN';
  end if;
end;
$$;

revoke all on function public.n8n_verifier_secret(text) from public, anon, authenticated;

-- 3. Fonctions de la route (rôle anon + clé) ----------------------------------
-- Compte une question. Renvoie { statut } : ok | limite.
create or replace function public.n8n_recevoir(p_secret text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_minute  integer;
  v_heure   integer;
  v_jour    integer;
begin
  perform public.n8n_verifier_secret(p_secret);

  -- Appels simultanés comptés l'un après l'autre.
  perform pg_advisory_xact_lock(hashtextextended('n8n:ask', 0));

  if random() < 0.02 then
    delete from public.n8n_events where created_at < now() - interval '2 days';
  end if;

  select count(*) filter (where e.created_at > now() - interval '1 minute'),
         count(*) filter (where e.created_at > now() - interval '1 hour'),
         count(*)
    into v_minute, v_heure, v_jour
  from public.n8n_events as e
  where e.type = 'question' and e.created_at > now() - interval '24 hours';

  if v_minute >= 20 or v_heure >= 300 or v_jour >= 2000 then
    insert into public.n8n_events (type) values ('limited');
    return jsonb_build_object('statut', 'limite');
  end if;

  insert into public.n8n_events (type) values ('question');
  return jsonb_build_object('statut', 'ok');
end;
$$;

-- Recherche documentaire, identique à match_document_chunks (migration 10).
create or replace function public.n8n_rechercher_documents(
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
  perform public.n8n_verifier_secret(p_secret);
  return query
    select m.chunk_id, m.title, m.version, m.status, m.heading, m.content, m.similarity
    from public.match_document_chunks(query_embedding, match_threshold, match_count, include_archive) as m;
end;
$$;

revoke all on function public.n8n_recevoir(text) from public, anon, authenticated;
revoke all on function public.n8n_rechercher_documents(text, extensions.vector, double precision, integer, boolean)
  from public, anon, authenticated;
grant execute on function public.n8n_recevoir(text) to anon;
grant execute on function public.n8n_rechercher_documents(text, extensions.vector, double precision, integer, boolean)
  to anon;

commit;

-- 4. Vérification des droits ----------------------------------------------------
-- Attendu : n8n_recevoir et n8n_rechercher_documents → anon seulement ;
-- n8n_verifier_secret → personne.
select p.proname,
       has_function_privilege('anon', p.oid, 'execute')          as anon,
       has_function_privilege('authenticated', p.oid, 'execute') as authenticated
from pg_proc as p
join pg_namespace as n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname like 'n8n\_%'
order by 1;

-- =============================================================================
-- 5. Enregistrer l'empreinte de la clé (une fois par environnement)
-- =============================================================================
-- Sur le poste, calculer l'empreinte de N8N_API_KEY sans afficher la clé :
--   node --env-file=.env.local -e "console.log(require('crypto').createHash('sha256').update(process.env.N8N_API_KEY).digest('hex'))"
-- puis exécuter ici avec l'EMPREINTE seulement (jamais la clé) :
--
-- insert into public.n8n_config (id, secret_hash)
-- values (1, '<empreinte de 64 caractères hexadécimaux>')
-- on conflict (id) do update set secret_hash = excluded.secret_hash, updated_at = now();
