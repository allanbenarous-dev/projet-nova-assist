"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export type ChampInscription = "prenom" | "nom" | "email" | "mot_de_passe";

export type ResultatInscription =
  | { ok: true }
  | { ok: false; erreur: "saisie"; champ: ChampInscription; message: string }
  | { ok: false; erreur: "mot_de_passe_refuse" | "indisponible" };

const NOM_MAX = 100;
const MOT_DE_PASSE_MIN = 8;
const MOT_DE_PASSE_MAX = 72; // limite de bcrypt, utilisé par Supabase Auth

// Adresse du site pour le lien de confirmation (audit I4) : une variable fixe,
// jamais les en-têtes Origin ou Host de la requête, que le client peut forger
// pour faire pointer le lien de confirmation vers un autre domaine.
// En développement, sans variable : http://localhost:3000.
function adresseDuSite(): string | null {
  const valeur = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!valeur) {
    return process.env.NODE_ENV === "production" ? null : "http://localhost:3000";
  }
  try {
    const url = new URL(valeur);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (url.protocol !== "https:" && !local) {
      return null;
    }
    return url.origin;
  } catch {
    return null;
  }
}

function nettoyerNom(valeur: unknown) {
  return typeof valeur === "string" ? valeur.trim().replace(/\s+/g, " ") : "";
}

// Crée un compte Supabase Auth NON confirmé. La fiche client CLI-xxx n'existe
// pas encore : la base la crée quand l'e-mail est confirmé (migration 11).
//
// Non-divulgation : quelle que soit la situation de l'e-mail (nouveau, déjà
// inscrit, déjà confirmé, limite d'envoi atteinte), la réponse est la même
// ({ ok: true } → « vérifiez votre boîte »). Seules les erreurs qui ne
// dépendent que de la saisie (format, mot de passe) ou d'une panne sont
// signalées, et elles sont identiques pour un e-mail connu ou inconnu.
export async function inscrire(
  prenom: unknown,
  nom: unknown,
  email: unknown,
  motDePasse: unknown,
): Promise<ResultatInscription> {
  const p = nettoyerNom(prenom);
  const n = nettoyerNom(nom);
  const e = typeof email === "string" ? email.trim() : "";

  if (p === "" || p.length > NOM_MAX) {
    return { ok: false, erreur: "saisie", champ: "prenom", message: "Saisissez votre prénom (100 caractères maximum)." };
  }
  if (n === "" || n.length > NOM_MAX) {
    return { ok: false, erreur: "saisie", champ: "nom", message: "Saisissez votre nom (100 caractères maximum)." };
  }
  if (e.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) {
    return { ok: false, erreur: "saisie", champ: "email", message: "Saisissez une adresse e-mail valide." };
  }
  if (typeof motDePasse !== "string" || motDePasse.length < MOT_DE_PASSE_MIN || motDePasse.length > MOT_DE_PASSE_MAX) {
    return {
      ok: false,
      erreur: "saisie",
      champ: "mot_de_passe",
      message: `Le mot de passe doit contenir entre ${MOT_DE_PASSE_MIN} et ${MOT_DE_PASSE_MAX} caractères.`,
    };
  }

  const origine = adresseDuSite();
  if (!origine) {
    console.error("[inscription] NEXT_PUBLIC_SITE_URL absente ou invalide : inscription impossible.");
    return { ok: false, erreur: "indisponible" };
  }

  try {
    const supabase = await createSupabaseServerClient();

    const { data, error } = await supabase.auth.signUp({
      email: e,
      password: motDePasse,
      options: {
        // Lus par la base à la confirmation pour nommer la fiche client.
        data: { first_name: p, last_name: n },
        emailRedirectTo: `${origine}/inscription/confirmation`,
      },
    });

    // Aucune session ne doit naître de l'inscription : si Supabase en ouvre une
    // (« Confirm email » désactivé), on la ferme aussitôt.
    if (data?.session) {
      console.error("[inscription] Supabase a ouvert une session à l'inscription : activez « Confirm email ».");
      await supabase.auth.signOut();
    }

    if (!error) {
      return { ok: true };
    }

    switch (error.code) {
      // Ne dépendent que du mot de passe ou du format saisis.
      case "weak_password":
        return { ok: false, erreur: "mot_de_passe_refuse" };
      case "validation_failed":
      case "email_address_invalid":
        return { ok: false, erreur: "saisie", champ: "email", message: "Saisissez une adresse e-mail valide." };
      // Peuvent dépendre de l'existence du compte : réponse neutre.
      case "user_already_exists":
      case "email_exists":
      case "over_email_send_rate_limit":
        return { ok: true };
      default:
        return { ok: false, erreur: "indisponible" };
    }
  } catch {
    return { ok: false, erreur: "indisponible" };
  }
}
