"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export type ResultatConnexion = { ok: true } | { ok: false; erreur: "identifiants" | "indisponible" };

// Vérifie les identifiants auprès de Supabase Auth et pose la session en cookies.
// Compte inexistant, mot de passe faux ou e-mail non confirmé : même réponse,
// pour ne jamais révéler qu'un compte existe.
export async function seConnecter(email: unknown, motDePasse: unknown): Promise<ResultatConnexion> {
  if (
    typeof email !== "string" ||
    typeof motDePasse !== "string" ||
    email.trim() === "" ||
    motDePasse === "" ||
    email.length > 320 ||
    motDePasse.length > 200
  ) {
    return { ok: false, erreur: "identifiants" };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password: motDePasse,
    });

    if (!error) {
      return { ok: true };
    }
    // 4xx : identifiants refusés. Sans statut ou 5xx : Supabase injoignable.
    if (error.status !== undefined && error.status >= 400 && error.status < 500 && error.status !== 429) {
      return { ok: false, erreur: "identifiants" };
    }
    return { ok: false, erreur: "indisponible" };
  } catch {
    return { ok: false, erreur: "indisponible" };
  }
}
