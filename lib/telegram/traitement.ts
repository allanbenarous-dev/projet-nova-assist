import "server-only";

import { z } from "zod";

import { executerAgentAvecProfil } from "@/lib/agent/agent";
import { BudgetDepasse, ErreurModele, PanneRecherche, type MessageHistorique } from "@/lib/agent/commun";
import { PHRASE_INFORMATION_ABSENTE } from "@/lib/agent/outils";
import { ERREURS } from "@/lib/errors";
import type { SourceAffichee } from "@/lib/evenements-chat";

import { envoyerMessage, indiquerFrappe } from "./api";
import { clientBaseTelegram, type ConfigTelegram } from "./config";
import { profilTelegram } from "./outils";

// Traitement d'une mise à jour Telegram déjà authentifiée (secret du webhook
// vérifié par app/api/telegram/route.ts). Seuls les messages texte des
// conversations PRIVÉES sont traités : dans un groupe, une réponse sur des
// commandes serait lue par tous les membres.

// Champs utiles seulement ; tout le reste de la mise à jour est ignoré.
export const MiseAJourTelegram = z.object({
  update_id: z.number().int().nonnegative(),
  message: z
    .object({
      chat: z.object({ id: z.number().int(), type: z.string() }),
      text: z.string().optional(),
    })
    .optional(),
});
export type MiseAJourTelegram = z.infer<typeof MiseAJourTelegram>;

// Code de liaison (Mon espace) : 8 signes de l'alphabet sans 0/O ni 1/I,
// affiché « ABCD-EFGH ». Envoyé seul, il doit porter le tiret ou un chiffre,
// pour ne pas prendre un mot de 8 lettres pour une tentative de code.
const SIGNE = "[A-HJ-NP-Za-hj-np-z2-9]";
const CODE_SEUL = new RegExp(`^${SIGNE}{4}-${SIGNE}{4}$|^(?=.*[2-9])${SIGNE}{8}$`);
const CODE_COMMANDE = new RegExp(`^/(?:start|lier)(?:@\\w+)?\\s+(${SIGNE}{4}-?${SIGNE}{4})$`, "i");

const TEXTES = {
  accueil:
    "Bonjour, je suis NOVA ASSIST, l'assistant du support client de NOVA MARKET. Je réponds à vos questions sur nos règles : livraison, retours, garanties, réclamations.\n\nPour suivre vos commandes ici, liez votre compte : connectez-vous sur le site NOVA ASSIST, ouvrez Mon espace, cliquez sur « Lier Telegram », puis envoyez-moi le code affiché (valable 10 minutes).",
  aide: "Posez-moi votre question en une phrase. Commandes utiles :\n/lier CODE : lier ce chat à votre compte (code affiché dans Mon espace, valable 10 minutes)\n/delier : retirer le lien avec votre compte\n\nLes retours et les transmissions à un conseiller se font sur le site NOVA ASSIST.",
  lie: "C'est fait : ce chat est lié à votre compte NOVA MARKET. Vous pouvez maintenant me demander où en sont vos commandes. Pour retirer ce lien : /delier, ou Mon espace sur le site.",
  codeInvalide:
    "Ce code n'est pas valable : il est peut-être expiré (10 minutes) ou déjà utilisé. Générez-en un nouveau dans Mon espace, avec le bouton « Lier Telegram ».",
  liaisonLimitee: "Trop de codes erronés. Réessayez dans une heure avec un nouveau code.",
  delie: "Le lien avec votre compte est retiré et l'historique de ce chat est effacé. Je réponds toujours à vos questions générales.",
  nonLie: "Ce chat n'est lié à aucun compte.",
  texteSeulement: "Je ne lis que les messages texte. Écrivez-moi votre question.",
  invalide: "Votre message est vide ou trop long (2 000 caractères au plus).",
  indisponible: "Je ne peux pas répondre pour le moment. Réessayez dans un instant.",
  rechercheIndisponible: "Je ne peux pas consulter nos documents pour le moment. Rien n'a été modifié.",
  budget: "J'ai atteint ma limite pour cette demande.",
};

type Reception =
  | { statut: "doublon" }
  | { statut: "limite"; lie: boolean; avertir: boolean }
  | { statut: "invalide"; lie: boolean }
  | { statut: "ok"; lie: boolean; historique: MessageHistorique[] };

