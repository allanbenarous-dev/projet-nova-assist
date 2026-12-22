-- =============================================================================
-- NOVA ASSIST — Migration 12 : espace administrateur
-- -----------------------------------------------------------------------------
-- ⚠ À FAIRE SUIVRE IMMÉDIATEMENT DE 13-mot-de-passe-admin.sql : la section 7
--   ci-dessous donne à l'administrateur le mot de passe de démonstration de
--   Camille (audit C1). La migration 13 lui en donne un distinct.
-- -----------------------------------------------------------------------------
-- Prérequis : migrations 01 à 11 exécutées, dont 04-comptes-demo.sql (le
-- compte de Camille, CLI-001, doit exister : son mot de passe est recopié).
--
-- Contenu :
--   1. Table admins : le rôle administrateur, enregistré en base. Aucune
--      politique RLS, aucun droit : aucun client ne peut la lire ni l'écrire.
--   2. is_admin() : vrai seulement si auth.uid() figure dans admins. Le rôle
--      ne vient JAMAIS du jeton ni des métadonnées du compte (modifiables par
--      leur propriétaire).
--   3. Nouveaux statuts :
--        retours : submitted (Soumis), accepted (Accepté), refused (Refusé),
--                  refunded (Remboursé)
--        tickets : open (Ouvert), in_progress (En cours), closed (Clos)
--      et traçabilité du dernier changement (status_updated_at / _by).
--   4. admin_list_returns(), admin_list_tickets() : TOUS les retours et
--      tickets, pour un administrateur. Tout autre appelant reçoit
--      ADMIN_REQUIRED et aucune ligne.
--   5. admin_set_return_status(), admin_set_ticket_status() : changement de
--      statut, mêmes contrôles.
--   6. link_account_to_client() (migration 11) : un compte administrateur ne
--      reçoit jamais de fiche client.
--   7. Compte admin@example.com, confirmé, inscrit dans admins. Son mot de
--      passe est l'EMPREINTE bcrypt du compte de Camille, recopiée en base :
--      le mot de passe n'apparaît ni dans ce fichier ni dans l'éditeur SQL.
--
-- Règles de sécurité :
--   - Les clients gardent leurs politiques RLS « propriétaire » : rien
--     n'élargit ce qu'ils voient. L'accès admin passe uniquement par les
--     fonctions de la section 4 et 5, qui vérifient is_admin() en base.
--   - Le script ne promeut JAMAIS un compte qu'il n'a pas créé : si
--     admin@example.com existe déjà sans être administrateur (par exemple
--     inscrit par quelqu'un via /inscription, avec son propre mot de passe),
--     il s'arrête avec une erreur au lieu de lui donner le rôle.
--   - Relancé, il ne modifie ni le compte admin ni son mot de passe.
--
-- À exécuter dans l'éditeur SQL de Supabase. Script RELANÇABLE, en une seule
-- transaction (tout ou rien).
--
-- Résultat attendu (dernière requête) : une ligne admin@example.com avec
-- confirme = true, fiche_client = null, meme_mot_de_passe_que_camille = true.
-- =============================================================================

begin;

-- =============================================================================
-- 1. Rôle administrateur
-- =============================================================================

create table if not exists public.admins (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);

comment on table public.admins is
  'Comptes administrateurs. Écrite uniquement par migration ; aucune lecture ni écriture client.';

-- RLS sans aucune politique + aucun droit : invisible pour anon et authenticated.
alter table public.admins enable row level security;
revoke all on table public.admins from public, anon, authenticated;

-- =============================================================================
-- 2. is_admin()
-- =============================================================================

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admins as a where a.user_id = auth.uid()
  )
$$;

comment on function public.is_admin() is
  'Vrai si l''utilisateur connecté (auth.uid()) est dans public.admins. Seule source du rôle admin.';

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- =============================================================================
-- 3. Statuts des retours et des tickets
-- =============================================================================

