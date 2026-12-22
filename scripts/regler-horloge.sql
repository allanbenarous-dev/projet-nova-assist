-- =============================================================================
-- NOVA ASSIST — Réglage de l'horloge métier (AD-10, RULE-12)
-- -----------------------------------------------------------------------------
-- Étape humaine, à lancer dans l'éditeur SQL de Supabase (rôle administrateur)
-- APRÈS la migration 07-retours.sql. Aucun client ni aucune route ne peut le
-- faire : app_settings n'a aucune politique et aucun droit pour les clients.
--
-- Effet : à l'instant de l'exécution, l'horloge métier vaut le 23/10/2026 à
-- midi, heure de Paris (date de référence du kit), puis avance au rythme réel.
-- Relancez ce script avant chaque séance de test : douze heures plus tard, la
-- date métier passe au 24/10 et CMD-0011 sort du délai.
--
-- Repères au 23/10/2026 (Léa, CLI-001) :
--   CMD-0001 livrée le 15/10 → admissible (jusqu'au 14/11 inclus)
--   CMD-0011 livrée le 23/09 → admissible, dernier jour
--   CMD-0021 livrée le 22/09 → hors délai
-- Pour une autre date, changer uniquement la valeur '2026-10-23 12:00:00'.
-- =============================================================================

-- L'heure est donnée en heure de Paris : PostgreSQL applique lui-même le bon
-- décalage (+02:00 en octobre, +01:00 après le passage à l'heure d'hiver).
insert into public.app_settings (id, business_epoch, real_anchor, updated_at)
values (true, timestamp '2026-10-23 12:00:00' at time zone 'Europe/Paris', now(), now())
on conflict (id) do update
set business_epoch = excluded.business_epoch,
    real_anchor    = excluded.real_anchor,
    updated_at     = excluded.updated_at;

-- Contrôle : doit afficher 2026-10-23 et une heure proche de 12:00 (Paris).
select public.business_date() as date_metier,
       public.app_now() at time zone 'Europe/Paris' as heure_metier_paris;
