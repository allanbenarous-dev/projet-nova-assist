import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { getReturnPreviewCards } from "@/lib/domain/returns";
import { getTicketProposalCards } from "@/lib/domain/tickets";
import { messageFiable } from "@/lib/messages";
import { getUtilisateur } from "@/lib/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { Conversation, type MessageAffiche } from "./conversation";

export const metadata: Metadata = {
  title: "Conversation · NOVA ASSIST",
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function PageConversation({ params }: PageProps<"/conversation/[[...id]]">) {
  return (
    <Suspense fallback={<SqueletteConversation />}>
      <ConversationChargee params={params} />
    </Suspense>
  );
}

async function ConversationChargee({ params }: Pick<PageProps<"/conversation/[[...id]]">, "params">) {
  await getUtilisateur();
  const { id } = await params;

  if (!id) {
    return <Conversation key="nouvelle" conversationId={null} messagesInitiaux={[]} />;
  }
  if (id.length !== 1 || !UUID.test(id[0])) {
    return <ConversationIntrouvable />;
  }

  // Lecture avec la session : la RLS ne renvoie que les conversations du client.
  const supabase = await createSupabaseServerClient();
  const { data: conversation } = await supabase
    .from("conversations")
    .select("id")
    .eq("id", id[0])
    .maybeSingle();
  if (!conversation) {
    return <ConversationIntrouvable />;
  }

  const { data: lignes } = await supabase
    .from("messages")
    .select("id, conversation_id, role, content, sources, tool_name, tool_payload, correlation_id, signature, legacy")
    .eq("conversation_id", id[0])
    .order("created_at", { ascending: true });

  // Seuls les messages écrits par le serveur (signés) sont affichés : un faux
  // message « assistant » inséré directement par le client n'apparaît pas (audit I1).
  const fiables = ((lignes ?? []) as LigneMessage[]).filter(messageFiable);

  return (
    <Conversation
      key={id[0]}
      conversationId={id[0]}
      messagesInitiaux={await avecCartes(supabase, fiables)}
    />
  );
}

type LigneMessage = Omit<MessageAffiche, "role"> & {
  conversation_id: string;
  role: "user" | "assistant" | "tool";
  tool_name: string | null;
  tool_payload: { preview_id?: unknown; proposal_id?: unknown } | null;
  correlation_id: string | null;
  signature: string | null;
  legacy: boolean | null;
};

// Remet chaque carte de récapitulatif sous la réponse de l'assistant du même
// échange. Seul l'identifiant d'aperçu est lu dans le message ; la carte et
// son état (prête, périmée, retour créé) sont relus EN BASE (AD-8, AD-15).
async function avecCartes(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  lignes: LigneMessage[],
): Promise<MessageAffiche[]> {
  const idsParEchange = new Map<string, string>();
  for (const l of lignes) {
    const previewId = l.tool_payload?.preview_id;
    if (l.role === "tool" && l.tool_name === "preparer_retour" && typeof previewId === "string" && l.correlation_id) {
      idsParEchange.set(l.correlation_id, previewId); // le dernier aperçu de l'échange
    }
  }
  // Même principe pour les cartes de ticket : seul l'identifiant est lu.
  const propositionsParEchange = new Map<string, string>();
  for (const l of lignes) {
    const proposalId = l.tool_payload?.proposal_id;
    if (l.role === "tool" && l.tool_name === "proposer_ticket" && typeof proposalId === "string" && l.correlation_id) {
      propositionsParEchange.set(l.correlation_id, proposalId);
    }
  }
  const [cartes, cartesTicket] = await Promise.all([
    getReturnPreviewCards(supabase, [...idsParEchange.values()]),
    getTicketProposalCards(supabase, [...propositionsParEchange.values()]),
  ]);

  const resultat: MessageAffiche[] = [];
  for (const l of lignes) {
    if (l.role === "tool") continue;
    const message: MessageAffiche = { id: l.id, role: l.role, content: l.content, sources: l.sources };
    const previewId = l.role === "assistant" && l.correlation_id ? idsParEchange.get(l.correlation_id) : undefined;
    const carte = previewId ? cartes.get(previewId) : undefined;
    if (carte) {
      message.apercu = carte.apercu;
      message.etatCarte = carte.etat;
    }
    const proposalId =
      l.role === "assistant" && l.correlation_id ? propositionsParEchange.get(l.correlation_id) : undefined;
    const carteTicket = proposalId ? cartesTicket.get(proposalId) : undefined;
    if (carteTicket) {
      message.proposition = carteTicket.proposition;
      message.etatTicket = carteTicket.etat;
    }
    resultat.push(message);
  }
  return resultat;
}

function ConversationIntrouvable() {
  return (
    <div className="flex flex-col gap-3">
      <p>Conversation introuvable.</p>
      <Link href="/conversation" className="text-primary underline-offset-4 hover:underline">
        Nouvelle conversation
      </Link>
    </div>
  );
}

function SqueletteConversation() {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-5 animate-pulse rounded-md bg-muted motion-reduce:animate-none" />
      ))}
    </div>
  );
}
