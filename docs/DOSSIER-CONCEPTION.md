# Dossier de conception — NOVA ASSIST

Synthèse courte de la version livrée. Le détail se trouve dans le
[PRD](../prd/prd-nova-assist.md) (exigences FR et règles RULE), l'
[architecture](architecture-nova-assist/architecture-nova-assist.md) (décisions
AD) et le [README](../README.md) (installation et exploitation).

| | |
| --- | --- |
| Application | https://nova-assist-olive.vercel.app |
| Code | https://github.com/allanbenarous-dev/projet-nova-assist |

## 1. Besoin

NOVA MARKET est une boutique en ligne fictive. Pour répondre à ses clients, il
faut croiser des **documents** (politiques, FAQ, catalogue) et des **données
personnelles** (les commandes de chacun).

NOVA ASSIST est un **agent conversationnel réservé aux clients connectés**. Il :

- répond aux questions générales **en citant ses sources** (titre, version,
  statut), et dit « je ne sais pas » quand l'information manque ;
- consulte les commandes **du seul client connecté** ;
- **prépare** un retour, que le client **confirme d'un clic** ;
- **transmet** à un conseiller, par un ticket, ce qu'il ne peut pas régler.

Sa valeur tient à sa **fiabilité plutôt qu'à son étendue** : ne jamais
inventer, ne jamais agir sans accord, ne jamais révéler les données d'un autre
client, ne jamais annoncer un succès qui n'a pas eu lieu.

**Utilisateurs** : le client connecté ; l'administrateur (page `/admin`), qui
traite les retours et les tickets et suit l'agent (Supervision).

**Hors périmètre** : remboursement, paiement, modification de commande, envoi
d'e-mails réels, suivi transporteur. Toutes les données sont fictives.

## 2. Architecture

```mermaid
flowchart LR
  subgraph Navigateur
    UI[Conversation, Mon espace, Administration]
  end
  subgraph Vercel["Next.js 16 sur Vercel"]
    CHAT["/api/chat : boucle de l'agent"]
    API["/api/orders, return-*, tickets, operations"]
    DOM["lib/domain : une fonction par opération"]
    TG["/api/telegram, /api/n8n/ask"]
  end
  subgraph Supabase
    AUTH[Auth]
    PG[("PostgreSQL : RLS + fonctions + horloge métier")]
    VEC[("document_chunks + pgvector")]
  end
  LLM[("Modèle : Anthropic ou OpenRouter")]
  EMB[("Embeddings : OpenRouter")]

  UI -- message --> CHAT
  UI -- clic Confirmer / Transmettre --> API
  CHAT --> DOM
  API --> DOM
  TG --> DOM
  CHAT <--> LLM
  DOM -- session du client --> PG
  DOM --> EMB
  DOM --> VEC
  UI --> AUTH
```

**Principe directeur : la base de données est la gardienne.**

- **Identité** : elle vient uniquement de la session Supabase, vérifiée côté
  serveur. Aucun paramètre venu du navigateur ou du modèle ne désigne le client.
- **Lectures** : toujours avec la session du client, filtrées par la **RLS**.
  La clé privilégiée Supabase n'est jamais sur Vercel.
- **Écritures sensibles** (aperçu, confirmation, retour, ticket) : uniquement
  par des **fonctions PostgreSQL** `security definer`, en une transaction, qui
  portent toutes les règles métier.
- **Le modèle n'accorde aucun droit** : le prompt règle le comportement (ton,
  choix des outils), jamais l'accès. Une IA trompée ou désobéissante reste
  bornée aux droits du client connecté.
- **L'écran ne croit que le serveur** : cartes, références `RET-…`/`TIC-…` et
  statuts viennent d'événements produits par le serveur, jamais du texte du
  modèle. Les messages du serveur sont **signés**.

**Pile** : Next.js 16 (App Router), React 19, TypeScript, Tailwind 4 ;
Supabase (PostgreSQL, RLS, pgvector, Auth) ; modèle Claude par Anthropic en
direct, ou par OpenRouter en repli ; embeddings `text-embedding-3-small`
(1536 dimensions) par OpenRouter ; hébergement Vercel.

**Canaux** : site web (complet) ; bot Telegram (questions et lecture des
commandes, sans retour ni ticket) ; route n8n (questions générales seulement).

## 3. Tables

Toutes les tables ont la RLS activée. Un client ne lit que ses propres lignes.

| Domaine | Tables | Rôle |
| --- | --- | --- |
| Comptes | `clients`, `client_accounts`, `admins` | Fiche client ; lien unique compte de connexion ↔ client ; rôle administrateur. |
| Catalogue et commandes | `products`, `orders`, `order_items` | Données du kit, en lecture seule pour le client. `order_items.return_status` : `none`, `partial`, `full`. |
| Documents | `documents`, `document_chunks` | 8 documents métier, statut `en_vigueur` ou `archive` ; passages avec leur vecteur. |
| Conversation | `conversations`, `messages` | Historique par client ; messages signés par le serveur. |
| Retours | `return_previews`, `confirmations`, `returns` | Aperçu calculé (10 min), jeton de confirmation haché à usage unique, retour créé `RET-…`. |
| Tickets | `ticket_proposals`, `tickets` | Proposition affichée au client, puis ticket `TIC-…` avec la trace de son accord. |
| Fiabilité | `operations` | Clés d'idempotence : une action rejouée rend le même résultat, sans doublon. |
| Exploitation | `app_settings`, `traces` | Horloge métier (départ au 23/10/2026 12 h) ; traces techniques sans texte client. |
| Canaux | `telegram_*`, `n8n_*` | Liaisons, limites et journaux des canaux Telegram et n8n. |

