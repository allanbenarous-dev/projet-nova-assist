// Types et libellés des commandes, partagés entre serveur et navigateur.

export type StatutCommande = "preparation" | "shipped" | "delivered" | "cancelled";

export type ResumeCommande = {
  order_id: string;
  ordered_at: string; // AAAA-MM-JJ
  status: StatutCommande;
  delivered_at: string | null;
};

export type DetailCommande = {
  order: ResumeCommande & { shipping_eur: number; currency: "EUR" };
  items: { item_id: string; product_id: string; quantity: number; unit_price_eur: number }[];
  products: { product_id: string; name: string; category: string }[];
};

export const LIBELLES_STATUT: Record<StatutCommande, string> = {
  preparation: "En préparation",
  shipped: "Expédiée",
  delivered: "Livrée",
  cancelled: "Annulée",
};

// 2026-09-01 → 01/09/2026, sans conversion de fuseau (date sans heure).
export function formaterDate(iso: string): string {
  const [annee, mois, jour] = iso.split("-");
  return `${jour}/${mois}/${annee}`;
}

const DATE_PARIS = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeZone: "Europe/Paris" });

// Horodatage de la base (timestamptz) → 07/12/2026, à l'heure de Paris.
export function formaterHorodatage(iso: string): string {
  return DATE_PARIS.format(new Date(iso));
}

const EUROS =new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });

// Montant tel qu'enregistré en base, jamais recalculé (RULE-11).
export function formaterEuros(montant: number): string {
  return EUROS.format(montant);
}
