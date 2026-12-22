"use client";

import Link from "next/link";

import { StatusBadge } from "@/components/status-badge";
import { formaterHorodatage } from "@/lib/commandes";
import { LIBELLES_CATEGORIE, type ResumeTicket } from "@/lib/tickets";

import { classeLigne, ListeMonEspace, useListe, useMiseEnEvidence } from "./liste-mon-espace";

// Onglet Mes tickets (story 4.3) : référence, catégorie, date, badge ; un clic
// ouvre le détail (story 4.4). Seuls les tickets du client arrivent (RLS).
export function MesTickets({ nouveau }: { nouveau: string | null }) {
  const { etat, charger } = useListe<ResumeTicket>("/api/tickets", "tickets");
  const enEvidence = useMiseEnEvidence(nouveau);

  return (
    <ListeMonEspace
      titre="Mes tickets"
      idTitre="titre-tickets"
      etat={etat}
      charger={charger}
      messageErreur="Impossible de charger vos tickets pour le moment."
      vide={<p className="text-muted-foreground">Aucune demande transmise à un conseiller.</p>}
    >
      {(tickets) =>
        tickets.map((t) => (
          <li key={t.ticket_id}>
            <Link
              href={`/mon-espace/tickets/${t.ticket_id}`}
              className={`${classeLigne(t.ticket_id === enEvidence)} hover:bg-muted focus-visible:bg-muted`}
            >
              <span className="font-mono font-semibold tracking-wide">{t.ticket_id}</span>
              <span className="text-sm">{LIBELLES_CATEGORIE[t.category]}</span>
              <span className="text-sm text-muted-foreground">Transmis le {formaterHorodatage(t.created_at)}</span>
              <StatusBadge statut={t.status} />
            </Link>
          </li>
        ))
      }
    </ListeMonEspace>
  );
}
