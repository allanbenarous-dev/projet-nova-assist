import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { FormulaireConnexion } from "./formulaire-connexion";
import { MessageSession } from "./message-session";

export const metadata: Metadata = {
  title: "Connexion · NOVA ASSIST",
};

export default function PageConnexion() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold tracking-wide text-primary">NOVA ASSIST</p>
          <h1 className="text-2xl leading-tight font-semibold">Connexion</h1>
          <p className="text-sm text-muted-foreground">
            Connectez-vous pour accéder à votre assistant.
          </p>
        </div>
        <Suspense fallback={null}>
          <MessageSession />
        </Suspense>
        <FormulaireConnexion />
        <p className="text-sm text-muted-foreground">
          Pas encore de compte ?{" "}
          <Link href="/inscription" className="text-primary underline-offset-4 hover:underline">
            Créer un compte
          </Link>
        </p>
      </div>
    </main>
  );
}
