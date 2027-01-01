import { z } from "zod";

import { executerAgent } from "@/lib/agent/agent";
import { BudgetDepasse, ErreurModele, PanneRecherche, type MessageHistorique } from "@/lib/agent/commun";
import { construireEtatTickets, construireEtatVerifie } from "@/lib/agent/etat-verifie";
import { PHRASE_INFORMATION_ABSENTE } from "@/lib/agent/outils";
import { estRefusDeLAgent } from "@/lib/agent/refus-agent";
import { cancelActiveReturnPreview } from "@/lib/domain/returns";
import { createTicket, declineTicketProposal, getActiveTicketProposal } from "@/lib/domain/tickets";
import { estAccordTicket, estRefusDeRetour, REPONSE_REFUS } from "@/lib/refus";
import { reponseTicketCree, REPONSE_TICKET_REFUSE } from "@/lib/tickets";
import { erreurDeBase, ERREURS, reponseErreur, type ErreurApi } from "@/lib/errors";
import { messageFiable, signatureConfiguree, signerMessage } from "@/lib/messages";
import type { EvenementChat, SourceAffichee } from "@/lib/evenements-chat";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { tracer } from "@/lib/traces";

export const maxDuration = 60;

const Entree = z.object({
  conversation_id: z.uuid().optional(),
  message: z.string().trim().min(1).max(2000),
});

const HISTORIQUE_MAX = 20;

const INDISPONIBLE: ErreurApi = {
  code: "SERVICE_UNAVAILABLE",
  message: "Je ne peux pas répondre pour le moment. Réessayez dans un instant.",
  retryable: true,
};

const TICKET_NON_TRANSMIS: ErreurApi = {
  code: "SERVICE_UNAVAILABLE",
  message: "La demande n'a pas été transmise. Rien n'a été enregistré.",
  retryable: true,
};

// Réponse produite par le serveur, sans appel au modèle : refus écrit
// (stories 6.6 et 4.2) ou « oui » devant une carte de ticket (story 4.2).
type ReponseServeur = { evenements: EvenementChat[]; texte: string } | { erreur: ErreurApi };

// Texte imposé quand la recherche documentaire est en panne (story 5.6),
// calqué sur celui des commandes (story 3.4). Écrit par le serveur.
const RECHERCHE_INDISPONIBLE: ErreurApi = {
  code: "SERVICE_UNAVAILABLE",
  message: "Je ne peux pas consulter nos documents pour le moment. Rien n'a été modifié.",
  retryable: true,
};

const BUDGET: ErreurApi = {
  code: "BUDGET_EXCEEDED",
  message: "J'ai atteint ma limite pour cette demande. Un conseiller peut prendre le relais.",
  retryable: false,
};

