-- =============================================================================
-- NOVA ASSIST — Réinitialisation des données de démonstration
-- -----------------------------------------------------------------------------
-- Étape humaine, à lancer dans l'éditeur SQL de Supabase (rôle administrateur),
-- après les migrations 01 à 17. Aucun client ni aucune route ne peut le faire.
--
-- Effet, pour les clients listés dans chaque requête (par défaut Camille CLI-001
-- et Lucas CLI-002) :
--   - supprime leurs retours, aperçus et confirmations de retour ;
--   - supprime leurs tickets et propositions de ticket ;
--   - supprime leurs opérations (clés d'idempotence) ;
--   - supprime leurs conversations et tous leurs messages ;
--   - remet l'état de retour de leurs articles à « none ».
--
-- Conservé : les comptes et mots de passe, les fiches clients, les commandes,
-- les produits, les documents, la liaison Telegram et les traces techniques
-- (elles ne contiennent aucun texte écrit par un client).
--
-- Script RELANÇABLE, en une seule transaction (tout ou rien).
-- Faites une sauvegarde avant (docs/SAUVEGARDE.md) : la suppression est
-- définitive.
--
-- Pour réinitialiser d'autres clients, remplacez partout ('CLI-001', 'CLI-002')
-- par la liste voulue (rechercher-remplacer dans l'éditeur).
-- Ensuite, relancez scripts/regler-horloge.sql pour revenir au 23/10/2026.
-- =============================================================================

begin;

-- Comptes concernés : ('CLI-001', 'CLI-002'), répétés dans chaque requête
-- (l'éditeur SQL de Supabase ne garde pas les tables temporaires).

-- 1. Tickets et propositions de ticket
delete from public.ticket_proposals where user_id in (select ca.user_id from public.client_accounts ca where ca.client_id in ('CLI-001', 'CLI-002'));
delete from public.tickets          where user_id in (select ca.user_id from public.client_accounts ca where ca.client_id in ('CLI-001', 'CLI-002'));

-- 2. Retours, puis leurs confirmations et aperçus
delete from public.returns         where user_id in (select ca.user_id from public.client_accounts ca where ca.client_id in ('CLI-001', 'CLI-002'));
delete from public.confirmations   where user_id in (select ca.user_id from public.client_accounts ca where ca.client_id in ('CLI-001', 'CLI-002'));
delete from public.return_previews where user_id in (select ca.user_id from public.client_accounts ca where ca.client_id in ('CLI-001', 'CLI-002'));

-- 3. Opérations (plus aucun retour ni ticket ne les référence)
delete from public.operations where user_id in (select ca.user_id from public.client_accounts ca where ca.client_id in ('CLI-001', 'CLI-002'));

-- 4. Conversations (leurs messages partent avec elles : on delete cascade)
delete from public.conversations where user_id in (select ca.user_id from public.client_accounts ca where ca.client_id in ('CLI-001', 'CLI-002'));

-- 5. État de retour des articles
update public.order_items as oi
set return_status = 'none'
from public.orders as o
where o.order_id = oi.order_id
  and o.client_id in ('CLI-001', 'CLI-002')
  and oi.return_status <> 'none';

commit;

-- Contrôle : toutes les colonnes doivent valoir 0.
select
  (select count(*) from public.returns r
     join public.client_accounts ca on ca.user_id = r.user_id
    where ca.client_id in ('CLI-001', 'CLI-002'))                       as retours,
  (select count(*) from public.tickets t
     join public.client_accounts ca on ca.user_id = t.user_id
    where ca.client_id in ('CLI-001', 'CLI-002'))                       as tickets,
  (select count(*) from public.conversations c
     join public.client_accounts ca on ca.user_id = c.user_id
    where ca.client_id in ('CLI-001', 'CLI-002'))                       as conversations,
  (select count(*) from public.order_items oi
     join public.orders o on o.order_id = oi.order_id
    where o.client_id in ('CLI-001', 'CLI-002') and oi.return_status <> 'none') as articles_marques;
