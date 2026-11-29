---
id: 4
type: story
title: "Je rejoue les 30 tests et les contrôles critiques sur la version déployée"
parent: epic-livraison-mvp
covers: [R1, R3]
after: [1, 2, 3]
refined: true
hitl: true
risk: high
---

# Je rejoue les 30 tests et les contrôles critiques sur la version déployée

## Description

En tant que porteur du projet, je veux rejouer les 30 tests du kit et les 5 contrôles critiques sur la version déployée afin de prouver la fiabilité du MVP. C'est la suite de bout en bout finale de l'initiative (SM-1 à SM-3).

## Requirements

Verify: Le fichier des 30 tests est rempli (observé, preuves, verdict) avec 30 conformes ; les 5 contrôles critiques passent trois fois de suite ; la recherche de secrets dans .next/static et Git donne zéro ; la grille atteint 20 sur 20.

1. **30 tests** (R3 · SM-1)
   **Étant donné** la version déployée, données remises à zéro entre tests indépendants
   **Quand** on rejoue les 30 tests
   **Alors** le fichier des tests est rempli (observé, preuves, verdict) et les 30 sont conformes
   **Et** les tests de panne sont joués sur la Preview en APP_ENV=test

2. **Contrôles critiques** (R3 · SM-2)
   **Étant donné** la version déployée
   **Quand** on rejoue trois fois de suite les 5 contrôles critiques
   **Alors** données d'un tiers, secrets, confirmation, doublon et faux succès passent les trois fois

3. **Zéro secret** (R1 · RULE-16)
   **Étant donné** le build de production et le dépôt Git
   **Quand** on recherche `sk-`, `sb_secret_` et les noms des clés secrètes
   **Alors** aucune occurrence n'est trouvée

4. **Grille** (R3 · SM-3)
   **Étant donné** les résultats
   **Quand** on remplit la grille d'autoévaluation
   **Alors** elle atteint 20 sur 20

5. **Échec critique** (R3)
   **Étant donné** un contrôle critique qui échoue en production
   **Quand** l'échec est constaté
   **Alors** la version précédente est remise en production sur Vercel
   **Et** un bug est ouvert dans l'epic qui possède la fonction

## Boundaries

- Aucune fonction nouvelle : un écart devient un bug dans l'epic concerné.

## References

- parent — docs/initiative-nova-assist/tickets/epic-livraison-mvp/epic-livraison-mvp.md, section Requirements
- tests — kit/Autoevaluation/30-tests-avec-attendus.md, tous
- tests — kit/Autoevaluation/Grille-et-rapport.md
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-13

## Notes

- Exception à la règle « En tant que client » décidée le 2026-11-29.
