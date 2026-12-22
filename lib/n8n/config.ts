import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createHash, timingSafeEqual } from "node:crypto";

// Accès n8n (migration 17). N8N_API_KEY est lue côté serveur uniquement,
// jamais préfixée NEXT_PUBLIC_, jamais journalisée ni passée au modèle (AD-13).
// n8n l'envoie dans l'en-tête X-N8N-API-KEY ; la base n'en garde que
// l'empreinte SHA-256 et la redemande à chaque appel de fonction n8n_*.

const LONGUEUR_MIN_CLE = 32;
export const EN_TETE_CLE = "x-n8n-api-key";

export function cleN8n(): string | null {
  const cle = process.env.N8N_API_KEY ?? "";
  return cle.length >= LONGUEUR_MIN_CLE ? cle : null;
}

// Comparaison en temps constant (empreintes de même longueur).
export function clesEgales(recue: string | null, attendue: string): boolean {
  if (!recue) return false;
  const a = createHash("sha256").update(recue).digest();
  const b = createHash("sha256").update(attendue).digest();
  return timingSafeEqual(a, b);
}

// Client Supabase SANS session (rôle anon), clé publiable : seules les
// fonctions n8n_* lui sont ouvertes, avec la clé.
export function clientBaseN8n(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("SUPABASE_NON_CONFIGURE");
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
