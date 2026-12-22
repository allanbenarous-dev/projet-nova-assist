import type { Metadata } from "next";
import { Suspense } from "react";

import { DetailDeCommande } from "./detail-commande";

export const metadata: Metadata = {
  title: "Détail d'une commande · NOVA ASSIST",
};

export default function PageDetailCommande({ params }: PageProps<"/mon-espace/commandes/[id]">) {
  return (
    <Suspense fallback={<SqueletteDetail />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: Pick<PageProps<"/mon-espace/commandes/[id]">, "params">) {
  const { id } = await params;
  return <DetailDeCommande key={id} orderId={id} />;
}

function SqueletteDetail() {
  return (
    <div className="flex flex-col gap-4" aria-hidden="true">
      <div className="h-8 w-48 animate-pulse rounded-md bg-muted motion-reduce:animate-none" />
      <div className="h-5 w-64 animate-pulse rounded-md bg-muted motion-reduce:animate-none" />
      {[0, 1].map((i) => (
        <div key={i} className="h-14 animate-pulse rounded-lg bg-muted motion-reduce:animate-none" />
      ))}
    </div>
  );
}
