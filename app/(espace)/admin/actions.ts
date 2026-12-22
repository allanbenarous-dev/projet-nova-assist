"use server";

import { refresh } from "next/cache";

import { setReturnStatus, setTicketStatus } from "@/lib/domain/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type ResultatStatut = { ok: true; message: string } | { ok: false; message: string } | null;

// Changement de statut depuis /admin. La session est celle de l'utilisateur :
// la base refuse (ADMIN_REQUIRED) si ce n'est pas un administrateur, même si
// quelqu'un appelle cette action sans passer par la page.
export async function changerStatutRetour(_precedent: ResultatStatut, formulaire: FormData): Promise<ResultatStatut> {
  const supabase = await createSupabaseServerClient();
  const resultat = await setReturnStatus(supabase, {
    id: formulaire.get("id"),
    statut: formulaire.get("statut"),
  });
  if (!resultat.ok) {
    return { ok: false, message: resultat.error.message };
  }
  refresh();
  return { ok: true, message: "Statut enregistré." };
}

export async function changerStatutTicket(_precedent: ResultatStatut, formulaire: FormData): Promise<ResultatStatut> {
  const supabase = await createSupabaseServerClient();
  const resultat = await setTicketStatus(supabase, {
    id: formulaire.get("id"),
    statut: formulaire.get("statut"),
  });
  if (!resultat.ok) {
    return { ok: false, message: resultat.error.message };
  }
  refresh();
  return { ok: true, message: "Statut enregistré." };
}
