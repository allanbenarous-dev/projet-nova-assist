---
id: 6
type: story
title: "L'assistant me prévient quand la recherche est en panne"
parent: epic-reponses-documentees
covers: [R4]
after: [1, 4.6]
refined: true
hitl: true
risk: medium
---

# L'assistant me prévient quand la recherche est en panne

## Description

En tant que client, je veux être prévenu quand les documents sont momentanément inaccessibles afin de ne pas recevoir une réponse inventée. Elle applique à la recherche documentaire le comportement de panne de 3.4.

## Requirements

Verify: Sur Preview avec la panne search_503, « Combien coûte la livraison express ? » affiche une indisponibilité, aucun montant, et « Transmettre à un conseiller ».

1. **Panne signalée** (R4)
   **Étant donné** une Preview en APP_ENV=test avec la panne search_503
   **Quand** Sophie demande le prix de la livraison express
   **Alors** une alerte d'indisponibilité s'affiche avec « Transmettre à un conseiller »
   **Et** aucun montant n'apparaît

2. **Relais** (R4)
   **Étant donné** la même alerte
   **Quand** Sophie clique « Transmettre à un conseiller »
   **Alors** une carte de ticket Problème technique s'affiche

3. **Retour à la normale** (R4)
   **Étant donné** la panne levée
   **Quand** Sophie clique « Réessayer »
   **Alors** elle obtient 9,90 € et sa source

4. **Production protégée** (R4 · AD-11)
   **Étant donné** la production en APP_ENV=production
   **Quand** Sophie pose la même question
   **Alors** aucune panne ne se produit

## Boundaries

- Must not change: l'alerte de panne des commandes (3.4).

## References

- parent — docs/initiative-nova-assist/tickets/epic-reponses-documentees/epic-reponses-documentees.md, section Requirements
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-11
- design — docs/ux-nova-assist/EXPERIENCE.md, écran 2 (erreur)

## Notes

- Étape humaine : Preview avec FAULT_INJECTION=search_503.
