import { after } from "next/server";

import { configTelegram, secretsEgaux } from "@/lib/telegram/config";
import { MiseAJourTelegram, traiterMiseAJour } from "@/lib/telegram/traitement";

// POST /api/telegram — webhook du bot Telegram (sans n8n).
//
// 1. Le secret du webhook (en-tête X-Telegram-Bot-Api-Secret-Token, fixé par
//    setWebhook, voir scripts/telegram-webhook.mjs) est vérifié en temps
//    constant AVANT de lire le corps. Sans lui : 401, rien n'est traité.
// 2. La réponse 200 part tout de suite ; l'agent travaille ensuite (after) et
//    répond au client par l'API Bot. Une mise à jour renvoyée par Telegram
//    (même update_id) n'est jamais traitée deux fois (migration 16).
// 3. L'identité du client ne vient que du lien chat ↔ compte enregistré en
//    base, jamais du texte du message.

export const maxDuration = 60;

const TAILLE_MAX = 64 * 1024;

export async function POST(request: Request) {
  const config = configTelegram();
  if (!config) {
    console.error("[api/telegram] TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET ou TELEGRAM_DB_SECRET absent ou trop court.");
    return new Response(null, { status: 503 });
  }

  if (!secretsEgaux(request.headers.get("x-telegram-bot-api-secret-token"), config.secretWebhook)) {
    return new Response(null, { status: 401 });
  }

  const longueur = Number(request.headers.get("content-length") ?? "0");
  if (longueur > TAILLE_MAX) {
    return new Response(null, { status: 413 });
  }

  let corps: unknown;
  try {
    const brut = await request.text();
    if (brut.length > TAILLE_MAX) return new Response(null, { status: 413 });
    corps = JSON.parse(brut);
  } catch {
    // Corps illisible : acquitté pour que Telegram ne le renvoie pas en boucle.
    return Response.json({ ok: true });
  }

  const miseAJour = MiseAJourTelegram.safeParse(corps);
  if (miseAJour.success) {
    after(async () => {
      try {
        await traiterMiseAJour(config, miseAJour.data);
      } catch (e) {
        console.error(`[api/telegram] échec : ${e instanceof Error ? e.name : "INCONNUE"}`);
      }
    });
  }

  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
