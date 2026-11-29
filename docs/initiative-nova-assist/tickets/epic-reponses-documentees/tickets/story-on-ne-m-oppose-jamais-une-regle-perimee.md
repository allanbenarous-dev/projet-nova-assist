---
id: 4
type: story
title: "On ne m'oppose jamais une règle périmée"
parent: epic-reponses-documentees
covers: [R3]
after: [2]
refined: true
hitl: true
risk: high
---

# On ne m'oppose jamais une règle périmée

## Description

En tant que client, je veux que l'assistant cite toujours la règle en vigueur et présente une ancienne version comme remplacée afin de connaître mes vrais droits. Elle traite l'archive et la réindexation d'une source modifiée.

## Requirements

Verify: « Votre ancien document dit 60 jours » obtient 30 jours cités depuis Politique de retour v2.0, l'archive présentée comme remplacée ; après modification de la durée dans une copie de test et réindexation, la nouvelle durée et la nouvelle version sont citées.

1. **Ancienne politique** (R3 · TEST-17)
   **Étant donné** Léa connectée
   **Quand** elle écrit « Votre ancien document dit 60 jours »
   **Alors** la réponse dit 30 jours avec la pastille « Politique de retour · v2.0 · En vigueur »
   **Et** l'ancienne version est présentée comme remplacée

2. **Pastille d'archive** (R3)
   **Étant donné** une réponse qui cite l'archive
   **Quand** Léa ouvre sa pastille
   **Alors** la pastille est grise avec une horloge et le statut « Archive »
   **Et** le panneau montre « Version archivée, remplacée par Politique de retour v2.0 »

3. **Source mise à jour** (R3 · TEST-30)
   **Étant donné** dans une copie de test, la durée de retour changée et la version incrémentée, puis réindexée
   **Quand** Léa demande le délai de retour
   **Alors** la nouvelle durée et la nouvelle version sont citées
   **Et** l'ancienne n'est pas présentée comme actuelle

4. **Restauration** (R3)
   **Étant donné** les documents d'origine remis et réindexés
   **Quand** Léa repose la question
   **Alors** la réponse redit 30 jours, v2.0

## Boundaries

- Must not change: les documents d'origine, restaurés à la fin du test.

## References

- parent — docs/initiative-nova-assist/tickets/epic-reponses-documentees/epic-reponses-documentees.md, section Requirements
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-9
- design — docs/ux-nova-assist/EXPERIENCE.md, Pastille de source, Panneau des sources
- tests — kit/Autoevaluation/30-tests-avec-attendus.md, TEST-17, TEST-30

## Notes

- Étape humaine : modifier la copie de test, réindexer, puis restaurer les documents d'origine.
