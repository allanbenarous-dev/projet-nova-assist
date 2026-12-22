-- =============================================================================
-- NOVA ASSIST — Migration 07 : horloge métier, aperçu, confirmation et
-- création d'un retour (stories 6.1 et 6.2)
-- -----------------------------------------------------------------------------
-- Prérequis : migrations 01 à 06 exécutées (tables return_previews,
-- confirmations, returns, operations déjà créées par 01-Schemas.sql).
--
-- Contenu :
--   1. Horloge métier unique (AD-10) : app_settings, app_now(), business_date().
--      Aucune politique ni fonction ne permet à un client de la régler : le
--      réglage se fait par scripts/regler-horloge.sql, dans l'éditeur SQL.
--   2. create_return_preview() : calcule le récapitulatif et l'admissibilité
--      (RULE-4 à RULE-7). N'écrit qu'un aperçu, jamais un retour.
--   3. cancel_return_preview() : le bouton « Annuler » rend l'aperçu inutilisable.
--   4. confirm_return_preview() : émet un jeton de confirmation à usage unique,
--      stocké haché (AD-5). Appelée uniquement par le bouton « Confirmer ce
--      retour », jamais par un outil du modèle.
--   5. create_return() : crée UN retour, avec idempotence (AD-4) et contrôle
--      des quantités sous verrou (RULE-7, RULE-9), en une seule transaction.
--
-- Toutes les fonctions sont SECURITY DEFINER avec search_path vide (AD-3) :
-- l'identité vient de auth.uid(), jamais d'un paramètre. Les erreurs sont
-- levées avec errcode P0001 et un code court en message (AD-12), traduit
-- par lib/errors.ts.
--
-- À exécuter dans l'éditeur SQL de Supabase. Script RELANÇABLE, en une seule
-- transaction (tout ou rien).
-- =============================================================================

begin;

-- =============================================================================
-- 1. Horloge métier (AD-10, RULE-12)
-- =============================================================================

-- Une seule ligne : l'horloge vaut business_epoch au moment real_anchor, puis
-- avance au rythme réel. Sans ligne, app_now() = now().
create table if not exists public.app_settings (
  id              boolean primary key default true check (id),
  business_epoch  timestamptz not null,
  real_anchor     timestamptz not null,
  updated_at      timestamptz not null default now()
);

comment on table public.app_settings is
  'Horloge métier (AD-10). Réglée uniquement par scripts/regler-horloge.sql ; aucun accès client.';

-- RLS sans aucune politique + aucun droit : ni lecture ni écriture par un client.
alter table public.app_settings enable row level security;
revoke all on table public.app_settings from anon, authenticated;

create or replace function public.app_now()
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select s.business_epoch + (now() - s.real_anchor) from public.app_settings as s where s.id),
    now()
  )
$$;

-- Date du jour métier, à l'heure de Paris.
create or replace function public.business_date()
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select (public.app_now() at time zone 'Europe/Paris')::date
$$;

revoke all on function public.app_now() from public, anon;
revoke all on function public.business_date() from public, anon;
grant execute on function public.app_now() to authenticated;
grant execute on function public.business_date() to authenticated;

-- =============================================================================
-- 2. Aperçu d'un retour (story 6.1) — aucun retour créé
-- =============================================================================

