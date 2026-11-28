# NOVA ASSIST

Projet Next.js avec App Router, TypeScript, Tailwind CSS et ESLint.

Depuis la racine du kit, utilisez le Node.js installé localement sur ce Mac.

```sh
export PATH="$PWD/.runtime/bin:$PATH"
cd nova-assist
npm run dev
```

Ouvrez [localhost:3000](http://localhost:3000). La page d’accueil se trouve dans `app/page.tsx`.

Sur une autre machine, utilisez Node.js 24 et lancez `npm ci` depuis le dossier `nova-assist`.

- `npm run lint` vérifie le code.
- `npm run build` compile le projet pour la production.
- `npm start` lance la version de production après compilation.

## BMAD dans Codex

Les modules BMAD Core Tools et Method sont installés dans `.agents/skills/`.
La configuration locale et les scripts générés se trouvent dans `_bmad/`.

Ouvrez `nova-assist` comme dossier de projet dans Codex et demandez
`$bmad` pour accéder à l’aide ou `$bmad status` pour vérifier l’installation.

## BMAD dans Claude Code

`.claude/skills` est un lien symbolique vers `.agents/skills` : Claude Code
et Codex partagent la même installation BMAD (une mise à jour vaut pour les deux).
Ouvrez `nova-assist` comme dossier de projet dans Claude Code et tapez `/bmad`
(ou `/bmad status`). Les autres skills s’appellent de la même façon,
par exemple `/bmad-agent-dev`.

Depuis un terminal ouvert à la racine du kit, activez les outils locaux
avant d’exécuter les assistants Python de BMAD.

```sh
export PATH="$PWD/.runtime/bin:$PATH"
export UV_PYTHON_INSTALL_DIR="$PWD/.runtime/python"
cd nova-assist
```

Les workflows qui créent des commits ou des branches nécessitent une
installation fonctionnelle de Git.

## Supabase

L’URL du projet est renseignée dans `.env.example`. Copiez ce fichier vers
`.env.local` si nécessaire, puis renseignez `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
avec la clé `sb_publishable_…` du panneau **Connect** de Supabase.
Redémarrez le serveur de développement après la modification.

Dans un composant client, importez `getSupabaseClient` depuis
`@/lib/supabase/client` et appelez-le pour accéder au SDK.
