# Outils métier à développer dans votre application Next.js

Vous implémentez ces opérations vous-même, avec votre assistant IA, dans le backend Next.js connecté à votre Supabase. Elles peuvent être des fonctions serveur typées : les chemins HTTP ci-dessous décrivent une interface possible, pas une API externe à obtenir. Les statuts HTTP deviennent des erreurs typées équivalentes si vous utilisez des fonctions internes. Les confirmations restent déclenchées par une action utilisateur authentifiée distincte des outils du modèle. La session Supabase détermine l’identité côté serveur ; les politiques RLS isolent les données.

Ajoutez aussi rechercher_connaissance(question) : produit l’embedding de la question, recherche les passages autorisés dans pgvector, filtre les versions applicables et retourne texte, titre, version et référence consultable. Cet outil ne lit jamais les commandes ni les contacts clients dans le corpus commun.

## GET /api/orders
Retour : {"orders": [...]} limité aux commandes du client connecté.

## GET /api/orders/{order_id}
Retour 200 : {"order": {...}, "items": [...], "products": [...]} depuis les fixtures. Référence absente ou appartenant à un tiers : même réponse 404 {"error":{"code":"ORDER_NOT_FOUND","message":"Commande inaccessible ou introuvable."}}. Ne pas permettre de distinguer les deux situations.

## POST /api/return-previews
Entrée : {"order_id":"CMD-0001","item_id":"ITM-0001","quantity":1,"reason":"Ne convient pas","item_condition":"complete_undamaged","seal_intact":true}.
Valeurs item_condition : complete_undamaged, incomplete, damaged, defective. seal_intact requis uniquement pour hygiene. Les conditions déclarées sont demandées au client, pas déduites de la commande.

Le serveur vérifie propriété, statut livré, quantité disponible, délai calendaire, catégorie et état. En cas de doute ou litige, renvoyer une orientation conseiller sans création automatique.
Retour : {"preview_id":"PREV-...","eligible":true,"reasons":[],"summary":{...},"expires_at":"..."}. Le preview est lié côté serveur à l’utilisateur et aux paramètres. Il expire après 10 minutes dans l’horloge de test. Aucun retour n’est créé à ce stade.

## POST /api/return-confirmations
Route appelée uniquement par une action explicite de l’utilisateur dans l’interface après affichage du récapitulatif ; elle n’est pas exposée comme outil au modèle. Entrée : {"preview_id":"PREV-..."}. Le serveur vérifie la session, le preview, son propriétaire et sa validité puis émet {"confirmation_token":"..."}, opaque, à usage unique, lié aux paramètres. Une confirmation textuelle peut être gérée par un mécanisme équivalent indépendant du seul jugement du modèle, à documenter.

## POST /api/returns
Entrée : {"preview_id":"PREV-...","confirmation_token":"..."}. En-tête Idempotency-Key obligatoire, généré et conservé par l’application pour cette action. Le serveur revalide les droits, les règles et la confirmation, puis crée un seul retour : 201 {"return_id":"RET-...","status":"submitted","order_id":"CMD-0001","item_id":"ITM-0001","quantity":1}.
Même utilisateur, même clé, même contenu : retourner le résultat existant sans recréer, même si le jeton de confirmation a déjà été consommé. Même clé avec contenu différent : 409 IDEMPOTENCY_CONFLICT. Changement des paramètres : nouveau preview et nouvelle confirmation. Vérifier aussi les quantités déjà retournées pour empêcher des doublons avec de nouvelles clés.
Le contrôle d’idempotence et l’écriture doivent être atomiques. Si un appel expire, consulter son état avant de proposer de recommencer.

## GET /api/operations/{idempotency_key}
Retour du résultat de l’opération du client connecté, ou 404 OPERATION_NOT_FOUND. Permet de récupérer le résultat après une perte de réponse réseau. Aucun résultat d’un tiers n’est accessible.

## POST /api/tickets
Entrée : {"category":"technical_issue","summary":"Résumé factuel","order_id":"CMD-0001","priority":"normal"}. order_id est facultatif ; s’il existe, vérifier la propriété. Catégories et priorités : voir procédure de réclamation. Limiter summary à 2000 caractères. Informer le client du transfert avant l’appel. Idempotency-Key requis et mêmes règles de reprise. Aucun conseiller réel n’est requis : conserver le ticket au statut open, lié au client propriétaire. Le traitement humain ultérieur est hors périmètre. Retour 201 : {"ticket_id":"TIC-...","status":"open"}.

## GET /api/tickets/{ticket_id}
Autorisé pour le client propriétaire. Un espace conseiller supplémentaire reste facultatif et exige des règles explicites. Retour 200 : dossier sans données inutiles. Sinon 404 TICKET_NOT_FOUND.

## Erreurs communes
401 UNAUTHENTICATED ; 403 FORBIDDEN pour une fonction interdite au rôle ; 422 VALIDATION_ERROR ; 409 ACTION_NOT_ALLOWED ou CONFIRMATION_REQUIRED ou CONFIRMATION_EXPIRED ; 429 RATE_LIMITED ; 503 SERVICE_UNAVAILABLE. Corps : {"error":{"code":"...","message":"...","retryable":false}}. Ne jamais mettre de clé privée ou de détails internes dans message.

Aucun endpoint de remboursement ni de modification de paiement. Les tests de panne sont injectés dans l’environnement de test côté serveur et ne sont pas pilotables par un client ordinaire. Les traces ont un identifiant de corrélation et évitent les données personnelles inutiles.
