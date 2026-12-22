import { cn } from "@/lib/utils";
import { LIBELLES_STATUT, type StatutCommande } from "@/lib/commandes";
import { LIBELLES_STATUT_RETOUR, type StatutRetour } from "@/lib/retours";
import { LIBELLES_STATUT_TICKET, type StatutTicket } from "@/lib/tickets";

// Statuts affichés en badge : commandes, tickets et retours.
export type StatutAffiche = StatutCommande | StatutTicket | StatutRetour;

const LIBELLES: Record<StatutAffiche, string> = {
  ...LIBELLES_STATUT,
  open: LIBELLES_STATUT_TICKET.open,
  in_progress: LIBELLES_STATUT_TICKET.in_progress,
  closed: LIBELLES_STATUT_TICKET.closed,
  submitted: LIBELLES_STATUT_RETOUR.submitted,
  accepted: LIBELLES_STATUT_RETOUR.accepted,
  refused: LIBELLES_STATUT_RETOUR.refused,
  refunded: LIBELLES_STATUT_RETOUR.refunded,
};

// status-badge (DESIGN.md) : toujours un texte, la couleur ne fait qu'appuyer.
// Ouvert (ambre) ; Soumis, En cours, Expédiée (bleu pâle) ; Livrée, Accepté,
// Remboursé (vert) ; En préparation, Annulée, Refusé, Clos (gris).
const COULEURS: Record<StatutAffiche, string> = {
  delivered: "bg-success-surface text-success",
  shipped: "bg-primary-surface text-primary",
  preparation: "bg-muted text-muted-foreground",
  cancelled: "bg-muted text-muted-foreground",
  open: "bg-warning-surface text-warning",
  in_progress: "bg-primary-surface text-primary",
  closed: "bg-muted text-muted-foreground",
  submitted: "bg-primary-surface text-primary",
  accepted: "bg-success-surface text-success",
  refused: "bg-muted text-muted-foreground",
  refunded: "bg-success-surface text-success",
};

export function StatusBadge({ statut }: { statut: StatutAffiche }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        COULEURS[statut],
      )}
    >
      {LIBELLES[statut] ?? statut}
    </span>
  );
}
