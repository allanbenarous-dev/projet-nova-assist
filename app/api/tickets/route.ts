import { createTicket, listTickets } from "@/lib/domain/tickets";
import { ERREURS, reponseErreur } from "@/lib/errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// GET /api/tickets → { tickets: [...] }, limités au client connecté (RLS).
export async function GET() {
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return reponseErreur(ERREURS.nonConnecte);
  }

  const resultat = await listTickets(supabase);
  if (!resultat.ok) {
    return reponseErreur(resultat.error);
  }
  return Response.json({ tickets: resultat.data }, { headers: { "Cache-Control": "no-store" } });
}

// POST /api/tickets + en-tête Idempotency-Key → 201 { ticket_id, status: "open" }.
// Corps : { proposal_id } (bouton « Transmettre au conseiller » de la carte),
// ou { category, summary, order_id?, priority? } (contrat du kit).
// Même clé et même contenu : même résultat, jamais un second ticket (AD-4).
export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return reponseErreur(ERREURS.nonConnecte);
  }

  const cle = request.headers.get("Idempotency-Key");
  if (!cle) {
    return reponseErreur({
      code: "VALIDATION_ERROR",
      message: "En-tête Idempotency-Key obligatoire.",
      retryable: false,
    });
  }

  const corps = await request.json().catch(() => null);
  // Le canal « clic » est fixé ici : le navigateur ne peut pas se déclarer « oui ».
  const resultat = await createTicket(supabase, corps, cle, { canal: "button" });
  if (!resultat.ok) {
    return reponseErreur(resultat.error);
  }
  return Response.json(resultat.data, { status: 201, headers: { "Cache-Control": "no-store" } });
}
