import { createSupabaseServerClient } from "@/lib/supabase/server";

// GET /inscription/confirmation : retour du lien reçu par e-mail.
// Quand le navigateur arrive ici, Supabase a DÉJÀ confirmé l'e-mail et la base
// a créé la fiche client (migration 11). Il reste à ouvrir la session :
//   - code échangé (même navigateur que l'inscription) → /conversation ;
//   - échange impossible (autre navigateur, code déjà utilisé) → /connexion,
//     avec « e-mail confirmé, connectez-vous » ;
//   - lien expiré ou invalide (Supabase renvoie error=…) → /connexion,
//     avec un message neutre.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");

  function rediriger(chemin: string) {
    return new Response(null, {
      status: 303,
      headers: { Location: new URL(chemin, request.url).toString(), "Cache-Control": "no-store" },
    });
  }

  if (url.searchParams.has("error") || url.searchParams.has("error_code")) {
    return rediriger("/connexion?raison=lien-invalide");
  }

  if (code) {
    try {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return rediriger("/conversation");
      }
    } catch {
      // Échange impossible : l'e-mail est confirmé, le client se connecte.
    }
  }

  return rediriger("/connexion?raison=email-confirme");
}
