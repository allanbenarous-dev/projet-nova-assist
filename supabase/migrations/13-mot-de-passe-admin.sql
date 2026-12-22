-- =============================================================================
-- NOVA ASSIST — Migration 13 : mot de passe propre au compte administrateur
-- -----------------------------------------------------------------------------
-- Prérequis : migration 12-administration.sql exécutée.
--
-- Corrige l'audit C1 : la migration 12 a donné à admin@example.com le MÊME
-- mot de passe que le compte de démonstration de Camille (CLI-001). Toute
-- personne qui connaît le mot de passe de démonstration pouvait donc ouvrir
-- l'espace administrateur et voir les retours et tickets de tous les clients.
--
-- Ce script :
--   1. donne au compte administrateur un mot de passe DISTINCT, saisi dans
--      l'éditeur SQL juste avant l'exécution (jamais enregistré dans Git) ;
--   2. refuse un mot de passe de moins de 16 caractères, ou identique à celui
--      d'un compte de démonstration (Camille CLI-001, Lucas CLI-002) ;
--   3. ferme toutes les sessions ouvertes du compte administrateur : une
--      personne connectée avec l'ancien mot de passe ne peut plus rafraîchir
--      sa session. Son jeton d'accès en cours reste valable jusqu'à son
--      expiration (1 heure par défaut dans Supabase).
--
-- MOT DE PASSE : remplacez __MOT_DE_PASSE_ADMIN__ (une seule occurrence,
-- section 1) dans l'éditeur SQL de Supabase, juste avant d'exécuter. Ne le
-- notez NI dans ce fichier, NI dans .env.local : rangez-le dans un
-- gestionnaire de mots de passe. Le script refuse de s'exécuter tant que la
-- valeur n'a pas été changée.
--
-- RELANÇABLE : chaque exécution remplace le mot de passe par la valeur saisie
-- et ferme les sessions de l'administrateur. Une seule transaction.
--
-- Résultat attendu (dernière requête) : une ligne admin@example.com avec
-- sessions_ouvertes = 0 et mot_de_passe_change_le = maintenant.
-- =============================================================================

begin;

do $$
declare
  -- 1. Nouveau mot de passe de l'administrateur (à remplacer avant exécution).
  v_mot_de_passe constant text := '__MOT_DE_PASSE_ADMIN__';

  v_email     constant text := 'admin@example.com';
  v_admin_id  uuid;
begin
  -- Garde-fou : repère reconstitué par concaténation, pour qu'un
  -- « rechercher-remplacer » ne modifie pas aussi ce contrôle.
  if v_mot_de_passe = '__MOT_DE_PASSE' || '_ADMIN__' then
    raise exception 'Remplacez le repère du mot de passe (section 1) avant d''exécuter.';
  end if;
  if length(v_mot_de_passe) < 16 or octet_length(v_mot_de_passe) > 72 then
    raise exception 'Le mot de passe administrateur doit contenir au moins 16 caractères (72 octets au plus, limite de bcrypt).';
  end if;

  select u.id into v_admin_id
  from auth.users as u
  join public.admins as a on a.user_id = u.id
  where lower(u.email) = v_email;

  if v_admin_id is null then
    raise exception '% introuvable ou non administrateur : exécutez 12-administration.sql avant cette migration.', v_email;
  end if;

  -- 2. Jamais le mot de passe d'un compte de démonstration.
  if exists (
    select 1
    from public.client_accounts as ca
    join auth.users as u on u.id = ca.user_id
    where ca.client_id in ('CLI-001', 'CLI-002')
      and u.encrypted_password like '$2%'
      and extensions.crypt(v_mot_de_passe, u.encrypted_password) = u.encrypted_password
  ) then
    raise exception 'Ce mot de passe est celui d''un compte de démonstration : choisissez-en un autre.';
  end if;

  -- 3. Nouveau mot de passe (bcrypt, coût 12).
  update auth.users
  set encrypted_password = extensions.crypt(v_mot_de_passe, extensions.gen_salt('bf', 12)),
      updated_at = now()
  where id = v_admin_id;

  -- 4. Fermeture des sessions ouvertes avec l'ancien mot de passe.
  delete from auth.refresh_tokens where user_id = v_admin_id::text;
  delete from auth.sessions       where user_id = v_admin_id;
end;
$$;

commit;

-- =============================================================================
-- 5. Vérification (n'affiche jamais le mot de passe ni son empreinte)
-- =============================================================================
select u.email,
       u.updated_at                                             as mot_de_passe_change_le,
       (select count(*) from auth.sessions as s where s.user_id = u.id) as sessions_ouvertes
from public.admins as a
join auth.users as u on u.id = a.user_id
order by u.email;
