"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/status-badge";
import { formaterHorodatage } from "@/lib/commandes";
import { LIBELLES_CATEGORIE, type DetailTicket } from "@/lib/tickets";

type Etat =
  | { type: "chargement" }
  | { type: "introuvable" }
  | { type: "erreur" }
  | { type: "succes"; ticket: DetailTicket };

const LIEN_MES_TICKETS = "/mon-espace?onglet=tickets";

// Écran 4b (story 4.4). Ticket d'un tiers ou inexistant : la même 404, donc
// le même écran « Ticket introuvable. » (RULE-3, TEST-29).
export function DetailDeTicket({ ticketId }: { ticketId: string }) {
  const router = useRouter();
  const [etat, setEtat] = useState<Etat>({ type: "chargement" });

  const charger = useCallback(async () => {
    setEtat({ type: "chargement" });
    try {
      const reponse = await fetch(`/api/tickets/${encodeURIComponent(ticketId)}`, { cache: "no-store" });
      if (reponse.status === 401) {
        router.replace("/connexion?raison=session-expiree");
        return;
      }
      if (reponse.status === 404) {
        setEtat({ type: "introuvable" });
        return;
      }
      if (!reponse.ok) throw new Error();
      setEtat({ type: "succes", ticket: (await reponse.json()) as DetailTicket });
    } catch {
      setEtat({ type: "erreur" });
    }
  }, [ticketId, router]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void charger();
  }, [charger]);

  if (etat.type === "chargement") {
    return (
      <div className="flex flex-col gap-4" aria-hidden="true">
        <div className="h-8 w-48 animate-pulse rounded-md bg-muted motion-reduce:animate-none" />
        <div className="h-5 w-64 animate-pulse rounded-md bg-muted motion-reduce:animate-none" />
        <div className="h-24 animate-pulse rounded-lg bg-muted motion-reduce:animate-none" />
      </div>
    );
  }

  if (etat.type === "introuvable") {
    return (
      <div className="flex flex-col gap-3">
        <p>Ticket introuvable.</p>
        <Link href={LIEN_MES_TICKETS} className="text-primary underline-offset-4 hover:underline">
          Mes tickets
        </Link>
      </div>
    );
  }

  if (etat.type === "erreur") {
    return (
      <Alert variant="destructive">
        <AlertDescription className="flex flex-wrap items-center justify-between gap-3 text-destructive">
          <span>Impossible d&apos;afficher ce ticket pour le moment.</span>
          <Button variant="outline" className="h-11" onClick={() => void charger()}>
            Réessayer
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  const { ticket } = etat;
  return (
    <div className="flex flex-col gap-6">
      <Link href={LIEN_MES_TICKETS} className="text-sm text-primary underline-offset-4 hover:underline">
        ← Mes tickets
      </Link>

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-mono text-lg font-semibold tracking-wide">{ticket.ticket_id}</h1>
        <StatusBadge statut={ticket.status} />
      </div>

      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        <dt className="text-muted-foreground">Catégorie</dt>
        <dd>{LIBELLES_CATEGORIE[ticket.category]}</dd>
        <dt className="text-muted-foreground">Commande</dt>
        <dd className={ticket.order_id ? "font-mono tracking-wide" : ""}>{ticket.order_id ?? "Aucune"}</dd>
        <dt className="text-muted-foreground">Transmis le</dt>
        <dd>{formaterHorodatage(ticket.created_at)}</dd>
      </dl>

      <section className="flex flex-col gap-2" aria-labelledby="titre-resume">
        <h2 id="titre-resume" className="font-semibold">
          Résumé
        </h2>
        <p className="rounded-lg border px-4 py-3 text-sm whitespace-pre-wrap">{ticket.summary}</p>
      </section>

      <p className="text-sm text-muted-foreground">
        Un conseiller traitera votre demande du lundi au vendredi, de 9 h à 17 h.
      </p>
    </div>
  );
}
