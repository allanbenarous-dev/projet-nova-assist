# Sauvegarde et retour arrière

Ce guide dit quoi sauvegarder, à quel rythme, et comment restaurer NOVA ASSIST
si quelque chose casse. Il complète [`DEPLOIEMENT_VERCEL.md`](DEPLOIEMENT_VERCEL.md)
(section « Retour arrière ») et [`MISE_EN_PRODUCTION.md`](MISE_EN_PRODUCTION.md).

Aucune valeur secrète ne figure ici. Les mots de passe et clés se lisent dans
le gestionnaire de mots de passe, jamais dans un fichier du dépôt.

---

## 0. Ce qu'il faut savoir sur le plan gratuit de Supabase

- **Ne comptez sur aucune sauvegarde de Supabase.** Les sauvegardes
  quotidiennes téléchargeables et la restauration à un instant précis (PITR)
  sont réservées aux offres payantes. Sur le plan gratuit, **la seule
  sauvegarde est celle que vous faites vous-même** avec ce guide.
- **Un projet inactif est mis en pause** au bout d'une semaine environ sans
  activité. Il se relance depuis le tableau de bord, mais seulement pendant un
  temps limité : au-delà, les données ne sont plus récupérables par ce moyen.
  Vérifiez les conditions en vigueur sur la page des offres Supabase.
- **Une seule base pour le développement et la production.** Aujourd'hui, le
  poste local et le site en ligne utilisent la même base. Un test, un script
  ou une migration lancés en local modifient donc les vraies données. C'est la
  première raison de sauvegarder **avant** toute manipulation, et la meilleure
  raison de créer plus tard une base distincte pour la production.

---

## 1. Quoi sauvegarder

| Élément | Où il vit | Comment le sauvegarder | Si on le perd |
| --- | --- | --- | --- |
| **Données de la base** : clients, commandes, retours, tickets, conversations, messages, traces, réglages | Supabase, schéma `public` | Export `data.sql` (section 3) | Perte définitive : rien d'autre ne les contient. |
| **Comptes de connexion** (e-mails, mots de passe chiffrés) | Supabase, schéma `auth` | Inclus dans `data.sql` | Les clients ne peuvent plus se connecter ; il faut recréer les comptes. |
| **Structure de la base** : tables, fonctions, règles RLS | Supabase | Export `schema.sql`, et les migrations dans Git | Se reconstruit avec les migrations `01` à `15`, mais sans les données. |
| **`MESSAGE_SIGNING_KEY`** | Vercel (illisible après saisie), `.env.local` | **Gestionnaire de mots de passe** | Toutes les conversations signées deviennent illisibles, même restaurées. |
| **Autres secrets** : clés Supabase, `OPENROUTER_API_KEY`, mot de passe administrateur, mot de passe de la base | Vercel, Supabase | Gestionnaire de mots de passe | Les clés se régénèrent, mais il faut les ressaisir partout. |
| **Réglages Supabase Auth** : Site URL, Redirect URLs, SMTP, captcha | Tableau de bord Supabase | Les noter dans une fiche à côté des secrets | À refaire à la main dans un nouveau projet. |
| **Code** | Git, sur le poste et sur GitHub | Étiquettes et envoi sur GitHub (section 5) | Voir section 5. |
| **Documents et embeddings** | `kit/Documents/`, `supabase/migrations/09-documents-embeddings.sql` | Dans Git | Se régénèrent (`npm run docs:import`), avec un coût OpenRouter. |

L'application n'utilise pas le stockage de fichiers de Supabase (Storage) :
il n'y a pas de fichiers à sauvegarder en plus de la base.

---

## 2. À quel rythme

| Moment | Sauvegarde | Conservation |
| --- | --- | --- |
| **Avant chaque migration** ou script SQL lancé à la main | Obligatoire | 3 mois |
| **Avant chaque mise en ligne** qui touche aux données | Obligatoire | 3 mois |
| **Chaque semaine**, même jour | Systématique | Les 8 dernières |
| **Chaque mois**, la première de la semaine | Gardée à part | 12 mois |
| **Chaque jour**, une fois de vrais clients inscrits | À automatiser (voir ci-dessous) | Les 7 dernières |

**Où les ranger :** hors du poste et hors du dépôt Git, dans un espace
chiffré (disque chiffré, coffre de fichiers). Un export contient des données
personnelles (e-mails, noms, adresses, conversations) : il obéit aux mêmes
règles de protection que la base elle-même, et sa durée de conservation doit
respecter le RGPD. **Ne l'ajoutez jamais à Git.**

**Automatiser plus tard :** une tâche planifiée (par exemple une GitHub Action
quotidienne) peut lancer les commandes de la section 3 avec l'adresse de la
base rangée en secret chiffré. Le plus important n'est pas l'automatisation,
mais de **vérifier régulièrement qu'une restauration fonctionne** (section 4.4).

