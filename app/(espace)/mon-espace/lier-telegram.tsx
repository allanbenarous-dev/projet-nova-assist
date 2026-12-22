"use client";

import { useState, useTransition } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";

import { creerCodeTelegram, delierTelegram, etatTelegram } from "./actions-telegram";

type Props = { lieInitial: boolean; indisponible: boolean; nomBot: string | null };

type Code = { code: string; expireA: Date };

function heure(date: Date) {
  return `${date.getHours()} h ${String(date.getMinutes()).padStart(2, "0")}`;
}

// « ABCDEFGH » → « ABCD-EFGH », plus facile à recopier.
function formater(code: string) {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

export function LierTelegram({ lieInitial, indisponible, nomBot }: Props) {
  const [lie, setLie] = useState(lieInitial);
  const [code, setCode] = useState<Code | null>(null);
  const [message, setMessage] = useState<{ type: "erreur" | "info"; texte: string } | null>(
    indisponible ? { type: "erreur", texte: "État de Telegram indisponible pour le moment." } : null,
  );
  const [enCours, demarrer] = useTransition();

  const lier = () =>
    demarrer(async () => {
      setMessage(null);
      const resultat = await creerCodeTelegram();
      if (resultat.ok) {
        setCode({ code: resultat.code, expireA: new Date(resultat.expireA) });
      } else {
        setCode(null);
        setMessage({ type: "erreur", texte: resultat.message });
      }
    });

  const verifier = () =>
    demarrer(async () => {
      const resultat = await etatTelegram();
      if (!resultat.ok) {
        setMessage({ type: "erreur", texte: resultat.message });
        return;
      }
      setLie(resultat.lie);
      if (resultat.lie) {
        setCode(null);
        setMessage({ type: "info", texte: "Telegram est lié à votre compte." });
      } else {
        setMessage({ type: "info", texte: "Pas encore lié : envoyez le code au bot, puis vérifiez à nouveau." });
      }
    });

  const delier = () =>
    demarrer(async () => {
      const resultat = await delierTelegram();
      if (resultat.ok) {
        setLie(false);
        setCode(null);
        setMessage({ type: "info", texte: "Le lien avec Telegram est retiré." });
      } else {
        setMessage({ type: "erreur", texte: resultat.message });
      }
    });

  return (
    <section className="flex flex-col gap-3 rounded-lg border p-4" aria-labelledby="titre-telegram">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="titre-telegram" className="text-lg font-semibold">
          Telegram
        </h2>
        {lie ? (
          <Button variant="outline" className="h-11" onClick={delier} disabled={enCours}>
            Délier Telegram
          </Button>
        ) : (
          <Button className="h-11" onClick={lier} disabled={enCours}>
            {code ? "Nouveau code" : "Lier Telegram"}
          </Button>
        )}
      </div>

      <p className="text-sm text-muted-foreground">
        {lie
          ? "Votre compte est lié : l'assistant peut vous répondre sur vos commandes depuis Telegram."
          : "Liez Telegram pour suivre vos commandes avec l'assistant depuis Telegram. Sans lien, il ne répond qu'aux questions générales."}
      </p>

      {code && !lie && (
        <div className="flex flex-col gap-3 rounded-lg bg-muted p-4">
          <p className="text-sm">
            Envoyez ce code au bot{nomBot ? <> @{nomBot}</> : null}. Il est valable 10 minutes (jusqu&apos;à{" "}
            {heure(code.expireA)}) et ne sert qu&apos;une fois.
          </p>
          <p className="font-mono text-2xl font-semibold tracking-widest select-all" aria-live="polite">
            {formater(code.code)}
          </p>
          <div className="flex flex-wrap gap-2">
            {nomBot && (
              <a
                href={`https://t.me/${nomBot}?start=${code.code}`}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ variant: "outline", className: "h-11" })}
              >
                Ouvrir Telegram
              </a>
            )}
            <Button variant="outline" className="h-11" onClick={verifier} disabled={enCours}>
              J&apos;ai envoyé le code
            </Button>
          </div>
        </div>
      )}

      {message && (
        <Alert variant={message.type === "erreur" ? "destructive" : "default"}>
          <AlertDescription className={message.type === "erreur" ? "text-destructive" : undefined}>
            {message.texte}
          </AlertDescription>
        </Alert>
      )}
    </section>
  );
}
