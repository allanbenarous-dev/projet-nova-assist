---
id: 2
type: story
title: "Je consulte le détail d'une de mes commandes"
parent: epic-mes-commandes
covers: [R2]
after: [1]
refined: true
hitl: false
risk: medium
---

# Je consulte le détail d'une de mes commandes

## Description

En tant que client, je veux ouvrir une commande pour voir son statut, ses dates, ses articles et les frais facturés. Elle crée la fonction de domaine getOrder et l'écran 4a.

## Requirements

Verify: Léa clique CMD-0001 et voit « Livrée », la date de livraison, l'article avec quantité et prix ; connecté comme CLI-010, le détail de CMD-0020 affiche 4,90 € de frais.


1. **Détail d'une commande** (R2 · TEST-04)
   **Étant donné** Léa dans Mes commandes
   **Quand** elle clique CMD-0001
   **Alors** elle arrive sur /mon-espace/commandes/CMD-0001 avec le badge « Livrée », commandée le 01/09/2026, livrée le 15/10/2026
   **Et** l'article Clavier compact apparaît avec quantité 1 et prix 15,50 €

2. **Commande non livrée** (R2)
   **Étant donné** Hugo (CLI-007) connecté
   **Quand** il ouvre CMD-0007
   **Alors** il voit le badge « Expédiée » et « Non livrée » à la place de la date de livraison

3. **Frais facturés** (R2 · RULE-11)
   **Étant donné** CLI-010 connecté
   **Quand** il ouvre CMD-0020
   **Alors** les frais de livraison affichés sont 4,90 €, la valeur facturée, quel que soit le barème actuel

4. **Chargement et panne** (R2)
   **Étant donné** le détail de CMD-0001, puis une Preview avec la panne orders_503
   **Quand** Léa l'ouvre
   **Alors** un squelette d'en-tête et de 2 lignes précède le détail
   **Et** pendant la panne : « Impossible d'afficher cette commande pour le moment. » et « Réessayer »

## Boundaries

- Must not change: la liste de la story 1.

## References

- parent — docs/initiative-nova-assist/tickets/epic-mes-commandes/epic-mes-commandes.md, section Requirements
- design — docs/ux-nova-assist/EXPERIENCE.md, écran 4a Détail d'une commande
- design — docs/ux-nova-assist/DESIGN.md, `status-badge`, Typography (références en chasse fixe)
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-2, AD-6, Consistency Conventions (dates, montants)
