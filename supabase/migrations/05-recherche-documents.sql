-- =============================================================================
-- NOVA ASSIST — Migration 05 : recherche plein texte dans les documents
-- -----------------------------------------------------------------------------
-- Prérequis : migration 01-Schemas.sql exécutée.
--
-- Écart assumé à AD-9 (décision du 2026-12-01) : la recherche utilise le
-- plein texte de PostgreSQL (configuration « french ») au lieu des embeddings
-- OpenAI. Aucune clé ni service externe n'est nécessaire. La colonne embedding
-- est conservée mais devient facultative, pour pouvoir passer aux vecteurs
-- plus tard sans casser le schéma.
--
-- Sécurité :
--   - search_documents est SECURITY INVOKER : elle lit avec les droits et la
--     RLS du client connecté (documents et passages : lecture seule).
--   - Seuls les documents « en_vigueur » sont renvoyés ; l'archive seulement
--     si elle est demandée explicitement (FR-8) ; jamais les documents « test ».
--
-- À exécuter dans l'éditeur SQL de Supabase. Script RELANÇABLE, en une seule
-- transaction (tout ou rien). Ensuite : 06-documents.sql (le contenu).
-- =============================================================================

begin;

-- 1. Embeddings facultatifs (plus calculés pour l'instant).
alter table public.document_chunks alter column embedding drop not null;

-- 2. Index plein texte : titre de section + contenu, en français.
alter table public.document_chunks
  add column if not exists search_tsv tsvector
  generated always as (
    to_tsvector('french', coalesce(heading, '') || ' ' || content)
  ) stored;

create index if not exists document_chunks_search_tsv_idx
  on public.document_chunks using gin (search_tsv);

-- 3. Recherche : un passage correspond s'il contient AU MOINS UN des mots
--    significatifs de la question (OU), classé par pertinence.
create or replace function public.search_documents(
  p_question         text,
  p_include_archive  boolean default false,
  p_limit            integer default 5
)
returns table (
  chunk_id  bigint,
  title     text,
  version   text,
  status    text,
  heading   text,
  content   text,
  rank      real
)
language sql
stable
security invoker
set search_path = ''
as $$
  with requete as (
    -- Les mots sont déjà normalisés par to_tsvector('french') : on les
    -- assemble avec la configuration « simple » pour ne pas les retraiter.
    select to_tsquery('simple', string_agg(quote_literal(t.lexeme), ' | ')) as q
    from unnest(to_tsvector('french', left(coalesce(p_question, ''), 500))) as t
  )
  select c.id, d.title, d.version, d.status, c.heading, c.content,
         ts_rank_cd(c.search_tsv, r.q) as rank
  from requete as r
  join public.document_chunks as c on c.search_tsv @@ r.q
  join public.documents       as d on d.id = c.document_id
  where r.q is not null
    and (d.status = 'en_vigueur' or (p_include_archive and d.status = 'archive'))
  order by rank desc, d.status, c.id
  limit least(greatest(coalesce(p_limit, 5), 1), 10);
$$;

comment on function public.search_documents(text, boolean, integer) is
  'Recherche plein texte (français) dans les passages des documents en vigueur ; archive sur demande.';

revoke all on function public.search_documents(text, boolean, integer) from public, anon;
grant execute on function public.search_documents(text, boolean, integer) to authenticated;

commit;
