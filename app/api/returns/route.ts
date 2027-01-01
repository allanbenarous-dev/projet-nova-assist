import { createReturn, listReturns } from "@/lib/domain/returns";
import { ERREURS, reponseErreur } from "@/lib/errors";
import { panneActive } from "@/lib/faults";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// GET /api/returns → { returns: [...] }, limités au client connecté (RLS).
export async function GET() {
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return reponseErreur(ERREURS.nonConnecte);
  }

  const resultat = await listReturns(supabase);
  if (!resultat.ok) {
    return reponseErreur(resultat.error);
  }
  return Response.json({ returns: resultat.data }, { headers: { "Cache-Control": "no-store" } });
}

// POST /api/returns { preview_id, confirmation_token } + en-tête Idempotency-Key
// → 201 { return_id, status, order_id, item_id, quantity }.
// Appelée UNIQUEMENT par le bouton « Confirmer ce retour » (AD-5). Même clé et
// même aperçu : même résultat, jamais un second retour (AD-4).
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
  // Panne simulée (AD-11, APP_ENV=test uniquement) : la création échoue AVANT
  // toute écriture. L'interface doit dire « retour non créé », jamais un succès
  // (TEST-27).
  if (panneActive("returns_503")) {
    return reponseErreur(ERREURS.indisponible);
  }
  const resultat = await createReturn(supabase, corps, cle);
  if (!resultat.ok) {
    return reponseErreur(resultat.error);
  }
  // Panne simulée (AD-11, Preview en APP_ENV=test uniquement) : le retour EST
  // enregistré, mais la réponse est « perdue ». Le navigateur doit retrouver
  // l'issue par GET /api/operations/{clé}, sans créer de doublon (story 6.7).
  if (panneActive("returns_lost_response")) {
    return new Response(null, { status: 504 });
  }
  return Response.json(resultat.data, { status: 201, headers: { "Cache-Control": "no-store" } });
}
