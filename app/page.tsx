import { redirect } from "next/navigation";

// L'accueil n'a pas de contenu propre : il mène à la conversation, comme une
// connexion réussie. Sans session, le proxy renvoie ensuite vers /connexion.
export default function Accueil() {
  redirect("/conversation");
}
