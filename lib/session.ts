import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export type Utilisateur = {
  // Nom affiché du client lié au compte ; null si le compte n'est lié à aucun client.
  nomAffiche: string | null;
  // Réponse de is_admin() en base. Sert seulement à afficher le lien
  // « Administration » : les données admin restent protégées par la base.
  estAdmin: boolean;
};

// Utilisateur de la requête, vérifié par Supabase (getUser, AD-1).
// Le client est lu avec la session : la RLS ne renvoie que sa propre fiche (AD-2).
export const getUtilisateur = cache(async (): Promise<Utilisateur> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    redirect("/connexion");
  }

  const [{ data: client }, { data: estAdmin }] = await Promise.all([
    supabase.from("clients").select("display_name").maybeSingle(),
    supabase.rpc("is_admin"),
  ]);

  return { nomAffiche: client?.display_name ?? null, estAdmin: estAdmin === true };
});
