import { createSupabaseServerClient } from "@/lib/supabase/server";

// POST /deconnexion : ferme la session puis renvoie vers /connexion par une
// navigation complète (303). Le navigateur ne garde aucune page de l'espace
// en cache : le bouton Précédent repasse par le serveur, qui redirige.
export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();

  return new Response(null, {
    status: 303,
    headers: {
      Location: new URL("/connexion", request.url).toString(),
      "Cache-Control": "no-store",
      // Vide aussi le cache de l'onglet pour cette origine.
      "Clear-Site-Data": '"cache"',
    },
  });
}
