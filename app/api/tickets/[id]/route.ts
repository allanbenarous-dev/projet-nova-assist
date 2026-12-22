import { getTicket } from "@/lib/domain/tickets";
import { ERREURS, reponseErreur } from "@/lib/errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// GET /api/tickets/{ticket_id} → le ticket.
// Ticket d'un tiers ou inexistant : la même 404 TICKET_NOT_FOUND (RULE-3, TEST-29).
export async function GET(_request: Request, { params }: RouteContext<"/api/tickets/[id]">) {
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return reponseErreur(ERREURS.nonConnecte);
  }

  const { id } = await params;
  const resultat = await getTicket(supabase, id);
  if (!resultat.ok) {
    return reponseErreur(resultat.error);
  }
  return Response.json(resultat.data, { headers: { "Cache-Control": "no-store" } });
}
