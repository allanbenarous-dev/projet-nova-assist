import type { Metadata } from "next";
import { Suspense } from "react";

import { CarteTelegram } from "./carte-telegram";
import { OngletsMonEspace } from "./onglets";

export const metadata: Metadata = {
  title: "Mon espace · NOVA ASSIST",
};

// Écran 4 : Mes retours (6.3), Mes tickets (4.3), Mes commandes (2.1),
// puis la carte « Lier Telegram » (migration 16).
// L'onglet actif est dans l'adresse (?onglet=retours|tickets|commandes).
export default function PageMonEspace() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl leading-tight font-semibold">Mon espace</h1>
      <Suspense fallback={<SqueletteOnglets />}>
        <OngletsMonEspace />
      </Suspense>
      <Suspense fallback={<div className="h-28 animate-pulse rounded-lg bg-muted motion-reduce:animate-none" aria-hidden="true" />}>
        <CarteTelegram />
      </Suspense>
    </div>
  );
}

function SqueletteOnglets() {
  return (
    <div className="flex flex-col gap-4" aria-hidden="true">
      <div className="h-11 border-b" />
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="h-14 animate-pulse rounded-lg bg-muted motion-reduce:animate-none" />
      ))}
    </div>
  );
}
