import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { anthropicConfigure, executerAgentAnthropic } from "./boucle-anthropic";
import { executerAgentOpenRouter } from "./boucle-openrouter";
import type { MessageHistorique, ProfilAgent, Rappels } from "./commun";
import { executerOutil, OUTILS, type ContexteOutil } from "./outils";
import { PROMPT_SYSTEME } from "./prompt";

// Choix du fournisseur : Anthropic en direct si ANTHROPIC_API_KEY est définie,
// sinon OpenRouter. Les deux boucles partagent outils, prompt et limites.
//
// etatVerifie : état relu en base par le serveur (voir etat-verifie.ts), placé
// avant le message du client. Il n'est pas enregistré dans la conversation :
// il est recalculé à chaque message, donc toujours à jour.
export async function executerAgent(
  supabase: SupabaseClient,
  contexte: ContexteOutil,
  historique: MessageHistorique[],
  message: string,
  etatVerifie: string | null,
  signal: AbortSignal,
  rappels: Rappels,
): Promise<string> {
  // Profil du site : prompt et catalogue complets, outils exécutés avec la
  // session du client (RLS).
  const profil: ProfilAgent = {
    prompt: PROMPT_SYSTEME,
    outils: OUTILS,
    executer: (nom, args) => executerOutil(supabase, contexte, nom, args),
  };
  const entree = etatVerifie ? `${etatVerifie}\n\n---\nMessage du client :\n${message}` : message;
  return executerAgentAvecProfil(profil, historique, entree, signal, rappels);
}

// Même boucle bornée pour un autre canal (Telegram), avec son propre profil.
export async function executerAgentAvecProfil(
  profil: ProfilAgent,
  historique: MessageHistorique[],
  message: string,
  signal: AbortSignal,
  rappels: Rappels,
): Promise<string> {
  return anthropicConfigure()
    ? executerAgentAnthropic(profil, historique, message, signal, rappels)
    : executerAgentOpenRouter(profil, historique, message, signal, rappels);
}
