import { connection } from "next/server";

import { nomDuBot } from "@/lib/telegram/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { LierTelegram } from "./lier-telegram";

// Carte « Telegram » de Mon espace : état du lien lu en base avec la session.
// Le nom public du bot (facultatif) sert au lien t.me ; aucun secret ici.
export async function CarteTelegram() {
  await connection();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("telegram_etat");
  const lie = !error && (data as { lie?: boolean } | null)?.lie === true;
  return <LierTelegram lieInitial={lie} indisponible={Boolean(error)} nomBot={nomDuBot()} />;
}
