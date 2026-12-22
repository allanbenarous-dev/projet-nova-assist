"use client";

import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ErreurApi } from "@/lib/errors";
import { conclusionRetour, LIBELLES_ETAT, type ApercuRetour, type RetourCree } from "@/lib/retours";

// return-recap-card et reference-banner (DESIGN.md). Toutes les valeurs
// affichées viennent de l'aperçu calculé par la base (AD-8) : aucun champ
// n'est modifiable. Seul le clic sur « Confirmer ce retour » crée le retour (AD-5).

export type EtatCarte =
  | { type: "pret" }
  | { type: "creation" }
  | { type: "verification" }
  | { type: "cree"; retour: RetourCree }
  | { type: "perime"; motif: string }
  | { type: "erreur"; message: string; reessayable: boolean };

const ECHEC_CONFIRME = "Le retour n'a pas été créé. Rien n'a été enregistré.";
// Issue inconnue (réseau coupé et vérification impossible) : on ne dit pas
// « rien n'a été enregistré » ; un nouvel essai (même clé) ne crée pas de doublon.
const ISSUE_INCONNUE =
  "Nous n'avons pas pu vérifier l'enregistrement de votre retour. Réessayez : il ne sera pas créé deux fois.";
const NON_VALABLE = "Ce récapitulatif n'est plus valable.";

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
  return reponse.status === 204 ? (null as T) : ((await reponse.json()) as T);
}

