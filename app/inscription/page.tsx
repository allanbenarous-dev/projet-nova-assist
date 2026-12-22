import type { Metadata } from "next";
import Link from "next/link";

import { FormulaireInscription } from "./formulaire-inscription";

export const metadata: Metadata = {
  title: "Créer un compte · NOVA ASSIST",
};

export default function PageInscription() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold tracking-wide text-primary">NOVA ASSIST</p>
          <h1 className="text-2xl leading-tight font-semibold">Créer un compte</h1>
          <p className="text-sm text-muted-foreground">
            Vous recevrez un e-mail pour confirmer votre adresse avant d&apos;accéder à votre espace.
          </p>
        </div>
        <FormulaireInscription />
        <p className="text-sm text-muted-foreground">
          Déjà un compte ?{" "}
          <Link href="/connexion" className="text-primary underline-offset-4 hover:underline">
            Se connecter
          </Link>
        </p>
      </div>
    </main>
  );
}
