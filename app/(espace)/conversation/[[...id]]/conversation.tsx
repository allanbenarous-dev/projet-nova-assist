"use client";

import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Clock } from "lucide-react";

import type { EvenementChat, SourceAffichee } from "@/lib/evenements-chat";
import type { ApercuRetour } from "@/lib/retours";
import type { PropositionTicket, TicketCree } from "@/lib/tickets";

import { CarteRecapitulatif, type EtatCarte } from "./carte-recapitulatif";
import { CarteTicket, type EtatCarteTicket } from "./carte-ticket";

export type MessageAffiche = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: SourceAffichee[] | null;
  // Carte de récapitulatif, issue d'un événement du serveur (AD-8) ou relue
  // en base à la réouverture (etatCarte).
  apercu?: ApercuRetour;
  etatCarte?: EtatCarte;
  // Aperçu annulé par le serveur après un refus écrit.
  apercuAnnule?: boolean;
  // Carte « Transmission à un conseiller » (stories 4.1, 4.2), issue d'un
  // événement du serveur ou relue en base (etatTicket).
  proposition?: PropositionTicket;
  etatTicket?: EtatCarteTicket;
  // Refus écrit reconnu par le serveur, ou ticket créé par un « oui » tapé.
  propositionRefusee?: boolean;
  ticketCree?: TicketCree;
};

// source-chip (DESIGN.md) : « Titre · v2.0 · En vigueur » ; l'archive en gris
// avec une horloge. Les sources viennent du serveur, jamais du texte du modèle :
// un document par passage trouvé au-dessus du seuil de similarité.
function PastillesSources({ sources }: { sources: SourceAffichee[] }) {
  return (
    <div className="mt-3">
      <p className="mb-1.5 text-xs font-medium text-muted-foreground">Sources</p>
      <ul className="flex flex-wrap gap-2" aria-label="Sources">
        {sources.map((s) => (
          <li
            key={`${s.title}-${s.version}`}
            className={
              s.status === "archive"
                ? "inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground"
                : "inline-flex items-center rounded-full bg-primary-surface px-3 py-1 text-xs text-primary"
            }
          >
            {s.status === "archive" && <Clock className="size-3" aria-hidden="true" />}
            {s.title} · v{s.version} · {s.status === "archive" ? "Archive" : "En vigueur"}
          </li>
        ))}
      </ul>
    </div>
  );
}

const SUGGESTIONS = [
  "Où en est ma commande ?",
  "Je veux retourner un article",
  "Quels sont les délais de livraison ?",
];

const ERREUR_ENVOI = "Votre message n'a pas pu être envoyé. Vérifiez votre connexion, puis réessayez.";
const ERREUR_REPONSE = "Je ne peux pas répondre pour le moment. Réessayez dans un instant.";
const ERREUR_RELAIS = "La transmission n'a pas pu être préparée. Réessayez dans un instant.";
const ERREUR_TROP_DE_DEMANDES = "Vous avez fait beaucoup de demandes en peu de temps. Réessayez un peu plus tard.";

// Alerte affichée sous le fil. question : le message à renvoyer avec
// « Réessayer » ; relais : panne d'outil, « Transmettre à un conseiller » (5.6).
type ErreurAffichee = { texte: string; question?: string; relais?: boolean };

