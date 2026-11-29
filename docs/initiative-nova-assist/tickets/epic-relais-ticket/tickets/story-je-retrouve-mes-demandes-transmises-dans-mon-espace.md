---
id: 3
type: story
title: "Je retrouve mes demandes transmises dans Mon espace"
parent: epic-relais-ticket
covers: [R1]
after: [1]
refined: true
hitl: false
risk: medium
---

# Je retrouve mes demandes transmises dans Mon espace

## Description

En tant que client, je veux voir mes tickets dans Mon espace afin de vérifier que ma demande a bien été transmise. Elle ajoute l'onglet Mes tickets à Mon espace.

## Requirements

Verify: Après une transmission, Mon espace › Mes tickets montre le ticket en tête, « Ouvert », mis en évidence ; sans ticket, « Aucune demande transmise à un conseiller. »


1. **Ticket en tête** (R1)
   **Étant donné** un ticket qui vient d'être créé
   **Quand** Léa ouvre Mon espace › Mes tickets
   **Alors** le ticket apparaît en tête avec référence, catégorie, date et badge « Ouvert »
   **Et** il est mis en évidence pendant 3 secondes

2. **Depuis le bandeau** (R1)
   **Étant donné** le bandeau « Demande transmise »
   **Quand** Léa clique « Voir dans Mon espace »
   **Alors** elle arrive sur l'onglet Mes tickets (`?onglet=tickets`)

3. **Vide** (R1)
   **Étant donné** un client sans ticket
   **Quand** il ouvre l'onglet
   **Alors** il voit « Aucune demande transmise à un conseiller. »

4. **Échec de chargement** (R1)
   **Étant donné** Mes tickets affiché, puis le réseau coupé (mode hors ligne des outils du navigateur)
   **Quand** Léa clique « Actualiser »
   **Alors** « Impossible de charger vos tickets pour le moment. » et « Réessayer » s'affichent
   **Et** l'ancienne liste n'est pas présentée comme à jour

5. **Isolation** (R1 · FR-2)
   **Étant donné** un ticket créé par Léa
   **Quand** Karim (CLI-003) ouvre Mes tickets
   **Alors** le ticket de Léa n'apparaît pas

## Boundaries

- Must not change: l'onglet Mes commandes (2.1).

## References

- parent — docs/initiative-nova-assist/tickets/epic-relais-ticket/epic-relais-ticket.md, section Requirements
- design — docs/ux-nova-assist/EXPERIENCE.md, écran 4 Mon espace, Lignes de liste
- design — docs/ux-nova-assist/DESIGN.md, `status-badge`
