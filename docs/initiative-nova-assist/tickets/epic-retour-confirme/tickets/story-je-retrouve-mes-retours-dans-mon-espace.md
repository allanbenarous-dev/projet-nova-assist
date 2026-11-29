---
id: 3
type: story
title: "Je retrouve mes retours dans Mon espace"
parent: epic-retour-confirme
covers: [R3]
after: [2, 4.3]
refined: true
hitl: false
risk: medium
---

# Je retrouve mes retours dans Mon espace

## Description

En tant que client, je veux voir mes retours dans Mon espace afin de vérifier que ma demande est bien enregistrée. Elle ajoute l'onglet Mes retours, où les stories suivantes se vérifient.

## Requirements

Verify: Après une confirmation, Mon espace › Mes retours montre le retour en tête, « Soumis », mis en évidence ; un récapitulatif non confirmé n'y ajoute rien ; sans retour, « Vous n'avez aucun retour en cours. »


1. **Retour en tête** (R3)
   **Étant donné** un retour qui vient d'être confirmé
   **Quand** Léa ouvre Mon espace › Mes retours (ou « Voir dans Mon espace »)
   **Alors** le retour apparaît en tête avec référence, article, date et badge « Soumis »
   **Et** il est mis en évidence pendant 3 secondes

2. **Récapitulatif non confirmé** (R1)
   **Étant donné** une carte affichée mais pas confirmée
   **Quand** Léa ouvre Mes retours
   **Alors** la liste n'a pas changé

3. **Vide** (R3)
   **Étant donné** un client sans retour
   **Quand** il ouvre l'onglet
   **Alors** il voit « Vous n'avez aucun retour en cours. Pour en demander un, écrivez à l'assistant. » et un lien vers la Conversation

4. **Isolation et erreur** (R3)
   **Étant donné** un retour de Léa, puis le réseau coupé (mode hors ligne des outils du navigateur)
   **Quand** Karim ouvre Mes retours, puis Léa clique « Actualiser »
   **Alors** le retour de Léa n'apparaît pas chez Karim
   **Et** hors ligne : « Impossible de charger vos retours pour le moment. » et « Réessayer »

## Boundaries

- Must not change: les onglets Mes commandes (2.1) et Mes tickets (4.3).

## References

- parent — docs/initiative-nova-assist/tickets/epic-retour-confirme/epic-retour-confirme.md, section Requirements
- design — docs/ux-nova-assist/EXPERIENCE.md, écran 4 Mon espace
- design — docs/ux-nova-assist/DESIGN.md, `status-badge`
