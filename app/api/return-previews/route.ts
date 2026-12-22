import { createReturnPreview } from "@/lib/domain/returns";
import { ERREURS, reponseErreur } from "@/lib/errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// POST /api/return-previews → aperçu calculé par la base (story 6.1).
// Même fonction de domaine que l'outil preparer_retour (AD-6). Rien n'est créé.
export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return reponseErreur(ERREURS.nonConnecte);
  }

  const corps = await request.json().catch(() => null);
  const resultat = await createReturnPreview(supabase, corps);
  if (!resultat.ok) {
    return reponseErreur(resultat.error);
  }
  return Response.json(resultat.data, { headers: { "Cache-Control": "no-store" } });
}
