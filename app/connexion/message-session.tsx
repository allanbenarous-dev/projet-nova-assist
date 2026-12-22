"use client";

import { useSearchParams } from "next/navigation";

import { Alert, AlertDescription } from "@/components/ui/alert";

// Messages affichés selon ?raison= :
//   - session-expiree : proxy.ts renvoie ici après une session refusée (story 1.2) ;
//   - email-confirme / lien-invalide : retour du lien de confirmation d'inscription.
const MESSAGES: Record<string, string> = {
  "session-expiree": "Votre session a expiré. Reconnectez-vous.",
  "email-confirme": "Votre adresse e-mail est confirmée. Connectez-vous pour accéder à votre espace.",
  "lien-invalide":
    "Ce lien de confirmation n'est plus valide. Connectez-vous, ou inscrivez-vous de nouveau pour recevoir un nouveau lien.",
};

export function MessageSession() {
  const parametres = useSearchParams();
  const message = MESSAGES[parametres.get("raison") ?? ""];
  if (!message) {
    return null;
  }
  return (
    <Alert>
      <AlertDescription className="text-foreground">{message}</AlertDescription>
    </Alert>
  );
}
