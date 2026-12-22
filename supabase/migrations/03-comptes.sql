-- =============================================================================
-- NOVA ASSIST — Migration 03 : liaison automatique compte Auth -> client du kit
-- -----------------------------------------------------------------------------
-- Prérequis : migrations 01-Schemas.sql et 02-Donnees.sql exécutées.
--
-- Quand un compte Supabase Auth porte l'e-mail d'un client du kit
-- (public.clients.email), une ligne est ajoutée dans public.client_accounts.
-- La comparaison ignore la casse et les espaces autour de l'e-mail.
--
-- Règles de sécurité :
--   - Liaison seulement si l'e-mail du compte est CONFIRMÉ (email_confirmed_at).
--     Sans ce contrôle, n'importe qui pourrait s'inscrire avec l'e-mail d'un
--     client et voir ses commandes. Un compte créé dans le tableau de bord
--     Supabase avec « Auto Confirm User » est confirmé dès sa création.
--   - Un lien existant n'est jamais modifié ni remplacé : un compte déjà lié
--     reste lié à son client, et un client déjà lié n'est pas relié à un
--     second compte (contraintes de client_accounts, « on conflict do nothing »).
--   - Un e-mail sans client du kit ne crée aucun lien : le compte reste
--     « non lié » et ne voit aucune donnée (RLS).
--   - La fonction n'est appelable que par le déclencheur, pas en RPC.
--   - Aucun mot de passe ni aucune donnée d'authentification n'est lu ou écrit.
--
-- À exécuter dans l'éditeur SQL de Supabase. Script RELANÇABLE, en une seule
-- transaction (tout ou rien). Il relie aussi les comptes déjà existants.
--
-- Résultat attendu (dernière requête) : la liste des liens compte -> client.
-- =============================================================================

begin;

-- 1. Fonction de liaison ------------------------------------------------------
-- SECURITY DEFINER : le déclencheur s'exécute pendant la création du compte
-- par Supabase Auth, qui n'a pas de droit d'écriture sur client_accounts.
create or replace function public.link_account_to_client()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is null or new.email_confirmed_at is null then
    return new;
  end if;

  insert into public.client_accounts (user_id, client_id)
  select new.id, c.client_id
  from public.clients as c
  where lower(trim(c.email)) = lower(trim(new.email))
  on conflict do nothing;

  return new;
end;
$$;

comment on function public.link_account_to_client() is
  'Relie un compte Auth confirmé au client du kit de même e-mail. Ne modifie jamais un lien existant.';

revoke all on function public.link_account_to_client() from public, anon, authenticated;

-- 2. Déclencheurs sur auth.users ----------------------------------------------
-- À la création (compte confirmé d'emblée) et à la confirmation de l'e-mail
-- (inscription classique, confirmée plus tard par le lien reçu).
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

-- 3. Rattrapage des comptes déjà créés ----------------------------------------
insert into public.client_accounts (user_id, client_id)
select u.id, c.client_id
from auth.users as u
join public.clients as c
  on lower(trim(c.email)) = lower(trim(u.email))
where u.email_confirmed_at is not null
on conflict do nothing;

commit;

-- 4. Vérification ---------------------------------------------------------------
select c.client_id, c.email, ca.user_id, ca.created_at
from public.clients as c
left join public.client_accounts as ca on ca.client_id = c.client_id
order by c.client_id;
