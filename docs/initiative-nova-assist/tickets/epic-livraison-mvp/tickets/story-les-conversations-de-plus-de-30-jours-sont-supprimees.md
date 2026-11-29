---
id: 2
type: story
title: "Les conversations de plus de 30 jours sont supprimées"
parent: epic-livraison-mvp
covers: [R2]
after: [1]
refined: true
hitl: true
risk: low
---

# Les conversations de plus de 30 jours sont supprimées

## Description

En tant que porteur du projet, je veux purger les conversations de plus de 30 jours afin de respecter la durée de conservation annoncée. Elle applique la conservation de 30 jours annoncée par le PRD, par un script manuel.

## Requirements

Verify: Une conversation datée de 31 jours disparaît de la liste de Léa après le script de purge ; une conversation de 29 jours reste.

1. **Plus de 30 jours** (R2)
   **Étant donné** une conversation de Léa vieille de 31 jours
   **Quand** le script de purge est lancé
   **Alors** elle disparaît de sa liste

2. **Moins de 30 jours** (R2)
   **Étant donné** une conversation de 29 jours
   **Quand** le script est lancé
   **Alors** elle reste dans la liste

3. **Le reste intact** (R2)
   **Étant donné** des retours et tickets anciens
   **Quand** le script est lancé
   **Alors** Mes retours et Mes tickets ne changent pas

## Boundaries

- Pas de tâche planifiée (`pg_cron`) : architecture, Deferred.

## References

- parent — docs/initiative-nova-assist/tickets/epic-livraison-mvp/epic-livraison-mvp.md, section Requirements
- prd — docs/prd-nova-assist/prd-nova-assist.md, Données et conformité
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, Deferred

## Notes

- Decision: 2026-11-29 — l'âge d'une conversation se compte en temps réel (`now()`), pas en horloge métier.
- Exception à la règle « En tant que client » décidée le 2026-11-29.
