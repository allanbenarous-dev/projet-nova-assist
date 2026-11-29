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

Verify: Lint et build passent ; les parcours des stories 1 à 7 se rejouent à l'identique en production.

1. **Portée fixée au départ** (Done when de l'epic)
   **Étant donné** les plans et revues des stories de l'epic
   **Quand** la story démarre
   **Alors** la liste de nettoyage est écrite dans son plan, tirée uniquement de ce qui a été reporté

2. **Aucune régression** (Done when de l'epic)
   **Étant donné** le nettoyage terminé
   **Quand** on rejoue les vérifications des stories 1 à {last} en production
   **Alors** chacune donne le même résultat qu'avant
   **Et** lint et build passent sans avertissement nouveau

3. **Aucune fonction nouvelle** (Done when de l'epic)
   **Étant donné** un besoin découvert pendant le nettoyage
   **Quand** il dépasse le nettoyage
   **Alors** il devient une nouvelle story dans le tickets.toml de l'epic, pas une modification de celle-ci

## Boundaries

- Must not change: aucun texte, état ou parcours visible par le client.

## References

- parent — docs/initiative-nova-assist/tickets/epic-conversation-agent/epic-conversation-agent.md, section Requirements

## Notes

- Exception à la règle « En tant que client » décidée le 2026-11-29 (epic-conversation-agent).
