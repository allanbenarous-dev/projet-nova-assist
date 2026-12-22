import { z } from "zod";

import { executerAgentAvecProfil } from "@/lib/agent/agent";
import { BudgetDepasse, ErreurModele, PanneRecherche } from "@/lib/agent/commun";
import { PHRASE_INFORMATION_ABSENTE } from "@/lib/agent/outils";
import { ERREURS, type ErreurApi } from "@/lib/errors";
import type { SourceAffichee } from "@/lib/evenements-chat";
import { clesEgales, cleN8n, clientBaseN8n, EN_TETE_CLE } from "@/lib/n8n/config";
import { profilN8n } from "@/lib/n8n/profil";

// POST /api/n8n/ask — n8n interroge l'agent (migration 17).
//
// Requête : en-tête X-N8N-API-KEY: <N8N_API_KEY>, corps { "question": "..." }.
// Réponse : { "answer": "...", "sources": [{ "title", "version", "status" }] }.
//
// 1. La clé est vérifiée en temps constant AVANT de lire le corps : sans elle,
//    401 et rien n'est traité.
// 2. Limites vérifiées EN BASE avant tout appel au modèle (429 au-delà).
// 3. Questions générales seulement : l'agent n'a que la recherche documentaire,
//    aucun outil de commande et aucun compte client. Sans historique.
// 4. Les sources sont écrites par le serveur à partir des passages renvoyés
//    par la base (AD-8), jamais par le modèle.

export const maxDuration = 60;

const TAILLE_MAX = 16 * 1024;

const Entree = z.object({ question: z.string().trim().min(2).max(2000) });

const PAS_DE_CACHE = { "Cache-Control": "no-store" };

function erreur(statut: number, e: ErreurApi) {
  return Response.json({ error: e }, { status: statut, headers: PAS_DE_CACHE });
}

export async function POST(request: Request) {
  const cle = cleN8n();
  if (!cle) {
    console.error("[api/n8n/ask] N8N_API_KEY absente ou trop courte.");
    return erreur(503, ERREURS.indisponible);
  }

  if (!clesEgales(request.headers.get(EN_TETE_CLE), cle)) {
    return erreur(401, { code: "UNAUTHENTICATED", message: "Clé API absente ou invalide.", retryable: false });
  }

  if (Number(request.headers.get("content-length") ?? "0") > TAILLE_MAX) {
    return erreur(413, ERREURS.entreeInvalide);
  }
  let corps: unknown;
  try {
    const brut = await request.text();
    if (brut.length > TAILLE_MAX) return erreur(413, ERREURS.entreeInvalide);
    corps = JSON.parse(brut);
  } catch {
    return erreur(422, ERREURS.entreeInvalide);
  }
  const entree = Entree.safeParse(corps);
  if (!entree.success) {
    return erreur(422, {
      code: "VALIDATION_ERROR",
      message: "Champ « question » attendu : texte de 2 à 2 000 caractères.",
      retryable: false,
    });
  }

  const base = clientBaseN8n();
  const { data, error } = await base.rpc("n8n_recevoir", { p_secret: cle });
  if (error) {
    // Code court seulement : ni clé, ni texte de la question.
    console.error(`[api/n8n/ask] n8n_recevoir : ${error.message === "FORBIDDEN" ? "CLE_REFUSEE_PAR_LA_BASE" : "ERREUR_BASE"}`);
    return erreur(503, ERREURS.indisponible);
  }
  if ((data as { statut: string }).statut === "limite") {
    return Response.json(
      { error: ERREURS.tropDeDemandes },
      { status: 429, headers: { ...PAS_DE_CACHE, "Retry-After": "60" } },
    );
  }

  const sources: SourceAffichee[] = [];
  try {
    const reponse = await executerAgentAvecProfil(profilN8n(base, cle), [], entree.data.question, AbortSignal.timeout(50_000), {
      surEtape: () => {},
      surTexte: () => {},
      surOutil: async ({ nom, resultat }) => {
        for (const source of resultat.sources ?? []) {
          if (!sources.some((s) => s.title === source.title && s.version === source.version)) {
            sources.push(source);
          }
        }
        if (nom === "rechercher_connaissance" && resultat.codeErreur === "SERVICE_UNAVAILABLE") {
          throw new PanneRecherche();
        }
      },
    });
    const texte = reponse.trim();
    if (!texte) throw new ErreurModele("REPONSE_VIDE");

    // Aucune source sous une réponse « information absente ».
    const sourcesRenvoyees = texte.includes(PHRASE_INFORMATION_ABSENTE)
      ? []
      : sources.map(({ title, version, status }) => ({ title, version, status }));

    return Response.json({ answer: texte, sources: sourcesRenvoyees }, { headers: PAS_DE_CACHE });
  } catch (e) {
    const raison = e instanceof ErreurModele ? e.raison : e instanceof Error ? e.message : "INCONNUE";
    console.error(`[api/n8n/ask] agent : ${raison}`);
    if (e instanceof BudgetDepasse) {
      return erreur(409, { code: "BUDGET_EXCEEDED", message: "Limite de traitement atteinte pour cette question.", retryable: false });
    }
    return erreur(503, ERREURS.indisponible);
  }
}
