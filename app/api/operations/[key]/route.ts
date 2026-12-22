import { getOperation } from "@/lib/domain/returns";
import { ERREURS, reponseErreur } from "@/lib/errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// GET /api/operations/{idempotency_key} → résultat de l'opération du client
// connecté, ou 404 OPERATION_NOT_FOUND (AD-4). Permet de retrouver l'issue
// d'un « Confirmer ce retour » dont la réponse a été perdue (story 6.7).
// L'opération d'un tiers est invisible (RLS) : même 404 qu'une clé inconnue.
export async function GET(_request: Request, { params }: RouteContext<"/api/operations/[key]">) {
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return reponseErreur(ERREURS.nonConnecte);
  }

  const { key } = await params;
  const resultat = await getOperation(supabase, key);
  if (!resultat.ok) {
    return reponseErreur(resultat.error);
  }
  return Response.json(resultat.data, { headers: { "Cache-Control": "no-store" } });
}
