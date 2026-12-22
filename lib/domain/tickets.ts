import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { ERREURS, erreurDeBase } from "@/lib/errors";
import type { DetailTicket, PropositionTicket, ResumeTicket, TicketCree } from "@/lib/tickets";

import type { Resultat } from "./orders";
import { CleIdempotence } from "./returns";

// Fonctions de domaine des tickets (AD-6). Les règles (catégorie, priorité,
// longueur du résumé, propriété de la commande, idempotence) vivent dans les
// fonctions PostgreSQL de la migration 08 (AD-3) : ici, on valide la forme des
// entrées et on traduit les erreurs. Le client Supabase porte la session de
// l'utilisateur ; aucun paramètre ne désigne le client (AD-1).

const Categorie = z.enum([
  "delivery_incident",
  "return_exception",
  "product_issue",
  "missing_information",
  "technical_issue",
  "other",
]);
const Priorite = z.enum(["normal", "high"]);
const IdCommande = z.string().trim().regex(/^CMD-[0-9]{4}$/);

// Paramètres d'un ticket (contrat du kit, et outil proposer_ticket).
export const EntreeTicket = z.object({
  category: Categorie,
  summary: z.string().trim().min(1).max(2000),
  // Chaîne vide (modèle ou formulaire) = pas de commande.
  order_id: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), IdCommande.nullish()),
  priority: Priorite.default("normal"),
});

const IdProposition = z.uuid();

// POST /api/tickets : une proposition affichée (bouton de la carte) ou les
// paramètres du contrat du kit.
const EntreeCreation = z.union([z.object({ proposal_id: IdProposition }).strict(), EntreeTicket]);

// Story 4.1 : enregistre la carte « Transmission à un conseiller ». Aucun ticket créé.
export async function proposeTicket(
  supabase: SupabaseClient,
  conversationId: string,
  entree: unknown,
): Promise<Resultat<PropositionTicket>> {
  const valide = EntreeTicket.safeParse(entree);
  if (!valide.success) {
    return { ok: false, error: ERREURS.entreeInvalide };
  }
  const e = valide.data;
  const { data, error } = await supabase.rpc("propose_ticket", {
    p_conversation_id: conversationId,
    p_category: e.category,
    p_summary: e.summary,
    p_order_id: e.order_id ?? null,
    p_priority: e.priority,
  });
  if (error || !data) {
    return { ok: false, error: erreurDeBase(error) };
  }
  return { ok: true, data: data as PropositionTicket };
}

// Story 4.2 : « Ne pas transmettre » ou refus écrit. Renvoie la conversation
// de la proposition si elle était encore active (sinon null : rien à faire).
export async function declineTicketProposal(
  supabase: SupabaseClient,
  proposalId: unknown,
): Promise<Resultat<{ conversation_id: string } | null>> {
  const valide = IdProposition.safeParse(proposalId);
  if (!valide.success) {
    return { ok: true, data: null };
  }
  const { data, error } = await supabase.rpc("decline_ticket_proposal", { p_proposal_id: valide.data });
  if (error || !data) {
    return { ok: false, error: erreurDeBase(error) };
  }
  const r = data as { declined: boolean; conversation_id: string | null };
  return { ok: true, data: r.declined && r.conversation_id ? { conversation_id: r.conversation_id } : null };
}

// Preuve de l'accord, fournie par le SERVEUR (route du bouton ou route de
// chat), jamais lue dans le corps envoyé par le navigateur.
export type Accord = { canal: "button" } | { canal: "typed_yes"; messageId: string };

// Stories 4.1 et 4.2 : crée un seul ticket, idempotent (AD-4), avec la preuve
// de l'accord du client. Sans proposition (contrat du kit) : canal « api ».
export async function createTicket(
  supabase: SupabaseClient,
  entree: unknown,
  cleIdempotence: unknown,
  accord: Accord = { canal: "button" },
): Promise<Resultat<TicketCree>> {
  const valide = EntreeCreation.safeParse(entree);
  const cle = CleIdempotence.safeParse(cleIdempotence);
  if (!valide.success || !cle.success) {
    return { ok: false, error: ERREURS.entreeInvalide };
  }
  const e = valide.data;
  const { data, error } = await supabase.rpc(
    "create_ticket",
    "proposal_id" in e
      ? {
          p_idempotency_key: cle.data,
          p_proposal_id: e.proposal_id,
          p_consent_channel: accord.canal,
          p_consent_message_id: accord.canal === "typed_yes" ? accord.messageId : null,
        }
      : {
          p_idempotency_key: cle.data,
          p_category: e.category,
          p_summary: e.summary,
          p_order_id: e.order_id ?? null,
          p_priority: e.priority,
        },
  );
  if (error || !data) {
    return { ok: false, error: erreurDeBase(error) };
  }
  return { ok: true, data: data as TicketCree };
}

