-- =============================================================================
-- NOVA ASSIST — Migration 01 : schéma, pgvector et sécurité par ligne (RLS)
-- -----------------------------------------------------------------------------
-- Sources : kit/Architecture-et-donnees.md, kit/Outils-a-developper.md,
--           docs/prd-nova-assist/prd-nova-assist.md (RULE-1 à RULE-19).
--
-- À exécuter dans l'éditeur SQL de Supabase. Le script est RELANÇABLE :
-- chaque objet est créé « s'il n'existe pas » ou remplacé, et l'ensemble
-- s'exécute dans une seule transaction (tout ou rien).
-- Limite : relancer le script ne modifie pas une table déjà créée ; pour
-- changer une colonne existante, écrire une nouvelle migration.
--
-- Contenu :
--   1. Extension pgvector et utilitaires
--   2. Tables métier, conversations, documents, retours, tickets, traces
--   3. RLS activée sur toutes les tables + politiques : chaque client ne voit
--      que ses propres données ; le catalogue et les documents sont lisibles
--      par tout client connecté ; rien n'est accessible sans connexion.
--   4. Droits (GRANT / REVOKE) en défense en profondeur
--
-- Les écritures sensibles (aperçu, confirmation, retour, ticket, opérations,
-- traces) ne sont PAS ouvertes aux clients : elles passeront par des fonctions
-- PostgreSQL contrôlées (migration suivante), exécutées côté serveur.
-- =============================================================================

begin;

-- =============================================================================
-- 1. Extension et utilitaires
-- =============================================================================

create extension if not exists vector with schema extensions;   -- pgvector (RAG)

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Références lisibles RET-000001, TIC-000001. Une référence devinée reste
-- protégée par la RLS : même réponse qu'une référence inexistante (RULE-3).
create sequence if not exists public.return_number_seq;
create sequence if not exists public.ticket_number_seq;

-- =============================================================================
-- 2. Tables
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 2.1 Données métier (fixtures du kit)
-- -----------------------------------------------------------------------------

-- Clients fictifs (CLI-xxx), contacts fictifs uniquement (RULE-14).
create table if not exists public.clients (
  client_id     text primary key check (client_id ~ '^CLI-[0-9]{3}$'),
  display_name  text not null check (length(display_name) between 1 and 200),
  email         text not null unique check (position('@' in email) > 1),
  created_at    timestamptz not null default now()
);
comment on table public.clients is
  'Clients fictifs du kit. Jamais indexés dans le corpus documentaire (RULE-13).';

-- Lien compte Supabase Auth <-> client : un compte = un client et inversement.
-- Écrit uniquement par l'administration, jamais par le client (FR-2, RULE-2).
create table if not exists public.client_accounts (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  client_id   text not null unique references public.clients (client_id),
  created_at  timestamptz not null default now(),
  unique (user_id, client_id)   -- cible des clés composites (user_id, client_id)
);
comment on table public.client_accounts is
  'Lien UUID Auth -> client_id. Écriture réservée à l''administration (FR-2, RULE-2).';

-- Catalogue produits (PRD-xxx).
create table if not exists public.products (
  product_id   text primary key check (product_id ~ '^PRD-[0-9]{3}$'),
  name         text not null check (length(name) between 1 and 200),
  price_eur    numeric(10, 2) not null check (price_eur >= 0),
  category     text not null check (category in ('standard', 'personalized', 'hygiene')),
  description  text not null default ''
);
comment on column public.products.category is
  'Catégorie de retour : standard, personalized (exclu, RULE-6), hygiene (scellé requis, RULE-6).';

-- Commandes (CMD-xxxx).
create table if not exists public.orders (
  order_id      text primary key check (order_id ~ '^CMD-[0-9]{4}$'),
  client_id     text not null references public.clients (client_id),
  ordered_at    date not null,
  status        text not null
                check (status in ('preparation', 'shipped', 'delivered', 'cancelled')),
  delivered_at  date,
  shipping_eur  numeric(10, 2) not null check (shipping_eur >= 0),  -- frais facturés, jamais recalculés (RULE-11)
  currency      text not null default 'EUR' check (currency = 'EUR'),
  -- Une commande livrée a une date de livraison, les autres n'en ont pas (RULE-4).
  constraint orders_delivered_at_matches_status check (
    (status = 'delivered' and delivered_at is not null)
    or (status <> 'delivered' and delivered_at is null)
  ),
  constraint orders_delivered_after_ordered check (
    delivered_at is null or delivered_at >= ordered_at
  ),
  unique (order_id, client_id)  -- cible des clés composites (order_id, client_id)
);
create index if not exists orders_client_id_idx on public.orders (client_id);

