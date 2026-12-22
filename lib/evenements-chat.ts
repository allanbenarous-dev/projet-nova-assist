// Protocole du flux NDJSON entre /api/chat et l'interface (AD-8) : une ligne
// JSON par événement.

import type { ErreurApi } from "./errors";
import type { ApercuRetour } from "./retours";
import type { PropositionTicket, TicketCree } from "./tickets";

// Source d'une réponse documentaire, produite par le serveur à partir des
// passages réellement trouvés, jamais à partir du texte du modèle.
export type SourceAffichee = {
  chunk_id: number;
  title: string;
  version: string;
  status: "en_vigueur" | "archive";
};

export type EvenementChat =
  | { type: "step"; label: string }
  | { type: "text"; text: string }
  | { type: "sources"; sources: SourceAffichee[] }
  // Aperçu admissible calculé par la base : la carte de récapitulatif.
  | { type: "return_preview"; preview: ApercuRetour }
  // Aperçu annulé par le serveur (refus écrit reconnu) : la carte est grisée.
  | { type: "return_preview_cancelled"; preview_id: string }
  // Carte « Transmission à un conseiller » enregistrée par la base (story 4.1).
  | { type: "ticket_proposal"; proposal: PropositionTicket }
  // Ticket créé par un « oui » tapé (story 4.2) : la carte devient le bandeau.
  | { type: "ticket_created"; proposal_id: string; ticket: TicketCree }
  // Carte refusée par un refus écrit : elle est grisée « Demande non transmise ».
  | { type: "ticket_proposal_declined"; proposal_id: string }
  // relais : l'alerte propose aussi « Transmettre à un conseiller » (story 5.6).
  | { type: "error"; error: ErreurApi; relais?: boolean }
  | { type: "done" };
