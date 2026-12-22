import "server-only";

// Appel du modèle via OpenRouter (API compatible OpenAI), réponse en flux SSE.
// La clé n'est lue qu'ici, côté serveur (AD-13) : elle n'entre jamais dans le
// prompt, les événements du flux, les messages d'erreur ni les traces.

const URL_OPENROUTER = "https://openrouter.ai/api/v1/chat/completions";
const MODELE_PAR_DEFAUT = "anthropic/claude-haiku-5.5";
const DELAI_MAX_MS = 50_000;

import { ErreurModele } from "./commun";

export type AppelOutil = { id: string; name: string; arguments: string };

export type MessageModele =
  | { role: "system" | "user"; content: string }
  | {
      role: "assistant";
      content: string | null;
      tool_calls?: { id: string; type: "function"; function: { name: string; arguments: string } }[];
    }
  | { role: "tool"; tool_call_id: string; content: string };

export type DefinitionOutil = {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
};

export type ResultatTour = { texte: string; appels: AppelOutil[] };

type Morceau = {
  error?: unknown;
  choices?: {
    delta?: {
      content?: string | null;
      tool_calls?: { index: number; id?: string; function?: { name?: string; arguments?: string } }[];
    };
    finish_reason?: string | null;
  }[];
};

// Un tour de modèle : le texte est transmis au fil de l'eau par surTexte,
// les appels d'outils sont reconstitués et renvoyés à la fin du tour.
export async function tourDeModele(
  messages: MessageModele[],
  outils: DefinitionOutil[],
  signal: AbortSignal,
  surTexte: (morceau: string) => void,
): Promise<ResultatTour> {
  const cle = process.env.OPENROUTER_API_KEY;
  if (!cle) {
    throw new ErreurModele("CLE_ABSENTE");
  }

  let reponse: Response;
  try {
    reponse = await fetch(URL_OPENROUTER, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cle}`,
        "Content-Type": "application/json",
        "X-Title": "NOVA ASSIST",
      },
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL || MODELE_PAR_DEFAUT,
        messages,
        ...(outils.length ? { tools: outils, tool_choice: "auto" } : {}),
        stream: true,
        max_tokens: 1024,
      }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(DELAI_MAX_MS)]),
    });
  } catch (e) {
    const cause = (e as { cause?: { code?: string } }).cause?.code ?? (e as Error).name;
    throw new ErreurModele(`RESEAU_${cause}`);
  }

  if (!reponse.ok || !reponse.body) {
    // Ex. 401 clé refusée, 402 crédit épuisé, 404/400 modèle inconnu, 429 limite.
    throw new ErreurModele(`HTTP_${reponse.status}`);
  }

  const lecteur = reponse.body.pipeThrough(new TextDecoderStream()).getReader();
  let tampon = "";
  let texte = "";
  const appels = new Map<number, AppelOutil>();

  try {
    for (;;) {
      const { value, done } = await lecteur.read();
      if (done) break;
      tampon += value;

      let fin: number;
      while ((fin = tampon.indexOf("\n")) >= 0) {
        const ligne = tampon.slice(0, fin).trim();
        tampon = tampon.slice(fin + 1);

        // Les lignes « : OPENROUTER PROCESSING » sont des commentaires SSE.
        if (!ligne.startsWith("data:")) continue;
        const donnees = ligne.slice(5).trim();
        if (donnees === "[DONE]") continue;

        let morceau: Morceau;
        try {
          morceau = JSON.parse(donnees);
        } catch {
          continue;
        }

        const choix = morceau.choices?.[0];
        if (morceau.error || choix?.finish_reason === "error") {
          throw new ErreurModele("FLUX_ERREUR");
        }

        const contenu = choix?.delta?.content;
        if (contenu) {
          texte += contenu;
          surTexte(contenu);
        }

        for (const delta of choix?.delta?.tool_calls ?? []) {
          const appel = appels.get(delta.index) ?? { id: "", name: "", arguments: "" };
          if (delta.id) appel.id = delta.id;
          if (delta.function?.name) appel.name += delta.function.name;
          if (delta.function?.arguments) appel.arguments += delta.function.arguments;
          appels.set(delta.index, appel);
        }
      }
    }
  } catch (e) {
    throw e instanceof ErreurModele ? e : new ErreurModele("FLUX_COUPE");
  } finally {
    lecteur.releaseLock();
  }

  return { texte, appels: [...appels.values()].filter((a) => a.id && a.name) };
}
