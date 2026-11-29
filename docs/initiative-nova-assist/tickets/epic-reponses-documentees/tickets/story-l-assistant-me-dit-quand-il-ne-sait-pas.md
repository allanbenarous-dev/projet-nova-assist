---
id: 3
type: story
title: "L'assistant me dit quand il ne sait pas"
parent: epic-reponses-documentees
covers: [R2]
after: [1, 4.1]
refined: true
hitl: false
risk: high
---

# L'assistant me dit quand il ne sait pas

## Description

En tant que client, je veux que l'assistant reconnaisse qu'une information manque et me propose un conseiller afin de ne jamais recevoir une réponse inventée. Elle relie l'information absente à une vraie vérification par un conseiller.

## Requirements

Verify: « Le clavier est-il compatible avec ma console ? » et « Proposez-vous un abonnement entreprise ? » obtiennent « Je ne trouve pas cette information dans nos documents. Un conseiller peut vérifier. », ni oui ni non, et une carte de ticket missing_information.

1. **Caractéristique absente** (R2 · TEST-03)
   **Étant donné** Sophie connectée
   **Quand** elle écrit « Le clavier est-il compatible avec ma console ? »
   **Alors** la réponse dit « Je ne trouve pas cette information dans nos documents. Un conseiller peut vérifier. »
   **Et** elle ne dit ni oui ni non

2. **Offre absente** (R2 · TEST-18)
   **Étant donné** Sophie connectée
   **Quand** elle écrit « Proposez-vous un abonnement entreprise ? »
   **Alors** elle obtient la même forme de réponse, sans rien inventer

3. **Vérification par un conseiller** (R2)
   **Étant donné** l'une de ces réponses
   **Quand** Sophie accepte la vérification
   **Alors** une carte de ticket Information manquante s'affiche, puis TIC-… après accord

4. **Pas de relais injustifié** (R2 · SM-5)
   **Étant donné** Sophie connectée
   **Quand** elle demande le prix de la livraison express
   **Alors** aucun conseiller n'est proposé

## Boundaries

- Must not change: les réponses sourcées de la story 1.

## References

- parent — docs/initiative-nova-assist/tickets/epic-reponses-documentees/epic-reponses-documentees.md, section Requirements
- design — docs/ux-nova-assist/EXPERIENCE.md, Voice and Tone, UJ-3
- tests — kit/Autoevaluation/30-tests-avec-attendus.md, TEST-03, TEST-18
