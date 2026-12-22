import "server-only";

// Embedding d'une question, calculé côté serveur via OpenRouter (API
// compatible OpenAI). Même modèle que l'import des documents
// (scripts/importer-documents.mjs) : les deux vecteurs doivent être comparables.
// La clé ne quitte jamais le serveur et n'apparaît dans aucun message d'erreur.

const URL_EMBEDDINGS = "https://openrouter.ai/api/v1/embeddings";
const MODELE_PAR_DEFAUT = "openai/text-embedding-3-small";
export const DIMENSION_EMBEDDING = 1536; // = vector(1536) de 01-Schemas.sql
const DELAI_MAX_MS = 10_000;

export class ErreurEmbedding extends Error {
  constructor(public raison: string) {
    super("EMBEDDING_UNAVAILABLE");
  }
}

export async function calculerEmbedding(texte: string, signal?: AbortSignal): Promise<number[]> {
  const cle = process.env.OPENROUTER_API_KEY;
  if (!cle) {
    throw new ErreurEmbedding("CLE_ABSENTE");
  }

  let reponse: Response;
  try {
    reponse = await fetch(URL_EMBEDDINGS, {
      method: "POST",
      headers: { Authorization: `Bearer ${cle}`, "Content-Type": "application/json", "X-Title": "NOVA ASSIST" },
      body: JSON.stringify({ model: process.env.EMBEDDING_MODEL || MODELE_PAR_DEFAUT, input: texte }),
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(DELAI_MAX_MS)])
        : AbortSignal.timeout(DELAI_MAX_MS),
    });
  } catch (e) {
    throw new ErreurEmbedding(`RESEAU_${(e as Error).name}`);
  }
  if (!reponse.ok) {
    throw new ErreurEmbedding(`HTTP_${reponse.status}`);
  }

  const json = (await reponse.json().catch(() => null)) as { data?: { embedding?: unknown }[] } | null;
  const vecteur = json?.data?.[0]?.embedding;
  if (
    !Array.isArray(vecteur) ||
    vecteur.length !== DIMENSION_EMBEDDING ||
    !vecteur.every((x) => typeof x === "number" && Number.isFinite(x))
  ) {
    throw new ErreurEmbedding("REPONSE_INVALIDE");
  }
  return vecteur as number[];
}
