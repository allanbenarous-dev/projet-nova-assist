import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { ERREURS, erreurDeBase } from "@/lib/errors";
import { STATUTS_RETOUR, type EtatArticle, type StatutRetour } from "@/lib/retours";
import { STATUTS_TICKET, type CategorieTicket, type PrioriteTicket, type StatutTicket } from "@/lib/tickets";

import type { Resultat } from "./orders";

// Espace administrateur (migration 12). Le rôle n'est JAMAIS décidé ici :
// chaque appel passe par une fonction admin_* qui vérifie is_admin() en base
// avec la session de l'utilisateur, et renvoie ADMIN_REQUIRED à un client.
// Ce module ne fait que valider la forme des entrées et traduire les erreurs.

export type RetourAdmin = {
  return_id: string;
  client_id: string;
  client_name: string | null;
  order_id: string;
  item_id: string;
  product_name: string | null;
  quantity: number;
  reason: string;
  item_condition: EtatArticle;
  status: StatutRetour;
  created_at: string;
  status_updated_at: string | null;
};

export type TicketAdmin = {
  ticket_id: string;
  client_id: string;
  client_name: string | null;
  order_id: string | null;
  category: CategorieTicket;
  summary: string;
  priority: PrioriteTicket;
  status: StatutTicket;
  created_at: string;
  status_updated_at: string | null;
};

export async function listAllReturns(supabase: SupabaseClient): Promise<Resultat<RetourAdmin[]>> {
  const { data, error } = await supabase.rpc("admin_list_returns");
  if (error) {
    return { ok: false, error: erreurDeBase(error) };
  }
  return { ok: true, data: (data ?? []) as RetourAdmin[] };
}

export async function listAllTickets(supabase: SupabaseClient): Promise<Resultat<TicketAdmin[]>> {
  const { data, error } = await supabase.rpc("admin_list_tickets");
  if (error) {
    return { ok: false, error: erreurDeBase(error) };
  }
  return { ok: true, data: (data ?? []) as TicketAdmin[] };
}

// Supervision de l'agent (migration 15) : uniquement des nombres, des noms
// d'outils et des codes. La fonction SQL ne lit jamais le contenu des messages.
export type EchecOutil = {
  id: number;
  horodatage: string;
  outil: string | null;
  issue: string | null;
  code: string | null;
  duree_ms: number | null;
  correlation_id: string;
  client_id: string | null;
};

export type Supervision = {
  debut: string;
  fin: string;
  conversations: number;
  messages: { total: number; client: number; assistant: number };
  appels_outils: Record<string, number>;
  outils_en_echec: { outil: string; echecs: number; dernier_echec: string; codes: Record<string, number> }[];
  messages_limites: number;
  refus_agent: { total: number; politesse: number; securite: number };
  derniers_echecs: EchecOutil[];
};

export async function getSupervision(supabase: SupabaseClient): Promise<Resultat<Supervision>> {
  const { data, error } = await supabase.rpc("admin_supervision");
  // PGRST202 : fonction inconnue de l'API, la migration n'est pas exécutée.
  if (error?.code === "PGRST202") {
    return {
      ok: false,
      error: { ...ERREURS.indisponible, message: "Supervision indisponible : exécutez la migration 15-supervision.sql." },
    };
  }
  if (error || !data) {
    return { ok: false, error: erreurDeBase(error) };
  }
  return { ok: true, data: data as Supervision };
}

const ChangementRetour = z.object({
  id: z.string().trim().regex(/^RET-[0-9]{6,}$/),
  statut: z.enum(STATUTS_RETOUR),
});

const ChangementTicket = z.object({
  id: z.string().trim().regex(/^TIC-[0-9]{6,}$/),
  statut: z.enum(STATUTS_TICKET),
});

export async function setReturnStatus(supabase: SupabaseClient, entree: unknown): Promise<Resultat<null>> {
  const valide = ChangementRetour.safeParse(entree);
  if (!valide.success) {
    return { ok: false, error: ERREURS.entreeInvalide };
  }
  const { error } = await supabase.rpc("admin_set_return_status", {
    p_return_id: valide.data.id,
    p_status: valide.data.statut,
  });
  return error ? { ok: false, error: erreurDeBase(error) } : { ok: true, data: null };
}

export async function setTicketStatus(supabase: SupabaseClient, entree: unknown): Promise<Resultat<null>> {
  const valide = ChangementTicket.safeParse(entree);
  if (!valide.success) {
    return { ok: false, error: ERREURS.entreeInvalide };
  }
  const { error } = await supabase.rpc("admin_set_ticket_status", {
    p_ticket_id: valide.data.id,
    p_status: valide.data.statut,
  });
  return error ? { ok: false, error: erreurDeBase(error) } : { ok: true, data: null };
}