alter table public.returns drop constraint if exists returns_status_check;
alter table public.returns add constraint returns_status_check
  check (status in ('submitted', 'accepted', 'refused', 'refunded'));

alter table public.tickets drop constraint if exists tickets_status_check;
alter table public.tickets add constraint tickets_status_check
  check (status in ('open', 'in_progress', 'closed'));

alter table public.returns
  add column if not exists status_updated_at  timestamptz,
  add column if not exists status_updated_by  uuid references auth.users (id) on delete set null;

alter table public.tickets
  add column if not exists status_updated_at  timestamptz,
  add column if not exists status_updated_by  uuid references auth.users (id) on delete set null;

comment on column public.returns.status_updated_by is
  'Administrateur auteur du dernier changement de statut (admin_set_return_status).';
comment on column public.tickets.status_updated_by is
  'Administrateur auteur du dernier changement de statut (admin_set_ticket_status).';

-- =============================================================================
-- 4. Lecture de tous les retours et tickets (administrateurs uniquement)
-- =============================================================================

create or replace function public.admin_list_returns()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception using errcode = 'P0001', message = 'ADMIN_REQUIRED';
  end if;

  return (
    select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc, x.return_id desc), '[]'::jsonb)
    from (
      select r.return_id, r.client_id, c.display_name as client_name,
             r.order_id, r.item_id, p.name as product_name, r.quantity,
             r.reason, r.item_condition, r.status, r.created_at, r.status_updated_at
      from public.returns as r
      left join public.clients     as c on c.client_id = r.client_id
      left join public.order_items as i on i.item_id = r.item_id
      left join public.products    as p on p.product_id = i.product_id
    ) as x
  );
end;
$$;

create or replace function public.admin_list_tickets()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception using errcode = 'P0001', message = 'ADMIN_REQUIRED';
  end if;

  return (
    select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc, x.ticket_id desc), '[]'::jsonb)
    from (
      select t.ticket_id, t.client_id, c.display_name as client_name,
             t.order_id, t.category, t.summary, t.priority, t.status,
             t.created_at, t.status_updated_at
      from public.tickets as t
      left join public.clients as c on c.client_id = t.client_id
    ) as x
  );
end;
$$;

-- =============================================================================
-- 5. Changement de statut (administrateurs uniquement)
-- =============================================================================

