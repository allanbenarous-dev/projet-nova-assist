"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

const ONGLETS = [
  { href: "/admin", libelle: "Retours et tickets" },
  { href: "/admin/supervision", libelle: "Supervision" },
] as const;

// Onglets de l'espace administrateur, même présentation que Mon espace.
// N'autorise rien : chaque page relit ses données via une fonction admin_*.
export function NavigationAdmin() {
  const chemin = usePathname();

  return (
    <nav aria-label="Sections de l'administration" className="flex gap-2 overflow-x-auto border-b">
      {ONGLETS.map((o) => {
        const actif = chemin === o.href;
        return (
          <Link
            key={o.href}
            href={o.href}
            aria-current={actif ? "page" : undefined}
            className={cn(
              "-mb-px inline-flex h-11 shrink-0 items-center border-b-2 px-3 text-sm font-medium",
              actif ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {o.libelle}
          </Link>
        );
      })}
    </nav>
  );
}