export function CarteRecapitulatif({
  apercu,
  active,
  annule = false,
  initial,
}: {
  apercu: ApercuRetour;
  // false : une carte plus récente existe dans la conversation.
  active: boolean;
  // true : le serveur a annulé l'aperçu (refus écrit reconnu).
  annule?: boolean;
  // État relu en base à la réouverture de la conversation.
  initial?: EtatCarte;
}) {
  const router = useRouter();
  const [etat, setEtat] = useState<EtatCarte>(initial ?? { type: "pret" });
  const boutonConfirmer = useRef<HTMLButtonElement>(null);
  const bandeau = useRef<HTMLDivElement>(null);
  // Garde contre le double clic, plus rapide qu'un nouveau rendu.
  const enCours = useRef(false);
  // Clé d'idempotence et jeton, gardés pour tout nouvel essai de la même action (AD-4).
  const cle = useRef<string | null>(null);
  const jeton = useRef<string | null>(null);

  useEffect(() => {
    // Focus initial, uniquement pour une carte qui vient d'apparaître.
    if (active && !initial) boutonConfirmer.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (etat.type === "cree" && !initial) bandeau.current?.focus();
  }, [etat.type, initial]);

  // Réponse perdue ou erreur serveur : avant de dire quoi que ce soit, on
  // demande à la base si le retour a été enregistré avec cette clé (story 6.7).
  async function verifier(cleOperation: string) {
    setEtat({ type: "verification" });
    try {
      const retour = await appeler<RetourCree>(`/api/operations/${encodeURIComponent(cleOperation)}`, {
        method: "GET",
      });
      setEtat({ type: "cree", retour });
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

  async function confirmer() {
    if (enCours.current) return;
    enCours.current = true;
    setEtat({ type: "creation" });
    const cleOperation = (cle.current ??= crypto.randomUUID());

    try {
      if (!jeton.current) {
        const confirmation = await appeler<{ confirmation_token: string }>("/api/return-confirmations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ preview_id: apercu.preview_id }),
        });
        jeton.current = confirmation.confirmation_token;
      }

      const retour = await appeler<RetourCree>("/api/returns", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": cleOperation },
        body: JSON.stringify({ preview_id: apercu.preview_id, confirmation_token: jeton.current }),
      });
      setEtat({ type: "cree", retour });
    } catch (e) {
      if (!(e instanceof EchecHttp) || e.statut >= 500) {
        // Issue incertaine : la base a peut-être enregistré. On vérifie.
        await verifier(cleOperation);
      } else if (e.statut === 401) {
        router.replace("/connexion?raison=session-expiree");
      } else if (e.erreur?.code === "CONFIRMATION_EXPIRED") {
        setEtat({ type: "perime", motif: e.erreur.message });
      } else {
        setEtat({ type: "erreur", message: e.erreur?.message ?? ECHEC_CONFIRME, reessayable: false });
      }
    } finally {
      enCours.current = false;
    }
  }

  async function annuler() {
    if (enCours.current) return;
    enCours.current = true;
    try {
      await appeler<null>(`/api/return-previews/${encodeURIComponent(apercu.preview_id)}`, { method: "DELETE" });
      setEtat({ type: "perime", motif: NON_VALABLE });
    } catch (e) {
      if (e instanceof EchecHttp && e.statut === 401) {
        router.replace("/connexion?raison=session-expiree");
      } else {
        setEtat({ type: "erreur", message: "L'annulation n'a pas pu être enregistrée. Réessayez.", reessayable: false });
      }
    } finally {
      enCours.current = false;
    }
  }

  if (etat.type === "cree") {
    return (
      <div
        ref={bandeau}
        tabIndex={-1}
        role="status"
        className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-success-surface px-4 py-3 text-success outline-none focus-visible:ring-2 focus-visible:ring-success"
      >
        <CircleCheck className="size-5 shrink-0" aria-hidden="true" />
        <span className="font-medium">
          Retour enregistré · <span className="font-mono tracking-wide">{etat.retour.return_id}</span>
        </span>
        <Link href={`/mon-espace?onglet=retours&nouveau=${etat.retour.return_id}`} className="text-sm underline underline-offset-4">
          Voir dans Mon espace
        </Link>
      </div>
    );
  }

  const enAttente = etat.type === "creation" || etat.type === "verification";
  // Une carte plus récente, un refus écrit, l'annulation ou l'expiration la
  // périment. Une action déjà lancée va toujours jusqu'à son issue réelle.
  const perimee = etat.type === "perime" || (!enAttente && (annule || !active));
  const motifPeremption = etat.type === "perime" ? etat.motif : NON_VALABLE;
  const { summary } = apercu;

  return (
    <section
      aria-labelledby={`titre-${apercu.preview_id}`}
      className={cn("mt-3 flex flex-col gap-4 rounded-lg border-2 border-primary p-4", perimee && "opacity-60")}
    >
      <h2 id={`titre-${apercu.preview_id}`} className="font-semibold">
        Récapitulatif de votre retour
      </h2>

      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        <dt className="text-muted-foreground">Commande</dt>
        <dd className="font-mono tracking-wide">{summary.order_id}</dd>
        <dt className="text-muted-foreground">Article</dt>
        <dd>{summary.product_name}</dd>
        <dt className="text-muted-foreground">Quantité</dt>
        <dd>{summary.quantity}</dd>
        <dt className="text-muted-foreground">Motif</dt>
        <dd className="break-words">{summary.reason}</dd>
        <dt className="text-muted-foreground">État</dt>
        <dd>{LIBELLES_ETAT[summary.item_condition]}</dd>
        <dt className="text-muted-foreground">Conclusion</dt>
        <dd>{conclusionRetour(apercu)}</dd>
      </dl>

      {apercu.source && (
        <p className="text-xs text-muted-foreground">
          Source : {apercu.source.title} · v{apercu.source.version}
        </p>
      )}

      {perimee ? (
        // Carte périmée : plus aucun bouton (DESIGN.md, Carte périmée ou refusée).
        <p className="text-sm font-medium">{motifPeremption}</p>
      ) : (
        <>
          {etat.type === "erreur" && (
            <Alert variant="destructive">
              <AlertDescription className="text-destructive">{etat.message}</AlertDescription>
            </Alert>
          )}
          {!(etat.type === "erreur" && !etat.reessayable) && (
            <div className="flex flex-wrap gap-2">
              <Button
                ref={boutonConfirmer}
                type="button"
                className="h-11 px-5"
                disabled={enAttente}
                onClick={() => void confirmer()}
              >
                {etat.type === "creation"
                  ? "Création en cours…"
                  : etat.type === "verification"
                    ? "Vérification de l'état de votre demande…"
                    : etat.type === "erreur"
                      ? "Réessayer"
                      : "Confirmer ce retour"}
              </Button>
              {etat.type === "pret" && (
                <Button type="button" variant="outline" className="h-11" onClick={() => void annuler()}>
                  Annuler
                </Button>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