---

## 3. Faire une sauvegarde

Cette procédure **lit** la base sans la modifier.

### 3.1 Prérequis

- **L'adresse de connexion de la base** : Supabase > bouton **Connect** >
  **Session pooler** (compatible IPv4). Elle a la forme
  `postgresql://postgres.<ref>:[MOT-DE-PASSE]@aws-…pooler.supabase.com:5432/postgres`.
  Le mot de passe est celui de la base, dans le gestionnaire de mots de passe
  (il se réinitialise dans **Project Settings > Database** si on l'a perdu).
- **Docker Desktop lancé** : la commande `supabase db dump` s'appuie dessus.
- Node : celui du kit suffit (`../.runtime/bin`), la CLI Supabase s'utilise
  avec `npx`.

### 3.2 Commandes

Depuis un terminal, **hors du dossier du dépôt** :

```sh
# Le mot de passe ne doit pas rester dans l'historique du terminal :
# saisissez l'adresse avec read, elle ne s'affiche pas.
read -s SUPABASE_DB_URL && export SUPABASE_DB_URL

DOSSIER="nova-sauvegarde-$(date +%Y-%m-%d-%H%M)"
mkdir "$DOSSIER" && cd "$DOSSIER"

npx supabase db dump --db-url "$SUPABASE_DB_URL" -f roles.sql --role-only
npx supabase db dump --db-url "$SUPABASE_DB_URL" -f schema.sql
npx supabase db dump --db-url "$SUPABASE_DB_URL" -f data.sql --use-copy --data-only

unset SUPABASE_DB_URL
```

Les trois fichiers vont ensemble : `roles.sql` (rôles), `schema.sql`
(structure) et `data.sql` (contenu, comptes de connexion compris).

### 3.3 Vérifier l'export tout de suite

```sh
ls -lh                                   # aucun fichier vide
grep -c "^COPY" data.sql                 # plusieurs dizaines de tables
grep -E "^COPY (public\.(clients|orders|messages|conversations)|auth\.users) " data.sql
```

Les cinq tables de la dernière commande doivent apparaître. Si `auth.users`
manque, l'export ne contient pas les comptes de connexion : ne le considérez
pas comme une sauvegarde complète.

Notez enfin, à côté de l'export, la **version du code** en ligne (étiquette
Git, par exemple `v1.0`) et la **dernière migration** exécutée. Une
restauration se fait toujours avec le code de la même époque.

---

## 4. Restaurer

### 4.1 Choisir le bon cas

| Situation | Que faire |
| --- | --- |
| Quelques lignes effacées ou abîmées | 4.2 : reprendre ces lignes dans `data.sql`. |
| Base perdue, corrompue, ou projet supprimé | 4.3 : restaurer dans un **nouveau** projet, puis y brancher le site. |
| Une migration a cassé le site | Corriger par une **nouvelle** migration. Restaurer seulement si des données ont été détruites. |
| Projet mis en pause | Le relancer depuis le tableau de bord Supabase. Pas besoin de restaurer. |

**Ne restaurez jamais par-dessus la base en service.** Restaurez dans un
projet neuf, vérifiez, puis basculez le site. Si quelque chose se passe mal,
l'ancienne base est toujours là.

### 4.2 Récupérer quelques lignes

1. Ouvrez `data.sql` et repérez le bloc `COPY public.<table> …` concerné.
2. Rédigez, à partir des lignes voulues, des `INSERT` ou `UPDATE` ciblés.
3. **Faites d'abord une sauvegarde de l'état actuel** (section 3), puis
   exécutez ces requêtes dans l'éditeur SQL de Supabase, dans une transaction
   (`begin; … commit;`), en vérifiant le résultat avant le `commit`.

### 4.3 Restaurer toute la base dans un nouveau projet

1. **Créer un projet Supabase**, dans la même région si possible. Le plan
   gratuit limite le nombre de projets actifs : il peut falloir en mettre un
   autre en pause.
2. **Installer `psql`** (sur Mac : `brew install libpq`).
3. **Charger l'export**, avec l'adresse de connexion du **nouveau** projet :

   ```sh
   read -s NOUVELLE_DB_URL && export NOUVELLE_DB_URL
   cd nova-sauvegarde-AAAA-MM-JJ-HHMM

   psql \
     --single-transaction \
     --variable ON_ERROR_STOP=1 \
     --file roles.sql \
     --file schema.sql \
     --command 'SET session_replication_role = replica' \
     --file data.sql \
     --dbname "$NOUVELLE_DB_URL"

   unset NOUVELLE_DB_URL
   ```

   Tout passe en une seule transaction : en cas d'erreur, rien n'est écrit,
   et on peut corriger puis relancer.
