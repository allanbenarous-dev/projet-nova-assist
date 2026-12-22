"use server";

import { erreurDeBase } from "@/lib/errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type ResultatCode = { ok: true; code: string; expireA: string } | { ok: false; message: string };
export type ResultatEtat = { ok: true; lie: boolean } | { ok: false; message: string };

// Actions de la carte « Telegram » de Mon espace. La session est celle du
// client : la base crée le code pour auth.uid(), jamais pour un compte choisi
// par le navigateur (migration 16).

export async function creerCodeTelegram(): Promise<ResultatCode> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("telegram_creer_code");
  if (error || !data) {
    return { ok: false, message: erreurDeBase(error).message };
  }
  const { code, expires_at } = data as { code: string; expires_at: string };
  return { ok: true, code, expireA: expires_at };
}

export async function etatTelegram(): Promise<ResultatEtat> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("telegram_etat");
  if (error || !data) {
    return { ok: false, message: erreurDeBase(error).message };
  }
  return { ok: true, lie: (data as { lie: boolean }).lie === true };
}

export async function delierTelegram(): Promise<ResultatEtat> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("telegram_delier");
  if (error) {
    return { ok: false, message: erreurDeBase(error).message };
  }
  return { ok: true, lie: false };
}
