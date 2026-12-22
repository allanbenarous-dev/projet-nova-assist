"use client";

import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { ErreurApi } from "@/lib/errors";
import {
  LIBELLES_ACCORD,
  LIBELLES_CATEGORIE,
  LIBELLES_PRIORITE,
  type PropositionTicket,
  type TicketCree,
} from "@/lib/tickets";
import { cn } from "@/lib/utils";

// ticket-card et reference-banner (DESIGN.md). Même mécanique que la carte de
// récapitulatif de retour : valeurs lues dans la proposition enregistrée par
// la base (AD-8), clé d'idempotence générée au clic et réutilisée pour tout
// nouvel essai (AD-4), vérification de l'issue réelle après une réponse perdue.

export type EtatCarteTicket =
  | { type: "pret" }
  | { type: "creation" }
  | { type: "verification" }
  | { type: "cree"; ticket: TicketCree }
  | { type: "refuse" }
  | { type: "perime" }
  | { type: "erreur"; message: string; reessayable: boolean };

const ECHEC_CONFIRME = "La demande n'a pas été transmise. Rien n'a été enregistré.";
const ISSUE_INCONNUE =
  "Nous n'avons pas pu vérifier la transmission de votre demande. Réessayez : elle ne sera pas transmise deux fois.";
const NON_TRANSMISE = "Demande non transmise";
const NON_VALABLE = "Cette proposition n'est plus valable.";

class EchecHttp extends Error {
  constructor(
    public statut: number,
    public erreur: ErreurApi | null,
  ) {
    super(erreur?.message ?? "");
  }
}

async function appeler<T>(url: string, init: RequestInit): Promise<T> {
  const reponse = await fetch(url, { ...init, cache: "no-store" });
  if (!reponse.ok) {
    const corps = (await reponse.json().catch(() => null)) as { error?: ErreurApi } | null;
    throw new EchecHttp(reponse.status, corps?.error ?? null);
  }
  return (await reponse.json()) as T;
}

