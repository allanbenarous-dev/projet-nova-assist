import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { calculerEmbedding, ErreurEmbedding } from "@/lib/ai/embeddings";
import { ERREURS } from "@/lib/errors";
import { panneActive } from "@/lib/faults";

import type { Resultat } from "./orders";

// Recherche sémantique dans les 8 documents métier (AD-9, migration 10) :
// embedding de la question, puis match_document_chunks avec un seuil.
// Lecture avec la session du client : documents en lecture seule (RLS).

// Seuil de similarité cosinus. Mesuré sur le corpus importé (migration 09) :
// les questions couvertes par les documents obtiennent au moins 0,45 sur le
// bon passage (frais express 0,68 ; délais standard 0,63 ; délai de retour
// 0,65), les questions hors sujet au plus 0,37 (abonnement entreprise 0,37 ;
// tests d'autoévaluation 0,35 ; météo 0,27).
export const SEUIL_SIMILARITE = 0.4;
const NOMBRE_PASSAGES = 5;

export const EntreeSearchKnowledge = z.object({
  question: z.string().trim().min(2).max(500),
  inclure_archive: z.boolean().optional(),
});

export type Passage = {
  chunk_id: number;
  title: string;
  version: string;
  status: "en_vigueur" | "archive";
  heading: string | null;
  content: string;
  similarity: number;
};

// rpc : par défaut match_document_chunks avec la session du client. Le canal
// Telegram (sans session) passe sa propre fonction, protégée par son secret.
export type RechercheParEmbedding = (parametres: {
  query_embedding: string;
  match_threshold: number;
  match_count: number;
  include_archive: boolean;
}) => PromiseLike<{ data: unknown; error: { code?: string } | null }>;

export async function searchKnowledge(
  supabase: SupabaseClient | null,
  entree: unknown,
  rpc?: RechercheParEmbedding,
): Promise<Resultat<Passage[]>> {
  const valide = EntreeSearchKnowledge.safeParse(entree);
  if (!valide.success) {
    return { ok: false, error: { code: "VALIDATION_ERROR", message: "Question invalide.", retryable: false } };
  }
  if (panneActive("search_503")) {
    return { ok: false, error: ERREURS.indisponible };
  }

  let embedding: number[];
  try {
    embedding = await calculerEmbedding(valide.data.question);
  } catch (e) {
    // Raison courte pour le journal du serveur, jamais la clé ni la question.
    console.error("searchKnowledge: embedding indisponible", e instanceof ErreurEmbedding ? e.raison : "INCONNUE");
    return { ok: false, error: ERREURS.indisponible };
  }

  const parametres = {
    query_embedding: `[${embedding.join(",")}]`,
    match_threshold: SEUIL_SIMILARITE,
    match_count: NOMBRE_PASSAGES,
    include_archive: valide.data.inclure_archive ?? false,
  };
  const recherche: RechercheParEmbedding =
    rpc ?? ((p) => (supabase as SupabaseClient).rpc("match_document_chunks", p));
  const { data, error } = await recherche(parametres);
  if (error) {
    console.error("searchKnowledge: match_document_chunks", error.code);
    return { ok: false, error: ERREURS.indisponible };
  }
  return { ok: true, data: (data ?? []) as Passage[] };
}
