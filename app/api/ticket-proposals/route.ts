import { z } from "zod";

import { proposeTicket } from "@/lib/domain/tickets";
import { ERREURS, reponseErreur } from "@/lib/errors";
import { messageFiable, signatureConfiguree, signerMessage } from "@/lib/messages";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const Entree = z.object({ conversation_id: z.uuid() }).strict();

// Texte de l'assistant sous la carte, écrit par le serveur.
const TEXTE_RELAIS =
  "Je vous propose de transmettre votre demande à un conseiller. Cliquez sur « Transmettre au conseiller » ; sinon, cliquez sur « Ne pas transmettre ».";

// POST /api/ticket-proposals { conversation_id } → bouton « Transmettre à un
// conseiller » de l'alerte de panne (story 5.6). Enregistre une carte
// « Problème technique » ; aucun ticket n'est créé avant le clic sur la carte.
// Le résumé est écrit par le serveur à partir de la dernière question relue en
// base (RLS), jamais à partir d'un texte envoyé par le navigateur (AD-15).
export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return reponseErreur(ERREURS.nonConnecte);
  }
  if (!signatureConfiguree()) {
    console.error("[api/ticket-proposals] MESSAGE_SIGNING_KEY absente ou trop courte.");
    return reponseErreur(ERREURS.indisponible);
  }

  let corps: unknown;
  try {
    corps = await request.json();
  } catch {
    corps = null;
  }
  const entree = Entree.safeParse(corps);
  if (!entree.success) {
    return reponseErreur(ERREURS.entreeInvalide);
  }
  const conversationId = entree.data.conversation_id;

  // Conversation d'un tiers ou inexistante : introuvable (RLS). Seuls les
  // messages écrits par le serveur (signés) comptent (audit I1).
  const { data: derniers, error } = await supabase
    .from("messages")
    .select("conversation_id, role, content, tool_name, tool_payload, sources, correlation_id, signature, legacy")
    .eq("conversation_id", conversationId)
    .eq("role", "user")
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) {
    return reponseErreur(ERREURS.indisponible);
  }
  const derniere = (derniers ?? []).find(messageFiable);
  if (!derniere) {
    return reponseErreur({ code: "CONVERSATION_NOT_FOUND", message: "Conversation introuvable.", retryable: false });
  }

  const proposition = await proposeTicket(supabase, conversationId, {
    category: "technical_issue",
    summary: `Recherche documentaire indisponible : l'assistant n'a pas pu consulter les documents de NOVA MARKET. Question du client : « ${String(derniere.content).slice(0, 500)} ».`,
    priority: "normal",
  });
  if (!proposition.ok) {
    return reponseErreur(proposition.error);
  }

  // Même identifiant d'échange pour la carte et le texte : à la réouverture,
  // la carte est remise sous ce texte et relue en base (page de conversation).
  const correlationId = crypto.randomUUID();
  await supabase.from("messages").insert([
    signerMessage({
      conversation_id: conversationId,
      role: "tool",
      content: "",
      tool_name: "proposer_ticket",
      tool_payload: { proposal_id: proposition.data.proposal_id },
      correlation_id: correlationId,
    }),
    signerMessage({
      conversation_id: conversationId,
      role: "assistant",
      content: TEXTE_RELAIS,
      tool_name: null,
      tool_payload: null,
      correlation_id: correlationId,
    }),
  ]);

  return Response.json(
    { proposal: proposition.data, message: TEXTE_RELAIS },
    { headers: { "Cache-Control": "no-store", "x-correlation-id": correlationId } },
  );
}
