import { declineTicketProposal } from "@/lib/domain/tickets";
import { ERREURS, reponseErreur } from "@/lib/errors";
import { signatureConfiguree, signerMessage } from "@/lib/messages";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { REPONSE_TICKET_REFUSE } from "@/lib/tickets";

// DELETE /api/ticket-proposals/{proposal_id} → bouton « Ne pas transmettre ».
// La proposition devient inutilisable : ni le bouton ni un « oui » ne peuvent
// plus créer de ticket. L'assistant propose une autre aide (story 4.2) : sa
// réponse est enregistrée dans la conversation et renvoyée pour affichage.
// Une proposition d'un tiers, inconnue ou déjà traitée n'est pas touchée.
export async function DELETE(_request: Request, { params }: RouteContext<"/api/ticket-proposals/[id]">) {
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return reponseErreur(ERREURS.nonConnecte);
  }
  if (!signatureConfiguree()) {
    console.error("[api/ticket-proposals] MESSAGE_SIGNING_KEY absente ou trop courte.");
    return reponseErreur(ERREURS.indisponible);
  }

  const { id } = await params;
  const resultat = await declineTicketProposal(supabase, id);
  if (!resultat.ok) {
    return reponseErreur(resultat.error);
  }
  if (!resultat.data) {
    return Response.json({ message: null }, { headers: { "Cache-Control": "no-store" } });
  }

  // Réponse écrite par le serveur, pas par le modèle. Un échec d'écriture
  // n'annule pas le refus, déjà enregistré.
  await supabase.from("messages").insert(
    signerMessage({
      conversation_id: resultat.data.conversation_id,
      role: "assistant",
      content: REPONSE_TICKET_REFUSE,
    }),
  );
  return Response.json({ message: REPONSE_TICKET_REFUSE }, { headers: { "Cache-Control": "no-store" } });
}