-- Lignes de commande (ITM-xxxx).
create table if not exists public.order_items (
  item_id         text primary key check (item_id ~ '^ITM-[0-9]{4}$'),
  order_id        text not null references public.orders (order_id) on delete cascade,
  product_id      text not null references public.products (product_id),
  quantity        integer not null check (quantity > 0),
  unit_price_eur  numeric(10, 2) not null check (unit_price_eur >= 0),
  -- Résumé mis à jour par la fonction de création de retour, dans la même
  -- transaction ; la source de vérité des quantités reste returns (RULE-7).
  return_status   text not null default 'none'
                  check (return_status in ('none', 'partial', 'full')),
  unique (item_id, order_id)    -- cible des clés composites (item_id, order_id)
);
create index if not exists order_items_order_id_idx   on public.order_items (order_id);
create index if not exists order_items_product_id_idx on public.order_items (product_id);

-- -----------------------------------------------------------------------------
-- 2.2 Conversations (accès limité au propriétaire, FR-3)
-- -----------------------------------------------------------------------------

create table if not exists public.conversations (
  id          uuid primary key default gen_random_uuid(),
  -- Propriétaire issu de la session, jamais d'un paramètre libre.
  user_id     uuid not null default auth.uid()
              references auth.users (id) on delete cascade,
  title       text check (title is null or length(title) <= 200),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (id, user_id)
);
create index if not exists conversations_user_id_updated_at_idx
  on public.conversations (user_id, updated_at desc);
comment on table public.conversations is
  'Conservées 30 jours en démonstration puis supprimées (PRD, Données et conformité).';

drop trigger if exists conversations_set_updated_at on public.conversations;
create trigger conversations_set_updated_at
  before update on public.conversations
  for each row execute function public.set_updated_at();

create table if not exists public.messages (
  id               uuid primary key default gen_random_uuid(),
  conversation_id  uuid not null,
  -- Dupliqué pour une RLS simple ; la clé composite interdit de rattacher un
  -- message à la conversation d'un autre utilisateur.
  user_id          uuid not null default auth.uid(),
  role             text not null check (role in ('user', 'assistant', 'tool')),
  content          text not null default '' check (length(content) <= 20000),
  tool_name        text,
  tool_payload     jsonb,
  sources          jsonb,          -- passages cités : titre, version, statut, référence (FR-6)
  correlation_id   uuid,           -- lien avec les traces (RULE-18)
  created_at       timestamptz not null default now(),
  foreign key (conversation_id, user_id)
    references public.conversations (id, user_id) on delete cascade
);
create index if not exists messages_conversation_id_created_at_idx
  on public.messages (conversation_id, created_at);

-- -----------------------------------------------------------------------------
-- 2.3 Documents et passages (RAG, pgvector)
-- -----------------------------------------------------------------------------

create table if not exists public.documents (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique,              -- ex. '03-Retours-v2'
  title            text not null,
  version          text not null,
  -- en_vigueur : règle actuelle ; archive : jamais une règle actuelle (FR-8) ;
  -- test : document piège indexé uniquement pendant TEST-26 (RULE-13).
  status           text not null check (status in ('en_vigueur', 'archive', 'test')),
  applicable_from  date,
  valid_until      date,
  storage_path     text not null unique,              -- chemin dans le bucket privé
  content_sha256   text not null check (content_sha256 ~ '^[0-9a-f]{64}$'),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (title, version),
  check (valid_until is null or applicable_from is null or valid_until >= applicable_from)
);

drop trigger if exists documents_set_updated_at on public.documents;
create trigger documents_set_updated_at
  before update on public.documents
  for each row execute function public.set_updated_at();

