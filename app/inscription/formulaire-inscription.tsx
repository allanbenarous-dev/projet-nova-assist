"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { inscrire, type ChampInscription } from "./actions";

const INDISPONIBLE = "Inscription impossible pour le moment. Réessayez dans un instant.";

export function FormulaireInscription() {
  const [prenom, setPrenom] = useState("");
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [erreur, setErreur] = useState<{ champ: ChampInscription | null; message: string } | null>(null);
  const [envoye, setEnvoye] = useState(false);
  const [enCours, startTransition] = useTransition();

  function envoyer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const motDePasse = String(new FormData(event.currentTarget).get("mot_de_passe") ?? "");
    setErreur(null);

    startTransition(async () => {
      try {
        const resultat = await inscrire(prenom, nom, email, motDePasse);
        if (resultat.ok) {
          setEnvoye(true);
          return;
        }
        if (resultat.erreur === "saisie") {
          setErreur({ champ: resultat.champ, message: resultat.message });
        } else if (resultat.erreur === "mot_de_passe_refuse") {
          setErreur({ champ: "mot_de_passe", message: "Mot de passe trop faible : choisissez-en un plus robuste." });
        } else {
          setErreur({ champ: null, message: INDISPONIBLE });
        }
      } catch {
        setErreur({ champ: null, message: INDISPONIBLE });
      }
    });
  }

  // Même écran que l'e-mail soit nouveau ou déjà inscrit : rien n'est révélé.
  if (envoye) {
    return (
      <div className="flex flex-col gap-4" role="status">
        <Alert>
          <AlertDescription className="text-foreground">
            Si cette adresse peut être utilisée, un e-mail de confirmation vient d&apos;être envoyé à{" "}
            <strong className="break-all">{email.trim()}</strong>. Cliquez sur le lien qu&apos;il contient
            pour activer votre compte, puis connectez-vous.
          </AlertDescription>
        </Alert>
        <p className="text-sm text-muted-foreground">
          Rien reçu après quelques minutes ? Vérifiez vos courriers indésirables, puis réessayez plus tard.
        </p>
        <Link href="/connexion" className="text-sm text-primary underline-offset-4 hover:underline">
          Aller à la connexion
        </Link>
      </div>
    );
  }

  const invalide = (champ: ChampInscription) => (erreur?.champ === champ ? true : undefined);

  return (
    <form onSubmit={envoyer} className="flex flex-col gap-4" noValidate>
      <fieldset disabled={enCours} className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="prenom">Prénom</Label>
            <Input
              id="prenom"
              name="prenom"
              autoComplete="given-name"
              autoFocus
              required
              maxLength={100}
              value={prenom}
              onChange={(e) => setPrenom(e.target.value)}
              aria-invalid={invalide("prenom")}
              className="h-11"
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="nom">Nom</Label>
            <Input
              id="nom"
              name="nom"
              autoComplete="family-name"
              required
              maxLength={100}
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              aria-invalid={invalide("nom")}
              className="h-11"
            />
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">E-mail</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={invalide("email")}
            className="h-11"
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="mot_de_passe">Mot de passe (8 caractères minimum)</Label>
          <Input
            id="mot_de_passe"
            name="mot_de_passe"
            type="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={72}
            required
            aria-invalid={invalide("mot_de_passe")}
            className="h-11"
          />
        </div>
      </fieldset>

      {erreur && (
        <Alert variant="destructive">
          <AlertDescription className="text-destructive">{erreur.message}</AlertDescription>
        </Alert>
      )}

      <Button type="submit" disabled={enCours} className="h-11 w-full text-base">
        {enCours ? "Création en cours…" : "Créer mon compte"}
      </Button>
    </form>
  );
}
