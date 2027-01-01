import "server-only";

import type { DefinitionOutilNeutre, ResultatOutil } from "./outils";

// Éléments communs aux deux fournisseurs du modèle (Anthropic, OpenRouter).

// Boucle bornée (AD-7, RULE-19) : au plus 8 tours de modèle et 12 appels
// d'outils par message. Au-delà : arrêt, erreur BUDGET_EXCEEDED.
// En APP_ENV=test seulement, AGENT_MAX_TOURS et AGENT_MAX_APPELS_OUTILS peuvent
// ABAISSER ces limites (TEST-28) ; jamais les relever, jamais en production.
function limite(nom: string, defaut: number): number {
  if (process.env.APP_ENV !== "test") return defaut;
  const valeur = Number(process.env[nom]);
  return Number.isInteger(valeur) && valeur >= 1 && valeur <= defaut ? valeur : defaut;
}
export const MAX_TOURS = limite("AGENT_MAX_TOURS", 8);
export const MAX_APPELS_OUTILS = limite("AGENT_MAX_APPELS_OUTILS", 12);

export class BudgetDepasse extends Error {
  constructor() {
    super("BUDGET_EXCEEDED");
  }
}

// Erreur muette côté navigateur. La raison (code court, jamais la clé ni le
// texte du client) sert uniquement au diagnostic dans le journal du serveur.
export class ErreurModele extends Error {
  constructor(public raison: string = "INCONNUE") {
    super("MODEL_UNAVAILABLE");
  }
}

// Recherche documentaire indisponible (story 5.6 : panne simulée search_503 ou
// vraie panne) : la réponse s'arrête net. Le serveur affiche lui-même l'alerte,
// le modèle n'écrit rien de plus (aucun montant inventé, aucune source).
export class PanneRecherche extends Error {
  constructor() {
    super("SEARCH_UNAVAILABLE");
  }
}

// Historique relu en base : non fiable (AD-15), utilisé comme simple contexte.
export type MessageHistorique = { role: "user" | "assistant"; content: string };

export type Rappels = {
  surEtape: (libelle: string) => void;
  surTexte: (morceau: string) => void;
  surOutil: (appel: { nom: string; arguments: string; resultat: ResultatOutil; dureeMs: number }) => Promise<void>;
};

// Ce que voit et peut faire le modèle pour un canal donné : prompt système,
// catalogue d'outils, et exécution de ces outils (avec l'identité fixée par le
// serveur, jamais par le modèle). Site : agent.ts ; Telegram : lib/telegram.
export type ProfilAgent = {
  prompt: string;
  outils: DefinitionOutilNeutre[];
  executer: (nom: string, argumentsJson: string) => Promise<ResultatOutil>;
};