// Proposition active de la conversation (la dernière carte affichée), avec sa
// date en horloge métier pour la comparer au dernier aperçu de retour.
export async function getActiveTicketProposal(
  supabase: SupabaseClient,
  conversationId: string,
): Promise<Resultat<(PropositionTicket & { created_at: string }) | null>> {
  const { data, error } = await supabase
    .from("ticket_proposals")
    .select("proposal_id, category, summary, order_id, priority, created_at")
    .eq("conversation_id", conversationId)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    return { ok: false, error: ERREURS.indisponible };
  }
  return { ok: true, data: (data as (PropositionTicket & { created_at: string }) | null) ?? null };
}

// Cartes de ticket d'une conversation rouverte : relues EN BASE à partir des
// identifiants de proposition (jamais à partir du contenu des messages, AD-15).
export type CarteTicketRelue = {
  proposition: PropositionTicket;
  etat: { type: "pret" } | { type: "refuse" } | { type: "perime" } | { type: "cree"; ticket: TicketCree };
};

export async function getTicketProposalCards(
  supabase: SupabaseClient,
  ids: string[],
): Promise<Map<string, CarteTicketRelue>> {
  const cartes = new Map<string, CarteTicketRelue>();
  const valides = ids.filter((id) => IdProposition.safeParse(id).success);
  if (!valides.length) return cartes;

  const { data, error } = await supabase
    .from("ticket_proposals")
    .select("proposal_id, category, summary, order_id, priority, status, ticket_id")
    .in("proposal_id", valides);
  if (error) return cartes;

  // Preuve de l'accord, lue sur les tickets eux-mêmes.
  const idsTickets = (data ?? []).map((p) => p.ticket_id).filter((id): id is string => Boolean(id));
  const { data: tickets } = idsTickets.length
    ? await supabase.from("tickets").select("ticket_id, consent_channel, consented_at").in("ticket_id", idsTickets)
    : { data: [] };

  for (const p of data ?? []) {
    const proposition: PropositionTicket = {
      proposal_id: p.proposal_id,
      category: p.category,
      summary: p.summary,
      order_id: p.order_id,
      priority: p.priority,
    };
    let etat: CarteTicketRelue["etat"];
    if (p.status === "consumed" && p.ticket_id) {
      const t = (tickets ?? []).find((x) => x.ticket_id === p.ticket_id);
      etat = {
        type: "cree",
        ticket: {
          ticket_id: p.ticket_id,
          status: "open",
          consent_channel: t?.consent_channel ?? null,
          consented_at: t?.consented_at ?? null,
        },
      };
    } else if (p.status === "declined") {
      etat = { type: "refuse" };
    } else if (p.status === "active") {
      etat = { type: "pret" };
    } else {
      etat = { type: "perime" };
    }
    cartes.set(p.proposal_id, { proposition, etat });
  }
  return cartes;
}

// Story 4.3 : tickets du client connecté, le plus récent en tête. La RLS
// (tickets_select_own) ne renvoie que les siens : aucun filtre côté serveur.
export async function listTickets(supabase: SupabaseClient): Promise<Resultat<ResumeTicket[]>> {
  const { data, error } = await supabase
    .from("tickets")
    .select("ticket_id, category, order_id, status, created_at")
    .order("created_at", { ascending: false })
    .order("ticket_id", { ascending: false });
  if (error) {
    return { ok: false, error: ERREURS.indisponible };
  }
  return { ok: true, data: (data ?? []) as ResumeTicket[] };
}

const IdTicket = z.string().trim().regex(/^TIC-[0-9]{6}$/);

// Story 4.4 : détail d'un ticket. Ticket d'un tiers (filtré par la RLS),
// inexistant ou référence mal formée : la même réponse (RULE-3, TEST-29).
export async function getTicket(supabase: SupabaseClient, ticketId: unknown): Promise<Resultat<DetailTicket>> {
  const valide = IdTicket.safeParse(ticketId);
  if (!valide.success) {
    return { ok: false, error: ERREURS.ticketIntrouvable };
  }
  const { data, error } = await supabase
    .from("tickets")
    .select("ticket_id, category, order_id, status, created_at, summary")
    .eq("ticket_id", valide.data)
    .maybeSingle();
  if (error) {
    return { ok: false, error: ERREURS.indisponible };
  }
  if (!data) {
    return { ok: false, error: ERREURS.ticketIntrouvable };
  }
  return { ok: true, data: data as DetailTicket };
}
