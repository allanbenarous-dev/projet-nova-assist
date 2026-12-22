import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createHash, timingSafeEqual } from "node:crypto";

// Configuration du canal Telegram. Variables lues côté serveur uniquement,
// jamais préfixées NEXT_PUBLIC_, jamais journalisées ni passées au modèle
// (AD-13) :
//   TELEGRAM_BOT_TOKEN       jeton du bot (BotFather)
//   TELEGRAM_WEBHOOK_SECRET  secret envoyé par Telegram dans l'en-tête
//                            X-Telegram-Bot-Api-Secret-Token
//   TELEGRAM_DB_SECRET       secret présenté aux fonctions telegram_* de la
//                            base (migration 16), qui n'en gardent que l'empreinte
// Aucune clé de service Supabase : la base est appelée avec la clé publiable.

const LONGUEUR_MIN_SECRET = 32;

export type ConfigTelegram = { jeton: string; secretWebhook: string; secretBase: string };

export function configTelegram(): ConfigTelegram | null {
  const jeton = process.env.TELEGRAM_BOT_TOKEN ?? "";
  const secretWebhook = process.env.TELEGRAM_WEBHOOK_SECRET ?? "";
  const secretBase = process.env.TELEGRAM_DB_SECRET ?? "";
  if (!jeton || secretWebhook.length < LONGUEUR_MIN_SECRET || secretBase.length < LONGUEUR_MIN_SECRET) {
    return null;
  }
  return { jeton, secretWebhook, secretBase };
}

// Comparaison en temps constant (empreintes de même longueur).
export function secretsEgaux(recu: string | null, attendu: string): boolean {
  if (!recu) return false;
  const a = createHash("sha256").update(recu).digest();
  const b = createHash("sha256").update(attendu).digest();
  return timingSafeEqual(a, b);
}

// Client Supabase SANS session (rôle anon), clé publiable. Il ne voit aucune
// table : seules les fonctions telegram_* lui sont ouvertes, avec le secret.
export function clientBaseTelegram(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("SUPABASE_NON_CONFIGURE");
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

// Nom public du bot (sans @), facultatif : sert au lien t.me dans Mon espace.
export function nomDuBot(): string | null {
  const nom = (process.env.TELEGRAM_BOT_USERNAME ?? "").replace(/^@/, "").trim();
  return /^[A-Za-z0-9_]{5,32}$/.test(nom) ? nom : null;
}
