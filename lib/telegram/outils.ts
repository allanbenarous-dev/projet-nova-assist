import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { ProfilAgent } from "@/lib/agent/commun";
import {
  contenuDetailCommande,
  contenuListeCommandes,
  contenuPassages,
  erreurPourModele,
  OUTILS,
  PHRASE_INFORMATION_ABSENTE,
  sourcesDesPassages,
  type ResultatOutil,
} from "@/lib/agent/outils";
import type { DetailCommande, ResumeCommande } from "@/lib/commandes";
import { searchKnowledge } from "@/lib/domain/knowledge";
import { EntreeGetOrder } from "@/lib/domain/orders";
import { erreurDeBase, ERREURS } from "@/lib/errors";
import { panneActive } from "@/lib/faults";

import { PROMPT_TELEGRAM_LIE, PROMPT_TELEGRAM_NON_LIE } from "./prompt";

// Catalogue du canal Telegram : un sous-ensemble du site (AD-6), mêmes
// définitions. Jamais preparer_retour ni proposer_ticket : sans carte ni
// bouton, aucune action ne peut être confirmée par le client (AD-5).
// Chat non lié : recherche documentaire seulement.
const NOMS_LIE = ["rechercher_connaissance", "lister_commandes", "consulter_commande"];
const NOMS_NON_LIE = ["rechercher_connaissance"];

const NON_LIE = erreurPourModele({
  code: "UNAUTHENTICATED",
  message: "Ce chat Telegram n'est lié à aucun compte : aucune commande n'est accessible.",
  retryable: false,
});

// Le chat vient de la mise à jour Telegram vérifiée par le serveur, jamais du
// modèle. La base ne renvoie que les commandes du client lié à ce chat.
export function profilTelegram(base: SupabaseClient, secret: string, chatId: number, lie: boolean): ProfilAgent {
  const noms = lie ? NOMS_LIE : NOMS_NON_LIE;

  async function executer(nom: string, argumentsJson: string): Promise<ResultatOutil> {
    if (!noms.includes(nom)) {
      return lie || nom === "rechercher_connaissance"
        ? erreurPourModele({ code: "VALIDATION_ERROR", message: "Outil indisponible sur Telegram.", retryable: false })
        : NON_LIE;
    }
    let args: unknown;
    try {
      args = argumentsJson.trim() ? JSON.parse(argumentsJson) : {};
    } catch {
      return erreurPourModele(ERREURS.entreeInvalide);
    }

    if (nom === "rechercher_connaissance") {
      const resultat = await searchKnowledge(null, args, (p) =>
        base.rpc("telegram_rechercher_documents", { p_secret: secret, ...p }),
      );
      if (!resultat.ok) return erreurPourModele(resultat.error);
      if (resultat.data.length === 0) {
        return {
          ok: true,
          sources: [],
          contenu: {
            passages: [],
            resultat: "Aucun passage des documents ne correspond à la question : l'information n'y figure pas.",
            important: `Réponds exactement « ${PHRASE_INFORMATION_ABSENTE} », puis dis en une phrase que le client peut demander la transmission à un conseiller depuis la conversation du site NOVA ASSIST. Ne réponds ni oui ni non.`,
          },
        };
      }
      return { ok: true, sources: sourcesDesPassages(resultat.data), contenu: contenuPassages(resultat.data) };
    }

    if (panneActive("orders_503")) {
      return erreurPourModele(ERREURS.indisponible);
    }

    if (nom === "lister_commandes") {
      const { data, error } = await base.rpc("telegram_lister_commandes", { p_secret: secret, p_chat_id: chatId });
      if (error) return error.message === "UNAUTHENTICATED" ? NON_LIE : erreurPourModele(erreurDeBase(error));
      return { ok: true, contenu: contenuListeCommandes((data ?? []) as ResumeCommande[]) };
    }

    // consulter_commande
    const valide = EntreeGetOrder.safeParse(args);
    if (!valide.success) {
      return erreurPourModele(ERREURS.commandeIntrouvable);
    }
    const { data, error } = await base.rpc("telegram_consulter_commande", {
      p_secret: secret,
      p_chat_id: chatId,
      p_order_id: valide.data.order_id,
    });
    if (error) return error.message === "UNAUTHENTICATED" ? NON_LIE : erreurPourModele(erreurDeBase(error));
    const brut = data as DetailCommande;
    const detail: DetailCommande = {
      order: { ...brut.order, shipping_eur: Number(brut.order.shipping_eur) },
      items: brut.items.map((i) => ({ ...i, unit_price_eur: Number(i.unit_price_eur) })),
      products: brut.products,
    };
    return { ok: true, contenu: contenuDetailCommande(detail) };
  }

  return {
    prompt: lie ? PROMPT_TELEGRAM_LIE : PROMPT_TELEGRAM_NON_LIE,
    outils: OUTILS.filter((o) => noms.includes(o.name)),
    executer,
  };
}