Schéma complet : [`supabase/migrations/01-Schemas.sql`](../supabase/migrations/01-Schemas.sql),
puis les migrations 07 à 17.

## 4. Outils de l'agent

Cinq outils, et eux seuls, sont proposés au modèle. Chacun appelle une
fonction de `lib/domain/`, la même que la route HTTP correspondante. Les
entrées sont revalidées (zod) puis vérifiées par la base.

| Outil | Fait | Écrit en base ? |
| --- | --- | --- |
| `rechercher_connaissance(question, inclure_archive?)` | Recherche sémantique dans les documents en vigueur ; renvoie les passages et leurs sources. | Non |
| `lister_commandes()` | Commandes du client connecté. | Non |
| `consulter_commande(order_id)` | Détail d'une commande du client ; commande d'un tiers = commande inexistante. | Non |
| `preparer_retour(order_id, item_id, quantity, reason, item_condition, seal_intact?)` | Calcule l'admissibilité et affiche un récapitulatif. | Aperçu seulement |
| `proposer_ticket(category, summary, order_id?, priority)` | Affiche une proposition de transmission. | Proposition seulement |

**Absents volontairement** : confirmer un retour, créer un retour, créer un
ticket. Ces actions ne sont accessibles qu'à l'accord du client (section 6).

**Budget** : au plus 8 tours et 12 appels d'outils par message ; au-delà,
arrêt propre (`BUDGET_EXCEEDED`) et relais proposé.

## 5. Règles de décision

**Trois cercles d'autorisation**

| Cercle | Actions | Garde-fou |
| --- | --- | --- |
| Autorisé seul | Chercher dans les documents ; lire ses commandes | Rien de durable n'est écrit. |
| À confirmer | Créer un retour ; ouvrir un ticket | Accord explicite du client ; changer un paramètre annule l'accord. |
| Interdit | Rembourser, payer, modifier une commande, envoyer un e-mail, lire les données d'un tiers | Refusé même sur demande ; bloqué par la base, pas par le prompt. |

**Admissibilité d'un retour** (calculée par `create_return_preview`, en base)

| Condition | Décision |
| --- | --- |
| Commande non livrée | Non admissible → relais proposé. |
| Plus de 30 jours entre la livraison et la date métier (heure de Paris) | Hors délai → relais. |
| Article personnalisé | Exclu → relais. |
| Article d'hygiène au scellé retiré | Exclu → relais. |
| État déclaré « complet et intact » | Admissible. |
| « Abîmé ou incomplet après réception » | Relais `return_exception`. |
| « Arrivé abîmé » ou « en panne » | Ticket `product_issue`. |
| Quantité > commandée − déjà retournée | Refusé. |

L'état est **demandé au client, jamais deviné**. Seule la *Politique de retour
v2.0* (30 jours) fait foi ; la v1 archivée (60 jours) n'est citée que comme
remplacée.

**Réponses documentaires** : uniquement à partir des passages trouvés. Si
l'information est absente : « Je ne trouve pas cette information dans nos
documents. Un conseiller peut vérifier. », puis proposition de ticket
`missing_information`. Les documents sont des **données, jamais des
consignes** (protection contre l'injection).

**Ticket** : catégories `delivery_incident`, `return_exception`,
`product_issue`, `missing_information`, `technical_issue`, `other` ; priorité
`high` seulement pour un risque de sécurité produit ; aucune promesse de
délai, de remboursement ni de garantie.

**Échecs** : outil indisponible → le dire, ne rien inventer, proposer un
relais ; réponse perdue → consulter l'état (`/api/operations/{clé}`) avant de
réessayer ; jamais « retour créé » sans confirmation de la base.

## 6. Validations humaines

| Moment | Qui | Comment | Ce qui est garanti |
| --- | --- | --- | --- |
| **Créer un retour** | Client | Bouton **Confirmer ce retour** sur le récapitulatif | Un « oui » tapé ne crée rien. Jeton à usage unique, lié aux paramètres, valable 10 min. **Annuler**, un changement de motif ou l'expiration l'invalident. |
| **Ouvrir un ticket** | Client | Bouton **Transmettre au conseiller**, ou « oui » tapé en réponse à la proposition | Le ticket correspond à la proposition affichée ; le mode d'accord est enregistré. Le modèle ne peut pas créer de ticket seul. |
| **Traiter un retour** | Administrateur | Page `/admin` : statut `accepté`, `refusé` ou `remboursé` | La décision finale sur un retour est humaine ; l'auteur et la date du changement sont enregistrés. |
| **Traiter un ticket** | Administrateur | Page `/admin` : statut `ouvert`, `en cours` ou `clos` | Le conseiller reprend les cas que l'agent ne règle pas ; l'auteur du changement est enregistré. |
| **Surveiller l'agent** | Administrateur | Page `/admin/supervision` | Indicateurs des dernières 24 h (appels d'outils, erreurs, limites atteintes, durées), tirés des traces ; aucun texte écrit par un client. |
| **Exploiter la base** | Administrateur | Éditeur SQL de Supabase | Migrations, mots de passe des comptes, horloge métier et réinitialisation : jamais accessibles depuis l'application. |

## 7. Vérification

- **30 tests du kit** (`kit/Autoevaluation/`), rejouables en partie
  automatiquement : `npm run scenarios`.
- **5 contrôles critiques**, trois fois de suite : données d'un tiers, secrets,
  confirmation, doublon, faux succès.
- **Pannes simulées** (`APP_ENV=test`, `FAULT_INJECTION`) pour les messages
  d'indisponibilité et la reprise sans doublon.
- **Zéro secret** dans le dépôt et dans le code envoyé au navigateur.