export function Conversation({
  conversationId: idInitial,
  messagesInitiaux,
}: {
  conversationId: string | null;
  messagesInitiaux: MessageAffiche[];
}) {
  const [messages, setMessages] = useState<MessageAffiche[]>(messagesInitiaux);
  const [conversationId, setConversationId] = useState(idInitial);
  const [texte, setTexte] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [etape, setEtape] = useState<string | null>(null);
  const [erreur, setErreur] = useState<ErreurAffichee | null>(null);
  const [relaisEnCours, setRelaisEnCours] = useState(false);
  const zoneSaisie = useRef<HTMLTextAreaElement>(null);
  const finDuFil = useRef<HTMLDivElement>(null);

  // reessai : « Réessayer » renvoie la même question, déjà affichée dans le fil.
  async function envoyer(contenu: string, reessai = false) {
    const message = contenu.trim();
    if (!message || enCours) return;

    const idUtilisateur = `local-${crypto.randomUUID()}`;
    const idAssistant = `local-${crypto.randomUUID()}`;
    if (!reessai) {
      setMessages((liste) => [...liste, { id: idUtilisateur, role: "user", content: message }]);
    }
    setTexte("");
    setErreur(null);
    setEnCours(true);
    setEtape("Je prépare ma réponse…");
    requestAnimationFrame(() => finDuFil.current?.scrollIntoView({ block: "end" }));

    let recu = false; // le serveur a enregistré le message
    let termine = false;
    let relais = false; // panne d'outil : l'alerte propose un conseiller

    try {
      let reponse: Response;
      try {
        reponse = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(conversationId ? { conversation_id: conversationId, message } : { message }),
        });
      } catch {
        throw new Error(ERREUR_ENVOI);
      }

      // Quota dépassé (429, migration 14) : le message du serveur est affiché tel quel.
      if (reponse.status === 429) {
        const corps = (await reponse.json().catch(() => null)) as { error?: { message?: string } } | null;
        throw new Error(corps?.error?.message ?? ERREUR_TROP_DE_DEMANDES);
      }
      if (!reponse.ok || !reponse.body) {
        throw new Error(reponse.status >= 500 ? ERREUR_REPONSE : ERREUR_ENVOI);
      }
      recu = true;

      // La conversation existe désormais : l'adresse permet de la rouvrir.
      const nouvelId = reponse.headers.get("x-conversation-id");
      if (nouvelId) {
        setConversationId(nouvelId);
        if (window.location.pathname !== `/conversation/${nouvelId}`) {
          window.history.replaceState(null, "", `/conversation/${nouvelId}`);
        }
      }

      const lecteur = reponse.body.pipeThrough(new TextDecoderStream()).getReader();
      let tampon = "";
      let assistantAffiche = false;

      // Crée le message de l'assistant au premier événement qui le remplit
      // (texte ou carte), puis le met à jour.
      const majAssistant = (maj: (m: MessageAffiche) => MessageAffiche) => {
        if (!assistantAffiche) {
          assistantAffiche = true;
          setMessages((liste) => [...liste, maj({ id: idAssistant, role: "assistant", content: "" })]);
        } else {
          setMessages((liste) => liste.map((m) => (m.id === idAssistant ? maj(m) : m)));
        }
      };

      for (;;) {
        const { value, done } = await lecteur.read();
        if (done) break;
        tampon += value;

        let fin: number;
        while ((fin = tampon.indexOf("\n")) >= 0) {
          const ligne = tampon.slice(0, fin).trim();
          tampon = tampon.slice(fin + 1);
          if (!ligne) continue;

          const evenement = JSON.parse(ligne) as EvenementChat;
          if (evenement.type === "step") {
            setEtape(evenement.label);
          } else if (evenement.type === "text") {
            setEtape(null);
            majAssistant((m) => ({ ...m, content: m.content + evenement.text }));
          } else if (evenement.type === "return_preview") {
            majAssistant((m) => ({ ...m, apercu: evenement.preview }));
          } else if (evenement.type === "return_preview_cancelled") {
            const id = evenement.preview_id;
            setMessages((liste) =>
              liste.map((m) => (m.apercu?.preview_id === id ? { ...m, apercuAnnule: true } : m)),
            );
          } else if (evenement.type === "ticket_proposal") {
            majAssistant((m) => ({ ...m, proposition: evenement.proposal }));
          } else if (evenement.type === "ticket_created") {
            const { proposal_id, ticket } = evenement;
            setMessages((liste) =>
              liste.map((m) => (m.proposition?.proposal_id === proposal_id ? { ...m, ticketCree: ticket } : m)),
            );
          } else if (evenement.type === "ticket_proposal_declined") {
            const id = evenement.proposal_id;
            setMessages((liste) =>
              liste.map((m) => (m.proposition?.proposal_id === id ? { ...m, propositionRefusee: true } : m)),
            );
          } else if (evenement.type === "sources") {
            setMessages((liste) =>
              liste.map((m) => (m.id === idAssistant ? { ...m, sources: evenement.sources } : m)),
            );
          } else if (evenement.type === "error") {
            relais = Boolean(evenement.relais);
            throw new Error(evenement.error.message);
          } else if (evenement.type === "done") {
            termine = true;
          }
        }
      }

      if (!termine) {
        throw new Error(ERREUR_REPONSE);
      }
    } catch (e) {
      // Échec honnête : aucune réponse partielle n'est laissée au nom de
      // l'assistant. Une carte déjà calculée par le serveur reste affichée.
      setMessages((liste) =>
        liste
          .filter((m) => (m.id !== idAssistant || m.apercu || m.proposition) && (recu || m.id !== idUtilisateur))
          .map((m) => (m.id === idAssistant ? { ...m, content: "", sources: null } : m)),
      );
      if (!recu) setTexte(message);
      setErreur({
        texte: e instanceof Error && e.message ? e.message : ERREUR_REPONSE,
        ...(relais ? { question: message, relais: true } : {}),
      });
    } finally {
      setEnCours(false);
      setEtape(null);
      requestAnimationFrame(() => zoneSaisie.current?.focus());
    }
  }

  function soumettre(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void envoyer(texte);
  }

  function toucheClavier(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void envoyer(texte);
    }
  }

  const accueil = messages.length === 0 && !enCours;
  // Une seule carte active : la plus récente ; les précédentes sont périmées.
  const dernierApercu = messages.findLast((m) => m.apercu)?.apercu?.preview_id;
  const derniereProposition = messages.findLast((m) => m.proposition)?.proposition?.proposal_id;

  // Réponse de l'assistant écrite par le serveur après « Ne pas transmettre ».
  function ajouterReponseServeur(texte: string) {
    setMessages((liste) => [...liste, { id: `local-${crypto.randomUUID()}`, role: "assistant", content: texte }]);
    requestAnimationFrame(() => finDuFil.current?.scrollIntoView({ block: "end" }));
  }

  // « Transmettre à un conseiller » de l'alerte de panne (story 5.6) : le
  // serveur enregistre une carte « Problème technique », affichée sous un
  // texte qu'il a écrit. Aucun ticket n'est créé avant le clic sur la carte.
  async function transmettreApresPanne() {
    if (!conversationId || relaisEnCours) return;
    setRelaisEnCours(true);
    try {
      const reponse = await fetch("/api/ticket-proposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversation_id: conversationId }),
      });
      if (!reponse.ok) throw new Error(ERREUR_RELAIS);
      const { proposal, message } = (await reponse.json()) as { proposal: PropositionTicket; message: string };
      setErreur(null);
      setMessages((liste) => [
        ...liste,
        { id: `local-${crypto.randomUUID()}`, role: "assistant", content: message, proposition: proposal },
      ]);
      requestAnimationFrame(() => finDuFil.current?.scrollIntoView({ block: "end" }));
    } catch {
      setErreur((actuelle) => (actuelle ? { ...actuelle, texte: ERREUR_RELAIS } : actuelle));
    } finally {
      setRelaisEnCours(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {accueil && (
        <div className="flex flex-col gap-4">
          <h1 className="text-2xl leading-tight font-semibold">Bonjour, comment puis-je vous aider ?</h1>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {SUGGESTIONS.map((suggestion) => (
              <Button
                key={suggestion}
                type="button"
                variant="outline"
                className="h-11 justify-start"
                onClick={() => void envoyer(suggestion)}
              >
                {suggestion}
              </Button>
            ))}
          </div>
        </div>
      )}

      {!accueil && (
        <div className="flex flex-col gap-4">
          {messages.map((m) =>
            m.role === "user" ? (
              <div
                key={m.id}
                className="ml-auto max-w-[85%] rounded-lg bg-primary-surface px-4 py-3 whitespace-pre-wrap"
              >
                {m.content}
              </div>
            ) : (
              <div key={m.id} className="w-full">
                {m.content && <div className="whitespace-pre-wrap">{m.content}</div>}
                {m.apercu && (
                  <CarteRecapitulatif
                    apercu={m.apercu}
                    active={m.apercu.preview_id === dernierApercu}
                    annule={m.apercuAnnule}
                    initial={m.etatCarte}
                  />
                )}
                {m.proposition && (
                  <CarteTicket
                    proposition={m.proposition}
                    active={m.proposition.proposal_id === derniereProposition}
                    refusee={m.propositionRefusee}
                    creeParServeur={m.ticketCree}
                    initial={m.etatTicket}
                    surReponseServeur={ajouterReponseServeur}
                  />
                )}
                {m.sources && m.sources.length > 0 && <PastillesSources sources={m.sources} />}
              </div>
            ),
          )}

          {etape && (
            <div role="status" className="flex items-center gap-3 text-sm text-muted-foreground">
              <span className="flex gap-1" aria-hidden="true">
                {[0, 150, 300].map((delai) => (
                  <span
                    key={delai}
                    className="size-1.5 animate-bounce rounded-full bg-muted-foreground motion-reduce:animate-none"
                    style={{ animationDelay: `${delai}ms` }}
                  />
                ))}
              </span>
              {etape}
            </div>
          )}
        </div>
      )}

      {erreur && (
        <Alert variant="destructive">
          <AlertDescription className="text-destructive">
            <p>{erreur.texte}</p>
            {(erreur.question || erreur.relais) && (
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                {erreur.question && (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11"
                    disabled={enCours || relaisEnCours}
                    onClick={() => void envoyer(erreur.question ?? "", true)}
                  >
                    Réessayer
                  </Button>
                )}
                {erreur.relais && conversationId && (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11"
                    disabled={enCours || relaisEnCours}
                    onClick={() => void transmettreApresPanne()}
                  >
                    {relaisEnCours ? "Préparation…" : "Transmettre à un conseiller"}
                  </Button>
                )}
              </div>
            )}
          </AlertDescription>
        </Alert>
      )}

      <div ref={finDuFil} />

      <form onSubmit={soumettre} className="sticky bottom-0 flex flex-col gap-2 bg-background pt-2 pb-4">
        <label htmlFor="message" className="sr-only">
          Votre message
        </label>
        <Textarea
          id="message"
          ref={zoneSaisie}
          value={texte}
          onChange={(e) => setTexte(e.target.value)}
          onKeyDown={toucheClavier}
          disabled={enCours}
          maxLength={2000}
          rows={2}
          placeholder="Écrivez votre message…"
          autoFocus
        />
        <Button type="submit" disabled={enCours || texte.trim() === ""} className="h-11 self-end px-5">
          Envoyer
        </Button>
      </form>
    </div>
  );
}
