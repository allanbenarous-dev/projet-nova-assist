import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// Client Supabase côté serveur, créé à chaque requête avec la session de
// l'utilisateur (cookies) et la clé publiable : la RLS s'applique (AD-1, AD-2).
export async function createSupabaseServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    throw new Error("Configurez l’URL et la clé publique Supabase dans .env.local.");
  }

  const cookieStore = await cookies();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Appel depuis un Server Component : écriture impossible ici.
          // proxy.ts rafraîchit déjà la session à chaque requête.
        }
      },
    },
  });
}
