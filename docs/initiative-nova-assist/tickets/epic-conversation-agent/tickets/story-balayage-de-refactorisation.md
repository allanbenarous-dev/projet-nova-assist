---
id: 8
type: story
title: "Balayage de refactorisation"
parent: epic-conversation-agent
after: [1, 2, 3, 4, 5, 6, 7]
refined: true
hitl: false
risk: low
---

# Balayage de refactorisation

## Description

En tant que porteur du projet, je veux nettoyer le code laissé de côté par les stories de l'epic afin que les epics suivants partent d'une base saine (exception à la règle client). Elle ne règle que le nettoyage reporté par les autres stories de l'epic ; un besoin nouveau devient une nouvelle story.

## Requirements

Verify: Rejoués en production, les parcours des stories 1 à 7 donnent les mêmes écrans qu'avant le nettoyage.


1. **Aucune régression** (Done when de l'epic)
   **Étant donné** le nettoyage terminé et déployé
   **Quand** on rejoue en production la ligne Verify des stories 1 à 7
   **Alors** chacune donne le même affichage qu'avant

2. **Écrans inchangés** (Done when de l'epic)
   **Étant donné** des captures des parcours de l'epic prises avant le nettoyage
   **Quand** on refait ces parcours
   **Alors** textes, états et boutons sont identiques

## Boundaries

- Must not change: aucun texte, état ou parcours visible par le client.

## References

- parent — docs/initiative-nova-assist/tickets/epic-conversation-agent/epic-conversation-agent.md, section Requirements

## Notes

- Exception à la règle « En tant que client » décidée le 2026-11-29 (epic-conversation-agent).
- Contrôle complémentaire : la liste de nettoyage est écrite dans le plan au démarrage ; lint et build passent ; un besoin nouveau devient une nouvelle story.
