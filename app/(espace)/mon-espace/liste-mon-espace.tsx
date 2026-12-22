"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

// Chargement commun aux onglets Mes tickets et Mes retours (écran 4) : même
// comportement que Mes commandes. L'ancienne liste disparaît au rechargement :
// elle n'est jamais présentée comme à jour.
type Etat<T> = { type: "chargement" } | { type: "erreur" } | { type: "succes"; lignes: T[]; misAJour: Date };

function heure(date: Date) {
  return `${date.getHours()} h ${String(date.getMinutes()).padStart(2, "0")}`;
}

export function useListe<T>(url: string, cle: string) {
  const router = useRouter();
  const [etat, setEtat] = useState<Etat<T>>({ type: "chargement" });

  const charger = useCallback(async () => {
    setEtat({ type: "chargement" });
    try {
      const reponse = await fetch(url, { cache: "no-store" });
      if (reponse.status === 401) {
        router.replace("/connexion?raison=session-expiree");
        return;
      }
      if (!reponse.ok) throw new Error();
      const corps = (await reponse.json()) as Record<string, T[]>;
      setEtat({ type: "succes", lignes: corps[cle] ?? [], misAJour: new Date() });
    } catch {
      setEtat({ type: "erreur" });
    }
  }, [url, cle, router]);

  useEffect(() => {
    // Chargement initial depuis l'API : l'effet appelle un fetch, pas un rendu en cascade.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void charger();
  }, [charger]);

  return { etat, charger };
}

// Ligne tout juste créée (?nouveau=…) : mise en évidence pendant 3 s.
export function useMiseEnEvidence(nouveau: string | null) {
  const [cible, setCible] = useState(nouveau);
  useEffect(() => {
    if (!nouveau) return;
    const minuteur = setTimeout(() => setCible(null), 3000);
    return () => clearTimeout(minuteur);
  }, [nouveau]);
  return cible;
}

export function ListeMonEspace<T>({
  titre,
  idTitre,
  etat,
  charger,
  messageErreur,
  vide,
  children,
}: {
  titre: string;
  idTitre: string;
  etat: Etat<T>;
  charger: () => Promise<void>;
  messageErreur: string;
  vide: ReactNode;
  children: (lignes: T[]) => ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4" aria-labelledby={idTitre}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={idTitre} className="text-lg font-semibold">
          {titre}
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
            <span>{messageErreur}</span>
            <Button variant="outline" className="h-11" onClick={() => void charger()}>
              Réessayer
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {etat.type === "succes" && etat.lignes.length === 0 && vide}

      {etat.type === "succes" && etat.lignes.length > 0 && (
        <ul className="flex flex-col divide-y rounded-lg border">{children(etat.lignes)}</ul>
      )}
    </section>
  );
}

// Classes d'une ligne, mise en évidence ou non (transition coupée si
// l'utilisateur a demandé moins d'animations).
export function classeLigne(enEvidence: boolean) {
  return `flex min-h-14 flex-wrap items-center justify-between gap-2 px-4 py-3 transition-colors duration-700 motion-reduce:transition-none ${
    enEvidence ? "bg-primary-surface" : ""
  }`;
}
