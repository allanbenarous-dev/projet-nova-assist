# NOVA ASSIST

Assistant de support client pour NOVA MARKET. Un client connecté discute avec
un agent IA qui suit ses commandes, répond sur les règles de la boutique en
citant ses sources, prépare un retour (que le client confirme d'un clic) et
transmet une demande à un conseiller. Un espace administrateur gère les
retours et les tickets et suit l'agent en service (page Supervision).

- **Application** : Next.js 16 (App Router, `cacheComponents`), React 19,
  TypeScript, Tailwind CSS 4.
- **Base de données et comptes** : Supabase (Postgres, RLS, pgvector, Auth).
- **Modèle** : Anthropic (direct) ou OpenRouter ; embeddings via OpenRouter.

> Next.js 16 diffère des versions précédentes. Avant d'écrire du code Next,
> lisez le guide concerné dans `node_modules/next/dist/docs/` (voir `AGENTS.md`).

## Sommaire

1. [Prérequis](#1-prérequis)
2. [Installation](#2-installation)
3. [Variables d'environnement](#3-variables-denvironnement)
4. [Base de données : ordre des migrations](#4-base-de-données--ordre-des-migrations)
   - [Création des comptes](#création-des-comptes)
   - [Import et indexation des documents](#import-et-indexation-des-documents)
5. [Lancement](#5-lancement)
6. [Tests et vérifications](#6-tests-et-vérifications)
7. [Organisation du code](#7-organisation-du-code)
8. [Mise en production (déploiement)](#8-mise-en-production-déploiement)
9. [Bot Telegram](#9-bot-telegram)
10. [Réinitialisation des données](#10-réinitialisation-des-données)

## 1. Prérequis

- **Node.js 24** ou plus récent, et npm.
- Un **projet Supabase** (l'offre gratuite suffit pour développer), avec accès
  à l'éditeur SQL.
- Une **clé OpenRouter** (toujours nécessaire : embeddings de la recherche
  documentaire) et, de préférence, une **clé Anthropic** pour le modèle de
  conversation.
- Git.

## 2. Installation

```sh
git clone https://github.com/allanbenarous-dev/projet-nova-assist.git
cd projet-nova-assist
npm ci
cp .env.example .env.local
```

Remplissez ensuite `.env.local` (section 3). Ce fichier est ignoré par Git :
ne mettez jamais une valeur secrète dans un fichier suivi.

## 3. Variables d'environnement

Toutes sont décrites dans [`.env.example`](.env.example). Seules les
variables `NEXT_PUBLIC_` sont envoyées au navigateur : aucun secret ne doit
porter ce préfixe.

### Application

| Variable | Obligatoire | Rôle |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | oui | URL du projet Supabase (Project Settings > API). |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | oui | Clé publiable `sb_publishable_…` (panneau **Connect** de Supabase). |
| `NEXT_PUBLIC_SITE_URL` | en production | Adresse publique du site, `https://…` sans `/` final. Sert au lien de confirmation d'inscription. En local : `http://localhost:3000` par défaut. |
| `MESSAGE_SIGNING_KEY` | oui | Secret aléatoire de 32 caractères au moins, **différent pour chaque environnement**. Signe les messages écrits par le serveur ; sans lui, le chat répond « indisponible ». Le changer rend illisibles les conversations déjà signées. |
| `OPENROUTER_API_KEY` | oui | Clé `sk-or-…`. Embeddings de la recherche documentaire, et modèle de conversation si `ANTHROPIC_API_KEY` est vide. |
| `ANTHROPIC_API_KEY` | recommandée | Clé `sk-ant-…`. Si elle est définie, la conversation passe par Anthropic en direct. |
| `ANTHROPIC_MODEL` | non | Modèle Anthropic (défaut : `claude-haiku-5-5`). |
| `OPENROUTER_MODEL` | non | Modèle OpenRouter (défaut : `anthropic/claude-haiku-5.5`). |
| `EMBEDDING_MODEL` | non | Modèle d'embeddings (défaut : `openai/text-embedding-3-small`, 1536 dimensions). Doit être **le même** à l'import des documents et dans l'application. |

### Bot Telegram (facultatif, migration 16)

| Variable | Obligatoire | Rôle |
| --- | --- | --- |
| `TELEGRAM_BOT_TOKEN` | pour Telegram | Jeton donné par @BotFather. **Secret : ne jamais l'afficher.** |
| `TELEGRAM_WEBHOOK_SECRET` | pour Telegram | 32 à 256 caractères `[A-Za-z0-9_-]`. Renvoyé par Telegram à chaque appel du webhook et vérifié par `/api/telegram`. |
| `TELEGRAM_DB_SECRET` | pour Telegram | Secret présenté aux fonctions `telegram_*` de la base, **différent** du précédent. La base n'en garde que l'empreinte (section 7 de `16-telegram.sql`). |
| `TELEGRAM_BOT_USERNAME` | non | Nom du bot sans `@`, pour le lien « Ouvrir Telegram » de Mon espace. |

Sans ces trois secrets, `/api/telegram` répond 503 et le reste du site
fonctionne normalement. Voir [section 9](#9-bot-telegram).

Générer `MESSAGE_SIGNING_KEY` :

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Scripts locaux uniquement (jamais sur un hébergeur)

| Variable | Rôle |
| --- | --- |
| `SUPABASE_SECRET_KEY` | Clé `sb_secret_…`, réservée aux scripts de `scripts/`. Jamais importée par `app/` ou `lib/`. |
| `DEMO_PASSWORD` | Mot de passe des comptes de démonstration, pour `npm run scenarios`. |
| `SCENARIOS_URL` | Application testée par les scénarios (défaut : `http://localhost:3000`). |

### Pannes simulées (environnement de test uniquement)

| Variable | Rôle |
| --- | --- |
| `APP_ENV` | `test` active les pannes simulées. **Ne jamais définir en production.** |
| `FAULT_INJECTION` | Liste séparée par des virgules : `orders_503`, `search_503`, `returns_503`, `returns_lost_response`. |

## 4. Base de données : ordre des migrations

Les migrations sont dans [`supabase/migrations/`](supabase/migrations/). Elles
s'exécutent **à la main, dans l'éditeur SQL de Supabase, dans l'ordre
du tableau**. Chacune est relançable et tourne en une seule transaction (tout
ou rien). Son en-tête indique ses prérequis ; la plupart se terminent par une
requête de vérification avec le résultat attendu.

| # | Fichier | Contenu | À savoir |
| --- | --- | --- | --- |
| 1 | `01-Schemas.sql` | Tables, pgvector, RLS | |
| 2 | `02-Donnees.sql` | Données fictives du kit (clients, produits, commandes) | Démonstration uniquement. |
| 3 | `03-comptes.sql` | Liaison compte Auth → fiche client | |
| 4 | `04-comptes-demo.sql` | Comptes de démonstration Camille (CLI-001) et Lucas (CLI-002) | **Remplacez `__MOT_DE_PASSE_DEMO__`** dans l'éditeur, juste avant d'exécuter, par la valeur de `DEMO_PASSWORD`. Le script refuse de tourner sinon. |
| 5 | `04-traces.sql` | Écriture des traces techniques | |
| 6 | `05-recherche-documents.sql` | Recherche plein texte | |
| 7 | `06-documents.sql` | Contenu des 8 documents métier | Produit par `npm run docs:sql`. |
| 8 | `07-retours.sql` | Horloge métier, aperçu et confirmation des retours | |
| 9 | `08-tickets.sql` | Proposition et création des tickets | |
| 10 | `09-documents-embeddings.sql` | Documents avec embeddings (fichier volumineux) | Produit par `npm run docs:import`. Si l'éditeur SQL refuse sa taille, exécutez-le avec `psql`. |
| 11 | `10-recherche-semantique.sql` | Recherche sémantique | |
| 12 | `11-inscription-clients.sql` | Inscription : fiche `CLI-…` créée à la confirmation de l'e-mail | |
| 13 | `12-administration.sql` | Rôle administrateur, page `/admin`, compte `admin@example.com` | **Exécutez la suivante immédiatement après** : celle-ci donne provisoirement à l'administrateur le mot de passe de démonstration. |
| 14 | `13-mot-de-passe-admin.sql` | Mot de passe propre à l'administrateur | **Remplacez `__MOT_DE_PASSE_ADMIN__`** juste avant d'exécuter, par un mot de passe neuf (16 caractères au moins) rangé dans un gestionnaire de mots de passe. |
| 15 | `14-messages-signes-et-quotas.sql` | Messages signés, quotas par utilisateur | À déployer en même temps que le code et `MESSAGE_SIGNING_KEY`. |
| 16 | `15-supervision.sql` | Page Supervision (`/admin/supervision`) | |
| 17 | `16-telegram.sql` | Bot Telegram : liaison par code, limites, accès en lecture aux commandes du client lié | Puis enregistrez l'**empreinte** de `TELEGRAM_DB_SECRET` (section 7 du fichier). |
| 18 | `17-n8n.sql` | Accès n8n à l'agent (questions générales, sans compte), route `/api/n8n/ask` | Facultative. Puis enregistrez l'**empreinte** de `N8N_API_KEY` (section 5 du fichier). |

Ne remplacez les mots de passe **que dans l'éditeur SQL**, jamais dans les
fichiers : ils ne doivent pas arriver dans Git.

`scripts/regler-horloge.sql` (hors migrations) règle l'horloge métier pour
rejouer les tests de délai de retour.

### Création des comptes

Les comptes sont créés par les migrations, sans passer par l'inscription :

| Compte | Identifiant | Créé par | Mot de passe |
| --- | --- | --- | --- |
| Cliente Camille (CLI-001) | `client01@example.com` | `04-comptes-demo.sql` | `DEMO_PASSWORD`, saisi à la place de `__MOT_DE_PASSE_DEMO__` dans l'éditeur SQL |
| Client Lucas (CLI-002) | `client02@example.com` | `04-comptes-demo.sql` | idem |
| Administrateur | `admin@example.com` | `12-administration.sql` | Choisi dans `13-mot-de-passe-admin.sql` (`__MOT_DE_PASSE_ADMIN__`) |

1. Exécutez `03-comptes.sql` (liaison compte de connexion → fiche client),
   puis `04-comptes-demo.sql` avec le mot de passe remplacé **dans l'éditeur
   uniquement**.
2. Exécutez `12-administration.sql`, puis **aussitôt** `13-mot-de-passe-admin.sql`.
3. Vérifiez en vous connectant sur `/connexion` avec chaque compte.

Un nouveau client peut aussi s'inscrire sur `/inscription` : après la
confirmation de son e-mail, la migration 11 lui crée une fiche `CLI-…` vide
(aucune commande).

Pour changer un mot de passe plus tard : Supabase > **Authentication > Users**,
ou l'utilisateur lui-même une fois connecté. Ne l'écrivez jamais dans un
fichier du dépôt.

### Import et indexation des documents

Les 8 documents métier sont dans `kit/Documents/`. C'est la seule source
indexée : ni l'autoévaluation, ni le document piège, ni les données clients ne
doivent l'être. Les deux scripts appliquent une **liste blanche** et s'arrêtent
s'ils rencontrent un document de test.

**Import** : le texte des documents est découpé en passages.

```sh
npm run docs:sql      # régénère supabase/migrations/06-documents.sql
```

**Indexation** : chaque passage reçoit un embedding (vecteur de 1536
dimensions, modèle `EMBEDDING_MODEL`, via OpenRouter). Il faut donc
`OPENROUTER_API_KEY` dans `.env.local`, et l'appel consomme quelques centimes.

```sh
npm run docs:import   # régénère supabase/migrations/09-documents-embeddings.sql
```

Aucun de ces scripts n'écrit dans la base. Exécutez ensuite, dans l'éditeur
SQL, `06-documents.sql` puis `09-documents-embeddings.sql` (avec `psql` si
l'éditeur refuse sa taille), puis `05-recherche-documents.sql` et
`10-recherche-semantique.sql` si ce n'est pas déjà fait. L'agent cherche
alors par similarité des vecteurs (pgvector, fonction `match_document_chunks`
de la migration 10), qui remplace la recherche plein texte de la migration 05.
Seuls les documents « en vigueur » lui sont renvoyés ; la politique de retour
v1 est importée comme « archive » et n'est lue que si on la demande.

Changer `EMBEDDING_MODEL` impose de réimporter : le modèle doit être le même à
l'import et dans l'application.

## 5. Lancement

```sh
npm run dev      # développement : http://localhost:3000
npm run build    # compilation de production
npm start        # sert la compilation de production
```

Comptes disponibles après les migrations : voir
[Création des comptes](#création-des-comptes). Le compte administrateur ouvre
le menu **Administration** : retours, tickets, Supervision.

## 6. Tests et vérifications

```sh
npm run lint            # ESLint
npx tsc --noEmit        # types TypeScript
npm run build           # doit passer sans erreur
npm audit --omit=dev    # aucune vulnérabilité haute ni critique
```

### Scénarios automatiques

Rejouent, contre une application qui tourne, les tests de
`kit/Autoevaluation/30-tests-avec-attendus.md` jouables avec les deux comptes
de démonstration (sans créer de ticket ni de retour).

```sh
npm run dev                                       # dans un premier terminal
npm run scenarios                                 # tous les tests gardés, une fois
npm run scenarios -- --critiques                  # contrôles critiques, 3 fois
npm run scenarios -- --critiques --repetitions 5
```

Ils appellent le vrai modèle : chaque exécution consomme des crédits.

### Pannes simulées

Pour vérifier les messages de panne à l'écran :

```sh
APP_ENV=test FAULT_INJECTION=orders_503 npm run dev
```

Les tests manuels et leurs résultats attendus sont dans `kit/Autoevaluation/`.

## 7. Organisation du code

```
app/
  (espace)/            pages derrière connexion : conversation, mon-espace, admin
  api/                 routes JSON ; /api/chat diffuse la réponse de l'agent (NDJSON) ;
                       /api/telegram reçoit le webhook du bot
  connexion/, inscription/, deconnexion/
lib/
  agent/               boucle de l'agent (Anthropic ou OpenRouter), outils, prompt
  domain/              accès aux données via les fonctions Postgres (droits vérifiés en base)
  telegram/            canal Telegram : webhook, liaison, profil d'agent réduit
  supabase/            clients Supabase navigateur et serveur
proxy.ts               rafraîchit la session, ferme l'espace client sans connexion
supabase/migrations/   schéma, données et fonctions (section 4)
scripts/               génération des documents, scénarios automatiques
docs/                  architecture, UX, mise en production, déploiement
kit/                   cahier des charges et ressources du challenge
epics/, prd/, _bmad/   besoins, stories et outillage BMAD (méthode de travail)
```

Principes à respecter :

- Les **droits sont vérifiés en base** (RLS et fonctions `security definer`),
  jamais par le modèle ni par l'interface.
- Les **traces** ne contiennent aucun texte écrit par un client.
- Les **erreurs** suivent un contrat unique `{ error: { code, message, retryable } }`
  (`lib/errors.ts`).

## 8. Mise en production (déploiement)

L'application est hébergée sur **Vercel** ; la base reste sur **Supabase**.
En résumé :

1. **Base** : exécutez les migrations dans l'ordre de la section 4, sur le
   projet Supabase de production.
2. **Supabase Auth** : confirmation des e-mails activée, **Site URL** et
   **Redirect URLs** sur l'adresse du site, SMTP configuré.
3. **Vercel** : importez le dépôt GitHub (framework Next.js, Node.js `24.x`),
   puis saisissez les variables d'environnement **avant** le premier
   déploiement, en cochant **Sensitive** pour chaque secret.
   `SUPABASE_SECRET_KEY` et `DEMO_PASSWORD` ne vont **jamais** sur Vercel.
4. **Déployez** : chaque envoi sur la branche de production publie le site.
5. **Vérifiez** : connexion, conversation, retour, ticket, page Supervision,
   puis `SCENARIOS_URL=https://<domaine> npm run scenarios`.
6. **Telegram** (facultatif) : `npm run telegram:webhook -- https://<domaine>`.

Détails :

- Variables exactes, étapes et retour arrière :
  [`docs/DEPLOIEMENT_VERCEL.md`](docs/DEPLOIEMENT_VERCEL.md).
- Liste de contrôle sécurité : [`docs/MISE_EN_PRODUCTION.md`](docs/MISE_EN_PRODUCTION.md).
- Sauvegarde et restauration de la base : [`docs/SAUVEGARDE.md`](docs/SAUVEGARDE.md).
- Consignes d'exploitation (erreurs, coûts, protection et suppression des
  données, restauration, retour arrière) : [`docs/EXPLOITATION.md`](docs/EXPLOITATION.md).

## 9. Bot Telegram

Un client écrit au bot ; l'agent lui répond, sans n8n. Le webhook
`POST /api/telegram` vérifie l'en-tête `X-Telegram-Bot-Api-Secret-Token`, répond
tout de suite à Telegram, puis fait travailler l'agent et répond par l'API Bot.

**Liaison.** Dans Mon espace, « Lier Telegram » affiche un code à usage unique,
valable 10 minutes. Le client l'envoie au bot (ou ouvre le lien « Ouvrir
Telegram », qui l'envoie pour lui). Un compte = un chat. `/delier` sur
Telegram, ou « Délier Telegram » dans Mon espace, retire le lien.

**Sans lien**, le bot ne répond qu'aux questions générales (documents) : les
outils de commandes ne sont pas proposés au modèle, et la base refuse de toute
façon. **Avec lien**, il consulte en lecture les commandes du client lié. Les
retours et les tickets restent sur le site : ils exigent un clic du client.

**Sans clé de service.** Le webhook appelle Supabase avec la clé publiable
(rôle `anon`). Ce rôle ne voit aucune table ; seules les fonctions `telegram_*`
lui sont ouvertes, et chacune exige `TELEGRAM_DB_SECRET`, dont la base ne
garde que l'empreinte.

**Limites, vérifiées en base avant tout appel au modèle :** 10 messages par
minute et 100 par jour par chat ; 300 messages par heure pour l'ensemble des
chats non liés ; 5 codes erronés par chat et 100 au total par heure ; 5 codes
créés par compte et par heure. Seules les conversations privées sont traitées.

**Mise en route :**

1. Créez le bot avec @BotFather ; mettez son jeton dans `TELEGRAM_BOT_TOKEN`.
2. Générez `TELEGRAM_WEBHOOK_SECRET` et `TELEGRAM_DB_SECRET` (commande de la
   section 7 de `16-telegram.sql`), puis saisissez-les dans Vercel.
3. Exécutez `16-telegram.sql`, puis enregistrez l'empreinte de
   `TELEGRAM_DB_SECRET` (section 7 du fichier).
4. Déployez, puis enregistrez le webhook : `npm run telegram:webhook -- https://<domaine>`.
   Le script n'affiche jamais le jeton.

## 10. Réinitialisation des données

Pour rejouer les tests avec des comptes « neufs » (par exemple retester un
retour sur CMD-0001), dans l'éditeur SQL de Supabase :

1. **Sauvegardez** la base ([`docs/SAUVEGARDE.md`](docs/SAUVEGARDE.md)) : la
   suppression est définitive.
2. Exécutez [`scripts/reinitialiser-donnees.sql`](scripts/reinitialiser-donnees.sql).
   Pour Camille et Lucas, il supprime les retours, tickets, conversations et
   messages, et remet l'état de retour des articles à « none ». Il garde les
   comptes, les commandes, les produits et les documents. La requête finale
   doit afficher `0` partout.
3. Exécutez [`scripts/regler-horloge.sql`](scripts/regler-horloge.sql) pour
   ramener la date métier au 23/10/2026 (délais de retour du kit).
4. Si les commandes ou les produits ont été modifiés à la main, relancez
   `02-Donnees.sql` : il remet les 30 commandes et les produits aux valeurs
   du kit.

Pour d'autres clients, remplacez partout `('CLI-001', 'CLI-002')` dans le script.
Pour repartir de zéro sur toute la base, créez un nouveau projet Supabase et
rejouez les migrations de la section 4.

