import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { ERREURS, erreurDeBase } from "@/lib/errors";
import type { ApercuRetour, ResumeRetour, RetourCree } from "@/lib/retours";
import type { TicketCree } from "@/lib/tickets";

import type { Resultat } from "./orders";

// Fonctions de domaine des retours (AD-6). Les règles (délai, catégorie, état,
// quantité) vivent dans les fonctions PostgreSQL de la migration 07, avec
// l'horloge métier de la base (AD-3, AD-10) : ici, on ne fait que valider la
// forme des entrées et traduire les erreurs. Le client Supabase porte la
// session de l'utilisateur ; aucun paramètre ne désigne le client (AD-1).

export const EntreeApercuRetour = z.object({
  order_id: z.string().trim().regex(/^CMD-[0-9]{4}$/),
  item_id: z.string().trim().regex(/^ITM-[0-9]{4}$/),
  quantity: z.number().int().min(1).max(99),
  reason: z.string().trim().min(1).max(500),
  item_condition: z.enum(["complete_undamaged", "incomplete", "damaged", "defective"]),
  seal_intact: z.boolean().optional(),
});

const IdApercu = z.string().regex(/^PREV-[0-9a-f]{32}$/);

export const EntreeConfirmation = z.object({ preview_id: IdApercu });

export const EntreeCreationRetour = z.object({
  preview_id: IdApercu,
  confirmation_token: z.string().regex(/^[0-9a-f]{64}$/),
});

export const CleIdempotence = z.string().min(8).max(128);

// Document qui fonde la règle de retour, lu en base (titre et version réels).
async function sourcePolitique(supabase: SupabaseClient): Promise<ApercuRetour["source"]> {
  const { data } = await supabase
    .from("documents")
    .select("title, version")
    .eq("slug", "03-Retours-v2")
    .eq("status", "en_vigueur")
    .maybeSingle();
  return data ? { title: data.title as string, version: data.version as string } : null;
}

// Story 6.1 : calcule et enregistre un aperçu. Aucun retour n'est créé.
export async function createReturnPreview(
  supabase: SupabaseClient,
  entree: unknown,
): Promise<Resultat<ApercuRetour>> {
  const valide = EntreeApercuRetour.safeParse(entree);
  if (!valide.success) {
    return { ok: false, error: ERREURS.entreeInvalide };
  }
  const e = valide.data;

  const { data, error } = await supabase.rpc("create_return_preview", {
    p_order_id: e.order_id,
    p_item_id: e.item_id,
    p_quantity: e.quantity,
    p_reason: e.reason,
    p_item_condition: e.item_condition,
    p_seal_intact: e.seal_intact ?? null,
  });
  if (error || !data) {
    return { ok: false, error: erreurDeBase(error) };
  }

  const apercu = data as Omit<ApercuRetour, "source">;
  return { ok: true, data: { ...apercu, source: await sourcePolitique(supabase) } };
}

// Bouton « Annuler » : l'aperçu devient inutilisable.
export async function cancelReturnPreview(supabase: SupabaseClient, entree: unknown): Promise<Resultat<null>> {
  const valide = EntreeConfirmation.safeParse(entree);
  if (!valide.success) {
    return { ok: false, error: ERREURS.entreeInvalide };
  }
  const { error } = await supabase.rpc("cancel_return_preview", { p_preview_id: valide.data.preview_id });
  return error ? { ok: false, error: erreurDeBase(error) } : { ok: true, data: null };
}

// Story 6.2 : jeton de confirmation, demandé uniquement par le bouton
// « Confirmer ce retour ». Jamais un outil du modèle (AD-5).
export async function confirmReturnPreview(
  supabase: SupabaseClient,
  entree: unknown,
): Promise<Resultat<{ confirmation_token: string; expires_at: string }>> {
  const valide = EntreeConfirmation.safeParse(entree);
  if (!valide.success) {
    return { ok: false, error: ERREURS.entreeInvalide };
  }
  const { data, error } = await supabase.rpc("confirm_return_preview", { p_preview_id: valide.data.preview_id });
  if (error || !data) {
    return { ok: false, error: erreurDeBase(error) };
  }
  return { ok: true, data: data as { confirmation_token: string; expires_at: string } };
}

// Story 6.6 : refus écrit reconnu par le serveur. Annule l'aperçu encore actif
// du client, s'il y en a un, et renvoie son identifiant (sinon null).
export async function cancelActiveReturnPreview(supabase: SupabaseClient): Promise<Resultat<string | null>> {
  const { data, error } = await supabase
    .from("return_previews")
    .select("preview_id")
    .eq("status", "active")
    .eq("eligible", true)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    return { ok: false, error: ERREURS.indisponible };
  }
  if (!data) {
    return { ok: true, data: null };
  }
  const annulation = await cancelReturnPreview(supabase, { preview_id: data.preview_id });
  return annulation.ok ? { ok: true, data: data.preview_id as string } : annulation;
}

// Story 6.7 : issue d'une opération (retour ou ticket) après une réponse
// perdue (AD-4). Lue avec la RLS : l'opération d'un tiers ou inconnue donne
// la même 404. Le résultat est celui enregistré par la base, tel quel.
export async function getOperation(
  supabase: SupabaseClient,
  cle: unknown,
): Promise<Resultat<RetourCree | TicketCree>> {
  const valide = CleIdempotence.safeParse(cle);
  if (!valide.success) {
    return { ok: false, error: ERREURS.operationIntrouvable };
  }
  const { data, error } = await supabase
    .from("operations")
    .select("status, result")
    .eq("idempotency_key", valide.data)
    .maybeSingle();
  if (error) {
    return { ok: false, error: ERREURS.indisponible };
  }
  if (!data || data.status !== "succeeded" || !data.result) {
    return { ok: false, error: ERREURS.operationIntrouvable };
  }
  return { ok: true, data: data.result as RetourCree | TicketCree };
}

