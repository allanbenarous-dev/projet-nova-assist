import "server-only";

// Appels à l'API Bot de Telegram. Le jeton fait partie de l'adresse : ni
// l'adresse, ni l'erreur brute de fetch (qui peut la contenir) ne sont jamais
// journalisées. Seuls des codes courts le sont.

const LONGUEUR_MAX = 4000; // Telegram accepte 4 096 caractères par message.

async function appeler(jeton: string, methode: string, corps: Record<string, unknown>): Promise<boolean> {
  try {
    const reponse = await fetch(`https://api.telegram.org/bot${jeton}/${methode}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corps),
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    if (!reponse.ok) {
      console.error(`[telegram] ${methode} : HTTP ${reponse.status}`);
      return false;
    }
    return true;
  } catch {
    console.error(`[telegram] ${methode} : RESEAU`);
    return false;
  }
}

// Texte simple, sans parse_mode : rien de ce qu'écrit le modèle n'est
// interprété comme du balisage. Coupé en plusieurs messages si nécessaire.
export async function envoyerMessage(jeton: string, chatId: number, texte: string): Promise<boolean> {
  let reste = texte.trim();
  let ok = true;
  while (reste) {
    let morceau = reste.slice(0, LONGUEUR_MAX);
    if (reste.length > LONGUEUR_MAX) {
      const coupure = morceau.lastIndexOf("\n");
      if (coupure > LONGUEUR_MAX / 2) morceau = morceau.slice(0, coupure);
    }
    ok = (await appeler(jeton, "sendMessage", { chat_id: chatId, text: morceau, link_preview_options: { is_disabled: true } })) && ok;
    reste = reste.slice(morceau.length).trim();
  }
  return ok;
}

// « en train d'écrire… » pendant que l'agent travaille (dure 5 s côté Telegram).
export function indiquerFrappe(jeton: string, chatId: number): Promise<boolean> {
  return appeler(jeton, "sendChatAction", { chat_id: chatId, action: "typing" });
}
