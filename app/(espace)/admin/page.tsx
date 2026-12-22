import type { Metadata } from "next";
import { Suspense } from "react";

import { StatusBadge } from "@/components/status-badge";
import { formaterHorodatage } from "@/lib/commandes";
import { listAllReturns, listAllTickets } from "@/lib/domain/admin";
import { LIBELLES_ETAT, LIBELLES_STATUT_RETOUR, STATUTS_RETOUR } from "@/lib/retours";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { LIBELLES_CATEGORIE, LIBELLES_PRIORITE, LIBELLES_STATUT_TICKET, STATUTS_TICKET } from "@/lib/tickets";

import { changerStatutRetour, changerStatutTicket } from "./actions";
import { FormulaireStatut } from "./formulaire-statut";

export const metadata: Metadata = {
  title: "Administration · NOVA ASSIST",
};

const OPTIONS_RETOUR = Object.fromEntries(STATUTS_RETOUR.map((s) => [s, LIBELLES_STATUT_RETOUR[s]]));
const OPTIONS_TICKET = Object.fromEntries(STATUTS_TICKET.map((s) => [s, LIBELLES_STATUT_TICKET[s]]));

export default function PageAdministration() {
  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-2xl leading-tight font-semibold">Administration</h1>
      <Suspense fallback={<Squelette />}>
        <Contenu />
      </Suspense>
    </div>
  );
}

// Les données viennent UNIQUEMENT des fonctions admin_* : pour un client, la
// base répond ADMIN_REQUIRED et aucune ligne n'arrive jusqu'ici.
async function Contenu() {
  const supabase = await createSupabaseServerClient();
  const [retours, tickets] = await Promise.all([listAllReturns(supabase), listAllTickets(supabase)]);

  if (!retours.ok || !tickets.ok) {
    const erreur = !retours.ok ? retours.error : !tickets.ok ? tickets.error : null;
    if (erreur?.code === "FORBIDDEN" || erreur?.code === "UNAUTHENTICATED") {
      return <p>Cette page est réservée à l&apos;administration.</p>;
    }
    return <p className="text-destructive">Impossible de charger les données pour le moment.</p>;
  }

  return (
    <>
      <section className="flex flex-col gap-3" aria-labelledby="titre-retours-admin">
        <h2 id="titre-retours-admin" className="text-lg font-semibold">
          Retours ({retours.data.length})
        </h2>
        {retours.data.length === 0 ? (
          <p className="text-muted-foreground">Aucun retour.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {retours.data.map((r) => (
              <li key={r.return_id} className="flex flex-col gap-2 rounded-lg border px-4 py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono font-semibold tracking-wide">{r.return_id}</span>
                  <StatusBadge statut={r.status} />
                  <span className="text-sm text-muted-foreground">
                    {r.client_name ?? "—"} ({r.client_id})
                  </span>
                </div>
                <p className="text-sm">
                  {r.product_name ?? r.item_id}
                  {r.quantity > 1 ? ` × ${r.quantity}` : ""}
                  <span className="text-muted-foreground">
                    {" "}
                    · {r.order_id} · article {LIBELLES_ETAT[r.item_condition] ?? r.item_condition}
                  </span>
                </p>
                <p className="text-sm whitespace-pre-wrap">Motif : {r.reason}</p>
                <p className="text-xs text-muted-foreground">
                  Demandé le {formaterHorodatage(r.created_at)}
                  {r.status_updated_at ? ` · statut modifié le ${formaterHorodatage(r.status_updated_at)}` : ""}
                </p>
                <FormulaireStatut
                  key={`${r.return_id}-${r.status}`}
                  id={r.return_id}
                  statut={r.status}
                  options={OPTIONS_RETOUR}
                  action={changerStatutRetour}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="titre-tickets-admin">
        <h2 id="titre-tickets-admin" className="text-lg font-semibold">
          Tickets ({tickets.data.length})
        </h2>
        {tickets.data.length === 0 ? (
          <p className="text-muted-foreground">Aucun ticket.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {tickets.data.map((t) => (
              <li key={t.ticket_id} className="flex flex-col gap-2 rounded-lg border px-4 py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono font-semibold tracking-wide">{t.ticket_id}</span>
                  <StatusBadge statut={t.status} />
                  <span className="text-sm text-muted-foreground">
                    {t.client_name ?? "—"} ({t.client_id})
                  </span>
                </div>
                <p className="text-sm">
                  {LIBELLES_CATEGORIE[t.category] ?? t.category}
                  <span className="text-muted-foreground">
                    {" "}
                    · priorité {(LIBELLES_PRIORITE[t.priority] ?? t.priority).toLowerCase()}
                    {t.order_id ? ` · ${t.order_id}` : ""}
                  </span>
                </p>
                <p className="text-sm whitespace-pre-wrap">{t.summary}</p>
                <p className="text-xs text-muted-foreground">
                  Transmis le {formaterHorodatage(t.created_at)}
                  {t.status_updated_at ? ` · statut modifié le ${formaterHorodatage(t.status_updated_at)}` : ""}
                </p>
                <FormulaireStatut
                  key={`${t.ticket_id}-${t.status}`}
                  id={t.ticket_id}
                  statut={t.status}
                  options={OPTIONS_TICKET}
                  action={changerStatutTicket}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function Squelette() {
  return (
    <div className="flex flex-col gap-4" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="h-28 animate-pulse rounded-lg bg-muted motion-reduce:animate-none" />
      ))}
    </div>
  );
}