// Cartes d'une conversation rouverte : relues EN BASE à partir des
// identifiants d'aperçu (jamais à partir du contenu des messages, AD-15).
export type CarteRelue = {
  apercu: ApercuRetour;
  etat: { type: "pret" } | { type: "perime"; motif: string } | { type: "cree"; retour: RetourCree };
};

export async function getReturnPreviewCards(
  supabase: SupabaseClient,
  ids: string[],
): Promise<Map<string, CarteRelue>> {
  const cartes = new Map<string, CarteRelue>();
  const valides = ids.filter((id) => IdApercu.safeParse(id).success);
  if (!valides.length) return cartes;

  const [apercus, retours, horloge, source] = await Promise.all([
    supabase
      .from("return_previews")
      .select("preview_id, eligible, reasons, summary, status, expires_at")
      .in("preview_id", valides),
    supabase
      .from("returns")
      .select("return_id, status, order_id, item_id, quantity, preview_id")
      .in("preview_id", valides),
    supabase.rpc("app_now"),
    sourcePolitique(supabase),
  ]);
  if (apercus.error) return cartes;

  const maintenant = horloge.error || !horloge.data ? Date.now() : new Date(horloge.data as string).getTime();
  for (const a of apercus.data ?? []) {
    if (!a.eligible) continue;
    const apercu: ApercuRetour = {
      preview_id: a.preview_id,
      eligible: a.eligible,
      reasons: a.reasons ?? [],
      expires_at: a.expires_at,
      summary: a.summary,
      source,
    };
    const retour = (retours.data ?? []).find((r) => r.preview_id === a.preview_id);
    let etat: CarteRelue["etat"];
    if (retour) {
      etat = {
        type: "cree",
        retour: {
          return_id: retour.return_id,
          status: "submitted",
          order_id: retour.order_id,
          item_id: retour.item_id,
          quantity: retour.quantity,
        },
      };
    } else if (a.status === "active" && new Date(a.expires_at).getTime() > maintenant) {
      etat = { type: "pret" };
    } else if (a.status === "active" || a.status === "expired") {
      etat = { type: "perime", motif: "Ce récapitulatif a expiré. Demandez un nouveau récapitulatif." };
    } else {
      etat = { type: "perime", motif: "Ce récapitulatif n'est plus valable." };
    }
    cartes.set(a.preview_id, { apercu, etat });
  }
  return cartes;
}

// Story 6.2 : création d'un seul retour, idempotente (AD-4). Jamais un outil du modèle.
export async function createReturn(
  supabase: SupabaseClient,
  entree: unknown,
  cleIdempotence: unknown,
): Promise<Resultat<RetourCree>> {
  const valide = EntreeCreationRetour.safeParse(entree);
  const cle = CleIdempotence.safeParse(cleIdempotence);
  if (!valide.success || !cle.success) {
    return { ok: false, error: ERREURS.entreeInvalide };
  }
  const { data, error } = await supabase.rpc("create_return", {
    p_preview_id: valide.data.preview_id,
    p_confirmation_token: valide.data.confirmation_token,
    p_idempotency_key: cle.data,
  });
  if (error || !data) {
    return { ok: false, error: erreurDeBase(error) };
  }
  return { ok: true, data: data as RetourCree };
}

// Story 6.3 : retours du client connecté, le plus récent en tête. La RLS
// (returns_select_own, order_items_select_own) ne renvoie que les siens.
// Un récapitulatif non confirmé n'est pas un retour : il n'apparaît pas ici.
export async function listReturns(supabase: SupabaseClient): Promise<Resultat<ResumeRetour[]>> {
  const { data: retours, error } = await supabase
    .from("returns")
    .select("return_id, order_id, item_id, quantity, status, created_at")
    .order("created_at", { ascending: false })
    .order("return_id", { ascending: false });
  if (error) {
    return { ok: false, error: ERREURS.indisponible };
  }
  if (!retours?.length) {
    return { ok: true, data: [] };
  }

  // Nom de l'article : ligne de commande, puis catalogue.
  const idsArticles = [...new Set(retours.map((r) => r.item_id as string))];
  const { data: articles, error: erreurArticles } = await supabase
    .from("order_items")
    .select("item_id, product_id")
    .in("item_id", idsArticles);
  if (erreurArticles) {
    return { ok: false, error: ERREURS.indisponible };
  }
  const idsProduits = [...new Set((articles ?? []).map((a) => a.product_id as string))];
  const { data: produits, error: erreurProduits } = idsProduits.length
    ? await supabase.from("products").select("product_id, name").in("product_id", idsProduits)
    : { data: [], error: null };
  if (erreurProduits) {
    return { ok: false, error: ERREURS.indisponible };
  }

  const nom = (itemId: string) => {
    const produit = (articles ?? []).find((a) => a.item_id === itemId)?.product_id;
    return (produits ?? []).find((p) => p.product_id === produit)?.name ?? itemId;
  };
  return {
    ok: true,
    data: retours.map((r) => ({ ...r, product_name: nom(r.item_id) }) as ResumeRetour),
  };
}
