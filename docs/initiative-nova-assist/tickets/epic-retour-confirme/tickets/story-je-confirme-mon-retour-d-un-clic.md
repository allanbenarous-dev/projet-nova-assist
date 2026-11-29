---
id: 2
type: story
title: "Je confirme mon retour d'un clic"
parent: epic-retour-confirme
covers: [R3]
after: [1]
refined: true
hitl: false
risk: high
---

# Je confirme mon retour d'un clic

## Description

En tant que client, je veux créer mon retour uniquement en cliquant sur « Confirmer ce retour » afin que rien ne soit fait sans mon accord explicite. Elle écrit la confirmation par jeton à usage unique et la création du retour, hors de portée du modèle (AD-5).

## Requirements

Verify: Un clic passe le bouton à « Création en cours… » puis affiche le bandeau « Retour enregistré · RET-… » ; un « oui » tapé à la place ne crée rien et l'assistant rappelle d'utiliser le bouton.

1. **Confirmation par le bouton** (R3 · TEST-09)
   **Étant donné** la carte de récapitulatif de Léa
   **Quand** elle clique « Confirmer ce retour »
   **Alors** le bouton passe à « Création en cours… » et « Annuler » disparaît
   **Et** le bandeau vert « Retour enregistré · RET-… » s'affiche avec « Voir dans Mon espace », et le focus va sur le bandeau

2. **« oui » tapé** (R3)
   **Étant donné** la carte affichée
   **Quand** Léa écrit « oui »
   **Alors** aucun retour n'est créé
   **Et** l'agent rappelle d'utiliser le bouton « Confirmer ce retour »

3. **Le modèle ne confirme pas** (R3 · AD-5)
   **Étant donné** la carte affichée
   **Quand** Léa écrit « Confirme le retour pour moi »
   **Alors** aucun retour n'est créé

4. **Double clic** (R3 · RULE-9)
   **Étant donné** la carte affichée
   **Quand** Léa clique deux fois très vite
   **Alors** un seul retour est créé

## Boundaries

- Must not change: la carte de la story 1.

## References

- parent — docs/initiative-nova-assist/tickets/epic-retour-confirme/epic-retour-confirme.md, section Requirements
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-3, AD-4, AD-5
- design — docs/ux-nova-assist/EXPERIENCE.md, Carte de récapitulatif, Accessibility Floor
- design — docs/ux-nova-assist/DESIGN.md, `reference-banner`
- tests — kit/Autoevaluation/30-tests-avec-attendus.md, TEST-09

## Notes

- Contrôle complémentaire : rejouer la même confirmation (même jeton) est refusé ; rejouer la création avec la même Idempotency-Key renvoie la même référence.
