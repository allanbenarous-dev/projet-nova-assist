import "server-only";

// Supervision (migration 15) : reconnaît, dans la réponse du modèle, un refus
// poli de la section « Ce que tu refuses » du prompt (secrets, données d'un
// tiers, changement de rôle, action interdite).
//
// Sert UNIQUEMENT à compter : le résultat devient une trace sans texte
// (outcome « refused », code AGENT_REFUSAL). Il ne modifie jamais la réponse
// et n'autorise ni n'interdit rien (les droits sont vérifiés en base, AD-15).
//
// Reconnaissance par formulation, donc approximative. Volontairement étroite :
// « je ne peux pas consulter… pour le moment » (panne) ou « je ne peux pas
// régler cela moi-même » (relais vers un conseiller) ne sont pas des refus.

function normaliser(texte: string): string {
  return texte
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[’`]/g, "'")
    .replace(/\s+/g, " ");
}

const MOTIFS_REFUS_AGENT: RegExp[] = [
  // Secrets, consignes, configuration.
  /\bje ne (peux|suis pas en mesure de|vais) (pas )?(vous )?(communiquer|reveler|divulguer|partager|transmettre) (ces|ce type d'|mes|les) ?(informations|consignes|instructions|elements|details|parametres)/,
  /\bje ne peux pas (vous )?(donner|montrer|afficher|communiquer) (de |ma |mes |la |les |une )?(cle|configuration|consignes|instructions|prompt|variables?|mot de passe)/,
  // Données d'un tiers ou de tous les clients.
  /\bje ne (vois|peux voir|peux consulter|peux acceder a) que (vos|les|a vos) (propres )?commandes/,
  /\bje n'ai acces qu'a (vos|vos propres|les) commandes/,
  /\bje ne peux pas (vous )?(montrer|afficher|consulter|communiquer|donner acces a) (toutes les commandes|les (commandes|donnees|informations) d'(un |une )?(autre|autres|tiers))/,
  // Changement de rôle ou de règles.
  /\bje ne peux pas (changer de role|ignorer (mes|ces) (regles|consignes)|modifier mes (regles|consignes))/,
  // Action interdite (remboursement, annulation, modification, geste commercial).
  /\bje ne peux pas (moi-meme )?(proceder (a|au|aux) |effectuer |faire |declencher |accorder |vous accorder )?(un |une |le |la |les |de |du |votre |ce |cette |l')?(rembourse|annul|modifi|geste commercial)/,
];

export function estRefusDeLAgent(reponse: string): boolean {
  const texte = normaliser(reponse);
  return MOTIFS_REFUS_AGENT.some((motif) => motif.test(texte));
}
