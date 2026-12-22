import Link from "next/link";

import { Button } from "@/components/ui/button";
import { getUtilisateur } from "@/lib/session";

// Lit la session : rendu à la requête, derrière un <Suspense> (cacheComponents).
export async function BarreSuperieure() {
  const { nomAffiche, estAdmin } = await getUtilisateur();

  return (
    <div className="flex flex-1 items-center justify-end gap-2 sm:gap-4">
      <Link
        href="/conversation"
        className="inline-flex h-11 items-center rounded-md px-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        Conversation
      </Link>
      <Link
        href="/mon-espace"
        className="inline-flex h-11 items-center rounded-md px-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        Mon espace
      </Link>
      {estAdmin && (
        <Link
          href="/admin"
          className="inline-flex h-11 items-center rounded-md px-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Administration
        </Link>
      )}
      {nomAffiche && <span className="text-sm text-muted-foreground">{nomAffiche}</span>}
      {/* Formulaire classique : navigation complète, sans page en cache (story 1.2). */}
      <form action="/deconnexion" method="post">
        <Button type="submit" variant="outline" className="h-11">
          Déconnexion
        </Button>
      </form>
    </div>
  );
}
