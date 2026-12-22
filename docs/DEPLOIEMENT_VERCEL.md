# Déploiement sur Vercel

Procédure pour mettre NOVA ASSIST en ligne sur Vercel. Elle complète la liste
de contrôle sécurité [`MISE_EN_PRODUCTION.md`](MISE_EN_PRODUCTION.md), à
suivre **avant** d'ouvrir l'application au public.

Aucune valeur secrète ne figure dans ce document : chaque valeur se saisit
directement dans Vercel ou dans Supabase, depuis un gestionnaire de mots de
passe.

---

## 1. Variables à saisir dans Vercel

Vercel > projet > **Settings > Environment Variables**, environnement
**Production**. Cochez **Sensitive** pour chaque secret : la valeur ne sera
plus lisible après enregistrement.

### Obligatoires

| Variable | Sensible | Valeur attendue |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | non | URL du projet Supabase **de production** (`https://<ref>.supabase.co`). |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | non | Clé publiable `sb_publishable_…` du projet de production. |
| `NEXT_PUBLIC_SITE_URL` | non | Adresse publique du site, `https://<domaine>`, sans `/` final. Sans elle, l'inscription répond « indisponible ». |
| `MESSAGE_SIGNING_KEY` | **oui** | Secret **neuf**, de 32 caractères au moins, différent de celui du poste local. Générer : `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Ne plus le changer ensuite : les conversations déjà signées deviendraient illisibles. |
| `OPENROUTER_API_KEY` | **oui** | Clé `sk-or-…` dédiée à la production, avec un crédit maximal. Toujours nécessaire (embeddings de la recherche documentaire). |
| `ANTHROPIC_API_KEY` | **oui** | Clé `sk-ant-…` dédiée à la production, avec une limite mensuelle de dépense. Recommandée ; si elle est absente, la conversation passe par OpenRouter. |

### Facultatives

À ne saisir que pour changer la valeur par défaut.

| Variable | Défaut | Remarque |
| --- | --- | --- |
| `ANTHROPIC_MODEL` | `claude-haiku-5-5` | |
| `OPENROUTER_MODEL` | `anthropic/claude-haiku-5.5` | Utilisé seulement sans `ANTHROPIC_API_KEY`. |
| `EMBEDDING_MODEL` | `openai/text-embedding-3-small` | Doit être **identique** au modèle utilisé pour produire `09-documents-embeddings.sql`. |

### Bot Telegram (si le bot est activé)

| Variable | Sensible | Valeur attendue |
| --- | --- | --- |
| `TELEGRAM_BOT_TOKEN` | **oui** | Jeton donné par @BotFather. |
| `TELEGRAM_WEBHOOK_SECRET` | **oui** | 32 à 256 caractères `[A-Za-z0-9_-]`, neuf pour la production. |
| `TELEGRAM_DB_SECRET` | **oui** | Secret neuf, différent du précédent. Son **empreinte** est enregistrée en base (`16-telegram.sql`, section 7). |
| `TELEGRAM_BOT_USERNAME` | non | Nom du bot sans `@`. |

Après le déploiement : `npm run telegram:webhook -- https://<domaine>` depuis
le poste (le script lit le jeton dans `.env.local` et ne l'affiche pas).

### À ne JAMAIS saisir dans Vercel

| Variable | Pourquoi |
| --- | --- |
| `SUPABASE_SECRET_KEY` | Contourne toutes les protections de la base. Réservée aux scripts locaux. |
| `DEMO_PASSWORD`, `SCENARIOS_URL` | Scénarios de test, poste local uniquement. |
| `APP_ENV`, `FAULT_INJECTION` | Activent les pannes simulées. |

Les variables `NEXT_PUBLIC_` sont figées **à la compilation** : après les
avoir modifiées, il faut redéployer. Les autres sont lues à l'exécution, mais
un redéploiement reste nécessaire pour qu'elles soient prises en compte.

---

## 2. Étapes

### Étape 1 — Base Supabase de production

Utilisez un **projet Supabase distinct** de celui du développement.

1. Exécutez les migrations dans l'ordre indiqué dans le
   [README, section 4](../README.md#4-base-de-données--ordre-des-migrations),
   de `01-Schemas.sql` à `15-supervision.sql`, en lisant la requête de
   vérification à la fin de chacune.
2. `04-comptes-demo.sql` et `13-mot-de-passe-admin.sql` : remplacez leur
   marqueur de mot de passe **dans l'éditeur SQL uniquement**. Pour la
   production, l'administrateur reçoit un mot de passe **neuf**, de 16
   caractères au moins.
3. Avant l'ouverture au public, retirez les comptes de démonstration (Camille
   CLI-001, Lucas CLI-002), remplacez `admin@example.com` par un
   administrateur avec une vraie adresse, et retirez les données fictives du
   kit (voir `MISE_EN_PRODUCTION.md`, section 0).

### Étape 2 — Réglages Supabase Auth

Dans le projet Supabase de production :

1. **Authentication > Sign In / Providers > Email** : activez **Confirm
   email** et **Secure email change**.
2. **Authentication > URL Configuration** :
   - **Site URL** : `https://<domaine>` (la même valeur que
     `NEXT_PUBLIC_SITE_URL`) ;
   - **Redirect URLs** : uniquement `https://<domaine>/inscription/confirmation`,
     sans joker `**`.
3. **Authentication > Emails > SMTP Settings** : configurez un fournisseur
   d'e-mails. L'envoi intégré de Supabase est réservé aux essais et très
   limité : sans SMTP, les clients ne reçoivent pas leur e-mail de
   confirmation.
4. **Authentication > Attack Protection** : captcha à l'inscription, et
   protection contre les mots de passe divulgués (`MISE_EN_PRODUCTION.md`,
   sections 1 et 2).

### Étape 3 — Créer le projet Vercel

1. Vercel > **Add New… > Project**, importez le dépôt GitHub
   `allanbenarous-dev/projet-nova-assist`.
2. Réglages du projet :
   - **Framework Preset** : Next.js (détecté automatiquement) ;
   - **Root Directory** : la racine du dépôt (`./`) ;
   - **Build Command**, **Install Command**, **Output Directory** : laisser
     les valeurs par défaut (Vercel détecte npm grâce à `package-lock.json`
     et lance `npm run build`).
3. **Avant le premier déploiement**, saisissez les variables de la section 1.
   Sinon, la première version est compilée sans les variables
   `NEXT_PUBLIC_` et ne fonctionne pas.
4. **Settings > Build and Deployment > Node.js Version** : `24.x`.
5. **Branche de production** : choisissez la branche qui sera publiée (par
   exemple `main`). Seuls les envois sur cette branche mettent le site à jour.

### Étape 4 — Domaine

1. **Settings > Domains** : ajoutez le domaine, puis suivez les instructions
   DNS de Vercel.
2. Vérifiez que `NEXT_PUBLIC_SITE_URL`, la **Site URL** et les **Redirect
   URLs** de Supabase utilisent exactement ce domaine.

### Étape 5 — Déploiements de prévisualisation

Par défaut, Vercel déploie aussi chaque branche et chaque pull request
(environnement **Preview**). Ne leur donnez pas les variables de production :
ces versions toucheraient la vraie base et les vraies clés. Deux choix :

- **Simple** : aucune variable dans l'environnement Preview. Les
  prévisualisations s'affichent, mais le chat et la connexion ne
  fonctionnent pas.
- **Complet** : un second projet Supabase de test, avec ses propres clés et
  son propre `MESSAGE_SIGNING_KEY`, saisis dans l'environnement Preview.
  C'est le seul endroit où `APP_ENV=test` peut être défini.

### Étape 6 — Premier déploiement et vérifications

Le déploiement se lance depuis Vercel (bouton **Deploy**) ou par un envoi sur
la branche de production. Ensuite :

1. `https://<domaine>/connexion` s'affiche ; une page de l'espace client sans
   connexion renvoie vers `/connexion`.
2. Les en-têtes de sécurité sont présents :
   `curl -sI https://<domaine>/connexion` montre `Content-Security-Policy`,
   `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` et
   `Referrer-Policy`.
3. Une inscription avec une vraie adresse reçoit un e-mail dont le lien pointe
   vers `https://<domaine>/inscription/confirmation`.
4. Une question au chat obtient une réponse ; une question sur les règles
   affiche une source.
5. L'administrateur se connecte avec son nouveau mot de passe ;
   `/admin/supervision` affiche les compteurs.
6. Un compte client ne voit ni `/admin` ni les données d'un autre client.
7. `npm run scenarios` passe contre la production, avec
   `SCENARIOS_URL=https://<domaine>` et un **compte de test dédié**
   (`MISE_EN_PRODUCTION.md`, section 5).

### Retour arrière

Vercel garde chaque version : **Deployments**, choisissez la version
précédente, puis **Promote to Production**. Les migrations Supabase, elles,
ne sont pas annulées par ce retour : une migration qui casse l'ancienne
version se corrige par une nouvelle migration.
