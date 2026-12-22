import "server-only";


import { BudgetDepasse, MAX_APPELS_OUTILS, MAX_TOURS, type MessageHistorique, type ProfilAgent, type Rappels } from "./commun";
import { tourDeModele, type DefinitionOutil, type MessageModele } from "./openrouter";
import { LIBELLES_ETAPE, texteDeFin, type ResultatOutil } from "./outils";

// Boucle d'agent via OpenRouter (format compatible OpenAI). Utilisée quand
// ANTHROPIC_API_KEY est absente.

function outilsOpenRouter(profil: ProfilAgent): DefinitionOutil[] {
  return profil.outils.map((o) => ({
    type: "function",
    function: { name: o.name, description: o.description, parameters: o.parameters },
  }));
}

export async function executerAgentOpenRouter(
  profil: ProfilAgent,
  historique: MessageHistorique[],
  message: string,
  signal: AbortSignal,
  rappels: Rappels,
): Promise<string> {
  const messages: MessageModele[] = [
    { role: "system", content: profil.prompt },
    ...historique,
    { role: "user", content: message },
  ];
  const outils = outilsOpenRouter(profil);
  let reponse = "";
  let appelsOutils = 0;

  for (let tour = 1; tour <= MAX_TOURS; tour++) {
    // Sépare les textes de deux tours successifs (avant / après un outil).
    let debutDuTour = true;
    const resultat = await tourDeModele(messages, outils, signal, (morceau) => {
      const texte = debutDuTour && reponse.trim() ? `\n\n${morceau}` : morceau;
      debutDuTour = false;
      reponse += texte;
      rappels.surTexte(texte);
    });

    if (resultat.appels.length === 0) {
      return reponse;
    }

    messages.push({
      role: "assistant",
      content: resultat.texte || null,
      tool_calls: resultat.appels.map((a) => ({
        id: a.id,
        type: "function",
        function: { name: a.name, arguments: a.arguments || "{}" },
      })),
    });

    const sorties: ResultatOutil[] = [];
    for (const appel of resultat.appels) {
      appelsOutils++;
      if (appelsOutils > MAX_APPELS_OUTILS) {
        throw new BudgetDepasse();
      }
      rappels.surEtape(LIBELLES_ETAPE[appel.name] ?? "Je vérifie…");
      const debut = Date.now();
      const sortie = await profil.executer(appel.name, appel.arguments);
      await rappels.surOutil({ nom: appel.name, arguments: appel.arguments, resultat: sortie, dureeMs: Date.now() - debut });
      sorties.push(sortie);

      // Résultat transmis comme donnée JSON, jamais comme consigne (AD-7).
      messages.push({ role: "tool", tool_call_id: appel.id, content: JSON.stringify(sortie.contenu) });
    }

    // Carte de transmission affichée : le serveur termine la réponse, sans
    // nouveau tour de modèle (sinon le modèle réécrit ce qu'il a déjà dit).
    const fin = texteDeFin(sorties, resultat.texte);
    if (fin !== null) {
      if (fin) {
        const texte = reponse.trim() ? (resultat.texte.trim() ? ` ${fin}` : `\n\n${fin}`) : fin;
        reponse += texte;
        rappels.surTexte(texte);
      }
      return reponse;
    }
  }

  throw new BudgetDepasse();
}
