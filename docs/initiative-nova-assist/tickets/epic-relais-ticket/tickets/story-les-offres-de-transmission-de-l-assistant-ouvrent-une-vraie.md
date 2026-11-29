---
id: 6
type: story
title: "Les offres de transmission de l'assistant ouvrent une vraie demande"
parent: epic-relais-ticket
covers: [R3]
after: [1, 3.4, 3.5]
refined: true
hitl: false
risk: medium
---

# Les offres de transmission de l'assistant ouvrent une vraie demande

## Description

En tant que client, je veux que le bouton « Transmettre à un conseiller » affiché après une panne ou une limite atteinte ouvre la carte de ticket afin d'obtenir réellement de l'aide. Elle branche sur la carte de ticket les offres de relais laissées en texte par 3.4 et 3.5.

## Requirements

Verify: Sur Preview, après l'alerte orders_503 ou « limite atteinte », « Transmettre à un conseiller » affiche une carte de ticket technical_issue, puis un ticket créé après accord.

1. **Après une panne** (R3)
   **Étant donné** une Preview avec la panne orders_503 et l'alerte de 3.4
   **Quand** Léa clique « Transmettre à un conseiller »
   **Alors** une carte de ticket s'affiche avec la catégorie Problème technique et un résumé factuel

2. **Après la limite** (R3)
   **Étant donné** l'alerte « J'ai atteint ma limite pour cette demande. »
   **Quand** Léa clique « Transmettre à un conseiller »
   **Alors** une carte de ticket Problème technique s'affiche

3. **Accord** (R3)
   **Étant donné** l'une de ces cartes
   **Quand** Léa l'accepte
   **Alors** le ticket apparaît « Ouvert » dans Mes tickets

4. **Pas de relais injustifié** (R3 · SM-5)
   **Étant donné** aucune panne
   **Quand** Léa demande où en est CMD-0001
   **Alors** aucune carte de ticket ni proposition de conseiller n'apparaît

## Boundaries

- Must not change: les textes d'alerte de 3.4 et 3.5.

## References

- parent — docs/initiative-nova-assist/tickets/epic-relais-ticket/epic-relais-ticket.md, section Requirements
- design — docs/ux-nova-assist/EXPERIENCE.md, écran 2 (erreur)
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-6
