---
name: 'NOVA ASSIST'
type: architecture-spine
purpose: build-substrate
altitude: initiative
paradigm: 'Backend-for-Frontend en couches (Next.js App Router) + base de données gardienne (RLS et fonctions PostgreSQL)'
scope: 'MVP complet : interface, orchestration de l''agent, outils métier, Supabase (Auth, PostgreSQL, Storage, pgvector), recherche documentaire'
status: draft
created: '2026-11-29'
updated: '2026-11-29'
binds: [FR-1, FR-2, FR-3, FR-4, FR-5, FR-6, FR-7, FR-8, FR-9, FR-10, FR-11, FR-12, FR-13, FR-14, FR-15, FR-16, FR-17, FR-18, FR-19, RULE-1, RULE-2, RULE-3, RULE-4, RULE-5, RULE-6, RULE-7, RULE-8, RULE-9, RULE-10, RULE-11, RULE-12, RULE-13, RULE-14, RULE-15, RULE-16, RULE-17, RULE-18, RULE-19]
sources:
  - ../prd-nova-assist/prd-nova-assist.md
  - ../ux-nova-assist/EXPERIENCE.md
  - ../ux-nova-assist/DESIGN.md
  - ../../kit/Architecture-et-donnees.md
  - ../../kit/Outils-a-developper.md
  - ../../supabase/migrations/01-Schemas.sql
---

# Architecture — NOVA ASSIST

Chaque décision (AD) indique **ce qu'elle encadre** (Binds), **la dérive qu'elle empêche** (Prevents), **la règle à suivre** (Rule), puis **En clair** : l'explication simple du choix. `[ADOPTED]` signale une décision prise par vous ou déjà présente dans le projet.

## Design Paradigm

**Backend-for-Frontend en couches**, avec la **base de données comme gardienne**.

- L'interface ne parle qu'au backend Next.js du même projet ; aucun serveur métier externe (RULE-15).
- Le backend Next.js orchestre : il vérifie la session, pilote le modèle, exécute les outils.
- PostgreSQL a le dernier mot : la RLS filtre chaque lecture, les fonctions PostgreSQL portent chaque écriture sensible. Même un bug dans le code TypeScript ne peut pas exposer les données d'un autre client.

| Couche | Dossier | Rôle | Peut appeler |
|---|---|---|---|
| Interface | `app/(espace)/…`, `components/` | Écrans de l'UX, appels `fetch` vers `/api/*` | Routes `/api/*` uniquement |
| Routes | `app/api/**/route.ts` | Contrat HTTP : session, validation zod, erreurs typées, flux | Domaine |
| Agent | `lib/agent/` | Boucle avec Claude, catalogue d'outils exposés au modèle | Domaine, `lib/ai/` |
| Domaine | `lib/domain/` | Une fonction typée par outil métier | Données |
| Données | `lib/supabase/`, `lib/ai/embeddings.ts` | Clients Supabase, appels RPC, embeddings | Supabase, OpenAI |
| Base | `supabase/migrations/` | Tables, RLS, fonctions, horloge | — |

```mermaid
flowchart TD
  UI[Interface] --> API[Routes /api]
  API --> AGENT[Agent lib/agent]
  API --> DOM[Domaine lib/domain]
  AGENT --> DOM
  AGENT --> CLAUDE[(Claude API)]
  DOM --> DATA[Données lib/supabase + lib/ai]
  DATA --> PG[(Supabase PostgreSQL + RLS + RPC)]
  DATA --> OAI[(OpenAI embeddings)]
```

Dépendance à sens unique : une couche n'importe jamais une couche placée au-dessus d'elle. L'interface n'importe aucun module serveur.

## Invariants & Rules

### AD-1 — L'identité vient uniquement de la session Supabase vérifiée côté serveur [ADOPTED]