// POST /api/chat — { conversation_id?, message } → flux NDJSON (AD-7, AD-8, AD-14).
export async function POST(request: Request) {
  const correlationId = crypto.randomUUID();
  const entetes = { "x-correlation-id": correlationId };

  // Identité : uniquement la session vérifiée par Supabase (AD-1).
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return reponseErreur(
      { code: "UNAUTHENTICATED", message: "Session absente ou expirée.", retryable: false },
      entetes,
    );
  }
  // Sans clé de signature, aucun message ne serait relu : on refuse d'écrire.
  if (!signatureConfiguree()) {
    console.error(`[api/chat ${correlationId}] MESSAGE_SIGNING_KEY absente ou trop courte.`);
    return reponseErreur(INDISPONIBLE, entetes);
  }

  let corps: unknown;
  try {
    corps = await request.json();
  } catch {
    corps = null;
  }
  const entree = Entree.safeParse(corps);
  if (!entree.success) {
    return reponseErreur(
      { code: "VALIDATION_ERROR", message: "Message vide ou trop long.", retryable: false },
      entetes,
    );
  }
  const { message } = entree.data;

  // Conversation : relue avec la RLS (une conversation d'un tiers est introuvable),
  // ou créée pour l'utilisateur de la session.
  let conversationId = entree.data.conversation_id;
  let historique: MessageHistorique[] = [];

  if (conversationId) {
    const { data: conversation } = await supabase
      .from("conversations")
      .select("id")
      .eq("id", conversationId)
      .maybeSingle();
    if (!conversation) {
      return reponseErreur(
        { code: "CONVERSATION_NOT_FOUND", message: "Conversation introuvable.", retryable: false },
        entetes,
      );
    }

    // Historique non fiable (AD-15) : utilisé comme contexte, jamais comme droit.
    // Seuls les messages écrits par le serveur (signature valide) y entrent :
    // un faux message « assistant » inséré par le client est ignoré (audit I1).
    const { data: anciens, error } = await supabase
      .from("messages")
      .select("conversation_id, role, content, tool_name, tool_payload, sources, correlation_id, signature, legacy")
      .eq("conversation_id", conversationId)
      .in("role", ["user", "assistant"])
      .order("created_at", { ascending: false })
      .limit(HISTORIQUE_MAX * 3);
    if (error) {
      return reponseErreur(INDISPONIBLE, entetes);
    }
    historique = (anciens ?? [])
      .filter(messageFiable)
      .slice(0, HISTORIQUE_MAX)
      .reverse()
      .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));
  } else {
    const { data: creee, error } = await supabase
      .from("conversations")
      .insert({ title: message.slice(0, 80) })
      .select("id")
      .single();
    if (error || !creee) {
      if (error?.message === "RATE_LIMITED") {
        // Compté dans /admin/supervision (migration 15), sans le texte du message.
        await tracer(supabase, correlationId, "chat_request", { outcome: "refused", errorCode: "RATE_LIMITED" });
        return reponseErreur(ERREURS.tropDeDemandes, entetes);
      }
      return reponseErreur(INDISPONIBLE, entetes);
    }
    conversationId = creee.id as string;
  }

  // L'identifiant du message sert de preuve si ce message est un « oui ».
  const { data: messageClient, error: erreurMessage } = await supabase
    .from("messages")
    .insert(
      signerMessage({
        conversation_id: conversationId,
        role: "user",
        content: message,
        correlation_id: correlationId,
      }),
    )
    .select("id")
    .single();
  if (erreurMessage || !messageClient) {
    // Quota de messages atteint (migration 14) : 429 avec un message clair.
    if (erreurMessage?.message === "RATE_LIMITED") {
      await tracer(supabase, correlationId, "chat_request", { outcome: "refused", errorCode: "RATE_LIMITED" });
    }
    return reponseErreur(
      erreurMessage?.message === "RATE_LIMITED" ? erreurDeBase(erreurMessage) : INDISPONIBLE,
      entetes,
    );
  }
  await tracer(supabase, correlationId, "chat_request", { outcome: "ok" });

  // Conversation déjà existante : seules ses cartes peuvent être refusées ou acceptées.
  const conversationExistante = Boolean(entree.data.conversation_id);
  let reponseServeur: ReponseServeur | null = null;

  // Refus écrit (« Finalement non, ne créez rien ») : reconnu par le serveur,
  // AVANT le modèle (stories 6.6 et 4.2). Un récapitulatif de retour qui attend
  // le clic est annulé ; une carte de ticket active de la conversation est
  // refusée. Le modèle n'est pas appelé.
  if (estRefusDeRetour(message)) {
    const annulation = await cancelActiveReturnPreview(supabase);
    if (!annulation.ok) {
      return reponseErreur(INDISPONIBLE, entetes);
    }
    const evenements: EvenementChat[] = [];
    if (annulation.data) {
      evenements.push({ type: "return_preview_cancelled", preview_id: annulation.data });
    }
    if (conversationExistante) {
      const active = await getActiveTicketProposal(supabase, conversationId);
      if (!active.ok) {
        return reponseErreur(INDISPONIBLE, entetes);
      }
      if (active.data) {
        const refus = await declineTicketProposal(supabase, active.data.proposal_id);
        if (!refus.ok) {
          return reponseErreur(INDISPONIBLE, entetes);
        }
        if (refus.data) {
          evenements.push({ type: "ticket_proposal_declined", proposal_id: active.data.proposal_id });
        }
      }
    }
    if (evenements.length) {
      reponseServeur = { evenements, texte: annulation.data ? REPONSE_REFUS : REPONSE_TICKET_REFUSE };
    }
  } else if (conversationExistante && estAccordTicket(message)) {
    // « oui » tapé (story 4.2) : crée le ticket de la DERNIÈRE carte de ticket
    // active de la conversation, et seulement si aucun récapitulatif de retour
    // plus récent n'attend le clic (un « oui » ne confirme jamais un retour).
    const active = await getActiveTicketProposal(supabase, conversationId);
    if (!active.ok) {
      return reponseErreur(INDISPONIBLE, entetes);
    }
    const proposition = active.data;
    let retourPlusRecent = false;
    if (proposition) {
      const { data: apercu, error } = await supabase
        .from("return_previews")
        .select("created_at")
        .eq("status", "active")
        .eq("eligible", true)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) {
        return reponseErreur(INDISPONIBLE, entetes);
      }
      retourPlusRecent = Boolean(apercu && new Date(apercu.created_at) > new Date(proposition.created_at));
    }
    if (proposition && !retourPlusRecent) {
      // Clé dérivée de la proposition (AD-4) : un second « oui » rend le même
      // ticket, jamais un second.
      const debut = Date.now();
      const creation = await createTicket(
        supabase,
        { proposal_id: proposition.proposal_id },
        `ticket:${proposition.proposal_id}`,
        // Preuve de l'accord : le message du client qui contient son « oui ».
        { canal: "typed_yes", messageId: messageClient.id as string },
      );
      await tracer(supabase, correlationId, "tool_call", {
        toolName: "creer_ticket",
        outcome: creation.ok ? "ok" : "error",
        errorCode: creation.ok ? undefined : creation.error.code,
        durationMs: Date.now() - debut,
      });
      reponseServeur = creation.ok
        ? {
            evenements: [{ type: "ticket_created", proposal_id: proposition.proposal_id, ticket: creation.data }],
            texte: reponseTicketCree(creation.data),
          }
        : {
            erreur:
              creation.error.code === "SERVICE_UNAVAILABLE"
                ? TICKET_NON_TRANSMIS
                : { ...creation.error, message: `${creation.error.message} Aucun ticket n'a été créé.` },
          };
    }
  }

  const encodeur = new TextEncoder();
  const flux = new ReadableStream<Uint8Array>({
    async start(controleur) {
      const emettre = (evenement: EvenementChat) => {
        try {
          controleur.enqueue(encodeur.encode(JSON.stringify(evenement) + "\n"));
        } catch {
          // Navigateur déconnecté : on termine sans émettre.
        }
      };

      const debut = Date.now();
      emettre({ type: "step", label: "Je prépare ma réponse…" });

      // Sources des documents réellement consultés (AD-8), sans doublon.
      const sources: SourceAffichee[] = [];

      try {
        if (reponseServeur && "erreur" in reponseServeur) {
          await tracer(supabase, correlationId, "chat_error", {
            outcome: "error",
            errorCode: reponseServeur.erreur.code,
            durationMs: Date.now() - debut,
          });
          emettre({ type: "error", error: reponseServeur.erreur });
          return;
        }
        if (reponseServeur) {
          for (const evenement of reponseServeur.evenements) emettre(evenement);
          emettre({ type: "text", text: reponseServeur.texte });
          const { error } = await supabase.from("messages").insert(
            signerMessage({
              conversation_id: conversationId as string,
              role: "assistant",
              content: reponseServeur.texte,
              correlation_id: correlationId,
            }),
          );
          if (error) {
            throw new Error("MESSAGE_NOT_SAVED");
          }
          await tracer(supabase, correlationId, "chat_done", { outcome: "ok", durationMs: Date.now() - debut });
          emettre({ type: "done" });
          return;
        }

        // État des retours relu en base : le clic sur « Confirmer ce retour »
        // a lieu hors de la conversation, le modèle doit le savoir (AD-15).
        // Même chose pour les tickets (bouton « Transmettre au conseiller »).
        const [etatRetours, etatTickets] = await Promise.all([
          construireEtatVerifie(supabase),
          construireEtatTickets(supabase, conversationExistante ? conversationId : null),
        ]);
        const etatVerifie = [etatRetours, etatTickets].filter(Boolean).join("\n\n");
        const contexte = { conversationId: conversationId as string };
        const reponse = await executerAgent(supabase, contexte, historique, message, etatVerifie, request.signal, {
          surEtape: (label) => emettre({ type: "step", label }),
          surTexte: (texte) => emettre({ type: "text", text: texte }),
          // Chaque appel d'outil est enregistré (AD-14) et tracé sans texte libre.
          surOutil: async ({ nom, arguments: args, resultat, dureeMs }) => {
            // Carte affichée à partir du résultat de la base, jamais du texte
            // du modèle (AD-8). Un article non admissible n'a pas de carte.
            if (resultat.apercu?.eligible) {
              emettre({ type: "return_preview", preview: resultat.apercu });
            }
            if (resultat.proposition) {
              emettre({ type: "ticket_proposal", proposal: resultat.proposition });
            }
            for (const source of resultat.sources ?? []) {
              if (!sources.some((s) => s.title === source.title && s.version === source.version)) {
                sources.push(source);
              }
            }
            await supabase.from("messages").insert(
              signerMessage({
                conversation_id: conversationId as string,
                role: "tool",
                content: "",
                tool_name: nom,
                tool_payload: {
                  arguments: args.slice(0, 2000),
                  resultat: resultat.contenu,
                  // Seul l'identifiant est conservé : à la réouverture, la carte
                  // est relue en base, jamais reconstruite depuis ce message.
                  ...(resultat.apercu?.eligible ? { preview_id: resultat.apercu.preview_id } : {}),
                  ...(resultat.proposition ? { proposal_id: resultat.proposition.proposal_id } : {}),
                },
                correlation_id: correlationId,
              }),
            );
            await tracer(supabase, correlationId, "tool_call", {
              toolName: nom,
              outcome: resultat.ok ? "ok" : "error",
              errorCode: resultat.codeErreur,
              durationMs: dureeMs,
            });
            // Recherche documentaire indisponible (story 5.6) : on arrête la
            // réponse ici, avant que le modèle n'écrive quoi que ce soit.
            if (nom === "rechercher_connaissance" && resultat.codeErreur === "SERVICE_UNAVAILABLE") {
              throw new PanneRecherche();
            }
          },
        });
        if (reponse.trim() === "") {
          throw new ErreurModele("REPONSE_VIDE");
        }
        // Refus poli de l'agent (secrets, données d'un tiers…) : seul un code
        // est tracé, jamais la réponse (supervision, migration 15).
        const refus = estRefusDeLAgent(reponse);
        await tracer(supabase, correlationId, "model_call", {
          outcome: refus ? "refused" : "ok",
          errorCode: refus ? "AGENT_REFUSAL" : undefined,
          durationMs: Date.now() - debut,
        });

        // Réponse « information absente » (story 5.3) : elle ne s'appuie sur
        // aucun document, aucune source n'est donc affichée sous elle.
        if (reponse.includes(PHRASE_INFORMATION_ABSENTE)) {
          sources.length = 0;
        }

        const { error } = await supabase.from("messages").insert(
          signerMessage({
            conversation_id: conversationId as string,
            role: "assistant",
            content: reponse.slice(0, 20000),
            sources: sources.length ? sources : null,
            correlation_id: correlationId,
          }),
        );
        if (error) {
          throw new Error("MESSAGE_NOT_SAVED");
        }

        await tracer(supabase, correlationId, "chat_done", { outcome: "ok", durationMs: Date.now() - debut });
        if (sources.length) {
          emettre({ type: "sources", sources });
        }
        emettre({ type: "done" });
      } catch (e) {
        const panneRecherche = e instanceof PanneRecherche;
        const erreur = e instanceof BudgetDepasse ? BUDGET : panneRecherche ? RECHERCHE_INDISPONIBLE : INDISPONIBLE;
        // Diagnostic serveur uniquement : code court, sans clé ni texte du client.
        const raison = e instanceof ErreurModele ? e.raison : e instanceof Error ? e.message : "INCONNUE";
        console.error(`[api/chat ${correlationId}] échec : ${raison}`);
        if (raison === "ANTHROPIC_REFUS") {
          // Refus de sécurité du modèle (stop_reason « refusal »).
          await tracer(supabase, correlationId, "model_call", {
            outcome: "refused",
            errorCode: "MODEL_REFUSAL",
            durationMs: Date.now() - debut,
          });
        }
        await tracer(supabase, correlationId, "chat_error", {
          outcome: "error",
          errorCode: erreur.code,
          durationMs: Date.now() - debut,
        });
        // Panne de recherche ou budget atteint : l'alerte propose un conseiller
        // (FR-5, TEST-28 ; FR-18).
        const relais = panneRecherche || e instanceof BudgetDepasse;
        emettre({ type: "error", error: erreur, ...(relais ? { relais: true } : {}) });
      } finally {
        try {
          controleur.close();
        } catch {
          // Déjà fermé.
        }
      }
    },
  });

  return new Response(flux, {
    headers: {
      ...entetes,
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      "x-conversation-id": conversationId,
    },
  });
}
