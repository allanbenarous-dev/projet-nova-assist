"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { seConnecter } from "./actions";

const MESSAGES = {
  identifiants: "E-mail ou mot de passe incorrect.",
  indisponible: "Connexion impossible pour le moment. Réessayez dans un instant.",
} as const;

export function FormulaireConnexion() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [erreur, setErreur] = useState<keyof typeof MESSAGES | null>(null);
  const [enCours, startTransition] = useTransition();

  function envoyer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const motDePasse = String(new FormData(event.currentTarget).get("mot_de_passe") ?? "");
    setErreur(null);

    startTransition(async () => {
      try {
        const resultat = await seConnecter(email, motDePasse);
        if (resultat.ok) {
          router.replace("/conversation");
          return;
        }
        setErreur(resultat.erreur);
      } catch {
        // Réseau coupé : l'action serveur n'a pas pu être appelée.
        setErreur("indisponible");
      }
    });
  }

  return (
    <form onSubmit={envoyer} className="flex flex-col gap-4">
      <fieldset disabled={enCours} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">E-mail</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            autoFocus
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-11"
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="mot_de_passe">Mot de passe</Label>
          <Input
            id="mot_de_passe"
            name="mot_de_passe"
            type="password"
            autoComplete="current-password"
            required
            className="h-11"
          />
        </div>
      </fieldset>

      {erreur && (
        <Alert variant="destructive">
          <AlertDescription className="text-destructive">{MESSAGES[erreur]}</AlertDescription>
        </Alert>
      )}

      <Button type="submit" disabled={enCours} className="h-11 w-full text-base">
        {enCours ? "Connexion en cours…" : "Se connecter"}
      </Button>
    </form>
  );
}
