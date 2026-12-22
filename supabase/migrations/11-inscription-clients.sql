-- =============================================================================
-- NOVA ASSIST — Migration 11 : inscription client, fiche CLI-xxx créée par la base
-- -----------------------------------------------------------------------------
-- Prérequis : migrations 01 à 10 exécutées (03-comptes.sql en particulier).
--
-- Remplace la fonction de liaison de 03-comptes.sql. Quand l'e-mail d'un compte
-- Supabase Auth devient CONFIRMÉ (email_confirmed_at renseigné) :
--   - si une fiche client porte déjà cet e-mail (clients du kit), le compte
--     lui est relié, comme avant ;
--   - sinon, la base crée une nouvelle fiche CLI-xxx (numéro suivant, tiré
--     d'une séquence) avec le prénom et le nom saisis à l'inscription, puis
--     relie le compte à cette fiche.
--
-- Règles de sécurité :
--   - Rien n'est créé ni relié tant que l'e-mail n'est pas confirmé : avant la
--     confirmation, le compte n'a aucune fiche et la RLS ne lui montre rien.
--   - Le prénom et le nom viennent des métadonnées du compte (first_name,
--     last_name), modifiables par leur propriétaire : ils sont nettoyés et
--     bornés ici, et ne servent qu'au nom affiché de SA fiche.
--   - Un compte déjà relié n'est jamais relié à nouveau ni modifié ; un client
--     déjà relié à un autre compte garde ce lien (« on conflict do nothing »).
--   - Ni la fonction ni la séquence ne sont accessibles aux clients (anon,
--     authenticated) : seul le déclencheur les utilise.
--
-- Changement de schéma : le format des identifiants passe de CLI-001…CLI-999
-- à CLI-001…CLI-999 puis CLI-1000, CLI-1001… (trois chiffres AU MOINS), pour
-- qu'une confirmation ne puisse pas échouer au-delà de 999 clients.
--
-- PRÉREQUIS SUPABASE (tableau de bord, hors SQL) :
--   Authentication > Sign In / Providers > Email : « Confirm email » ACTIVÉ.
--   Sinon Supabase confirme les comptes dès leur création, sans e-mail.
--
-- À exécuter dans l'éditeur SQL de Supabase. Script RELANÇABLE, en une seule
-- transaction (tout ou rien).
--
-- Résultat attendu (dernière requête) : les fiches clients et leur compte
-- relié ; les comptes confirmés créés par l'inscription apparaissent en CLI-011
-- et suivants.
-- =============================================================================

begin;

-- 1. Format des identifiants clients : 3 chiffres au moins ------------------
alter table public.clients drop constraint if exists clients_client_id_check;
alter table public.clients
  add constraint clients_client_id_check check (client_id ~ '^CLI-[0-9]{3,}$');

comment on table public.clients is
  'Clients : fiches du kit (CLI-001 à CLI-010) et fiches créées par la base à la confirmation de l''e-mail d''une inscription.';

-- 2. Séquence des numéros clients ---------------------------------------------
create sequence if not exists public.client_number_seq;
revoke all on sequence public.client_number_seq from public, anon, authenticated;

-- Place la séquence après le plus grand numéro existant (jamais en arrière).
do $$
declare
  v_max      bigint;
  v_courant  bigint;
begin
  select coalesce(max(substring(client_id from 5)::bigint), 0)
    into v_max
  from public.clients;

  select case when is_called then last_value else last_value - 1 end
    into v_courant
  from public.client_number_seq;

  if v_max > v_courant then
    perform setval('public.client_number_seq', v_max, true);
  end if;
end;
$$;

-- 3. Fonction de liaison / création de fiche ---------------------------------
-- SECURITY DEFINER : le déclencheur s'exécute pendant l'écriture de Supabase
-- Auth, qui n'a aucun droit sur clients ni client_accounts.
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
  'À la confirmation de l''e-mail : relie le compte à la fiche client de même e-mail, ou crée une fiche CLI-xxx. Ne modifie jamais un lien existant.';

revoke all on function public.link_account_to_client() from public, anon, authenticated;

-- 4. Déclencheurs (identiques à 03-comptes.sql, redéclarés pour l'autonomie) --
drop trigger if exists link_account_to_client_on_insert on auth.users;
create trigger link_account_to_client_on_insert
  after insert on auth.users
  for each row execute function public.link_account_to_client();

drop trigger if exists link_account_to_client_on_confirm on auth.users;
create trigger link_account_to_client_on_confirm
  after update of email, email_confirmed_at on auth.users
  for each row
  when (new.email_confirmed_at is not null
        and (old.email_confirmed_at is null or old.email is distinct from new.email))
  execute function public.link_account_to_client();

commit;

-- 5. Vérification ---------------------------------------------------------------
select c.client_id,
       c.display_name,
       c.email,
       u.email_confirmed_at is not null as confirme,
       ca.created_at as relie_le
from public.clients as c
left join public.client_accounts as ca on ca.client_id = c.client_id
left join auth.users as u on u.id = ca.user_id
order by length(c.client_id), c.client_id;
