-- =============================================================================
-- NOVA ASSIST — Migration 10 : recherche sémantique dans les documents (AD-9)
-- -----------------------------------------------------------------------------
-- Prérequis : 01-Schemas.sql et 09-documents-embeddings.sql exécutées.
--
-- match_document_chunks reçoit l'embedding de la question (calculé côté
-- serveur, text-embedding-3-small, 1536 dimensions) et renvoie les passages
-- les plus proches au sens du cosinus, au-dessus d'un seuil de similarité.
--
-- Sécurité :
--   - SECURITY INVOKER : lecture avec les droits et la RLS du client connecté
--     (documents et passages : lecture seule).
--   - Seuls les documents « en_vigueur » sont renvoyés ; l'archive seulement
--     si elle est demandée explicitement (FR-8) ; jamais les documents « test »
--     (RULE-13).
--
-- À exécuter dans l'éditeur SQL de Supabase. Script RELANÇABLE, en une seule
-- transaction (tout ou rien). Remplace search_documents (migration 05), qui
-- reste en place mais n'est plus appelée par l'application.
-- =============================================================================

begin;

create or replace function public.match_document_chunks(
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
language sql
stable
security invoker
set search_path = ''
as $$
  select c.id, d.title, d.version, d.status, c.heading, c.content,
         1 - (c.embedding operator(extensions.<=>) query_embedding) as similarity
  from public.document_chunks as c
  join public.documents       as d on d.id = c.document_id
  where c.embedding is not null
    and (d.status = 'en_vigueur' or (include_archive and d.status = 'archive'))
    and 1 - (c.embedding operator(extensions.<=>) query_embedding) >= match_threshold
  order by c.embedding operator(extensions.<=>) query_embedding, c.id
  limit least(greatest(coalesce(match_count, 5), 1), 10);
$$;

comment on function public.match_document_chunks(extensions.vector, double precision, integer, boolean) is
  'Recherche sémantique (cosinus) dans les passages des documents en vigueur, au-dessus d''un seuil ; archive sur demande, jamais test.';

revoke all on function public.match_document_chunks(extensions.vector, double precision, integer, boolean) from public, anon;
grant execute on function public.match_document_chunks(extensions.vector, double precision, integer, boolean) to authenticated;

commit;

-- Vérification 1 : la fonction existe et n'est exécutable que par authenticated.
select p.proname, pg_get_function_identity_arguments(p.oid) as arguments,
       has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
       has_function_privilege('anon', p.oid, 'execute')          as anon
from pg_proc as p
where p.proname = 'match_document_chunks';

-- Vérification 2 : l'embedding du passage « Frais » de la Livraison, utilisé
-- comme question, doit renvoyer ce passage en tête (similarité 1.000), sans
-- aucun passage d'archive.
select m.title, m.version, m.status, m.heading, round(m.similarity::numeric, 3) as similarite
from public.match_document_chunks(
  (select c.embedding from public.document_chunks c
     join public.documents d on d.id = c.document_id
    where d.slug = '02-Livraison' and c.heading = 'Frais'),
  0.40, 5, false
) as m;
