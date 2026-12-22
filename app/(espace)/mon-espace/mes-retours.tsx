"use client";

import Link from "next/link";

import { StatusBadge } from "@/components/status-badge";
import { formaterHorodatage } from "@/lib/commandes";
import type { ResumeRetour } from "@/lib/retours";

import { classeLigne, ListeMonEspace, useListe, useMiseEnEvidence } from "./liste-mon-espace";

// Onglet Mes retours (story 6.3) : référence, article, date, badge. Seuls les
// retours confirmés du client arrivent (RLS) ; un récapitulatif non confirmé
// n'est pas un retour et n'apparaît pas.
export function MesRetours({ nouveau }: { nouveau: string | null }) {
  const { etat, charger } = useListe<ResumeRetour>("/api/returns", "returns");
  const enEvidence = useMiseEnEvidence(nouveau);

  return (
    <ListeMonEspace
      titre="Mes retours"
      idTitre="titre-retours"
      etat={etat}
      charger={charger}
      messageErreur="Impossible de charger vos retours pour le moment."
      vide={
        <p className="text-muted-foreground">
          Vous n&apos;avez aucun retour en cours. Pour en demander un,{" "}
          <Link href="/conversation" className="text-primary underline-offset-4 hover:underline">
            écrivez à l&apos;assistant
          </Link>
          .
        </p>
      }
    >
      {(retours) =>
        retours.map((r) => (
          <li key={r.return_id} className={classeLigne(r.return_id === enEvidence)}>
            <span className="font-mono font-semibold tracking-wide">{r.return_id}</span>
            <span className="text-sm">
              {r.product_name}
              {r.quantity > 1 ? ` × ${r.quantity}` : ""}
              <span className="text-muted-foreground"> · {r.order_id}</span>
            </span>
            <span className="text-sm text-muted-foreground">Demandé le {formaterHorodatage(r.created_at)}</span>
            <StatusBadge statut={r.status} />
          </li>
        ))
      }
    </ListeMonEspace>
  );
}
