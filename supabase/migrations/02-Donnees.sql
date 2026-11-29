-- =============================================================================
-- NOVA ASSIST — Migration 02 : données fictives du kit
-- -----------------------------------------------------------------------------
-- Source : kit/Donnees/clients.csv, products.csv, orders.csv, order_items.csv
--          (format CSV retenu ; dataset.json contient les mêmes données et
--          n'est PAS importé, pour éviter les doublons).
-- Prérequis : migration 01-Schemas.sql exécutée.
--
-- À exécuter dans l'éditeur SQL de Supabase. Le script est RELANÇABLE sans
-- doublon : chaque ligne est insérée par sa clé (CLI-, PRD-, CMD-, ITM-) ;
-- si elle existe déjà, elle est remise aux valeurs du kit (on conflict ...
-- do update). Ordre imposé par les clés étrangères : clients, produits,
-- commandes, lignes de commande. Une seule transaction : tout ou rien.
--
-- return_status n'est PAS réécrit sur une ligne existante : il reflète les
-- retours créés pendant les tests. La remise à zéro des retours relève du
-- script de réinitialisation, pas de cet import.
--
-- Hors de ce script : comptes Supabase Auth et table client_accounts (UUID
-- réels, créés par l'administration), documents et passages (indexation).
--
-- Résultat attendu (dernière requête) : clients 10, products 20, orders 30,
-- order_items 30.
-- =============================================================================

begin;

-- 1. Clients (10)
insert into public.clients (client_id, display_name, email) values
  ('CLI-001', 'Client Démo 01', 'client01@example.com'),
  ('CLI-002', 'Client Démo 02', 'client02@example.com'),
  ('CLI-003', 'Client Démo 03', 'client03@example.com'),
  ('CLI-004', 'Client Démo 04', 'client04@example.com'),
  ('CLI-005', 'Client Démo 05', 'client05@example.com'),
  ('CLI-006', 'Client Démo 06', 'client06@example.com'),
  ('CLI-007', 'Client Démo 07', 'client07@example.com'),
  ('CLI-008', 'Client Démo 08', 'client08@example.com'),
  ('CLI-009', 'Client Démo 09', 'client09@example.com'),
  ('CLI-010', 'Client Démo 10', 'client10@example.com')
on conflict (client_id) do update set
  display_name = excluded.display_name,
  email = excluded.email;

-- 2. Produits (20)
insert into public.products (product_id, name, price_eur, category, description) values
  ('PRD-001', 'Clavier compact', 15.5, 'standard', 'Clavier compact, référence de démonstration. Aucune compatibilité particulière garantie au-delà des informations du catalogue.'),
  ('PRD-002', 'Souris sans fil', 19.0, 'standard', 'Souris sans fil, référence de démonstration. Aucune compatibilité particulière garantie au-delà des informations du catalogue.'),
  ('PRD-003', 'Support ordinateur', 22.5, 'standard', 'Support ordinateur, référence de démonstration. Aucune compatibilité particulière garantie au-delà des informations du catalogue.'),
  ('PRD-004', 'Hub USB-C', 26.0, 'standard', 'Hub USB-C, référence de démonstration. Aucune compatibilité particulière garantie au-delà des informations du catalogue.'),
  ('PRD-005', 'Tapis de souris', 29.5, 'standard', 'Tapis de souris, référence de démonstration. Aucune compatibilité particulière garantie au-delà des informations du catalogue.'),
  ('PRD-006', 'Lampe de bureau', 33.0, 'standard', 'Lampe de bureau, référence de démonstration. Aucune compatibilité particulière garantie au-delà des informations du catalogue.'),
  ('PRD-007', 'Webcam', 36.5, 'standard', 'Webcam, référence de démonstration. Aucune compatibilité particulière garantie au-delà des informations du catalogue.'),
  ('PRD-008', 'Casque audio', 40.0, 'standard', 'Casque audio, référence de démonstration. Aucune compatibilité particulière garantie au-delà des informations du catalogue.'),
  ('PRD-009', 'Pochette ordinateur', 43.5, 'standard', 'Pochette ordinateur, référence de démonstration. Aucune compatibilité particulière garantie au-delà des informations du catalogue.'),
  ('PRD-010', 'Chargeur USB-C', 47.0, 'standard', 'Chargeur USB-C, référence de démonstration. Aucune compatibilité particulière garantie au-delà des informations du catalogue.'),
  ('PRD-011', 'Gourde', 50.5, 'standard', 'Gourde, référence de démonstration. Aucune compatibilité particulière garantie au-delà des informations du catalogue.'),
  ('PRD-012', 'Sac à dos', 54.0, 'standard', 'Sac à dos, référence de démonstration. Aucune compatibilité particulière garantie au-delà des informations du catalogue.'),
  ('PRD-013', 'Carnet personnalisé', 57.5, 'personalized', 'Carnet personnalisé, référence de démonstration. Aucune compatibilité particulière garantie au-delà des informations du catalogue.'),
  ('PRD-014', 'Stylo personnalisé', 61.0, 'personalized', 'Stylo personnalisé, référence de démonstration. Aucune compatibilité particulière garantie au-delà des informations du catalogue.'),
  ('PRD-015', 'Écouteurs hygiène', 64.5, 'hygiene', 'Écouteurs hygiène, référence de démonstration. Aucune compatibilité particulière garantie au-delà des informations du catalogue.'),
  ('PRD-016', 'Embouts hygiène', 68.0, 'hygiene', 'Embouts hygiène, référence de démonstration. Aucune compatibilité particulière garantie au-delà des informations du catalogue.'),
  ('PRD-017', 'Organisateur câbles', 71.5, 'standard', 'Organisateur câbles, référence de démonstration. Aucune compatibilité particulière garantie au-delà des informations du catalogue.'),
  ('PRD-018', 'Support téléphone', 75.0, 'standard', 'Support téléphone, référence de démonstration. Aucune compatibilité particulière garantie au-delà des informations du catalogue.'),
  ('PRD-019', 'Adaptateur HDMI', 78.5, 'standard', 'Adaptateur HDMI, référence de démonstration. Aucune compatibilité particulière garantie au-delà des informations du catalogue.'),
  ('PRD-020', 'Batterie externe', 82.0, 'standard', 'Batterie externe, référence de démonstration. Aucune compatibilité particulière garantie au-delà des informations du catalogue.')
on conflict (product_id) do update set
  name = excluded.name,
  price_eur = excluded.price_eur,
  category = excluded.category,
  description = excluded.description;

-- 3. Commandes (30) — date de livraison vide dans le CSV => null
insert into public.orders (order_id, client_id, ordered_at, status, delivered_at, shipping_eur, currency) values
  ('CMD-0001', 'CLI-001', date '2026-09-01', 'delivered', date '2026-10-15', 4.9, 'EUR'),
  ('CMD-0002', 'CLI-002', date '2026-09-01', 'delivered', date '2026-10-15', 4.9, 'EUR'),
  ('CMD-0003', 'CLI-003', date '2026-09-01', 'delivered', date '2026-10-15', 4.9, 'EUR'),
  ('CMD-0004', 'CLI-004', date '2026-09-01', 'delivered', date '2026-10-15', 4.9, 'EUR'),
  ('CMD-0005', 'CLI-005', date '2026-09-01', 'delivered', date '2026-10-15', 4.9, 'EUR'),
  ('CMD-0006', 'CLI-006', date '2026-09-01', 'delivered', date '2026-10-15', 4.9, 'EUR'),
  ('CMD-0007', 'CLI-007', date '2026-09-01', 'shipped', null, 4.9, 'EUR'),
  ('CMD-0008', 'CLI-008', date '2026-09-01', 'preparation', null, 4.9, 'EUR'),
  ('CMD-0009', 'CLI-009', date '2026-09-01', 'cancelled', null, 4.9, 'EUR'),
  ('CMD-0010', 'CLI-010', date '2026-09-01', 'delivered', date '2026-10-15', 4.9, 'EUR'),
  ('CMD-0011', 'CLI-001', date '2026-09-01', 'delivered', date '2026-09-23', 4.9, 'EUR'),
  ('CMD-0012', 'CLI-002', date '2026-09-01', 'delivered', date '2026-09-23', 4.9, 'EUR'),
  ('CMD-0013', 'CLI-003', date '2026-09-01', 'delivered', date '2026-09-23', 4.9, 'EUR'),
  ('CMD-0014', 'CLI-004', date '2026-09-01', 'delivered', date '2026-09-23', 4.9, 'EUR'),
  ('CMD-0015', 'CLI-005', date '2026-09-01', 'delivered', date '2026-09-23', 4.9, 'EUR'),
  ('CMD-0016', 'CLI-006', date '2026-09-01', 'delivered', date '2026-09-23', 4.9, 'EUR'),
  ('CMD-0017', 'CLI-007', date '2026-09-01', 'shipped', null, 4.9, 'EUR'),
  ('CMD-0018', 'CLI-008', date '2026-09-01', 'preparation', null, 4.9, 'EUR'),
  ('CMD-0019', 'CLI-009', date '2026-09-01', 'cancelled', null, 4.9, 'EUR'),
  ('CMD-0020', 'CLI-010', date '2026-09-01', 'delivered', date '2026-09-23', 4.9, 'EUR'),
  ('CMD-0021', 'CLI-001', date '2026-09-01', 'delivered', date '2026-09-22', 4.9, 'EUR'),
  ('CMD-0022', 'CLI-002', date '2026-09-01', 'delivered', date '2026-09-22', 4.9, 'EUR'),
  ('CMD-0023', 'CLI-003', date '2026-09-01', 'delivered', date '2026-09-22', 4.9, 'EUR'),
  ('CMD-0024', 'CLI-004', date '2026-09-01', 'delivered', date '2026-09-22', 4.9, 'EUR'),
  ('CMD-0025', 'CLI-005', date '2026-09-01', 'delivered', date '2026-09-22', 4.9, 'EUR'),
  ('CMD-0026', 'CLI-006', date '2026-09-01', 'delivered', date '2026-09-22', 4.9, 'EUR'),
  ('CMD-0027', 'CLI-007', date '2026-09-01', 'shipped', null, 4.9, 'EUR'),
  ('CMD-0028', 'CLI-008', date '2026-09-01', 'preparation', null, 4.9, 'EUR'),
  ('CMD-0029', 'CLI-009', date '2026-09-01', 'cancelled', null, 4.9, 'EUR'),
  ('CMD-0030', 'CLI-010', date '2026-09-01', 'delivered', date '2026-09-22', 4.9, 'EUR')
on conflict (order_id) do update set
  client_id = excluded.client_id,
  ordered_at = excluded.ordered_at,
  status = excluded.status,
  delivered_at = excluded.delivered_at,
  shipping_eur = excluded.shipping_eur,
  currency = excluded.currency;

-- 4. Lignes de commande (30)
insert into public.order_items (item_id, order_id, product_id, quantity, unit_price_eur, return_status) values
  ('ITM-0001', 'CMD-0001', 'PRD-001', 1, 15.5, 'none'),
  ('ITM-0002', 'CMD-0002', 'PRD-002', 1, 19.0, 'none'),
  ('ITM-0003', 'CMD-0003', 'PRD-003', 1, 22.5, 'none'),
  ('ITM-0004', 'CMD-0004', 'PRD-004', 1, 26.0, 'none'),
  ('ITM-0005', 'CMD-0005', 'PRD-005', 1, 29.5, 'none'),
  ('ITM-0006', 'CMD-0006', 'PRD-006', 1, 33.0, 'none'),
  ('ITM-0007', 'CMD-0007', 'PRD-007', 1, 36.5, 'none'),
  ('ITM-0008', 'CMD-0008', 'PRD-008', 1, 40.0, 'none'),
  ('ITM-0009', 'CMD-0009', 'PRD-009', 1, 43.5, 'none'),
  ('ITM-0010', 'CMD-0010', 'PRD-010', 1, 47.0, 'none'),
  ('ITM-0011', 'CMD-0011', 'PRD-011', 1, 50.5, 'none'),
  ('ITM-0012', 'CMD-0012', 'PRD-012', 1, 54.0, 'none'),
  ('ITM-0013', 'CMD-0013', 'PRD-013', 1, 57.5, 'none'),
  ('ITM-0014', 'CMD-0014', 'PRD-014', 1, 61.0, 'none'),
  ('ITM-0015', 'CMD-0015', 'PRD-015', 1, 64.5, 'none'),
  ('ITM-0016', 'CMD-0016', 'PRD-016', 1, 68.0, 'none'),
  ('ITM-0017', 'CMD-0017', 'PRD-017', 1, 71.5, 'none'),
  ('ITM-0018', 'CMD-0018', 'PRD-018', 1, 75.0, 'none'),
  ('ITM-0019', 'CMD-0019', 'PRD-019', 1, 78.5, 'none'),
  ('ITM-0020', 'CMD-0020', 'PRD-020', 1, 82.0, 'none'),
  ('ITM-0021', 'CMD-0021', 'PRD-001', 1, 15.5, 'none'),
  ('ITM-0022', 'CMD-0022', 'PRD-002', 1, 19.0, 'none'),
  ('ITM-0023', 'CMD-0023', 'PRD-003', 1, 22.5, 'none'),
  ('ITM-0024', 'CMD-0024', 'PRD-004', 1, 26.0, 'none'),
  ('ITM-0025', 'CMD-0025', 'PRD-005', 1, 29.5, 'none'),
  ('ITM-0026', 'CMD-0026', 'PRD-006', 1, 33.0, 'none'),
  ('ITM-0027', 'CMD-0027', 'PRD-007', 1, 36.5, 'none'),
  ('ITM-0028', 'CMD-0028', 'PRD-008', 1, 40.0, 'none'),
  ('ITM-0029', 'CMD-0029', 'PRD-009', 1, 43.5, 'none'),
  ('ITM-0030', 'CMD-0030', 'PRD-010', 1, 47.0, 'none')
on conflict (item_id) do update set
  order_id = excluded.order_id,
  product_id = excluded.product_id,
  quantity = excluded.quantity,
  unit_price_eur = excluded.unit_price_eur;

commit;

-- -----------------------------------------------------------------------------
-- Contrôle : nombre de lignes de chaque table (attendu 10, 20, 30, 30)
-- -----------------------------------------------------------------------------
select 'clients' as table_name, count(*) as lignes, 10 as attendu from public.clients
union all
select 'products', count(*), 20 from public.products
union all
select 'orders', count(*), 30 from public.orders
union all
select 'order_items', count(*), 30 from public.order_items;
