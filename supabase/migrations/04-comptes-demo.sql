-- =============================================================================
-- NOVA ASSIST — Migration 04 : comptes de connexion de démonstration
-- -----------------------------------------------------------------------------
-- Prérequis : migrations 01-Schemas.sql et 02-Donnees.sql exécutées.
--
-- Crée, déjà confirmés, les comptes Supabase Auth de deux clients du kit :
--   - Camille : CLI-001 (client01@example.com)
--   - Lucas   : CLI-002 (client02@example.com)
-- puis les relie à leur client dans public.client_accounts.
-- L'e-mail est lu dans public.clients : il n'est pas recopié ici.
--
-- MOT DE PASSE : remplacez __MOT_DE_PASSE_DEMO__ (une seule occurrence,
-- section 1) dans l'éditeur SQL de Supabase, juste avant d'exécuter, par la
-- valeur de DEMO_PASSWORD (.env.local). N'enregistrez jamais le vrai mot de
-- passe dans ce fichier : il est suivi par Git.
-- Le script refuse de s'exécuter tant que la valeur n'a pas été changée.
--
-- RELANÇABLE sans erreur : un compte qui existe déjà (même e-mail) n'est ni
-- recréé ni modifié, son mot de passe compris ; seul son lien est vérifié.
-- Un client déjà relié à un autre compte garde ce lien.
-- Une seule transaction : tout ou rien.
--
-- Résultat attendu (dernière requête) : les comptes rattachés à leur client,
-- dont CLI-001 et CLI-002 avec leur e-mail et « confirme = true ».
-- =============================================================================

begin;

do $$
declare
  -- 1. Mot de passe des deux comptes (à remplacer avant exécution).
  v_mot_de_passe constant text := '__MOT_DE_PASSE_DEMO__';

  v_client    record;
  v_user_id   uuid;
begin
  -- Garde-fou : le repère est reconstitué par concaténation pour qu'un
  -- « rechercher-remplacer » ne modifie pas aussi ce contrôle.
  if v_mot_de_passe = '__MOT_DE_PASSE' || '_DEMO__' or length(v_mot_de_passe) < 8 then
    raise exception 'Remplacez le repère du mot de passe (section 1) par la valeur de DEMO_PASSWORD, 8 caractères au moins, avant d''exécuter.';
  end if;

  -- 2. Création des comptes manquants, puis liaison.
  for v_client in
    select c.client_id, lower(trim(c.email)) as email
    from public.clients as c
    where c.client_id in ('CLI-001', 'CLI-002')
    order by c.client_id
  loop
    select u.id into v_user_id
    from auth.users as u
    where lower(u.email) = v_client.email;

    if v_user_id is null then
      v_user_id := gen_random_uuid();

      -- Les champs *_token et *_change valent '' et non NULL : Supabase Auth
      -- refuse la connexion d'un compte dont ces champs sont NULL.
      insert into auth.users (
        instance_id, id, aud, role, email, encrypted_password,
        email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
        created_at, updated_at,
        confirmation_token, recovery_token, email_change_token_new,
        email_change_token_current, email_change, phone_change,
        phone_change_token, reauthentication_token
      ) values (
        '00000000-0000-0000-0000-000000000000', v_user_id,
        'authenticated', 'authenticated', v_client.email,
        extensions.crypt(v_mot_de_passe, extensions.gen_salt('bf')),
        now(), '{"provider": "email", "providers": ["email"]}'::jsonb, '{}'::jsonb,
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
          'email', v_client.email,
          'email_verified', true,
          'phone_verified', false
        ),
        null, now(), now()
      );
    end if;

    -- Liaison au client du kit. Le déclencheur de 03-comptes.sql l'a peut-être
    -- déjà faite ; cette ligne rend le script indépendant de la migration 03.
    insert into public.client_accounts (user_id, client_id)
    values (v_user_id, v_client.client_id)
    on conflict do nothing;

    v_user_id := null;
  end loop;
end;
$$;

commit;

-- 3. Vérification : comptes rattachés à leur client ---------------------------
select c.client_id,
       c.display_name,
       u.email,
       u.email_confirmed_at is not null as confirme,
       ca.created_at as relie_le
from public.client_accounts as ca
join public.clients as c on c.client_id = ca.client_id
join auth.users     as u on u.id = ca.user_id
order by c.client_id;
