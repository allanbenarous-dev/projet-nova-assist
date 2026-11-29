#cets Architecture et données à concevoir

L’interface Next.js communique avec le backend Next.js. Le backend valide la session Supabase Auth, orchestre le modèle et expose uniquement les outils autorisés. Les outils utilisent PostgreSQL et Storage. Le RAG recherche les passages dans pgvector. Aucun service API métier externe n’est nécessaire.

Le JSON et les CSV sont des fixtures, pas un schéma complet prêt pour la production. Les tables et migrations sont à concevoir dans le projet :

- clients : client_id, display_name, email ; contacts fictifs.
- client_accounts : user_id UUID réel provenant de auth.users, client_id unique. Correspondance écrite uniquement par un processus d’administration fiable.
- products : product_id, name, price_eur, category, description.
- orders : order_id, client_id, ordered_at, status, delivered_at, shipping_eur, currency.
- order_items : item_id, order_id, product_id, quantity, unit_price_eur, return_status.
- conversations et messages : propriétaire issu de la session, contenu et dates ; accès limité au propriétaire.
- documents et document_chunks : source Storage, titre, version, statut, validité, texte, position du passage, embedding. Dimension à fixer selon le modèle d’embeddings.
- return_previews et confirmations : propriétaire, paramètres validés, durée de validité, preuve de confirmation et consommation.
- returns et operations : demande, quantité, statut, clé d’idempotence, empreinte des paramètres et résultat ; écritures cohérentes dans une transaction.
- tickets : propriétaire, commande éventuelle, catégorie, résumé, priorité, statut open.
- traces : événements techniques utiles sans secrets ni données personnelles superflues.

Définissez les clés étrangères, les contraintes et les politiques RLS. Les clients ne modifient pas les statuts, propriétaires, rôles ou preuves de confirmation. Les écritures sensibles passent par une opération serveur ou une fonction PostgreSQL contrôlée. Protégez aussi les chemins Storage et les fonctions RPC ; ne supposez pas qu’une URL cachée suffit.

Une opération sensible qui nécessite plusieurs écritures peut utiliser une fonction PostgreSQL appelée depuis Next.js pour garantir leur atomicité. Ne faites pas reposer l’idempotence sur une suite de lectures puis écritures concurrentes non protégées.

Les migrations et le script d’import font partie de votre réalisation. L’import est relançable sans doublons. La réinitialisation de test cible uniquement les données de démonstration et ne doit pas supprimer votre configuration Auth sans nécessité.

Repères : CLI-001 possède CMD-0001 et ITM-0001 (livraison le 15/10), CMD-0011 et ITM-0011 (23/09, limite admissible), CMD-0021 et ITM-0021 (22/09, hors délai). CLI-003 possède CMD-0013 / ITM-0013 (personnalisé) ; CLI-005 possède CMD-0015 / ITM-0015 (hygiène). CLI-007 possède CMD-0007 non livrée.

La date métier des tests est injectable : 23/10/2026. Le délai de validité d’un aperçu utilise une horloge cohérente avec l’exécution des tests. En fonctionnement normal, les droits et l’expiration ne peuvent pas être modifiés par un paramètre libre du navigateur.
