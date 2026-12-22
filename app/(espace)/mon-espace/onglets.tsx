"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { cn } from "@/lib/utils";

import { MesCommandes } from "./mes-commandes";
import { MesRetours } from "./mes-retours";
import { MesTickets } from "./mes-tickets";

const ONGLETS = [
  { id: "retours", libelle: "Mes retours" },
  { id: "tickets", libelle: "Mes tickets" },
  { id: "commandes", libelle: "Mes commandes" },
] as const;

type Onglet = (typeof ONGLETS)[number]["id"];

// L'onglet actif est dans l'adresse ; par défaut, Mes commandes. ?nouveau=
// désigne un retour ou un ticket tout juste créé, mis en évidence 3 s.
export function OngletsMonEspace() {
  const parametres = useSearchParams();
  const demande = parametres.get("onglet");
  const actif: Onglet = ONGLETS.some((o) => o.id === demande) ? (demande as Onglet) : "commandes";
  const nouveau = parametres.get("nouveau");

  return (
    <>
      <nav aria-label="Onglets de Mon espace" className="flex gap-2 overflow-x-auto border-b">
        {ONGLETS.map((o) => (
          <Link
            key={o.id}
            href={`/mon-espace?onglet=${o.id}`}
            aria-current={o.id === actif ? "page" : undefined}
            className={cn(
              "-mb-px inline-flex h-11 shrink-0 items-center border-b-2 px-3 text-sm font-medium",
              o.id === actif
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {o.libelle}
          </Link>
        ))}
      </nav>
      {/* key : chaque ouverture d'onglet recharge sa liste. */}
      {actif === "retours" && <MesRetours key={`retours-${nouveau}`} nouveau={nouveau} />}
      {actif === "tickets" && <MesTickets key={`tickets-${nouveau}`} nouveau={nouveau} />}
      {actif === "commandes" && <MesCommandes />}
    </>
  );
}
