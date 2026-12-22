import { listOrders } from "@/lib/domain/orders";
import { ERREURS, reponseErreur } from "@/lib/errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// GET /api/orders → { orders: [...] }, limitées au client connecté (RLS).
export async function GET() {
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return reponseErreur(ERREURS.nonConnecte);
  }

  const resultat = await listOrders(supabase);
  if (!resultat.ok) {
    return reponseErreur(resultat.error);
  }
  return Response.json({ orders: resultat.data }, { headers: { "Cache-Control": "no-store" } });
}