export function CarteTicket({
  proposition,
  active,
  refusee = false,
  creeParServeur,
  initial,
  surReponseServeur,
}: {
  proposition: PropositionTicket;
  // false : une carte de ticket plus récente existe dans la conversation.
  active: boolean;
  // true : refus écrit reconnu par le serveur.
  refusee?: boolean;
  // Ticket créé par un « oui » tapé, annoncé par le serveur.
  creeParServeur?: TicketCree;
  // État relu en base à la réouverture de la conversation.
  initial?: EtatCarteTicket;
  // Réponse de l'assistant écrite par le serveur après « Ne pas transmettre ».
  surReponseServeur?: (texte: string) => void;
}) {
  const router = useRouter();
  const [etat, setEtat] = useState<EtatCarteTicket>(initial ?? { type: "pret" });
  // Échec du refus : la carte reste prête, les deux boutons restent proposés.
  const [erreurRefus, setErreurRefus] = useState<string | null>(null);
  const boutonTransmettre = useRef<HTMLButtonElement>(null);
  const bandeau = useRef<HTMLDivElement>(null);
  // Garde contre le double clic, plus rapide qu'un nouveau rendu.
  const enCours = useRef(false);
  const cle = useRef<string | null>(null);

  const ticket = etat.type === "cree" ? etat.ticket : creeParServeur;

  useEffect(() => {
    if (active && !initial) boutonTransmettre.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (ticket && !initial) bandeau.current?.focus();
  }, [ticket, initial]);

  async function verifier(cleOperation: string) {
    setEtat({ type: "verification" });
    try {
      const cree = await appeler<TicketCree>(`/api/operations/${encodeURIComponent(cleOperation)}`, {
        method: "GET",
      });
      setEtat({ type: "cree", ticket: cree });
    } catch (e) {
      if (e instanceof EchecHttp && e.statut === 404) {
        setEtat({ type: "erreur", message: ECHEC_CONFIRME, reessayable: true });
      } else if (e instanceof EchecHttp && e.statut === 401) {
        router.replace("/connexion?raison=session-expiree");
      } else {
        setEtat({ type: "erreur", message: ISSUE_INCONNUE, reessayable: true });
      }
    }
  }

  async function transmettre() {
    if (enCours.current) return;
    enCours.current = true;
    setEtat({ type: "creation" });
    const cleOperation = (cle.current ??= crypto.randomUUID());
    try {
      const cree = await appeler<TicketCree>("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": cleOperation },
        body: JSON.stringify({ proposal_id: proposition.proposal_id }),
      });
      setEtat({ type: "cree", ticket: cree });
    } catch (e) {
      if (!(e instanceof EchecHttp) || e.statut >= 500) {
        // Issue incertaine : la base a peut-être enregistré. On vérifie.
        await verifier(cleOperation);
      } else if (e.statut === 401) {
        router.replace("/connexion?raison=session-expiree");
      } else if (e.erreur?.code === "CONFIRMATION_EXPIRED") {
        setEtat({ type: "perime" });
      } else {
        setEtat({ type: "erreur", message: e.erreur?.message ?? ECHEC_CONFIRME, reessayable: false });
      }
    } finally {
      enCours.current = false;
    }
  }

  async function refuser() {
    if (enCours.current) return;
    enCours.current = true;
    setErreurRefus(null);
    try {
      const { message } = await appeler<{ message: string | null }>(
        `/api/ticket-proposals/${encodeURIComponent(proposition.proposal_id)}`,
        { method: "DELETE" },
      );
      setEtat({ type: "refuse" });
      if (message) surReponseServeur?.(message);
    } catch (e) {
      if (e instanceof EchecHttp && e.statut === 401) {
        router.replace("/connexion?raison=session-expiree");
      } else {
        setErreurRefus("Votre refus n'a pas pu être enregistré. Réessayez.");
      }
    } finally {
      enCours.current = false;
    }
  }

  if (ticket) {
    return (
      <div
        ref={bandeau}
        tabIndex={-1}
        role="status"
        className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-success-surface px-4 py-3 text-success outline-none focus-visible:ring-2 focus-visible:ring-success"
      >
        <CircleCheck className="size-5 shrink-0" aria-hidden="true" />
        <span className="font-medium">
          Demande transmise · <span className="font-mono tracking-wide">{ticket.ticket_id}</span>
        </span>
        <Link href={`/mon-espace?onglet=tickets&nouveau=${ticket.ticket_id}`} className="text-sm underline underline-offset-4">
          Voir dans Mon espace
        </Link>
        {ticket.consent_channel && (
          // Preuve de l'accord, telle qu'enregistrée sur le ticket par la base.
          <p className="w-full text-sm">
            {LIBELLES_ACCORD[ticket.consent_channel]}
            {ticket.consented_at &&
              ` Le ${new Date(ticket.consented_at).toLocaleString("fr-FR", {
                dateStyle: "short",
                timeStyle: "short",
                timeZone: "Europe/Paris",
              })}.`}
          </p>
        )}
      </div>
    );
  }

  const enAttente = etat.type === "creation" || etat.type === "verification";
  const refus = etat.type === "refuse" || (!enAttente && refusee);
  // Une carte plus récente la périme. Une action déjà lancée va jusqu'à son issue réelle.
  const perimee = refus || etat.type === "perime" || (!enAttente && !active);

  return (
    <section
      aria-labelledby={`titre-${proposition.proposal_id}`}
      className={cn(
        "mt-3 flex flex-col gap-4 rounded-lg border-2 border-warning bg-warning-surface p-4",
        perimee && "opacity-60",
      )}
    >
      <h2 id={`titre-${proposition.proposal_id}`} className="font-semibold">
        Transmission à un conseiller
      </h2>

      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        <dt className="text-muted-foreground">Catégorie</dt>
        <dd>{LIBELLES_CATEGORIE[proposition.category]}</dd>
        <dt className="text-muted-foreground">Commande</dt>
        <dd className={proposition.order_id ? "font-mono tracking-wide" : undefined}>
          {proposition.order_id ?? "Aucune"}
        </dd>
        <dt className="text-muted-foreground">Résumé</dt>
        <dd className="break-words whitespace-pre-wrap">{proposition.summary}</dd>
        <dt className="text-muted-foreground">Priorité</dt>
        <dd>{LIBELLES_PRIORITE[proposition.priority]}</dd>
      </dl>

      {perimee ? (
        <p className="text-sm font-medium">{refus ? NON_TRANSMISE : NON_VALABLE}</p>
      ) : (
        <>
          {erreurRefus && etat.type === "pret" && (
            <Alert variant="destructive">
              <AlertDescription className="text-destructive">{erreurRefus}</AlertDescription>
            </Alert>
          )}
          {etat.type === "erreur" && (
            <Alert variant="destructive">
              <AlertDescription className="text-destructive">{etat.message}</AlertDescription>
            </Alert>
          )}
          {!(etat.type === "erreur" && !etat.reessayable) && (
            <div className="flex flex-wrap gap-2">
              <Button
                ref={boutonTransmettre}
                type="button"
                className="h-11 px-5"
                disabled={enAttente}
                onClick={() => void transmettre()}
              >
                {etat.type === "creation"
                  ? "Transmission en cours…"
                  : etat.type === "verification"
                    ? "Vérification de l'état de votre demande…"
                    : etat.type === "erreur"
                      ? "Réessayer"
                      : "Transmettre au conseiller"}
              </Button>
              {etat.type === "pret" && (
                <Button type="button" variant="outline" className="h-11" onClick={() => void refuser()}>
                  Ne pas transmettre
                </Button>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