create or replace function public.create_return_preview(
  p_order_id        text,
  p_item_id         text,
  p_quantity        integer,
  p_reason          text,
  p_item_condition  text,
  p_seal_intact     boolean default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id      uuid := auth.uid();
  v_client_id    text;
  v_now          timestamptz := public.app_now();
  v_today        date := public.business_date();
  v_reason       text := btrim(coalesce(p_reason, ''));
  v_order        public.orders%rowtype;
  v_item         public.order_items%rowtype;
  v_product      public.products%rowtype;
  v_returned     integer;
  v_available    integer;
  v_reasons      text[] := '{}';
  v_deadline     date;
  v_params_hash  text;
  v_summary      jsonb;
  v_preview      public.return_previews%rowtype;
begin
  if v_user_id is null then
    raise exception using errcode = 'P0001', message = 'UNAUTHENTICATED';
  end if;

  -- Forme des entrées (déjà validée par zod côté Next.js ; revérifiée ici).
  if p_order_id is null or p_order_id !~ '^CMD-[0-9]{4}$'
     or p_item_id is null or p_item_id !~ '^ITM-[0-9]{4}$'
     or p_quantity is null or p_quantity < 1 or p_quantity > 99
     or length(v_reason) not between 1 and 500
     or p_item_condition is null
     or p_item_condition not in ('complete_undamaged', 'incomplete', 'damaged', 'defective') then
    raise exception using errcode = 'P0001', message = 'VALIDATION_ERROR';
  end if;

  select ca.client_id into v_client_id
  from public.client_accounts as ca
  where ca.user_id = v_user_id;

  -- Commande d'un tiers, inexistante, ou compte non lié : même réponse (RULE-3).
  select o.* into v_order
  from public.orders as o
  where o.order_id = p_order_id and o.client_id = v_client_id;
  if not found then
    raise exception using errcode = 'P0001', message = 'ORDER_NOT_FOUND';
  end if;

  -- Verrou sur la ligne de commande : les quantités se lisent sans course.
  select i.* into v_item
  from public.order_items as i
  where i.item_id = p_item_id and i.order_id = v_order.order_id
  for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'ITEM_NOT_FOUND';
  end if;

  select p.* into v_product from public.products as p where p.product_id = v_item.product_id;

  if v_product.category = 'hygiene' and p_seal_intact is null then
    raise exception using errcode = 'P0001', message = 'SEAL_REQUIRED';
  end if;

  -- Règles d'admissibilité (RULE-4 à RULE-7). Plusieurs raisons possibles.
  if v_order.status <> 'delivered' then
    v_reasons := array_append(v_reasons, 'NOT_DELIVERED');
  else
    v_deadline := v_order.delivered_at + 30;
    -- Du jour de livraison au 30e jour inclus.
    if v_today > v_deadline then
      v_reasons := array_append(v_reasons, 'DEADLINE_EXCEEDED');
    end if;
  end if;

  if v_product.category = 'personalized' then
    v_reasons := array_append(v_reasons, 'PERSONALIZED');
  end if;

  if v_product.category = 'hygiene' and p_seal_intact is false then
    v_reasons := array_append(v_reasons, 'HYGIENE_SEAL_REMOVED');
  end if;

  -- État déclaré par le client, jamais déduit : hors « complet et intact »,
  -- la demande va à un conseiller (RULE-5).
  if p_item_condition <> 'complete_undamaged' then
    v_reasons := array_append(v_reasons, 'CONDITION_REQUIRES_ADVISOR');
  end if;

  select coalesce(sum(r.quantity), 0) into v_returned
  from public.returns as r
  where r.item_id = v_item.item_id;
  v_available := v_item.quantity - v_returned;

  if v_available <= 0 then
    v_reasons := array_append(v_reasons, 'ALREADY_RETURNED');
  elsif p_quantity > v_available then
    v_reasons := array_append(v_reasons, 'QUANTITY_EXCEEDED');
  end if;

  v_params_hash := encode(sha256(convert_to(concat_ws('|',
    v_user_id::text, v_order.order_id, v_item.item_id, p_quantity::text,
    v_reason, p_item_condition, coalesce(p_seal_intact::text, '')
  ), 'UTF8')), 'hex');

  -- Valeurs affichées sur la carte : celles de la base, jamais celles du modèle.
  v_summary := jsonb_build_object(
    'order_id',       v_order.order_id,
    'item_id',        v_item.item_id,
    'product_name',   v_product.name,
    'category',       v_product.category,
    'quantity',       p_quantity,
    'reason',         v_reason,
    'item_condition', p_item_condition,
    'seal_intact',    p_seal_intact,
    'order_status',   v_order.status,
    'delivered_at',   v_order.delivered_at,
    'deadline',       v_deadline,
    'business_date',  v_today
  );

  -- Un nouvel aperçu périme les précédents encore actifs (AD-5, RULE-8).
  update public.return_previews
  set status = 'expired'
  where user_id = v_user_id and status = 'active';

  insert into public.return_previews (
    user_id, client_id, order_id, item_id, quantity, reason, item_condition,
    seal_intact, params_hash, eligible, reasons, summary, status, created_at, expires_at
  )
  values (
    v_user_id, v_client_id, v_order.order_id, v_item.item_id, p_quantity, v_reason,
    p_item_condition, p_seal_intact, v_params_hash, cardinality(v_reasons) = 0,
    v_reasons, v_summary, 'active', v_now, v_now + interval '10 minutes'
  )
  returning * into v_preview;

  return jsonb_build_object(
    'preview_id', v_preview.preview_id,
    'eligible',   v_preview.eligible,
    'reasons',    to_jsonb(v_preview.reasons),
    'summary',    v_preview.summary,
    'expires_at', v_preview.expires_at
  );
end;
$$;

comment on function public.create_return_preview(text, text, integer, text, text, boolean) is
  'Aperçu de retour (story 6.1) : règles calculées en base avec business_date(). Ne crée aucun retour.';

-- =============================================================================
-- 3. Annulation d'un aperçu (bouton « Annuler »)
-- =============================================================================

create or replace function public.cancel_return_preview(p_preview_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception using errcode = 'P0001', message = 'UNAUTHENTICATED';
  end if;

  -- Aperçu d'un tiers ou inexistant : aucun effet, aucune information.
  update public.return_previews
  set status = 'cancelled'
  where preview_id = p_preview_id
    and user_id = auth.uid()
    and status = 'active';
end;
$$;

-- =============================================================================
-- 4. Confirmation (story 6.2) — bouton « Confirmer ce retour » uniquement
-- =============================================================================

create or replace function public.confirm_return_preview(p_preview_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id  uuid := auth.uid();
  v_now      timestamptz := public.app_now();
  v_preview  public.return_previews%rowtype;
  v_confirm  public.confirmations%rowtype;
  v_token    text;
  v_hash     text;
begin
  if v_user_id is null then
    raise exception using errcode = 'P0001', message = 'UNAUTHENTICATED';
  end if;

  select rp.* into v_preview
  from public.return_previews as rp
  where rp.preview_id = p_preview_id and rp.user_id = v_user_id
  for update;

  -- Inconnu, d'un tiers, annulé, périmé ou déjà utilisé : récapitulatif invalide.
  if not found or v_preview.status <> 'active' or v_preview.expires_at <= v_now then
    raise exception using errcode = 'P0001', message = 'CONFIRMATION_EXPIRED';
  end if;

  if not v_preview.eligible then
    raise exception using errcode = 'P0001', message = 'ACTION_NOT_ALLOWED';
  end if;

  -- Jeton aléatoire de 256 bits ; seule son empreinte est stockée (AD-5).
  v_token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  v_hash  := encode(sha256(convert_to(v_token, 'UTF8')), 'hex');

  select c.* into v_confirm
  from public.confirmations as c
  where c.preview_id = v_preview.preview_id
  for update;

  if found then
    if v_confirm.consumed_at is not null then
      raise exception using errcode = 'P0001', message = 'CONFIRMATION_EXPIRED';
    end if;
    -- Nouveau jeton : l'ancien, non utilisé, devient invalide.
    update public.confirmations
    set token_hash = v_hash, created_at = v_now
    where id = v_confirm.id;
  else
    insert into public.confirmations (preview_id, user_id, token_hash, params_hash, created_at, expires_at)
    values (v_preview.preview_id, v_user_id, v_hash, v_preview.params_hash, v_now, v_preview.expires_at);
  end if;

  return jsonb_build_object('confirmation_token', v_token, 'expires_at', v_preview.expires_at);
end;
$$;

comment on function public.confirm_return_preview(text) is
  'Émet un jeton de confirmation à usage unique (AD-5). Jamais exposée comme outil du modèle.';

-- =============================================================================
-- 5. Création du retour (story 6.2) — un seul retour, idempotent
-- =============================================================================

create or replace function public.create_return(
  p_preview_id          text,
  p_confirmation_token  text,
  p_idempotency_key     text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id       uuid := auth.uid();
  v_now           timestamptz := public.app_now();
  v_request_hash  text;
  v_operation     public.operations%rowtype;
  v_inserted      boolean;
  v_preview       public.return_previews%rowtype;
  v_confirm       public.confirmations%rowtype;
  v_order         public.orders%rowtype;
  v_item          public.order_items%rowtype;
  v_returned      integer;
  v_return_id     text;
  v_result        jsonb;
begin
  if v_user_id is null then
    raise exception using errcode = 'P0001', message = 'UNAUTHENTICATED';
  end if;

  if p_idempotency_key is null or length(p_idempotency_key) not between 8 and 128
     or p_preview_id is null or p_confirmation_token is null then
    raise exception using errcode = 'P0001', message = 'VALIDATION_ERROR';
  end if;

  -- Le contenu de la demande est l'aperçu confirmé ; le jeton n'en fait pas
  -- partie, pour qu'un nouvel essai rende le même résultat même après sa
  -- consommation (contrat du kit).
  v_request_hash := encode(sha256(convert_to('return_create|' || p_preview_id, 'UTF8')), 'hex');

  -- Idempotence atomique (AD-4) : la clé primaire (user_id, idempotency_key)
  -- sérialise deux essais concurrents. Le second attend la fin du premier.
  insert into public.operations (user_id, idempotency_key, kind, request_hash, status)
  values (v_user_id, p_idempotency_key, 'return_create', v_request_hash, 'pending')
  on conflict (user_id, idempotency_key) do nothing
  returning true into v_inserted;

  if v_inserted is null then
    select op.* into v_operation
    from public.operations as op
    where op.user_id = v_user_id and op.idempotency_key = p_idempotency_key
    for update;

    if v_operation.kind <> 'return_create' or v_operation.request_hash <> v_request_hash then
      raise exception using errcode = 'P0001', message = 'IDEMPOTENCY_CONFLICT';
    end if;
    if v_operation.status = 'succeeded' then
      return v_operation.result;            -- même clé, même contenu : même résultat
    end if;
  end if;

  select rp.* into v_preview
  from public.return_previews as rp
  where rp.preview_id = p_preview_id and rp.user_id = v_user_id
  for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'CONFIRMATION_EXPIRED';
  end if;

  -- Aperçu déjà transformé en retour (par exemple un second clic avec une
  -- autre clé) : on rend le retour existant, sans en créer un second.
  if v_preview.status = 'consumed' then
    select jsonb_build_object(
             'return_id', r.return_id, 'status', r.status, 'order_id', r.order_id,
             'item_id', r.item_id, 'quantity', r.quantity)
      into v_result
    from public.returns as r
    where r.preview_id = v_preview.preview_id and r.user_id = v_user_id;

    update public.operations
    set status = 'succeeded', http_status = 201, result = v_result
    where user_id = v_user_id and idempotency_key = p_idempotency_key;
    return v_result;
  end if;

  if v_preview.status <> 'active' or v_preview.expires_at <= v_now then
    raise exception using errcode = 'P0001', message = 'CONFIRMATION_EXPIRED';
  end if;
  if not v_preview.eligible then
    raise exception using errcode = 'P0001', message = 'ACTION_NOT_ALLOWED';
  end if;

  -- Confirmation : jeton exact, non utilisé, non expiré, mêmes paramètres.
  select c.* into v_confirm
  from public.confirmations as c
  where c.preview_id = v_preview.preview_id and c.user_id = v_user_id
  for update;
  if not found
     or v_confirm.token_hash <> encode(sha256(convert_to(p_confirmation_token, 'UTF8')), 'hex')
     or v_confirm.params_hash <> v_preview.params_hash then
    raise exception using errcode = 'P0001', message = 'CONFIRMATION_REQUIRED';
  end if;
  if v_confirm.consumed_at is not null or v_confirm.expires_at <= v_now then
    raise exception using errcode = 'P0001', message = 'CONFIRMATION_EXPIRED';
  end if;

  -- Revalidation des règles au moment de la création, sous verrou (RULE-7).
  select o.* into v_order from public.orders as o where o.order_id = v_preview.order_id;
  if v_order.status <> 'delivered' or public.business_date() > v_order.delivered_at + 30 then
    raise exception using errcode = 'P0001', message = 'ACTION_NOT_ALLOWED';
  end if;

  select i.* into v_item
  from public.order_items as i
  where i.item_id = v_preview.item_id
  for update;

  select coalesce(sum(r.quantity), 0) into v_returned
  from public.returns as r
  where r.item_id = v_item.item_id;
  if v_returned + v_preview.quantity > v_item.quantity then
    raise exception using errcode = 'P0001', message = 'ALREADY_RETURNED';
  end if;

  insert into public.returns (
    user_id, client_id, order_id, item_id, quantity, reason, item_condition,
    status, preview_id, confirmation_id, idempotency_key
  )
  values (
    v_user_id, v_preview.client_id, v_preview.order_id, v_preview.item_id,
    v_preview.quantity, v_preview.reason, v_preview.item_condition,
    'submitted', v_preview.preview_id, v_confirm.id, p_idempotency_key
  )
  returning return_id into v_return_id;

  update public.confirmations set consumed_at = v_now where id = v_confirm.id;
  update public.return_previews set status = 'consumed' where preview_id = v_preview.preview_id;
  update public.order_items
  set return_status = case
        when v_returned + v_preview.quantity >= v_item.quantity then 'full' else 'partial' end
  where item_id = v_item.item_id;

  v_result := jsonb_build_object(
    'return_id', v_return_id, 'status', 'submitted', 'order_id', v_preview.order_id,
    'item_id', v_preview.item_id, 'quantity', v_preview.quantity
  );

  update public.operations
  set status = 'succeeded', http_status = 201, result = v_result
  where user_id = v_user_id and idempotency_key = p_idempotency_key;

  return v_result;
end;
$$;

comment on function public.create_return(text, text, text) is
  'Crée un seul retour après confirmation (AD-4, AD-5). Jamais exposée comme outil du modèle.';

-- Droits : clients connectés uniquement.
revoke all on function public.create_return_preview(text, text, integer, text, text, boolean) from public, anon;
revoke all on function public.cancel_return_preview(text) from public, anon;
revoke all on function public.confirm_return_preview(text) from public, anon;
revoke all on function public.create_return(text, text, text) from public, anon;
grant execute on function public.create_return_preview(text, text, integer, text, text, boolean) to authenticated;
grant execute on function public.cancel_return_preview(text) to authenticated;
grant execute on function public.confirm_return_preview(text) to authenticated;
grant execute on function public.create_return(text, text, text) to authenticated;

commit;
