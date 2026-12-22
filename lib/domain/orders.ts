import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import type { DetailCommande, ResumeCommande } from "@/lib/commandes";
import { ERREURS, type ErreurApi } from "@/lib/errors";
import { panneActive } from "@/lib/faults";

// Fonctions de domaine des commandes (AD-6) : appelées par les routes HTTP et
// par les outils du modèle. Le client Supabase reçu porte la session de
// l'utilisateur : la RLS ne renvoie que ses commandes (AD-2). Aucun paramètre
// ne désigne le client.

export type Resultat<T> = { ok: true; data: T } | { ok: false; error: ErreurApi };

export const EntreeGetOrder = z.object({
  order_id: z.string().trim().regex(/^CMD-[0-9]{4}$/),
});

export async function listOrders(supabase: SupabaseClient): Promise<Resultat<ResumeCommande[]>> {
  if (panneActive("orders_503")) {
    return { ok: false, error: ERREURS.indisponible };
  }

  const { data, error } = await supabase
    .from("orders")
    .select("order_id, ordered_at, status, delivered_at")
    .order("ordered_at", { ascending: false })
    .order("order_id", { ascending: true });

  if (error) {
    return { ok: false, error: ERREURS.indisponible };
  }
  return { ok: true, data: data as ResumeCommande[] };
}

export async function getOrder(
  supabase: SupabaseClient,
  entree: unknown,
): Promise<Resultat<DetailCommande>> {
  const valide = EntreeGetOrder.safeParse(entree);
  if (!valide.success) {
    // Une référence mal formée ne peut appartenir à personne : même réponse
    // qu'une commande introuvable, rien à distinguer.
    return { ok: false, error: ERREURS.commandeIntrouvable };
  }
  if (panneActive("orders_503")) {
    return { ok: false, error: ERREURS.indisponible };
  }

  const { order_id } = valide.data;

  const { data: commande, error } = await supabase
    .from("orders")
    .select("order_id, ordered_at, status, delivered_at, shipping_eur, currency")
    .eq("order_id", order_id)
    .maybeSingle();
  if (error) {
    return { ok: false, error: ERREURS.indisponible };
  }
  // Commande d'un tiers (filtrée par la RLS) ou inexistante : même réponse (RULE-3).
  if (!commande) {
    return { ok: false, error: ERREURS.commandeIntrouvable };
  }

  const { data: articles, error: erreurArticles } = await supabase
    .from("order_items")
    .select("item_id, product_id, quantity, unit_price_eur")
    .eq("order_id", order_id)
    .order("item_id", { ascending: true });
  if (erreurArticles) {
    return { ok: false, error: ERREURS.indisponible };
  }

  const idsProduits = [...new Set((articles ?? []).map((a) => a.product_id as string))];
  const { data: produits, error: erreurProduits } = idsProduits.length
    ? await supabase.from("products").select("product_id, name, category").in("product_id", idsProduits)
    : { data: [], error: null };
  if (erreurProduits) {
    return { ok: false, error: ERREURS.indisponible };
  }

  return {
    ok: true,
    data: {
      order: {
        ...commande,
        shipping_eur: Number(commande.shipping_eur),
      } as DetailCommande["order"],
      items: (articles ?? []).map((a) => ({ ...a, unit_price_eur: Number(a.unit_price_eur) })) as DetailCommande["items"],
      products: (produits ?? []) as DetailCommande["products"],
    },
  };
}