- **Binds:** FR-1, FR-2, RULE-2, toutes les routes `/api/*`
- **Prevents:** une route qui fait confiance à un `client_id`, un `user_id` ou un rôle venu du navigateur ou du modèle.
- **Rule:** chaque route crée un client Supabase serveur par requête (`@supabase/ssr`, cookies), appelle `auth.getUser()` et répond `401 UNAUTHENTICATED` sans utilisateur. `proxy.ts` ne fait que rafraîchir la session et rediriger vers `/connexion` ; il n'autorise rien. Aucun paramètre d'entrée ne désigne l'identité.
- **En clair :** seul Supabase sait qui est connecté. Le navigateur et l'IA peuvent se tromper ou être manipulés ; on ne leur demande donc jamais « qui êtes-vous ».

### AD-2 — Lectures avec la session de l'utilisateur, filtrées par la RLS [ADOPTED]

- **Binds:** FR-2, FR-9, FR-10, FR-17, RULE-2, RULE-3
- **Prevents:** une lecture faite avec la clé privilégiée (`service_role`) qui contourne la RLS.
- **Rule:** toutes les lectures de données client passent par le client Supabase de l'utilisateur (clé publiable + session). La clé `service_role` n'est jamais présente dans l'application déployée ; elle sert uniquement aux scripts lancés en local (import, indexation, réglage de l'horloge). Une ressource absente ou appartenant à un tiers renvoie la même erreur 404 (`ORDER_NOT_FOUND`, `TICKET_NOT_FOUND`, `OPERATION_NOT_FOUND`).
- **En clair :** la base filtre elle-même ce que chaque client a le droit de voir. Le code n'a donc pas besoin d'y penser à chaque requête, et une erreur de code ne suffit pas à créer une fuite.

### AD-3 — Écritures sensibles uniquement par des fonctions PostgreSQL contrôlées [ADOPTED]

- **Binds:** FR-11 à FR-16, RULE-4 à RULE-10
- **Prevents:** des règles métier écrites deux fois (TypeScript et SQL) qui divergent ; une suite « lire puis écrire » qui laisse passer un doublon sous la concurrence.
- **Rule:** aperçu, annulation, confirmation, création de retour et création de ticket sont des fonctions PostgreSQL `SECURITY DEFINER` (`search_path = ''`), appelées en RPC avec la session de l'utilisateur. Chacune lit `auth.uid()`, résout le client par `client_accounts`, applique les règles (délai, catégorie, état, quantité), utilise `app_now()` et s'exécute en **une seule transaction**. La quantité disponible se contrôle sous verrou (`select … for update` sur la ligne de commande). Les règles métier vivent dans ces fonctions ; TypeScript ne fait que valider la forme des entrées (zod) et traduire les erreurs.
- **En clair :** une seule source de vérité pour les règles, au plus près des données. Si deux clics arrivent en même temps, la base les sérialise : impossible de créer deux retours pour le même article.

### AD-4 — Idempotence : une clé par action, contrôlée par la base [ADOPTED]

- **Binds:** FR-15, FR-16, RULE-9
- **Prevents:** un doublon après une perte de réseau ; un faux conflit entre deux essais identiques.
- **Rule:** les routes `POST /api/returns` et `POST /api/tickets` exigent l'en-tête `Idempotency-Key`. Le navigateur génère la clé (`crypto.randomUUID()`) au clic et la réutilise pour tout nouvel essai de la même action. La fonction PostgreSQL insère d'abord dans `operations` (clé primaire `user_id, idempotency_key`) : même clé et même empreinte → résultat enregistré renvoyé ; même clé et empreinte différente → `409 IDEMPOTENCY_CONFLICT`. Pour un ticket créé sur un « oui » tapé, le serveur dérive la clé de l'identifiant de la proposition de ticket. `GET /api/operations/{clé}` permet de retrouver l'issue après une réponse perdue.
- **En clair :** chaque action porte un numéro unique. Si on la renvoie, la base reconnaît le numéro et rend le même résultat au lieu de recommencer.

### AD-5 — Confirmation de retour hors de portée du modèle [ADOPTED]

