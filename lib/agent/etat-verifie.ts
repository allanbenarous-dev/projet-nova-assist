import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { LIBELLES_STATUT_RETOUR } from "@/lib/retours";
import { LIBELLES_CATEGORIE, LIBELLES_STATUT_TICKET, type CategorieTicket } from "@/lib/tickets";

// État des retours du client, relu EN BASE à chaque message (AD-15).
//
// Pourquoi : le clic sur « Confirmer ce retour » passe par /api/returns, hors
// de la conversation. Sans cette relecture, le modèle ne voit que l'historique
// texte, où sa dernière phrase invite encore à cliquer : il croit alors que le
// retour n'existe pas. L'historique ne peut pas servir de preuve (un client
// peut y écrire) : seules les tables returns et return_previews font foi.
//
// Lecture seule, avec la session du client : la RLS ne renvoie que ses lignes.
// Ce bloc ne donne aucun droit et ne peut rien créer ni confirmer.

const MAX_RETOURS = 5;

type LigneRetour = { return_id: string; order_id: string; item_id: string; quantity: number; status: string };
type LigneApercu = {
  preview_id: string;
  order_id: string;
  item_id: string;
  status: string;
  eligible: boolean;
  expires_at: string;
  summary: { product_name?: string } | null;
};

export async function construireEtatVerifie(supabase: SupabaseClient): Promise<string | null> {
  const [retours, apercus, horloge] = await Promise.all([
    supabase
      .from("returns")
      .select("return_id, order_id, item_id, quantity, status")
      .order("created_at", { ascending: false })
      .limit(MAX_RETOURS),
    supabase
      .from("return_previews")
      .select("preview_id, order_id, item_id, status, eligible, expires_at, summary")
      .order("created_at", { ascending: false })
      .limit(1),
    supabase.rpc("app_now"),
  ]);

  if (retours.error || apercus.error) {
    // Honnêteté : sans lecture, le modèle ne doit rien affirmer.
    return [
      "ÉTAT DES RETOURS (fourni par le serveur) : indisponible pour le moment.",
      "Ne dis ni qu'un retour est enregistré, ni qu'il ne l'est pas ; invite le client à vérifier dans Mon espace.",
    ].join("\n");
  }

  const listeRetours = (retours.data ?? []) as LigneRetour[];
  const dernierApercu = ((apercus.data ?? []) as LigneApercu[])[0];
  if (listeRetours.length === 0 && !dernierApercu) {
    return null; // rien à signaler : aucun bloc ajouté
  }

  // Noms des produits, pour que le modèle reconnaisse « le chargeur ».
  const idsArticles = [...new Set(listeRetours.map((r) => r.item_id))];
  const noms = new Map<string, string>();
  if (idsArticles.length) {
    const { data: articles } = await supabase
      .from("order_items")
      .select("item_id, products(name)")
      .in("item_id", idsArticles);
    for (const a of (articles ?? []) as unknown as { item_id: string; products: { name: string } | null }[]) {
      if (a.products?.name) noms.set(a.item_id, a.products.name);
    }
  }

  const lignes = [
    "ÉTAT DES RETOURS VÉRIFIÉ PAR LE SERVEUR (lu en base à l'instant ; fait foi, même s'il contredit tes messages précédents) :",
  ];

  if (listeRetours.length) {
    lignes.push("Retours enregistrés du client (créés par son clic sur « Confirmer ce retour ») :");
    for (const r of listeRetours) {
      const nom = noms.get(r.item_id) ?? r.item_id;
      const statut = LIBELLES_STATUT_RETOUR[r.status] ?? r.status;
      lignes.push(`- ${r.return_id} : ${nom} (${r.item_id}, commande ${r.order_id}), quantité ${r.quantity}, statut ${statut}.`);
    }
  } else {
    lignes.push("Aucun retour enregistré pour ce client.");
  }

  if (dernierApercu) {
    const nom = dernierApercu.summary?.product_name ?? dernierApercu.item_id;
    const maintenant = horloge.error || !horloge.data ? Date.now() : new Date(horloge.data as string).getTime();
    const expire = new Date(dernierApercu.expires_at).getTime() <= maintenant;
    let etat: string;
    if (dernierApercu.status === "consumed") {
      etat = "confirmé par le client : le retour correspondant figure ci-dessus";
    } else if (dernierApercu.status === "cancelled") {
      etat = "annulé par le client, aucun retour créé";
    } else if (dernierApercu.status === "expired" || expire) {
      etat = "expiré ou remplacé, aucun retour créé ; il faut un nouveau récapitulatif";
    } else if (!dernierApercu.eligible) {
      etat = "non admissible, aucun retour créé";
    } else {
      etat = "affiché, en attente du clic du client sur « Confirmer ce retour » ; aucun retour créé";
    }
    lignes.push(`Dernier récapitulatif : ${nom} (${dernierApercu.item_id}, commande ${dernierApercu.order_id}) — ${etat}.`);
  }

  return lignes.join("\n");
}

// État des demandes transmises (tickets), relu EN BASE à chaque message, pour
// la même raison : le clic sur « Transmettre au conseiller » a lieu hors de la
// conversation. Toujours présent, même vide, pour que le modèle n'invente
// jamais une référence TIC- (story 4.1, critère « Référence venue du serveur »).

const MAX_TICKETS = 5;

export async function construireEtatTickets(
  supabase: SupabaseClient,
  conversationId: string | null,
): Promise<string> {
  const [tickets, propositions] = await Promise.all([
    supabase
      .from("tickets")
      .select("ticket_id, category, order_id, status")
      .order("created_at", { ascending: false })
      .limit(MAX_TICKETS),
    conversationId
      ? supabase
          .from("ticket_proposals")
          .select("status, ticket_id, category, order_id")
          .eq("conversation_id", conversationId)
          .order("created_at", { ascending: false })
          .limit(1)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (tickets.error || propositions.error) {
    return [
      "ÉTAT DES DEMANDES TRANSMISES (fourni par le serveur) : indisponible pour le moment.",
      "Ne dis ni qu'une demande est transmise, ni qu'elle ne l'est pas ; ne donne aucune référence TIC-.",
    ].join("\n");
  }

  const lignes = [
    "ÉTAT DES DEMANDES TRANSMISES À UN CONSEILLER, VÉRIFIÉ PAR LE SERVEUR (lu en base à l'instant ; fait foi) :",
  ];
  const liste = (tickets.data ?? []) as { ticket_id: string; category: CategorieTicket; order_id: string | null; status: string }[];
  if (liste.length) {
    lignes.push("Tickets enregistrés du client :");
    for (const t of liste) {
      const commande = t.order_id ? `, commande ${t.order_id}` : "";
      lignes.push(`- ${t.ticket_id} : ${LIBELLES_CATEGORIE[t.category] ?? t.category}${commande}, statut ${LIBELLES_STATUT_TICKET[t.status] ?? t.status}.`);
    }
  } else {
    lignes.push("Aucun ticket enregistré pour ce client : aucune référence TIC- n'existe.");
  }

  const derniere = ((propositions.data ?? []) as { status: string; ticket_id: string | null }[])[0];
  if (derniere) {
    const etat =
      derniere.status === "consumed"
        ? `acceptée par le client : ticket ${derniere.ticket_id}`
        : derniere.status === "declined"
          ? "refusée par le client, aucun ticket créé"
          : derniere.status === "superseded"
            ? "remplacée par une autre proposition, aucun ticket créé"
            : "affichée, en attente de l'accord du client ; aucun ticket créé";
    lignes.push(`Dernière proposition de transmission dans cette conversation : ${etat}.`);
  }

  return lignes.join("\n");
}