4. **Refaire les réglages Auth** du nouveau projet (Site URL, Redirect URLs,
   SMTP, confirmation de l'e-mail, captcha) d'après votre fiche :
   [`DEPLOIEMENT_VERCEL.md`](DEPLOIEMENT_VERCEL.md), étape 2.
5. **Brancher le site** : dans Vercel, remplacez `NEXT_PUBLIC_SUPABASE_URL` et
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` par celles du nouveau projet.
   **Gardez la même `MESSAGE_SIGNING_KEY`.** Puis redéployez : les variables
   `NEXT_PUBLIC_` sont figées à la compilation.
6. **Vérifier** :
   - l'administrateur se connecte et `/admin/supervision` affiche des
     compteurs cohérents avec l'ancienne base ;
   - un client de test retrouve ses commandes, ses retours, ses tickets ;
   - une **ancienne conversation** s'affiche : c'est la preuve que la clé de
     signature est la bonne ;
   - le chat répond et cite une source sur une question de règles.

**Sans aucun export**, il ne reste que les migrations `01` à `15` (README,
section 4) : elles reconstruisent la structure et les données de
démonstration, mais **toutes les données réelles sont perdues**.

### 4.4 Tester la restauration régulièrement

Une sauvegarde jamais restaurée n'est pas une sauvegarde. **Une fois par
trimestre**, et après tout changement de la procédure, faites l'exercice 4.3
dans un projet de test, jusqu'aux vérifications de l'étape 6 (sans l'étape 5,
qui bascule le site). Supprimez ensuite ce projet : il contient des données
personnelles.

---

## 5. Le code : versions et retour arrière

### 5.1 Marquer chaque version mise en ligne

Chaque mise en ligne reçoit une **étiquette Git** annotée, posée sur
l'enregistrement exact qui a été déployé :

```sh
git tag -a v1.1 -m "v1.1 : <ce qui change>"
git push origin <branche> v1.1      # copie sur GitHub, hors du poste
```

Tant qu'une étiquette n'est pas envoyée sur GitHub, elle n'existe que sur le
poste. Elle ne protège alors pas contre la perte de l'ordinateur.

`git tag` liste les versions ; `git show v1.0` montre ce que contient l'une
d'elles.

### 5.2 Revenir en arrière sur le site, tout de suite

Vercel garde chaque déploiement. **Deployments** > déploiement précédent >
**Promote to Production** (ou **Instant Rollback**). Le retour est immédiat
et ne touche pas à Git. Sur le plan Hobby, Vercel peut limiter ce retour
instantané au déploiement de production précédent ; pour revenir plus loin,
utilisez 5.4.

### 5.3 Annuler des changements dans le code, sans perdre l'historique

Utilisez **`git revert`**. Il ajoute un nouvel enregistrement qui annule les
changements, et l'historique reste complet : on voit ce qui a été fait, puis
annulé.

```sh
git revert <identifiant>            # annule un enregistrement précis
git revert --no-commit v1.0..HEAD   # annule tout ce qui suit v1.0…
git commit -m "Retour à v1.0 : <raison>"   # …en un seul enregistrement
```

**À ne pas faire** : `git reset --hard` suivi d'un `git push --force`. Cela
efface l'historique, sur le poste comme sur GitHub.

### 5.4 Redéployer une ancienne version

Sans toucher à la branche en cours, on sort l'ancienne version dans un
dossier à part, puis on la déploie :

```sh
git worktree add ../nova-assist-v1.0 v1.0
cp -R .vercel ../nova-assist-v1.0/        # même projet Vercel
cd ../nova-assist-v1.0
npx vercel deploy --prod
cd - && git worktree remove ../nova-assist-v1.0
```

Pour repartir de cette version et la corriger : `git switch -c correctif-v1.0 v1.0`.

### 5.5 Le code et la base ne reviennent pas en arrière ensemble

Revenir à une ancienne version du code **ne défait aucune migration**. Avant
de revenir en arrière, vérifiez que l'ancienne version fonctionne avec la
base actuelle. Une migration qui pose problème se corrige par une nouvelle
migration, jamais en restaurant toute la base, sauf si des données ont été
détruites (section 4).

---

## 6. Liste de contrôle

- [ ] Le mot de passe de la base, `MESSAGE_SIGNING_KEY` et les autres secrets
      sont dans le gestionnaire de mots de passe.
- [ ] Les réglages Supabase Auth sont notés dans une fiche.
- [ ] Une sauvegarde a été faite et vérifiée (3.3) avant la mise en production.
- [ ] Le rangement des exports est chiffré et hors du dépôt.
- [ ] Un rappel hebdomadaire de sauvegarde est en place.
- [ ] Une restauration d'essai (4.4) a réussi au moins une fois.
- [ ] L'étiquette de la version en ligne est envoyée sur GitHub.
