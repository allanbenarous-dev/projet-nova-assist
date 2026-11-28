"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | undefined;

export function getSupabaseClient(): SupabaseClient {
  if (client) {
    return client;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    throw new Error("Configurez l’URL et la clé publique Supabase dans .env.local.");
  }

  if (!key.startsWith("sb_publishable_")) {
    throw new Error("Utilisez une clé Supabase de type sb_publishable_.");
  }

  client = createClient(url, key);
  return client;
}