-- Dimension 1536 : HYPOTHÈSE en attendant OQ-1 (modèle d'embeddings), par
-- exemple text-embedding-3-small. Si le modèle retenu produit une autre
-- dimension, modifier vector(1536) AVANT la première exécution.
create table if not exists public.document_chunks (
  id           bigint generated always as identity primary key,
  document_id  uuid not null references public.documents (id) on delete cascade,
  chunk_index  integer not null check (chunk_index >= 0),   -- position du passage
  heading      text,                                       -- titre de section du passage
  content      text not null check (length(content) > 0),
  token_count  integer check (token_count is null or token_count > 0),
  embedding    extensions.vector(1536) not null,
  created_at   timestamptz not null default now(),
  unique (document_id, chunk_index)
);
create index if not exists document_chunks_embedding_idx
  on public.document_chunks
  using hnsw (embedding extensions.vector_cosine_ops);

-- -----------------------------------------------------------------------------
-- 2.4 Retours : opérations idempotentes, aperçus, confirmations, retours
-- -----------------------------------------------------------------------------

-- Même utilisateur + même clé + même contenu : même résultat ;
-- même clé + contenu différent : IDEMPOTENCY_CONFLICT (RULE-9).
-- La clé primaire (user_id, idempotency_key) rend le contrôle atomique.
create table if not exists public.operations (
  user_id          uuid not null references auth.users (id) on delete cascade,
  idempotency_key  text not null check (length(idempotency_key) between 8 and 128),
  kind             text not null check (kind in ('return_create', 'ticket_create')),
  request_hash     text not null,          -- empreinte des paramètres de la requête
  status           text not null default 'pending'
                   check (status in ('pending', 'succeeded', 'failed')),
  http_status      integer check (http_status between 100 and 599),
  result           jsonb,                  -- réponse rejouée telle quelle
  correlation_id   uuid,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  primary key (user_id, idempotency_key)
);

drop trigger if exists operations_set_updated_at on public.operations;
create trigger operations_set_updated_at
  before update on public.operations
  for each row execute function public.set_updated_at();

-- Aperçus : liés à l'utilisateur et aux paramètres, valables 10 minutes dans
-- l'horloge métier (RULE-8, RULE-12). Aucun retour créé à ce stade (FR-11).
create table if not exists public.return_previews (
  preview_id      text primary key
                  default 'PREV-' || replace(gen_random_uuid()::text, '-', ''),
  user_id         uuid not null references auth.users (id) on delete cascade,
  client_id       text not null,
  order_id        text not null,
  item_id         text not null,
  quantity        integer not null check (quantity > 0),
  reason          text not null check (length(reason) between 1 and 500),
  item_condition  text not null
                  check (item_condition in ('complete_undamaged', 'incomplete', 'damaged', 'defective')),
  seal_intact     boolean,                -- requis seulement pour la catégorie hygiene
  params_hash     text not null,          -- empreinte des paramètres validés
  eligible        boolean not null,
  reasons         text[] not null default '{}',
  summary         jsonb not null default '{}',
  status          text not null default 'active'
                  check (status in ('active', 'cancelled', 'consumed', 'expired')),
  created_at      timestamptz not null,   -- horloge métier, fournie par le serveur
  expires_at      timestamptz not null,
  check (expires_at > created_at),
  foreign key (user_id, client_id)  references public.client_accounts (user_id, client_id),
  foreign key (order_id, client_id) references public.orders (order_id, client_id),
  foreign key (item_id, order_id)   references public.order_items (item_id, order_id)
);
create index if not exists return_previews_user_id_idx on public.return_previews (user_id);
create index if not exists return_previews_item_id_idx on public.return_previews (item_id);

-- Confirmations : émises uniquement par l'action explicite de l'utilisateur
-- (bouton « Confirmer ce retour »), jamais par le modèle (FR-13).
-- Seule l'empreinte du jeton est stockée ; usage unique (consumed_at).
create table if not exists public.confirmations (
  id           uuid primary key default gen_random_uuid(),
  preview_id   text not null unique
               references public.return_previews (preview_id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  token_hash   text not null unique,
  params_hash  text not null,              -- doit égaler celui de l'aperçu
  created_at   timestamptz not null,       -- horloge métier
  expires_at   timestamptz not null,
  consumed_at  timestamptz,
  check (expires_at > created_at),
  check (consumed_at is null or consumed_at >= created_at)
);
create index if not exists confirmations_user_id_idx on public.confirmations (user_id);

-- Retours (FR-13). Un aperçu et une confirmation ne servent qu'une fois.
-- Le contrôle des quantités déjà retournées (RULE-7) est fait par la fonction
-- atomique de création (migration suivante).
create table if not exists public.returns (
  return_id        text primary key
                   default 'RET-' || lpad(nextval('public.return_number_seq')::text, 6, '0'),
  user_id          uuid not null references auth.users (id) on delete cascade,
  client_id        text not null,
  order_id         text not null,
  item_id          text not null,
  quantity         integer not null check (quantity > 0),
  reason           text not null check (length(reason) between 1 and 500),
  item_condition   text not null
                   check (item_condition in ('complete_undamaged', 'incomplete', 'damaged', 'defective')),
  status           text not null default 'submitted' check (status in ('submitted')),
  preview_id       text not null unique references public.return_previews (preview_id),
  confirmation_id  uuid not null unique references public.confirmations (id),
  idempotency_key  text not null,
  created_at       timestamptz not null default now(),
  foreign key (user_id, client_id)       references public.client_accounts (user_id, client_id),
  foreign key (order_id, client_id)      references public.orders (order_id, client_id),
  foreign key (item_id, order_id)        references public.order_items (item_id, order_id),
  foreign key (user_id, idempotency_key) references public.operations (user_id, idempotency_key)
);
create index if not exists returns_user_id_created_at_idx on public.returns (user_id, created_at desc);
create index if not exists returns_item_id_idx            on public.returns (item_id);

-- -----------------------------------------------------------------------------
-- 2.5 Tickets de relais (FR-16, FR-17, RULE-10)
-- -----------------------------------------------------------------------------

create table if not exists public.tickets (
  ticket_id        text primary key
                   default 'TIC-' || lpad(nextval('public.ticket_number_seq')::text, 6, '0'),
  user_id          uuid not null references auth.users (id) on delete cascade,
  client_id        text not null,
  order_id         text,                   -- facultatif ; s'il existe, il appartient au client
  category         text not null check (category in (
                     'delivery_incident', 'return_exception', 'product_issue',
                     'missing_information', 'technical_issue', 'other')),
  summary          text not null check (length(summary) between 1 and 2000),
  priority         text not null default 'normal' check (priority in ('normal', 'high')),
  status           text not null default 'open' check (status in ('open')),
  idempotency_key  text not null,
  created_at       timestamptz not null default now(),
  foreign key (user_id, client_id)       references public.client_accounts (user_id, client_id),
  -- MATCH SIMPLE : vérifiée seulement quand order_id est renseigné.
  foreign key (order_id, client_id)      references public.orders (order_id, client_id),
  foreign key (user_id, idempotency_key) references public.operations (user_id, idempotency_key)
);
create index if not exists tickets_user_id_created_at_idx on public.tickets (user_id, created_at desc);

-- -----------------------------------------------------------------------------
-- 2.6 Traces techniques (RULE-18) : sans secret ni donnée personnelle inutile
-- -----------------------------------------------------------------------------

create table if not exists public.traces (
  id              bigint generated always as identity primary key,
  correlation_id  uuid not null,
  user_id         uuid references auth.users (id) on delete set null,
  event           text not null check (length(event) between 1 and 100),
  tool_name       text,
  outcome         text check (outcome in ('ok', 'error', 'refused', 'timeout')),
  error_code      text,                    -- ex. ORDER_NOT_FOUND, SERVICE_UNAVAILABLE
  duration_ms     integer check (duration_ms is null or duration_ms >= 0),
  metadata        jsonb not null default '{}',
  created_at      timestamptz not null default now()
);
create index if not exists traces_correlation_id_idx on public.traces (correlation_id);
create index if not exists traces_created_at_idx     on public.traces (created_at);

-- =============================================================================
-- 3. Sécurité par ligne (RLS)
-- =============================================================================

-- Client lié à l'utilisateur connecté. SECURITY DEFINER : lit client_accounts
-- sans dépendre de ses propres politiques (évite toute récursion). Renvoie NULL
-- pour un visiteur non connecté ou un compte non lié : aucune ligne visible.
create or replace function public.current_client_id()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select ca.client_id
  from public.client_accounts as ca
  where ca.user_id = auth.uid()
$$;
revoke all on function public.current_client_id() from public, anon;
grant execute on function public.current_client_id() to authenticated;

-- 3.1 Activation sur toutes les tables (idempotent)
alter table public.clients          enable row level security;
alter table public.client_accounts  enable row level security;
alter table public.products         enable row level security;
alter table public.orders           enable row level security;
alter table public.order_items      enable row level security;
alter table public.conversations    enable row level security;
alter table public.messages         enable row level security;
alter table public.documents        enable row level security;
alter table public.document_chunks  enable row level security;
alter table public.operations       enable row level security;
alter table public.return_previews  enable row level security;
alter table public.confirmations    enable row level security;
alter table public.returns          enable row level security;
alter table public.tickets          enable row level security;
alter table public.traces           enable row level security;

-- 3.2 Politiques. Chaque politique est supprimée puis recréée : relançable.
--     Toutes visent uniquement le rôle authenticated : un visiteur anonyme
--     ne voit rien. « (select auth.uid()) » est évalué une fois par requête.

-- Clients : chacun voit sa propre fiche, rien d'autre.
drop policy if exists clients_select_own on public.clients;
create policy clients_select_own on public.clients
  for select to authenticated
  using (client_id = (select public.current_client_id()));

-- Correspondance compte <-> client : chacun voit sa ligne. Aucune écriture.
drop policy if exists client_accounts_select_own on public.client_accounts;
create policy client_accounts_select_own on public.client_accounts
  for select to authenticated
  using (user_id = (select auth.uid()));

-- Catalogue : commun, lisible par tout client connecté.
drop policy if exists products_select_authenticated on public.products;
create policy products_select_authenticated on public.products
  for select to authenticated
  using (true);

-- Commandes : uniquement celles du client connecté (FR-9, FR-10, RULE-2).
drop policy if exists orders_select_own on public.orders;
create policy orders_select_own on public.orders
  for select to authenticated
  using (client_id = (select public.current_client_id()));

-- Lignes de commande : uniquement celles des commandes du client connecté.
drop policy if exists order_items_select_own on public.order_items;
create policy order_items_select_own on public.order_items
  for select to authenticated
  using (
    exists (
      select 1 from public.orders as o
      where o.order_id = order_items.order_id
        and o.client_id = (select public.current_client_id())
    )
  );

-- Conversations : le propriétaire lit, crée, renomme et supprime les siennes.
drop policy if exists conversations_select_own on public.conversations;
create policy conversations_select_own on public.conversations
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists conversations_insert_own on public.conversations;
create policy conversations_insert_own on public.conversations
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists conversations_update_own on public.conversations;
create policy conversations_update_own on public.conversations
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists conversations_delete_own on public.conversations;
create policy conversations_delete_own on public.conversations
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- Messages : le propriétaire lit et ajoute dans ses conversations ; pas de
-- modification. La clé composite garantit que la conversation est la sienne.
drop policy if exists messages_select_own on public.messages;
create policy messages_select_own on public.messages
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists messages_insert_own on public.messages;
create policy messages_insert_own on public.messages
  for insert to authenticated
  with check (user_id = (select auth.uid()));

-- Documents et passages : corpus commun, lisible par tout client connecté.
-- Il ne contient aucune donnée client (RULE-13). Le filtrage des versions
-- (archive, test) est fait par la fonction de recherche.
drop policy if exists documents_select_authenticated on public.documents;
create policy documents_select_authenticated on public.documents
  for select to authenticated
  using (true);

drop policy if exists document_chunks_select_authenticated on public.document_chunks;
create policy document_chunks_select_authenticated on public.document_chunks
  for select to authenticated
  using (true);

-- Opérations : le propriétaire relit le résultat de ses opérations
-- (reprise après perte réseau, GET /api/operations/{clé}).
drop policy if exists operations_select_own on public.operations;
create policy operations_select_own on public.operations
  for select to authenticated
  using (user_id = (select auth.uid()));

-- Aperçus, retours, tickets : lecture par le propriétaire uniquement.
drop policy if exists return_previews_select_own on public.return_previews;
create policy return_previews_select_own on public.return_previews
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists returns_select_own on public.returns;
create policy returns_select_own on public.returns
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists tickets_select_own on public.tickets;
create policy tickets_select_own on public.tickets
  for select to authenticated
  using (user_id = (select auth.uid()));

-- Confirmations et traces : AUCUNE politique, donc aucun accès client.
-- Les jetons et les traces ne sont manipulés que par les fonctions serveur.

-- =============================================================================
-- 4. Droits (défense en profondeur, en plus de la RLS)
-- =============================================================================
-- Supabase accorde par défaut tous les droits à anon et authenticated sur les
-- tables du schéma public. On les retire, puis on n'accorde que le nécessaire.

revoke all on table
  public.clients, public.client_accounts, public.products, public.orders,
  public.order_items, public.conversations, public.messages, public.documents,
  public.document_chunks, public.operations, public.return_previews,
  public.confirmations, public.returns, public.tickets, public.traces
from anon, authenticated;

revoke all on sequence public.return_number_seq, public.ticket_number_seq
from anon, authenticated;

-- Lecture (filtrée par la RLS).
grant select on table
  public.clients, public.client_accounts, public.products, public.orders,
  public.order_items, public.conversations, public.messages, public.documents,
  public.document_chunks, public.operations, public.return_previews,
  public.returns, public.tickets
to authenticated;

-- Écritures directes autorisées : conversations et messages du propriétaire.
grant insert, update, delete on table public.conversations to authenticated;
grant insert on table public.messages to authenticated;

commit;
