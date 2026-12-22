import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Adresses fermées sans session valide (story 1.2). /admin aussi ; le rôle
// administrateur, lui, est vérifié par la base (migration 12), pas ici.
const ESPACE_CLIENT = ["/mon-espace", "/conversation", "/admin"];

function estEspaceClient(chemin: string) {
  return ESPACE_CLIENT.some((p) => chemin === p || chemin.startsWith(`${p}/`));
}

// Rafraîchit la session Supabase à chaque requête et renvoie vers /connexion
// une visite de l'espace client sans session, AVANT tout rendu : aucune donnée
// ne s'affiche, même un instant. Le proxy n'autorise rien (AD-1) : chaque page
// et chaque route vérifient encore elles-mêmes l'utilisateur. Les routes /api
// ne sont jamais redirigées : elles répondent 401 UNAUTHENTICATED.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    return response;
  }

  // Un cookie de session présent mais refusé signifie une session expirée.
  const avaitUneSession = request.cookies.getAll().some((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"));

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  // Ne rien intercaler entre la création du client et cet appel.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const chemin = request.nextUrl.pathname;

  if (estEspaceClient(chemin)) {
    if (!user) {
      const destination = new URL("/connexion", request.url);
      if (avaitUneSession) {
        destination.searchParams.set("raison", "session-expiree");
      }
      const redirection = NextResponse.redirect(destination);
      // Conserve les cookies mis à jour (par exemple une session effacée).
      response.cookies.getAll().forEach((c) => redirection.cookies.set(c));
      return redirection;
    }
    // Pages personnelles : jamais mises en cache, ni par le navigateur
    // (bouton Précédent après Déconnexion) ni par un intermédiaire.
    response.headers.set("Cache-Control", "private, no-store, max-age=0");
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