create or replace function public.admin_set_return_status(p_return_id text, p_status text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if not public.is_admin() then
    raise exception using errcode = 'P0001', message = 'ADMIN_REQUIRED';
  end if;

  if p_return_id is null or p_return_id !~ '^RET-[0-9]{6,}$'
     or p_status is null or p_status not in ('submitted', 'accepted', 'refused', 'refunded') then
    raise exception using errcode = 'P0001', message = 'VALIDATION_ERROR';
  end if;

  update public.returns
  set status = p_status, status_updated_at = now(), status_updated_by = auth.uid()
  where return_id = p_return_id
  returning jsonb_build_object('return_id', return_id, 'status', status, 'status_updated_at', status_updated_at)
  into v_result;

  if v_result is null then
    raise exception using errcode = 'P0001', message = 'RETURN_NOT_FOUND';
  end if;

  return v_result;
end;
$$;

create or replace function public.admin_set_ticket_status(p_ticket_id text, p_status text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if not public.is_admin() then
    raise exception using errcode = 'P0001', message = 'ADMIN_REQUIRED';
  end if;

  if p_ticket_id is null or p_ticket_id !~ '^TIC-[0-9]{6,}$'
     or p_status is null or p_status not in ('open', 'in_progress', 'closed') then
    raise exception using errcode = 'P0001', message = 'VALIDATION_ERROR';
  end if;

  update public.tickets
  set status = p_status, status_updated_at = now(), status_updated_by = auth.uid()
  where ticket_id = p_ticket_id
  returning jsonb_build_object('ticket_id', ticket_id, 'status', status, 'status_updated_at', status_updated_at)
  into v_result;

  if v_result is null then
    raise exception using errcode = 'P0001', message = 'TICKET_NOT_FOUND';
  end if;

  return v_result;
end;
$$;

comment on function public.admin_list_returns() is 'Tous les retours. ADMIN_REQUIRED si l''appelant n''est pas dans admins.';
comment on function public.admin_list_tickets() is 'Tous les tickets. ADMIN_REQUIRED si l''appelant n''est pas dans admins.';
comment on function public.admin_set_return_status(text, text) is 'Change le statut d''un retour. Administrateurs uniquement.';
comment on function public.admin_set_ticket_status(text, text) is 'Change le statut d''un ticket. Administrateurs uniquement.';

-- Exécutables par un compte connecté : le contrôle du rôle est DANS la fonction.
revoke all on function public.admin_list_returns()                from public, anon;
revoke all on function public.admin_list_tickets()                from public, anon;
revoke all on function public.admin_set_return_status(text, text) from public, anon;
revoke all on function public.admin_set_ticket_status(text, text) from public, anon;
grant execute on function public.admin_list_returns()                to authenticated;
grant execute on function public.admin_list_tickets()                to authenticated;
grant execute on function public.admin_set_return_status(text, text) to authenticated;
grant execute on function public.admin_set_ticket_status(text, text) to authenticated;

-- =============================================================================
-- 6. Liaison des comptes (migration 11) : jamais de fiche client pour un admin
-- =============================================================================
-- Identique à 11-inscription-clients.sql, avec le contrôle « administrateur »
-- ajouté. Les déclencheurs de la migration 11 restent en place.

create or replace function public.link_account_to_client()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email       text;
  v_client_id   text;
  v_prenom      text;
  v_nom         text;
  v_nom_affiche text;
  v_numero      bigint;
begin
  if new.email is null or new.email_confirmed_at is null then
    return new;
  end if;

  -- Compte déjà relié : on n'y touche jamais.
  if exists (select 1 from public.client_accounts as ca where ca.user_id = new.id) then
    return new;
  end if;

  -- Compte administrateur : jamais de fiche client.
  if exists (select 1 from public.admins as a where a.user_id = new.id) then
    return new;
  end if;

  v_email := lower(trim(new.email));

  -- Fiche existante de même e-mail (clients du kit).
  select c.client_id
    into v_client_id
  from public.clients as c
  where lower(trim(c.email)) = v_email;

  if v_client_id is null then
    -- Prénom et nom saisis à l'inscription : espaces réduits, 100 caractères max.
    v_prenom := left(nullif(regexp_replace(trim(coalesce(new.raw_user_meta_data ->> 'first_name', '')), '\s+', ' ', 'g'), ''), 100);
    v_nom    := left(nullif(regexp_replace(trim(coalesce(new.raw_user_meta_data ->> 'last_name',  '')), '\s+', ' ', 'g'), ''), 100);

    v_nom_affiche := nullif(concat_ws(' ', v_prenom, v_nom), '');
    if v_nom_affiche is null then
      v_nom_affiche := left(split_part(v_email, '@', 1), 200);
    end if;

    -- Numéro suivant ; un numéro déjà pris (fiche ajoutée à la main) est sauté.
    loop
      v_numero    := nextval('public.client_number_seq');
      v_client_id := 'CLI-' || case when v_numero < 1000 then lpad(v_numero::text, 3, '0')
                                    else v_numero::text end;

      insert into public.clients (client_id, display_name, email)
      values (v_client_id, v_nom_affiche, v_email)
      on conflict (client_id) do nothing;

      exit when found;
    end loop;
  end if;

  insert into public.client_accounts (user_id, client_id)
  values (new.id, v_client_id)
  on conflict do nothing;

  return new;
end;
$$;

comment on function public.link_account_to_client() is
  'À la confirmation de l''e-mail : relie le compte à la fiche client de même e-mail, ou crée une fiche CLI-xxx. Jamais pour un administrateur. Ne modifie jamais un lien existant.';

revoke all on function public.link_account_to_client() from public, anon, authenticated;

-- =============================================================================
-- 7. Compte admin@example.com (mot de passe recopié depuis celui de Camille)
-- =============================================================================

do $$
declare
  v_email           constant text := 'admin@example.com';
  v_hash_camille    text;
  v_user_id         uuid;
begin
  -- Empreinte bcrypt du compte de Camille (CLI-001), lue en base. Le mot de
  -- passe lui-même n'est jamais connu ni écrit par ce script.
  select u.encrypted_password
    into v_hash_camille
  from public.client_accounts as ca
  join auth.users as u on u.id = ca.user_id
  where ca.client_id = 'CLI-001';

  if v_hash_camille is null or v_hash_camille = '' then
    raise exception 'Compte de Camille (CLI-001) introuvable ou sans mot de passe : exécutez 04-comptes-demo.sql avant cette migration.';
  end if;

  select u.id into v_user_id
  from auth.users as u
  where lower(u.email) = v_email;

  if v_user_id is not null then
    -- Déjà administrateur (script relancé) : rien à faire, mot de passe compris.
    if exists (select 1 from public.admins as a where a.user_id = v_user_id) then
      return;
    end if;
    -- Compte créé par quelqu'un d'autre : on ne lui donne jamais le rôle.
    raise exception '% existe déjà sans être administrateur (compte inscrit par un tiers ?). Supprimez-le dans Authentication > Users, puis relancez.', v_email;
  end if;

  v_user_id := gen_random_uuid();

  -- Créé NON confirmé : le déclencheur de la migration 11 ne fait rien tant
  -- que l'e-mail n'est pas confirmé, donc aucune fiche client n'est créée.
  -- Les champs *_token et *_change valent '' et non NULL (exigence de
  -- Supabase Auth pour la connexion), comme dans 04-comptes-demo.sql.
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new,
    email_change_token_current, email_change, phone_change,
    phone_change_token, reauthentication_token
  ) values (
    '00000000-0000-0000-0000-000000000000', v_user_id,
    'authenticated', 'authenticated', v_email,
    v_hash_camille,
    null, '{"provider": "email", "providers": ["email"]}'::jsonb, '{}'::jsonb,
    now(), now(),
    '', '', '', '', '', '', '', ''
  );

  -- Identité « email » : nécessaire à la connexion par mot de passe.
  insert into auth.identities (
    id, user_id, provider_id, provider, identity_data,
    last_sign_in_at, created_at, updated_at
  ) values (
    gen_random_uuid(), v_user_id, v_user_id::text, 'email',
    jsonb_build_object(
      'sub', v_user_id::text,
      'email', v_email,
      'email_verified', true,
      'phone_verified', false
    ),
    null, now(), now()
  );

  -- Rôle administrateur, PUIS confirmation : le déclencheur voit l'admin et
  -- n'associe aucune fiche client.
  insert into public.admins (user_id) values (v_user_id);

  update auth.users
  set email_confirmed_at = now(), updated_at = now()
  where id = v_user_id;
end;
$$;

commit;

-- =============================================================================
-- 8. Vérification
-- =============================================================================
-- Ne montre qu'une comparaison vrai/faux, jamais l'empreinte ni le mot de passe.
select u.email,
       u.email_confirmed_at is not null                    as confirme,
       ca.client_id                                        as fiche_client,
       u.encrypted_password = (
         select cu.encrypted_password
         from public.client_accounts as cca
         join auth.users as cu on cu.id = cca.user_id
         where cca.client_id = 'CLI-001'
       )                                                   as meme_mot_de_passe_que_camille,
       a.created_at                                        as admin_depuis
from public.admins as a
join auth.users as u on u.id = a.user_id
left join public.client_accounts as ca on ca.user_id = u.id
order by u.email;
