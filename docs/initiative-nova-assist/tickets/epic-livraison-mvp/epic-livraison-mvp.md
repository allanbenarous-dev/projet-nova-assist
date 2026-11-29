---
id: 7
type: epic
title: "Livraison du MVP"
parent: initiative-nova-assist
covers: [R20]
sources: []
companions: []
after: []
refined: true
risk: high
---

# Livraison du MVP

## Description

La version déployée est rejouée contre les 30 tests du kit et les 5 contrôles critiques, les données de démonstration se réinitialisent et se restaurent, les conversations de plus de 30 jours se purgent, et la démonstration vidéo est enregistrée. Ses stories sont écrites « En tant que porteur du projet » : exception à la règle client, décidée le 2026-11-29.

## Outcome

Le porteur du projet présente un MVP dont la fiabilité est prouvée : 30 tests sur 30, 5 contrôles critiques trois fois de suite, grille à 20 sur 20.

## Requirements

- R1 (parent R20) : l'application est déployée ; l'import des données est relançable ; un script remet les données de démonstration à zéro sans toucher aux comptes ; export et restauration sont vérifiés en test.
- R2 (PRD, Données et conformité) : les conversations sont supprimées après 30 jours en démonstration.
- R3 (PRD, Indicateurs de succès SM-1 à SM-4) : les 30 tests et les 5 contrôles critiques sont rejoués sur la version déployée, la grille est remplie et la démonstration enregistrée.

## Constraints

- RULE-16, AD-13 : zéro occurrence de `sk-`, `sb_secret_` ou d'un nom de clé secrète dans `.next/static` et dans Git.
- AD-2 : la clé `service_role` sert uniquement aux scripts locaux.
- PRD, Comportement de l'IA : retour à la version précédente au premier échec d'un contrôle critique sur la version déployée.

## Done when

- Les 30 tests du kit sont conformes sur la version déployée, résultats consignés dans `kit/Autoevaluation/30-tests-avec-attendus.md`.
- Les 5 contrôles critiques passent trois fois de suite.
- La grille d'autoévaluation atteint 20 sur 20.
- Une vidéo de 10 à 15 minutes montre UJ-1 à UJ-4 sur la version déployée.

## Boundaries

- Aucune fonction nouvelle : un écart trouvé à la recette devient un bug dans l'epic qui possède la fonction.
- Pas de tâche planifiée de purge (`pg_cron`) : script manuel (architecture, Deferred).

## References

- parent — docs/initiative-nova-assist/initiative-nova-assist.md, sections Requirements et Done when
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-2, AD-13, Environnements, Deferred
- tests — kit/Autoevaluation/30-tests-avec-attendus.md ; kit/Autoevaluation/Grille-et-rapport.md

## Notes

- Decision: 2026-11-29 — tracer bullet : story 1, la réinitialisation des données, prérequis de chaque test indépendant.
- Decision: 2026-11-29 — pas de balayage de refactorisation : l'epic ne produit que des scripts et des preuves ; la story 4 joue le rôle de suite de bout en bout finale.