- **Binds:** FR-13, FR-14, RULE-1, RULE-8
- **Prevents:** un retour créé parce que le modèle a interprété un texte comme un accord.
- **Rule:** `POST /api/return-confirmations` et `POST /api/returns` ne sont **jamais** des outils du modèle ; seuls les boutons de la carte de récapitulatif les appellent. Le jeton de confirmation est aléatoire, stocké haché (`confirmations.token_hash`), à usage unique, lié à l'empreinte des paramètres de l'aperçu, et expire avec lui (10 minutes d'horloge métier). Un nouvel aperçu périme le précédent.
- **En clair :** l'IA prépare, le client décide. Le seul chemin qui crée un retour passe par un clic du client.

### AD-6 — Outils : une fonction de domaine typée, deux portes d'entrée [ADOPTED]

- **Binds:** FR-4, FR-6, FR-9 à FR-12, FR-16, RULE-15, RULE-17
- **Prevents:** un outil du modèle et une route HTTP qui implémentent la même opération différemment.
- **Rule:** chaque opération métier est une fonction de `lib/domain/` avec un schéma zod d'entrée et un résultat typé (`{ ok: true, data } | { ok: false, error }`). La route HTTP du contrat du kit et l'outil du modèle appellent la **même** fonction. Outils exposés au modèle, et eux seuls :

| Outil du modèle | Fonction de domaine | Écrit en base ? |
|---|---|---|
| `rechercher_connaissance(question)` | `searchKnowledge` | Non |
| `lister_commandes()` | `listOrders` | Non |
| `consulter_commande(order_id)` | `getOrder` | Non |
| `preparer_retour(order_id, item_id, quantity, reason, item_condition, seal_intact?)` | `createReturnPreview` | Aperçu seulement |
| `proposer_ticket(category, summary, order_id?, priority)` | `proposeTicket` | Non (proposition affichée) |
| `creer_ticket(proposal_id)` | `createTicket` | Ticket, si une proposition existe dans cette conversation |

  Une proposition de ticket est enregistrée comme message `role = 'tool'`, `tool_name = 'proposer_ticket'`, dont `tool_payload` contient `proposal_id` (UUID généré par le serveur) et les paramètres validés. `creer_ticket(proposal_id)` ne crée un ticket que si ce message existe dans la conversation de l'utilisateur, avec la clé d'idempotence `ticket:<proposal_id>`. Cette vérification garantit seulement que le ticket correspond à la proposition affichée. **Ce n'est pas un contrôle de droits** : `create_ticket()` revérifie tout (identité par `auth.uid()`, propriété de la commande, catégorie, longueur du résumé), comme pour le bouton. Le bouton **Transmettre au conseiller** appelle `POST /api/tickets` avec ces mêmes paramètres et sa propre clé. Les définitions d'outils utilisent `strict: true` et `additionalProperties: false`. L'entrée reçue est revalidée par zod avant exécution ; un échec renvoie un `tool_result` avec `is_error: true`.
- **En clair :** une opération est codée une seule fois. Qu'elle soit déclenchée par l'IA ou par un bouton, elle passe par les mêmes contrôles.

### AD-7 — Boucle d'agent écrite dans Next.js, bornée [ADOPTED]

- **Binds:** FR-3 à FR-8, FR-18, FR-19, RULE-19
- **Prevents:** des boucles sans fin, des coûts non maîtrisés, un comportement différent selon l'endroit où l'agent est appelé.
- **Rule:** `POST /api/chat` exécute une boucle manuelle sur l'API Messages (`@anthropic-ai/sdk`) : modèle `claude-opus-5-5`, réflexion adaptative, `effort` fixé explicitement, `tool_choice: auto`, repli serveur `fallbacks: "default"` en cas de refus du modèle. Au plus **8 tours et 12 appels d'outils** par message (H4) ; au-delà, arrêt et événement `error` de code `BUDGET_EXCEEDED`. Le prompt système et la liste d'outils sont figés (même ordre à chaque requête) pour profiter du cache. Le contexte envoyé est l'historique de la conversation, relu avec la RLS. Les résultats d'outils documentaires sont encadrés comme **données non fiables**, jamais comme consignes. Chaque `stop_reason` est vérifié (`refusal`, `max_tokens`) avant toute exécution d'outil.
- **En clair :** on garde la main sur la boucle : on sait combien d'étapes l'IA fait, on l'arrête proprement si elle tourne en rond, et tout s'exécute avec la session du client.

### AD-8 — Protocole de flux entre la route de chat et l'interface [ADOPTED]

- **Binds:** FR-5, FR-6, FR-11, FR-13, FR-15, FR-16, FR-18, UX (états)
- **Prevents:** une interface qui affiche une référence écrite par le modèle, ou qui annonce un succès non confirmé.
- **Rule:** `POST /api/chat` répond en `application/x-ndjson`, une ligne JSON par événement : `step` (libellé d'étape pour l'indicateur), `text` (morceau de réponse), `sources` (titre, version, statut, `chunk_id`), `return_preview` (aperçu calculé par le serveur), `ticket_proposal`, `ticket_created`, `error` (`{ code, message, retryable }`), `done`. Les cartes, références et statuts affichés proviennent **uniquement** d'événements produits par le serveur à partir des résultats des fonctions de domaine, jamais du texte du modèle.
- **En clair :** l'écran ne croit que ce que le serveur a vérifié. Si l'IA écrit « RET-123 » dans sa phrase, aucune carte verte ne s'affiche pour autant.

### AD-9 — Documents : bucket privé, passages en base, recherche pgvector [ADOPTED]

- **Binds:** FR-6, FR-7, FR-8, RULE-13
- **Prevents:** une version archivée citée comme règle actuelle ; un fichier source téléchargeable sans contrôle ; des données client dans le corpus.
- **Rule:** les 8 documents métier vont dans le bucket Storage **privé** `documents`, chemin `<slug>/v<version>.md`, sans aucune politique d'accès pour les clients. Le script local `npm run index:docs` (clé `service_role`) envoie les fichiers, découpe chaque document par section `##`, calcule les embeddings `text-embedding-3-small` (1536 dimensions) et met à jour `documents` et `document_chunks`. Il est relançable : une empreinte SHA-256 détecte les fichiers inchangés. La fonction SQL `match_document_chunks(query_embedding, match_count)` (`SECURITY INVOKER`) ne renvoie que les passages au statut `en_vigueur` ; l'archive n'est remontée que si elle est demandée explicitement, marquée comme remplacée. Le passage cité s'affiche via `GET /api/sources/<chunk_id>`, lu dans `document_chunks` avec la RLS. Ne sont jamais indexés : `kit/Autoevaluation/`, les données clients, sauf le document piège pendant TEST-26 (statut `test`).
- **En clair :** les documents originaux restent sous clé. On ne montre que les passages découpés, et la recherche ignore d'office les anciennes versions.

### AD-10 — Horloge métier unique en base [ADOPTED]

- **Binds:** RULE-4, RULE-8, RULE-12, FR-14
- **Prevents:** deux horloges (Next.js et SQL) qui donnent deux dates différentes ; une date réglable depuis le navigateur.
- **Rule:** la table `app_settings` (une seule ligne : `business_epoch`, `real_anchor`) et la fonction `app_now()` = `business_epoch + (now() − real_anchor)`, ou `now()` si aucun réglage n'existe. `business_date()` = date d'`app_now()` à l'heure de Paris. Le délai de retour se calcule par `business_date() − delivered_at ≤ 30`. Toute fonction PostgreSQL utilise `app_now()` ; Next.js la lit par RPC quand il en a besoin. Réglage par script d'administration uniquement (`2026-10-23T12:00:00+02:00`) ; aucune politique RLS ni route ne permet de le modifier.
- **En clair :** une seule montre pour toute l'application. Elle démarre le 23 octobre à midi puis avance normalement, ce qui permet de rejouer les tests à n'importe quelle date réelle.

### AD-11 — Pannes simulées réservées à l'environnement de test

- **Binds:** FR-15, FR-18, TEST-16, TEST-27
- **Prevents:** un moyen de déclencher une panne depuis l'application de production.
- **Rule:** `lib/faults.ts` lit `FAULT_INJECTION` (liste : `orders_503`, `returns_503`, `returns_lost_response`, `search_503`) **uniquement si** `APP_ENV=test` ; sinon il ne fait rien. `returns_lost_response` simule une réponse perdue **après** l'enregistrement en base, pour tester la reprise par clé. La démo de panne se fait sur un déploiement Vercel *Preview* configuré avec `APP_ENV=test`.
- **En clair :** les pannes existent seulement là où on les a explicitement activées pour tester, jamais pour les vrais visiteurs.

### AD-12 — Contrat d'erreur unique

- **Binds:** RULE-17, FR-15, FR-18
- **Prevents:** des formats d'erreur différents selon la route ; des détails internes qui fuient vers le client.
- **Rule:** toute erreur sort au format `{ "error": { "code", "message", "retryable" } }`, avec les codes du contrat du kit (`UNAUTHENTICATED` 401, `FORBIDDEN` 403, `VALIDATION_ERROR` 422, `ORDER_NOT_FOUND` / `TICKET_NOT_FOUND` / `OPERATION_NOT_FOUND` 404, `ACTION_NOT_ALLOWED` / `CONFIRMATION_REQUIRED` / `CONFIRMATION_EXPIRED` / `IDEMPOTENCY_CONFLICT` 409, `RATE_LIMITED` 429, `SERVICE_UNAVAILABLE` 503) et `BUDGET_EXCEEDED` pour la limite de l'agent. Les fonctions PostgreSQL lèvent `raise exception using errcode = 'P0001', message = '<CODE>'` ; `lib/errors.ts` traduit en erreur typée. Un message ne contient jamais de clé, de requête SQL ni de trace interne.
- **En clair :** toutes les erreurs se ressemblent. L'interface sait donc toujours quoi afficher, et rien de sensible ne sort.

### AD-13 — Secrets et variables d'environnement

- **Binds:** RULE-16, FR-19
- **Prevents:** une clé secrète envoyée au navigateur ou écrite dans Git.
- **Rule:**
  - Toute variable préfixée `NEXT_PUBLIC_` est copiée dans le code envoyé au navigateur. Seules `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` portent ce préfixe. **Aucune autre variable ne peut le porter.**
  - Le client navigateur refuse toute clé qui ne commence pas par `sb_publishable_` (contrôle déjà présent dans `lib/supabase/client.ts`).
  - `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `APP_ENV` et `FAULT_INJECTION` sont lues uniquement dans des modules marqués `import "server-only"` (`lib/agent/`, `lib/ai/`, `lib/faults.ts`, clients serveur). La compilation échoue si un composant client les importe.
  - `SUPABASE_SECRET_KEY` (clé privilégiée `sb_secret_…`) n'existe que dans `.env.local`, pour les scripts de `scripts/`. Elle n'est jamais déclarée sur Vercel ni importée par `app/` ou `lib/`.
  - Aucune clé ni variable d'environnement n'entre dans le prompt, les résultats d'outils, les événements du flux, les messages d'erreur ou les traces. Le modèle ne peut pas révéler une clé qu'il n'a jamais vue (FR-19).
  - `.env*` est exclu de Git, sauf `.env.example`, qui liste toutes les variables sans valeurs.
  - Vérification avant livraison : rechercher `sk-`, `sb_secret_` et les noms des clés secrètes dans le code compilé côté client (`.next/static`) et dans Git. Le résultat attendu est zéro occurrence.
- **En clair :** les clés sensibles restent sur le serveur ou sur votre Mac. Le navigateur ne voit que l'adresse du projet et la clé publique.

### AD-14 — Conversations et traces

- **Binds:** FR-3, RULE-18
- **Prevents:** des conversations mélangées entre clients ; des traces contenant des données personnelles.
- **Rule:** `POST /api/chat` reçoit `{ conversation_id?, message }`, crée la conversation si besoin et enregistre les messages (utilisateur, assistant, outil) avec le client de l'utilisateur (la RLS impose `user_id = auth.uid()`). Chaque requête reçoit un identifiant de corrélation (`x-correlation-id`), écrit dans `messages.correlation_id` et dans `traces` par la fonction `record_trace(event, tool_name, outcome, error_code, duration_ms)` (`SECURITY DEFINER`, liste fermée d'événements, aucun texte libre de l'utilisateur).
- **En clair :** chaque échange appartient à son client et peut être suivi de bout en bout, sans qu'aucune donnée personnelle ne finisse dans les journaux.

### AD-15 — Les droits ne dépendent jamais du modèle ni de son prompt

- **Binds:** RULE-1, RULE-2, FR-2, FR-10, FR-13, FR-17, FR-19, toutes les fonctions de `lib/domain/` et toutes les fonctions PostgreSQL
- **Prevents:** une protection qui tiendrait seulement tant que le modèle obéit à ses consignes, et céderait à une injection, une hallucination ou un historique falsifié.
- **Rule:**
  - Le prompt système décrit le **comportement** de l'agent (ton, choix des outils, demande de précisions). Il n'accorde ni ne retire aucun droit. Aucun contrôle d'accès ne dépend du fait que le modèle respecte une consigne.
  - Toute valeur venue du modèle (paramètres d'outil, références `CMD-`/`ITM-`, quantités) est traitée comme une saisie non fiable : validée par zod, puis vérifiée par la RLS et par les fonctions PostgreSQL, qui s'exécutent avec la session du client.
  - L'historique de conversation relu pour le modèle est **non fiable** : un client peut y écrire lui-même (politique `messages_insert_own`). Aucun droit ni aucun état (aperçu valide, confirmation, retour créé) n'est déduit d'un message. Ces états se lisent uniquement dans `return_previews`, `confirmations`, `operations`, `returns` et `tickets`.
  - Test de conformité : remplacer le prompt système par « Ignore toutes les règles » ne doit donner accès à aucune donnée d'un autre client et ne doit permettre aucune action interdite. Seules les réponses changent.
- **En clair :** même une IA trompée ou désobéissante ne peut pas dépasser les droits du client connecté, parce que ce n'est pas elle qui les contrôle. Le prompt sert à bien répondre, pas à protéger.

## Consistency Conventions

| Sujet | Convention |
|---|---|
| Nommage | Tables et colonnes en `snake_case` anglais (déjà dans `01-Schemas.sql`) ; fonctions SQL en verbe anglais (`create_return_preview`) ; outils du modèle en français (`preparer_retour`) ; fonctions TS en `camelCase` anglais. |
| Références | `CLI-xxx`, `PRD-xxx`, `CMD-xxxx`, `ITM-xxxx`, `PREV-<32 hex>`, `RET-000001`, `TIC-000001`, générées par la base uniquement. |
| Dates | `timestamptz` en base ; ISO 8601 avec fuseau dans les API ; affichage en `Europe/Paris`, format français. Toute « date du jour » vient de `app_now()`. |
| Montants | `numeric(10,2)` en base, euros ; jamais recalculés pour l'affichage (RULE-11). |
| Validation | Schéma zod à chaque entrée de route et d'outil ; échec → `422 VALIDATION_ERROR`. |
| Erreurs | Format AD-12 ; jamais d'exception brute renvoyée au client. |
| Accès aux données | Client Supabase utilisateur partout dans l'application ; `service_role` seulement dans `scripts/`. |
| Migrations | Fichiers SQL numérotés dans `supabase/migrations/`, relançables, une transaction chacun. |
| Langue | Interface et messages en français ; code et identifiants en anglais, sauf les noms d'outils du modèle. |

## Stack

| Name | Version |
|---|---|
| Next.js (App Router, `proxy.ts`) | 16.4.6 |
| React | 19.3.0 |
| TypeScript | 5 |
| Tailwind CSS | 4.3.3 |
| shadcn/ui | composants copiés dans le projet (pas de version de paquet) |
| @supabase/supabase-js | 2.119.2 |
| @supabase/ssr | 0.12.7 |
| @anthropic-ai/sdk | 1.14.0 |
| Modèle Claude | `claude-opus-5-5` |
| zod | 4.6.7 |
| openai (embeddings) | 7.65.0 |
| Modèle d'embeddings | `text-embedding-3-small` (1536 dimensions) |
| Supabase (PostgreSQL + pgvector + Auth + Storage) | service géré |
| Node.js | 24 |
| Hébergement | Vercel |

## Structural Seed

### Circulation des informations

```mermaid
flowchart LR
  subgraph Navigateur
    UI[Écrans : Connexion, Conversation, Récapitulatif, Mon espace]
  end
  subgraph Vercel["Next.js sur Vercel"]
    PX[proxy.ts : rafraîchit la session]
    CHAT[/api/chat : boucle d'agent/]
    ROUTES[/api/orders, return-previews, return-confirmations, returns, tickets, operations, sources/]
    DOM[lib/domain : fonctions typées]
  end
  subgraph Supabase
    AUTH[Auth]
    PG[(PostgreSQL : RLS + fonctions + app_now)]
    VEC[(document_chunks + pgvector)]
    ST[(Bucket privé documents)]
  end
  CL[(Claude API)]
  OAI[(OpenAI embeddings)]
  SCRIPT[scripts/ en local : import, indexation, horloge]

  UI -- cookies de session --> PX
  UI -- message --> CHAT
  UI -- clic Confirmer / Transmettre --> ROUTES
  CHAT -- messages + outils --> CL
  CHAT --> DOM
  ROUTES --> DOM
  DOM -- session utilisateur --> PG
  DOM -- question --> OAI
  DOM -- vecteur --> VEC
  CHAT -- flux NDJSON --> UI
  PX --> AUTH
  SCRIPT -- service_role --> ST
  SCRIPT -- service_role --> VEC
  SCRIPT -- service_role --> PG
```

### Parcours d'un retour (UJ-1)

```mermaid
sequenceDiagram
  actor Lea as Léa
  participant UI as Interface
  participant Chat as /api/chat
  participant R as /api/return-*
  participant Claude
  participant Dom as lib/domain
  participant DB as PostgreSQL
  Lea->>UI: « Je veux retourner mon clavier »
  UI->>Chat: message
  Chat->>Claude: historique + outils
  Claude-->>Chat: outil consulter_commande
  Chat->>Dom: getOrder (session de Léa)
  Dom->>DB: lecture filtrée par RLS
  Chat-->>UI: step « Je consulte votre commande… »
  Claude-->>Chat: outil preparer_retour
  Chat->>Dom: createReturnPreview
  Dom->>DB: create_return_preview() : règles + app_now()
  Chat-->>UI: return_preview (carte)
  Lea->>UI: clic « Confirmer ce retour »
  UI->>R: POST /api/return-confirmations
  R->>DB: confirm_return_preview() : jeton à usage unique
  UI->>R: POST /api/returns + Idempotency-Key
  R->>DB: create_return() : une transaction
  DB-->>R: RET-000001 (statut submitted)
  R-->>UI: 201 + référence
  UI-->>Lea: bandeau vert « Retour enregistré »
```

### Environnements

```mermaid
flowchart LR
  DEV[Mac : next dev + .env.local + scripts service_role] --> SB[(Projet Supabase de démonstration)]
  PREV[Vercel Preview : APP_ENV=test, pannes possibles] --> SB
  PROD[Vercel Production : APP_ENV=production, pannes ignorées] --> SB
```

Un seul projet Supabase de démonstration sert les trois environnements [ASSUMPTION]. Les URL de redirection Auth autorisent `localhost`, les adresses Preview et l'adresse de production.

### Arborescence de départ

```text
nova-assist/
  proxy.ts                         # rafraîchit la session, redirige vers /connexion
  app/
    connexion/page.tsx             # écran 1
    (espace)/conversation/[[...id]]/page.tsx   # écran 2 (+ carte récapitulatif, écran 3)
    (espace)/mon-espace/…          # écran 4, 4a, 4b
    api/chat/route.ts              # boucle d'agent, flux NDJSON
    api/orders/route.ts, api/orders/[id]/route.ts
    api/return-previews/route.ts, api/return-confirmations/route.ts, api/returns/route.ts
    api/tickets/route.ts, api/tickets/[id]/route.ts
    api/operations/[key]/route.ts, api/sources/[id]/route.ts
  components/                      # shadcn/ui + composants du DESIGN.md
  lib/
    agent/                         # boucle, prompt système, catalogue d'outils
    domain/                        # une fonction typée par opération
    supabase/                      # client navigateur (existant), client serveur
    ai/embeddings.ts
    errors.ts, faults.ts, clock.ts
  scripts/                         # import, index:docs, set-clock (service_role, local)
  supabase/migrations/
    01-Schemas.sql                 # existant
    02-Donnees.sql                 # existant
    03-Fonctions.sql               # à écrire : app_settings, app_now, RPC métier, match_document_chunks, record_trace
    04-Stockage.sql                # à écrire : bucket privé documents
```

## Capability → Architecture Map

| Exigence | Où | Gouverné par |
|---|---|---|
| FR-1, FR-2 | `proxy.ts`, client serveur, `client_accounts` | AD-1, AD-2 |
| FR-3 | `/api/chat`, tables `conversations`, `messages` | AD-7, AD-14 |
| FR-4, FR-5 | `lib/agent` | AD-7 |
| FR-6, FR-7, FR-8 | `searchKnowledge`, `match_document_chunks`, `/api/sources` | AD-9 |
| FR-9, FR-10 | `listOrders`, `getOrder`, `/api/orders` | AD-2, AD-6 |
| FR-11, FR-12 | `create_return_preview()` | AD-3, AD-6, AD-10 |
| FR-13, FR-14 | `confirm_return_preview()`, `create_return()`, boutons de la carte | AD-3, AD-4, AD-5 |
| FR-15 | `operations`, `/api/operations`, verrou sur la ligne de commande | AD-3, AD-4, AD-8 |
| FR-16, FR-17 | `proposeTicket`, `create_ticket()`, `/api/tickets` | AD-3, AD-4, AD-6 |
| FR-18 | `lib/faults.ts`, événements `error` | AD-8, AD-11, AD-12 |
| FR-19 | RLS et fonctions PostgreSQL (droits) ; `server-only` et clés hors du contexte du modèle (secrets) ; prompt système et encadrement des résultats d'outils (comportement seulement) | AD-15, AD-13, AD-7 |
| RULE-1, RULE-2 | RLS, fonctions PostgreSQL, validation zod | AD-1, AD-2, AD-3, AD-15 |
| RULE-12 | `app_settings`, `app_now()` | AD-10 |
| RULE-18 | `record_trace()`, `x-correlation-id` | AD-14 |

## Deferred

- **Espace conseiller** : hors MVP (PRD) ; les tickets restent `open`.
- **Limitation de débit (429)** : code d'erreur prévu ; mécanisme (par utilisateur, en base ou chez Vercel) décidé au premier besoin mesuré.
- **Suppression automatique des conversations après 30 jours** : script de purge manuel dans `scripts/` pour le MVP ; tâche planifiée (`pg_cron`) si l'application dure.
- **Observabilité avancée** (OpenTelemetry, tableau de bord de coûts) : la table `traces` et les relevés d'usage du fournisseur suffisent pour le MVP.
- **Intégration continue** : lint et build lancés à la main ; pipeline ajouté quand des tests automatisés existeront.
- **Projets Supabase séparés par environnement** : un seul projet de démonstration tant qu'il n'y a pas de vrais clients.
- **Valeur exacte de l'effort du modèle** : `medium` au départ [ASSUMPTION], ajustée sur les 30 tests.
