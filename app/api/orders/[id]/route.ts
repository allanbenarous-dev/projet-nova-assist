import { getOrder } from "@/lib/domain/orders";
import { ERREURS, reponseErreur } from "@/lib/errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// GET /api/orders/{order_id} → { order, items, products }.
// Commande d'un tiers ou inexistante : la même 404 ORDER_NOT_FOUND (RULE-3).
export async function GET(_request: Request, { params }: RouteContext<"/api/orders/[id]">) {
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return reponseErreur(ERREURS.nonConnecte);
  }

  const { id } = await params;
  const resultat = await getOrder(supabase, { order_id: id });
  if (!resultat.ok) {
    return reponseErreur(resultat.error);
  }
  return Response.json(resultat.data, { headers: { "Cache-Control": "no-store" } });
}
