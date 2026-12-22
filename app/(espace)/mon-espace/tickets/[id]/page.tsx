import type { Metadata } from "next";
import { Suspense } from "react";

import { DetailDeTicket } from "./detail-ticket";

export const metadata: Metadata = {
  title: "Détail d'un ticket · NOVA ASSIST",
};

export default function PageDetailTicket({ params }: PageProps<"/mon-espace/tickets/[id]">) {
  return (
    <Suspense fallback={<SqueletteDetail />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: Pick<PageProps<"/mon-espace/tickets/[id]">, "params">) {
  const { id } = await params;
  return <DetailDeTicket key={id} ticketId={id} />;
}

function SqueletteDetail() {
  return (
    <div className="flex flex-col gap-4" aria-hidden="true">
      <div className="h-8 w-48 animate-pulse rounded-md bg-muted motion-reduce:animate-none" />
      <div className="h-5 w-64 animate-pulse rounded-md bg-muted motion-reduce:animate-none" />
      <div className="h-24 animate-pulse rounded-lg bg-muted motion-reduce:animate-none" />
    </div>
  );
}
