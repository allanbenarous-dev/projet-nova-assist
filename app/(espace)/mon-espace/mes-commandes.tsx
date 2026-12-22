"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/status-badge";
import { formaterDate, type ResumeCommande } from "@/lib/commandes";

type Etat =
  | { type: "chargement" }
  | { type: "erreur" }
  | { type: "succes"; commandes: ResumeCommande[]; misAJour: Date };

function heure(date: Date) {
  return `${date.getHours()} h ${String(date.getMinutes()).padStart(2, "0")}`;
}

export function MesCommandes() {
  const router = useRouter();
  const [etat, setEtat] = useState<Etat>({ type: "chargement" });

  const charger = useCallback(async () => {
    // L'ancienne liste disparaît : elle n'est jamais présentée comme à jour.
    setEtat({ type: "chargement" });
    try {
      const reponse = await fetch("/api/orders", { cache: "no-store" });
      if (reponse.status === 401) {
        router.replace("/connexion?raison=session-expiree");
        return;
      }
      if (!reponse.ok) throw new Error();
      const { orders } = (await reponse.json()) as { orders: ResumeCommande[] };
      setEtat({ type: "succes", commandes: orders, misAJour: new Date() });
    } catch {
      setEtat({ type: "erreur" });
    }
  }, [router]);

  useEffect(() => {
    // Chargement initial depuis l'API : l'effet appelle un fetch, pas un rendu en cascade.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void charger();
  }, [charger]);

  return (
    <section className="flex flex-col gap-4" aria-labelledby="titre-commandes">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="titre-commandes" className="text-lg font-semibold">
          Mes commandes
        </h2>
        <div className="flex items-center gap-3">
          {etat.type === "succes" && (
            <span className="text-sm text-muted-foreground">Mis à jour à {heure(etat.misAJour)}</span>
          )}
          {etat.type !== "erreur" && (
            <Button
              variant="outline"
              className="h-11"
              onClick={() => void charger()}
              disabled={etat.type === "chargement"}
            >
              Actualiser
            </Button>
          )}
        </div>
      </div>

      {etat.type === "chargement" && (
        <ul className="flex flex-col gap-2" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="h-14 animate-pulse rounded-lg bg-muted motion-reduce:animate-none" />
          ))}
        </ul>
      )}

      {etat.type === "erreur" && (
        <Alert variant="destructive">
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3 text-destructive">
            <span>Impossible de charger vos commandes pour le moment.</span>
            <Button variant="outline" className="h-11" onClick={() => void charger()}>
              Réessayer
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {etat.type === "succes" && etat.commandes.length === 0 && (
        <p className="text-muted-foreground">Aucune commande associée à votre compte.</p>
      )}

      {etat.type === "succes" && etat.commandes.length > 0 && (
        <ul className="flex flex-col divide-y rounded-lg border">
          {etat.commandes.map((c) => (
            <li key={c.order_id}>
              <Link
                href={`/mon-espace/commandes/${c.order_id}`}
                className="flex min-h-14 flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-muted focus-visible:bg-muted"
              >
                <span className="font-mono font-semibold tracking-wide">{c.order_id}</span>
                <span className="text-sm text-muted-foreground">Commandée le {formaterDate(c.ordered_at)}</span>
                <StatusBadge statut={c.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
