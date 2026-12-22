import { cancelReturnPreview } from "@/lib/domain/returns";
import { ERREURS, reponseErreur } from "@/lib/errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// DELETE /api/return-previews/{preview_id} → bouton « Annuler » de la carte.
// L'aperçu devient inutilisable ; un aperçu d'un tiers n'est pas touché.
export async function DELETE(_request: Request, { params }: RouteContext<"/api/return-previews/[id]">) {
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return reponseErreur(ERREURS.nonConnecte);
  }

  const { id } = await params;
  const resultat = await cancelReturnPreview(supabase, { preview_id: id });
  if (!resultat.ok) {
    return reponseErreur(resultat.error);
  }
  return new Response(null, { status: 204 });
}
