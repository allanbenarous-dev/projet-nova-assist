import "server-only";

import Anthropic from "@anthropic-ai/sdk";

import { BudgetDepasse, ErreurModele, MAX_APPELS_OUTILS, MAX_TOURS, type MessageHistorique, type ProfilAgent, type Rappels } from "./commun";
import { LIBELLES_ETAPE, texteDeFin, type ResultatOutil } from "./outils";

// Boucle d'agent sur l'API Messages d'Anthropic (SDK officiel), en flux.
// Boucle manuelle : elle seule permet de borner tours et appels d'outils
// (AD-7) et d'émettre une étape à chaque outil. La clé ANTHROPIC_API_KEY est
// lue par le SDK côté serveur, jamais exposée (AD-13).

const MODELE_PAR_DEFAUT = "claude-haiku-5-5";

function outilsAnthropic(profil: ProfilAgent): Anthropic.Tool[] {
  return profil.outils.map((o) => ({
    name: o.name,
    description: o.description,
    input_schema: o.parameters,
  }));
}

export function anthropicConfigure(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export async function executerAgentAnthropic(
  profil: ProfilAgent,
  historique: MessageHistorique[],
  message: string,
  signal: AbortSignal,
  rappels: Rappels,
): Promise<string> {
  const client = new Anthropic({ maxRetries: 1, timeout: 50_000 });
  const outils = outilsAnthropic(profil);
  const messages: Anthropic.MessageParam[] = [...historique, { role: "user", content: message }];
  let reponse = "";
  let appelsOutils = 0;

  for (let tour = 1; tour <= MAX_TOURS; tour++) {
    let debutDuTour = true;
    let final: Anthropic.Message;

    try {
      const flux = client.messages.stream(
        {
          model: process.env.ANTHROPIC_MODEL || MODELE_PAR_DEFAUT,
          max_tokens: 16000,
          system: profil.prompt,
          tools: outils,
          tool_choice: { type: "auto" },
          // Support client : réponses courtes, peu de réflexion nécessaire.
          output_config: { effort: "low" },
          messages,
        },
        { signal },
      );
      flux.on("text", (morceau) => {
        // Sépare les textes de deux tours successifs (avant / après un outil).
        const texte = debutDuTour && reponse.trim() ? `\n\n${morceau}` : morceau;
        debutDuTour = false;
        reponse += texte;
        rappels.surTexte(texte);
      });
      final = await flux.finalMessage();
    } catch (e) {
      if (e instanceof Anthropic.APIConnectionError) throw new ErreurModele("RESEAU_ANTHROPIC");
      if (e instanceof Anthropic.APIError) throw new ErreurModele(`ANTHROPIC_HTTP_${e.status ?? "?"}`);
      throw new ErreurModele("ANTHROPIC_FLUX_COUPE");
    }

    // Refus de sécurité : aucun outil de ce tour n'est exécuté.
    if (final.stop_reason === "refusal") {
      throw new ErreurModele("ANTHROPIC_REFUS");
    }

    const appels = final.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
    if (appels.length === 0) {
      return reponse;
    }
    // Un appel coupé par max_tokens peut avoir des arguments tronqués.
    if (final.stop_reason === "max_tokens") {
      throw new ErreurModele("ANTHROPIC_MAX_TOKENS");
    }

    // Le contenu complet (réflexion comprise) est renvoyé tel quel.
    messages.push({ role: "assistant", content: final.content });

    const resultats: Anthropic.ToolResultBlockParam[] = [];
    const sorties: ResultatOutil[] = [];
    for (const appel of appels) {
      appelsOutils++;
      if (appelsOutils > MAX_APPELS_OUTILS) {
        throw new BudgetDepasse();
      }
      rappels.surEtape(LIBELLES_ETAPE[appel.name] ?? "Je vérifie…");
      const debut = Date.now();
      const args = JSON.stringify(appel.input ?? {});
      // Arguments du modèle : non fiables, revalidés par zod (AD-15).
      const sortie = await profil.executer(appel.name, args);
      await rappels.surOutil({ nom: appel.name, arguments: args, resultat: sortie, dureeMs: Date.now() - debut });
      sorties.push(sortie);
      resultats.push({
        type: "tool_result",
        tool_use_id: appel.id,
        content: JSON.stringify(sortie.contenu),
        ...(sortie.ok ? {} : { is_error: true }),
      });
    }
    // Carte de transmission affichée : le serveur termine la réponse, sans
    // nouveau tour de modèle (sinon le modèle réécrit ce qu'il a déjà dit).
    const texteDuTour = final.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
    const fin = texteDeFin(sorties, texteDuTour);
    if (fin !== null) {
      if (fin) {
        const texte = reponse.trim() ? (texteDuTour.trim() ? ` ${fin}` : `\n\n${fin}`) : fin;
        reponse += texte;
        rappels.surTexte(texte);
      }
      return reponse;
    }

    // Tous les résultats dans un seul message utilisateur.
    messages.push({ role: "user", content: resultats });
  }

  throw new BudgetDepasse();
}
