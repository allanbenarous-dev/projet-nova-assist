"use client";

import { useActionState, useId } from "react";

import { Button } from "@/components/ui/button";

import type { ResultatStatut } from "./actions";

type Props = {
  id: string;
  statut: string;
  options: Record<string, string>;
  action: (precedent: ResultatStatut, formulaire: FormData) => Promise<ResultatStatut>;
};

// Liste déroulante + « Enregistrer ». Fonctionne aussi sans JavaScript.
export function FormulaireStatut({ id, statut, options, action }: Props) {
  const [resultat, envoyer, enCours] = useActionState(action, null);
  const idChamp = useId();

  return (
    <form action={envoyer} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <label htmlFor={idChamp} className="text-sm text-muted-foreground">
        Statut de {id}
      </label>
      <select
        id={idChamp}
        name="statut"
        defaultValue={statut}
        className="h-11 rounded-md border bg-background px-2 text-sm"
      >
        {Object.entries(options).map(([valeur, libelle]) => (
          <option key={valeur} value={valeur}>
            {libelle}
          </option>
        ))}
      </select>
      <Button type="submit" variant="outline" className="h-11" disabled={enCours}>
        {enCours ? "Enregistrement…" : "Enregistrer"}
      </Button>
      <span role="status" className={`text-sm ${resultat?.ok === false ? "text-destructive" : "text-muted-foreground"}`}>
        {resultat?.message}
      </span>
    </form>
  );
}
