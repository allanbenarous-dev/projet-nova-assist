import { confirmReturnPreview } from "@/lib/domain/returns";
import { ERREURS, reponseErreur } from "@/lib/errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// POST /api/return-confirmations { preview_id } → { confirmation_token, expires_at }.
// Appelée UNIQUEMENT par le bouton « Confirmer ce retour » ; ce n'est pas un
// outil du modèle (AD-5). Le jeton est à usage unique, stocké haché en base.
export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return reponseErreur(ERREURS.nonConnecte);
  }

  const corps = await request.json().catch(() => null);
  const resultat = await confirmReturnPreview(supabase, corps);
  if (!resultat.ok) {
    return reponseErreur(resultat.error);
  }
  return Response.json(resultat.data, { headers: { "Cache-Control": "no-store" } });
}
