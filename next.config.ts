import type { NextConfig } from "next";

// En-têtes de sécurité (MISE_EN_PRODUCTION.md, point 4), sur toutes les pages.
// La CSP interdit l'affichage dans un cadre, les plugins, et l'envoi de
// formulaires ou le changement de <base> vers un autre site. Elle ne restreint
// pas encore script-src : Next.js insère des scripts en ligne, il faudrait un
// nonce par requête (voir le guide « Content Security Policy » de Next.js).
const ENTETES_SECURITE = [
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
  },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: ENTETES_SECURITE }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  // Les arguments des actions serveur (dont les mots de passe de connexion)
  // ne doivent jamais apparaître dans le terminal.
  logging: {
    serverFunctions: false,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