export async function traiterMiseAJour(config: ConfigTelegram, miseAJour: MiseAJourTelegram): Promise<void> {
  const message = miseAJour.message;
  if (!message) return; // Autres types de mise à jour : ignorés.

  const chatId = message.chat.id;
  const envoyer = (texte: string) => envoyerMessage(config.jeton, chatId, texte);

  if (message.chat.type !== "private") {
    // Pas de lien, pas d'agent, pas d'enregistrement hors conversation privée.
    return;
  }
  const base = clientBaseTelegram();
  const secret = config.secretBase;
  // Photo, autocollant, vocal… : pas de texte. Compté dans les limites comme
  // un message, puis refusé poliment (statut « invalide »).
  const texte = typeof message.text === "string" ? message.text.trim() : null;

  // --- Liaison : /start CODE (lien t.me), /lier CODE, ou le code seul ---
  const code = texte === null ? null : (CODE_COMMANDE.exec(texte)?.[1] ?? (CODE_SEUL.test(texte) ? texte : null));
  if (code) {
    const { data, error } = await base.rpc("telegram_lier", {
      p_secret: secret,
      p_update_id: miseAJour.update_id,
      p_chat_id: chatId,
      p_code: code,
    });
    if (error) {
      console.error(`[telegram] telegram_lier : ${error.message === "FORBIDDEN" ? "SECRET_REFUSE" : "ERREUR_BASE"}`);
      await envoyer(TEXTES.indisponible);
      return;
    }
    const statut = (data as { statut: string }).statut;
    if (statut === "lie") await envoyer(TEXTES.lie);
    else if (statut === "invalide") await envoyer(TEXTES.codeInvalide);
    else if (statut === "limite") await envoyer(TEXTES.liaisonLimitee);
    return; // doublon : déjà traité
  }

  // --- Délier ---
  if (texte !== null && /^\/delier(@\w+)?$/i.test(texte)) {
    const { data, error } = await base.rpc("telegram_delier_chat", {
      p_secret: secret,
      p_update_id: miseAJour.update_id,
      p_chat_id: chatId,
    });
    if (error) {
      console.error(`[telegram] telegram_delier_chat : ${error.message === "FORBIDDEN" ? "SECRET_REFUSE" : "ERREUR_BASE"}`);
      await envoyer(TEXTES.indisponible);
      return;
    }
    const statut = (data as { statut: string }).statut;
    if (statut === "delie") await envoyer(TEXTES.delie);
    else if (statut === "non_lie") await envoyer(TEXTES.nonLie);
    return;
  }

  // --- Message à l'agent (y compris /start et /aide, comptés dans les limites) ---
  const { data, error } = await base.rpc("telegram_recevoir", {
    p_secret: secret,
    p_update_id: miseAJour.update_id,
    p_chat_id: chatId,
    p_texte: texte,
  });
  if (error) {
    console.error(`[telegram] telegram_recevoir : ${error.message === "FORBIDDEN" ? "SECRET_REFUSE" : "ERREUR_BASE"}`);
    await envoyer(TEXTES.indisponible);
    return;
  }
  const reception = data as Reception;

  if (reception.statut === "doublon") return;
  if (reception.statut === "limite") {
    // Limite atteinte AVANT tout appel au modèle ; un seul avertissement par rafale.
    if (reception.avertir) await envoyer(ERREURS.tropDeDemandes.message);
    return;
  }
  if (reception.statut === "invalide" || texte === null) {
    await envoyer(texte === null ? TEXTES.texteSeulement : TEXTES.invalide);
    return;
  }

  if (/^\/start(@\w+)?$/i.test(texte)) {
    await repondre(TEXTES.accueil);
    return;
  }
  if (/^\/(aide|help)(@\w+)?$/i.test(texte)) {
    await repondre(TEXTES.aide);
    return;
  }

  // Historique non fiable (AD-15) : contexte seulement, jamais un droit.
  const historique = (reception.historique ?? [])
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content)
    .map((m) => ({ role: m.role, content: m.content }));

  const profil = profilTelegram(base, secret, chatId, reception.lie);
  const sources: SourceAffichee[] = [];

  // « en train d'écrire… » renouvelé tant que l'agent travaille.
  void indiquerFrappe(config.jeton, chatId);
  const frappe = setInterval(() => void indiquerFrappe(config.jeton, chatId), 4500);

  try {
    const reponse = await executerAgentAvecProfil(profil, historique, texte, AbortSignal.timeout(50_000), {
      surEtape: () => {},
      surTexte: () => {},
      surOutil: async ({ nom, resultat }) => {
        for (const source of resultat.sources ?? []) {
          if (!sources.some((s) => s.title === source.title && s.version === source.version)) {
            sources.push(source);
          }
        }
        // Recherche documentaire en panne (story 5.6) : arrêt net, message imposé.
        if (nom === "rechercher_connaissance" && resultat.codeErreur === "SERVICE_UNAVAILABLE") {
          throw new PanneRecherche();
        }
      },
    });
    if (reponse.trim() === "") {
      throw new ErreurModele("REPONSE_VIDE");
    }
    // Sources écrites par le serveur à partir des résultats de la base (AD-8),
    // jamais par le modèle ; aucune sous une réponse « information absente ».
    const lignesSources =
      sources.length && !reponse.includes(PHRASE_INFORMATION_ABSENTE)
        ? `\n\nSource${sources.length > 1 ? "s" : ""} : ${sources.map((s) => `${s.title} v${s.version}`).join(" ; ")}`
        : "";
    clearInterval(frappe);
    await repondre(reponse.trim().slice(0, 3800) + lignesSources);
  } catch (e) {
    clearInterval(frappe);
    const raison = e instanceof ErreurModele ? e.raison : e instanceof Error ? e.message : "INCONNUE";
    // Code court seulement : ni jeton, ni texte du client.
    console.error(`[telegram] agent : ${raison}`);
    await envoyer(
      e instanceof BudgetDepasse
        ? TEXTES.budget
        : e instanceof PanneRecherche
          ? TEXTES.rechercheIndisponible
          : TEXTES.indisponible,
    );
  }

  async function repondre(reponse: string) {
    await envoyer(reponse);
    const { error: erreurEnregistrement } = await base.rpc("telegram_enregistrer_reponse", {
      p_secret: secret,
      p_chat_id: chatId,
      p_texte: reponse,
    });
    if (erreurEnregistrement) {
      console.error("[telegram] telegram_enregistrer_reponse : ERREUR_BASE");
    }
  }
}
