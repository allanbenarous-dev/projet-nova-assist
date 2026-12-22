// Types et libellés des tickets, partagés entre serveur et navigateur.

export type CategorieTicket =
  | "delivery_incident"
  | "return_exception"
  | "product_issue"
  | "missing_information"
  | "technical_issue"
  | "other";

export type PrioriteTicket = "normal" | "high";

// Statuts d'un ticket : open à la création, puis changés par un administrateur (migration 12).
export type StatutTicket = "open" | "in_progress" | "closed";

export const STATUTS_TICKET = ["open", "in_progress", "closed"] as const satisfies readonly StatutTicket[];

// Proposition telle qu'enregistrée par propose_ticket() (AD-3). Toutes les
// valeurs affichées sur la carte viennent d'ici, jamais du texte du modèle (AD-8).
export type PropositionTicket = {
  proposal_id: string;
  category: CategorieTicket;
  summary: string;
  order_id: string | null;
  priority: PrioriteTicket;
};

// Ligne de Mes tickets (story 4.3) et détail d'un ticket (story 4.4), tels que
// relus en base avec la session du client (RLS).
export type ResumeTicket = {
  ticket_id: string;
  category: CategorieTicket;
  order_id: string | null;
  status: StatutTicket;
  created_at: string;
};

export type DetailTicket = ResumeTicket & { summary: string };

// Canal de l'accord du client, enregistré sur le ticket comme preuve (RULE-1).
export type CanalAccord = "button" | "typed_yes" | "api";

export type TicketCree = {
  ticket_id: string;
  status: "open";
  consent_channel?: CanalAccord | null;
  consented_at?: string | null;
};

export const LIBELLES_ACCORD: Record<CanalAccord, string> = {
  button: "Transmise avec votre accord : clic sur « Transmettre au conseiller ».",
  typed_yes: "Transmise avec votre accord : réponse « oui » dans la conversation.",
  api: "Transmise à votre demande.",
};

export const LIBELLES_CATEGORIE: Record<CategorieTicket, string> = {
  delivery_incident: "Incident de livraison",
  return_exception: "Exception de retour",
  product_issue: "Problème produit",
  missing_information: "Information manquante",
  technical_issue: "Problème technique",
  other: "Autre",
};

export const LIBELLES_PRIORITE: Record<PrioriteTicket, string> = {
  normal: "Normale",
  high: "Haute",
};

export const LIBELLES_STATUT_TICKET: Record<StatutTicket, string> & Record<string, string> = {
  open: "Ouvert",
  in_progress: "En cours",
  closed: "Clos",
};

// Réponse du serveur après « Ne pas transmettre » ou un refus écrit (story 4.2).
export const REPONSE_TICKET_REFUSE =
  "C'est noté : votre demande n'est pas transmise et aucun ticket n'a été créé. Puis-je vous aider autrement, par exemple sur une commande ou une règle de NOVA MARKET ?";

// Réponse du serveur après un « oui » tapé, construite avec la référence
// renvoyée par la base, jamais écrite par le modèle (AD-8). Sans promesse de
// délai, de remboursement ni de garantie.
export function reponseTicketCree(ticket: TicketCree): string {
  return `Votre demande est transmise à un conseiller sous la référence ${ticket.ticket_id}. Le service client traite les demandes du lundi au vendredi, de 9 h à 17 h.`;
}
