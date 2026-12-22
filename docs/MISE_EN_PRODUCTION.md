# Mise en production — liste de contrôle sécurité

Issue de l'audit de sécurité du 2026-12-09. Les points C1, I1 et I2 sont déjà
corrigés dans le code (migrations 13 et 14, `lib/messages.ts`). Les points
ci-dessous restent **à faire avant d'ouvrir l'application au public**.

Cochez chaque case une fois le point fait **et vérifié**.

Étapes de déploiement et variables exactes : [`DEPLOIEMENT_VERCEL.md`](DEPLOIEMENT_VERCEL.md).

---

## 0. Préalables (corrections déjà écrites, à déployer)

- [ ] Exécuter `supabase/migrations/13-mot-de-passe-admin.sql` avec un mot de
      passe administrateur **neuf**, de 16 caractères au moins, rangé dans un
      gestionnaire de mots de passe (jamais dans Git ni dans `.env.local`).
- [ ] Exécuter `supabase/migrations/14-messages-signes-et-quotas.sql`.
- [ ] Définir `MESSAGE_SIGNING_KEY` sur l'hébergeur (Vercel) : une valeur
      **différente** de celle du poste local, 32 caractères au moins.
      Sans elle, le chat répond « indisponible ».
- [ ] Activer la **MFA** (TOTP) pour le compte administrateur, puis exiger
      `aal2` dans `public.is_admin()` (`auth.jwt() ->> 'aal' = 'aal2'`).
      Pas fait plus tôt : l'application n'a pas encore d'écran d'enrôlement MFA.
- [ ] Retirer de la base de production les comptes de démonstration
      (Camille CLI-001, Lucas CLI-002), `admin@example.com` (remplacé par un
      administrateur avec une vraie adresse) et les données fictives du kit.

## 1. C2 — Limite de débit et plafond de coût du chat (critique)

Risque : `/api/chat` n'a aucune limite par utilisateur ou par IP, et
l'inscription est ouverte. Un script peut créer des comptes et enchaîner les
messages : chaque message coûte jusqu'à 8 tours de modèle et des embeddings.
Le quota de la migration 14 (400 messages par heure et par compte) borne le
stockage, pas la dépense.

- [ ] Limite par utilisateur **avant** l'appel au modèle, dans `/api/chat` :
      par exemple 10 messages par minute et 100 par jour. Elle doit se trouver
      dans un stockage partagé entre instances (table Postgres avec fonction
      atomique, ou Upstash Redis), pas en mémoire.
- [ ] Limite par IP sur `/api/chat`, `/connexion` et `/inscription` (pare-feu
      Vercel ou middleware) pour freiner la création de comptes en masse.
- [ ] Captcha à l'inscription (Supabase Auth > Attack Protection : hCaptcha
      ou Turnstile).
- [ ] **Plafond de dépense** chez le fournisseur : limite mensuelle sur la clé
      Anthropic (Console > Limits) et sur la clé OpenRouter (crédit maximal par
      clé), avec une alerte e-mail.
- [ ] Réduire `max_tokens` (16 000 aujourd'hui, `lib/agent/boucle-anthropic.ts`)
      à la taille réelle d'une réponse de support (environ 1 024).
- [ ] Vérifier : au-delà de la limite, la réponse est **429** avec un message
      clair, et aucun appel au modèle n'apparaît dans les traces.

## 2. I3 — Force brute sur la connexion (important)

Risque : `signInWithPassword` est appelé depuis le serveur Next.js. Supabase
ne voit donc que l'IP du serveur : soit tous les clients sont bloqués ensemble,
soit un attaquant n'est pas ralenti individuellement.

- [ ] Limite applicative dans `app/connexion/actions.ts`, par IP du client
      (`x-forwarded-for` fourni par Vercel) **et** par adresse e-mail : par
      exemple 5 échecs en 15 minutes, puis attente. Toujours la même réponse
      neutre (« identifiants »), y compris en cas de blocage.
- [ ] Même limite sur l'inscription et sur l'envoi d'e-mails (réinitialisation,
      confirmation).
- [ ] Vérifier dans Supabase > Authentication > Rate Limits que les valeurs
      conviennent, sachant que toutes les requêtes viennent du serveur.
- [ ] Politique de mot de passe dans Supabase : 10 caractères au moins,
      vérification des mots de passe divulgués (Leaked password protection).

## 3. I4 — Réglages de l'inscription (important)

Risque : la sécurité de l'inscription dépend de réglages du tableau de bord
Supabase, invisibles dans le code.

- [ ] Supabase > Authentication > Sign In / Providers > Email :
      **« Confirm email » activé**, et « Secure email change » activé.
- [ ] Supabase > Authentication > URL Configuration : **Site URL** = l'adresse
      de production, et **Redirect URLs** limitées à
      `https://<domaine>/inscription/confirmation` (aucun joker `**`).
- [x] `app/inscription/actions.ts` : construire `emailRedirectTo` à partir
      d'une variable fixe (`NEXT_PUBLIC_SITE_URL`), pas des en-têtes `Origin`
      ou `Host` de la requête. *Fait le 2026-12-09 : en production, sans
      variable valide (https), l'inscription répond « indisponible ».*
- [ ] Vérifier, une fois déployé, que le lien de l'e-mail de confirmation
      pointe bien vers `https://<domaine>/inscription/confirmation`.
- [ ] Liaison par e-mail à une fiche client existante (migration 11) : avant
      d'importer de vrais clients sans compte, décider comment empêcher
      qu'une personne s'inscrive avec l'e-mail d'un client puis obtienne son
      clic de confirmation. Pistes : lier les fiches existantes uniquement par
      invitation (lien envoyé par NOVA MARKET), ou exiger une preuve
      supplémentaire (numéro de commande).

## 4. Points mineurs de l'audit (à planifier)

- [x] En-têtes de sécurité dans `next.config.ts` : CSP,
      `frame-ancestors 'none'`, `Referrer-Policy`, `X-Content-Type-Options`.
      *Fait et vérifié (en-têtes présents) le 2026-12-09.*
- [ ] CSP stricte sur les scripts (`script-src` avec nonce par requête) : la
      CSP actuelle ne limite pas encore les scripts.
- [ ] `record_trace` : écrire les traces sans que le client puisse appeler la
      fonction lui-même (ou accepter et documenter le risque de fausses traces).
- [ ] Politiques `documents` / `document_chunks` : exclure le statut `test`
      directement dans la RLS, pas seulement dans la fonction de recherche.
- [ ] Suppression automatique des conversations après 30 jours (tâche
      planifiée `pg_cron`), comme annoncé dans la politique de données.
- [ ] Historique des changements de statut faits par les administrateurs
      (table d'audit, pas seulement le dernier changement).
- [x] `npm audit --omit=dev` sans vulnérabilité haute ni critique.
      *0 vulnérabilité le 2026-12-09, après mise à jour de cross-spawn
      (`npm audit fix`). À refaire avant chaque mise en production.*

## 5. Vérification finale

- [ ] `npm run scenarios` passe contre l'environnement de production (avec un
      compte de test dédié, pas les comptes de démonstration).
- [ ] L'ancien mot de passe de démonstration ne permet plus d'ouvrir `/admin`.
- [ ] Un compte client ne voit ni `/admin`, ni les données d'un autre client
      (commande d'un tiers : « Commande inaccessible ou introuvable. »).
