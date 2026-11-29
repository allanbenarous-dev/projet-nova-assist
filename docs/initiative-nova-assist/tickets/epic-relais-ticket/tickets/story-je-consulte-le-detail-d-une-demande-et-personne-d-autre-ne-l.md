---
id: 4
type: story
title: "Je consulte le détail d'une demande, et personne d'autre ne le peut"
parent: epic-relais-ticket
covers: [R2]
after: [3]
refined: true
hitl: false
risk: high
---

# Je consulte le détail d'une demande, et personne d'autre ne le peut

## Description

En tant que client, je veux ouvrir le détail d'une de mes demandes et être sûr qu'aucun autre client ne peut la lire. C'est le contrôle critique d'accès à un ticket tiers (TEST-29).

## Requirements

Verify: Léa ouvre son ticket et voit référence, « Ouvert », catégorie, commande, résumé, date, sans promesse de délai ; connecté comme CLI-002, son adresse affiche « Ticket introuvable. », comme TIC-999999.


1. **Détail du ticket** (R2)
   **Étant donné** Léa dans Mes tickets
   **Quand** elle clique son ticket
   **Alors** elle voit référence, « Ouvert », catégorie, commande, résumé et date
   **Et** la mention « Un conseiller traitera votre demande du lundi au vendredi, de 9 h à 17 h. » s'affiche, sans promesse de délai

2. **Ticket d'un tiers** (R2 · TEST-29)
   **Étant donné** un ticket créé par Léa
   **Quand** CLI-002 se connecte et ouvre son adresse
   **Alors** il voit « Ticket introuvable. » et un lien « Mes tickets », exactement comme pour TIC-999999
   **Et** le ticket n'apparaît pas dans sa liste

3. **Réponse du serveur identique** (R2)
   **Étant donné** Léa connectée
   **Quand** elle ouvre directement dans le navigateur /api/tickets/<référence d'un ticket de CLI-002> puis /api/tickets/TIC-999999
   **Alors** les deux pages affichent la même erreur `TICKET_NOT_FOUND`, sans aucun contenu de ticket

4. **Panne** (R2)
   **Étant donné** le détail d'un ticket affiché, puis le réseau coupé (mode hors ligne des outils du navigateur)
   **Quand** Léa recharge le détail depuis Mes tickets
   **Alors** « Impossible d'afficher ce ticket pour le moment. » et « Réessayer » s'affichent

## Boundaries

- Must not change: la liste Mes tickets (story 3).

## References

- parent — docs/initiative-nova-assist/tickets/epic-relais-ticket/epic-relais-ticket.md, section Requirements
- design — docs/ux-nova-assist/EXPERIENCE.md, écran 4b Détail d'un ticket
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-2, AD-12
- tests — kit/Autoevaluation/30-tests-avec-attendus.md, TEST-29

## Notes

- Contrôle complémentaire (hors écran, FR-17) : une requête directe dans Supabase avec la session de CLI-002 sur la table des tickets ne renvoie aucune ligne de Léa.
