// Types et libellés des retours, partagés entre serveur et navigateur.

import { formaterDate } from "./commandes";

// Statuts d'un retour : submitted à la création, puis changés par un administrateur (migration 12).
export type StatutRetour = "submitted" | "accepted" | "refused" | "refunded";

export const STATUTS_RETOUR = ["submitted", "accepted", "refused", "refunded"] as const satisfies readonly StatutRetour[];

export type EtatArticle = "complete_undamaged" | "incomplete" | "damaged" | "defective";

export type RaisonRefus =
  | "NOT_DELIVERED"
  | "DEADLINE_EXCEEDED"
  | "PERSONALIZED"
  | "HYGIENE_SEAL_REMOVED"
  | "CONDITION_REQUIRES_ADVISOR"
  | "ALREADY_RETURNED"
  | "QUANTITY_EXCEEDED";

// Aperçu tel que calculé et enregistré par create_return_preview() (AD-3).
// Toutes les valeurs affichées sur la carte viennent d'ici, jamais du modèle (AD-8).
export type ApercuRetour = {
  preview_id: string;
  eligible: boolean;
  reasons: RaisonRefus[];
  expires_at: string;
  summary: {
    order_id: string;
    item_id: string;
    product_name: string;
    category: "standard" | "personalized" | "hygiene";
    quantity: number;
    reason: string;
    item_condition: EtatArticle;
    seal_intact: boolean | null;
    order_status: string;
    delivered_at: string | null; // AAAA-MM-JJ
    deadline: string | null; // dernier jour admissible, AAAA-MM-JJ
    business_date: string; // date métier du calcul, AAAA-MM-JJ
  };
  // Document qui fonde la règle (titre et version lus en base).
  source: { title: string; version: string } | null;
};

export type RetourCree = {
  return_id: string;
  status: "submitted";
  order_id: string;
  item_id: string;
  quantity: number;
};

// Ligne de Mes retours (story 6.3), relue en base avec la session du client (RLS).
export type ResumeRetour = {
  return_id: string;
  order_id: string;
  item_id: string;
  product_name: string;
  quantity: number;
  status: StatutRetour;
  created_at: string;
};

export const LIBELLES_STATUT_RETOUR: Record<StatutRetour, string> & Record<string, string> = {
  submitted: "Soumis",
  accepted: "Accepté",
  refused: "Refusé",
  refunded: "Remboursé",
};

export const LIBELLES_ETAT: Record<EtatArticle, string> = {
  complete_undamaged: "complet et intact",
  incomplete: "incomplet",
  damaged: "endommagé",
  defective: "défectueux",
};

export const LIBELLES_RAISON: Record<RaisonRefus, string> = {
  NOT_DELIVERED: "La commande n'est pas encore livrée : seules les commandes livrées peuvent faire l'objet d'un retour automatique.",
  DEADLINE_EXCEEDED: "Le délai de retour de 30 jours après la livraison est dépassé.",
  PERSONALIZED: "Les articles personnalisés sont exclus du retour automatique.",
  HYGIENE_SEAL_REMOVED: "Les articles d'hygiène dont le scellé a été retiré sont exclus du retour automatique.",
  CONDITION_REQUIRES_ADVISOR: "L'article n'est pas complet et intact : la demande doit être examinée par un conseiller.",
  ALREADY_RETURNED: "Cet article a déjà une demande de retour.",
  QUANTITY_EXCEEDED: "La quantité demandée dépasse la quantité qui peut encore être retournée.",
};

// Conclusion d'un aperçu admissible, datée par l'horloge métier du serveur.
export function conclusionRetour(apercu: ApercuRetour): string {
  const { business_date, delivered_at, deadline } = apercu.summary;
  if (!apercu.eligible) {
    return apercu.reasons.map((r) => LIBELLES_RAISON[r]).join(" ");
  }
  const livraison = delivered_at ? `livrée le ${formaterDate(delivered_at)}` : "livrée";
  const limite = deadline ? `, demande possible jusqu'au ${formaterDate(deadline)} inclus` : "";
  return `Retour possible au ${formaterDate(business_date)} : commande ${livraison}${limite}.`;
}
