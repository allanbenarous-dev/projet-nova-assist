import "server-only";

// Refus écrit d'un retour (story 6.6, TEST-08), reconnu par le SERVEUR avant
// tout appel au modèle : « Finalement non, ne créez rien » annule l'aperçu
// actif, quoi que le modèle aurait compris.
//
// La reconnaissance ne sert qu'à ANNULER : une erreur dans un sens (un « non »
// qui ne visait pas le retour) annule seulement un récapitulatif, qu'il suffit
// de redemander ; elle ne peut jamais rien créer. Elle n'agit que si un
// récapitulatif attend le clic du client.

function normaliser(texte: string): string {
  return texte
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // accents
    .replace(/[’`]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

const MOTIFS_REFUS: RegExp[] = [
  // « non », « non merci », « nan », seuls
  /^(non|nan|nope)( merci)?[ .!]*$/,
  /\bfinalement (non|pas)\b/,
  // « ne créez rien », « ne crée pas le retour », « n'en créez aucun »
  /\bne (le |l'|en )?(cree[rz]?|fai(s|tes|re)) (rien|pas|aucun)/,
  /\bn'(en )?(cree[rz]?) (rien|pas|aucun)/,
  // « annulez », « annule le retour / le récapitulatif / ma demande »
  /^annul(e|ez|er)[ .!]*$/,
  /\bannul(e|ez|er) (le |la |ce |cette |mon |ma )?(retour|demande de retour|recapitulatif)\b/,
  // « je ne veux plus de ce retour », « je ne souhaite pas le retourner »
  /\bje ne (veux|souhaite) (plus|pas) ((de|du|ce|le|l'|mon) ?)*(retour|retourner)\b/,
  /\b(laisse|laissez) tomber\b/,
  /\bje renonce\b/,
  /\bj'ai change d'avis\b/,
];

export function estRefusDeRetour(message: string): boolean {
  const texte = normaliser(message);
  return MOTIFS_REFUS.some((motif) => motif.test(texte));
}

export const REPONSE_REFUS =
  "C'est noté : je n'ai rien créé. Le récapitulatif est annulé et ne peut plus être confirmé. Si vous changez d'avis, demandez-moi un nouveau récapitulatif.";

// Accord écrit pour un TICKET seulement (story 4.2, PRD Décisions) : « oui »
// tapé devant une carte « Transmission à un conseiller » crée le ticket. Un
// « oui » ne confirme JAMAIS un retour (AD-5) : la route de chat ne l'applique
// qu'à une proposition de ticket active, plus récente que tout récapitulatif
// de retour en attente.
//
// Reconnaissance volontairement étroite : un message court, affirmatif, sans
// négation ni question. Dans le doute, le message va au modèle, qui rappelle
// les boutons de la carte : rien n'est créé.
const MOTIF_ACCORD =
  /^(oui|ouais|ok|okay|d'accord|daccord|c'est d'accord|je confirme|j'accepte|j'accepte la transmission|vas-y|allez-y|volontiers|bien sur|transmet(s|tez)(-la)?)\b/;
const NEGATION = /\b(non|pas|ne|n'|jamais|plutot|mais|attend(s|ez)?)\b/;

export function estAccordTicket(message: string): boolean {
  const texte = normaliser(message);
  return texte.length <= 80 && !texte.includes("?") && MOTIF_ACCORD.test(texte) && !NEGATION.test(texte);
}
