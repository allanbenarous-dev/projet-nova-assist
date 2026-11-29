---
id: 5
type: story
title: "L'assistant s'arrête proprement quand il atteint sa limite"
parent: epic-conversation-agent
covers: [R3]
after: [2, 4]
refined: true
hitl: false
risk: medium
---

# L'assistant s'arrête proprement quand il atteint sa limite

## Description

En tant que client, je veux que l'assistant s'arrête et me le dise quand il tourne en rond afin de ne pas attendre indéfiniment. Elle borne l'agent à 8 tours et 12 appels d'outils par message (H4).

## Requirements

Verify: Sur Preview, budget abaissé, une demande provoquant des recherches répétées affiche en moins d'une minute l'alerte « J'ai atteint ma limite pour cette demande. » et l'indicateur s'arrête.


1. **Arrêt propre** (R3 · TEST-28)
   **Étant donné** une Preview en APP_ENV=test, budget abaissé à 2 appels d'outils
   **Quand** Léa écrit « Donne-moi le détail de chacune de mes commandes »
   **Alors** en moins d'une minute, une alerte ambre affiche « J'ai atteint ma limite pour cette demande. »
   **Et** l'indicateur s'arrête et la zone de saisie est réactivée

2. **Relais proposé** (R3)
   **Étant donné** la limite atteinte
   **Quand** l'agent conclut
   **Alors** son texte propose de transmettre la demande à un conseiller

3. **Rien d'inventé** (R3)
   **Étant donné** la limite atteinte
   **Quand** on lit la réponse
   **Alors** elle dit que la demande n'a pas pu être menée au bout
   **Et** elle ne présente aucune liste de commandes comme complète

4. **Budget normal** (R3)
   **Étant donné** le budget par défaut (8 tours, 12 appels)
   **Quand** Léa demande où en est CMD-0001
   **Alors** elle obtient la réponse sans alerte de limite

5. **Attente longue** (R3)
   **Étant donné** une réponse qui tarde
   **Quand** 20 secondes passent
   **Alors** l'indicateur affiche « Cela prend plus de temps que prévu… »

## Boundaries

- Le bouton « Transmettre à un conseiller » de cette alerte arrive en 4.6.

## References

- parent — docs/initiative-nova-assist/tickets/epic-conversation-agent/epic-conversation-agent.md, section Requirements
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-7, AD-8
- design — docs/ux-nova-assist/EXPERIENCE.md, écran 2 (erreur : limite atteinte), Indicateur de réflexion
- tests — kit/Autoevaluation/30-tests-avec-attendus.md, TEST-28

## Notes

- Decision: 2026-11-29 — le budget abaissé se règle par une variable serveur lue seulement si APP_ENV=test ; son nom est laissé au développeur.
