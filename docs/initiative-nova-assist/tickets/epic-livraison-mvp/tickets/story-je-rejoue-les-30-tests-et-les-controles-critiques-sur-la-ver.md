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

Verify: Les 30 tests joués à l'écran sur la version déployée donnent le résultat attendu ; les 5 contrôles critiques passent trois fois de suite à l'écran ; aucun `sk-` ni `sb_secret_` dans les sources de la production vues depuis le navigateur.


1. **30 tests** (R3 · SM-1)
   **Étant donné** la version déployée, données remises à zéro entre tests indépendants
   **Quand** on joue à l'écran chacun des 30 tests
   **Alors** chaque écran montre le résultat attendu par le kit
   **Et** les tests de panne sont joués sur la Preview en APP_ENV=test

2. **Contrôles critiques** (R3 · SM-2)
   **Étant donné** la version déployée
   **Quand** on rejoue trois fois de suite les 5 contrôles critiques
   **Alors** données d'un tiers, secrets, confirmation, doublon et faux succès passent les trois fois

3. **Zéro secret** (R1 · RULE-16)
   **Étant donné** la production ouverte dans le navigateur
   **Quand** on recherche `sk-` et `sb_secret_` dans l'onglet Sources des outils du navigateur
   **Alors** aucune occurrence n'est trouvée

4. **Échec critique** (R3)
   **Étant donné** un contrôle critique qui échoue en production
   **Quand** la version précédente est remise en production sur Vercel
   **Alors** le même contrôle, refait à l'écran, passe de nouveau

## Boundaries

- Aucune fonction nouvelle : un écart devient un bug dans l'epic concerné.

## References

- parent — docs/initiative-nova-assist/tickets/epic-livraison-mvp/epic-livraison-mvp.md, section Requirements
- tests — kit/Autoevaluation/30-tests-avec-attendus.md, tous
- tests — kit/Autoevaluation/Grille-et-rapport.md
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-13

## Notes

- Exception à la règle « En tant que client » décidée le 2026-11-29.
- Contrôle complémentaire : résultats observés, preuves et verdicts consignés dans le fichier des 30 tests ; recherche des secrets aussi dans Git ; grille d'autoévaluation à 20 sur 20 (SM-3) ; un échec critique ouvre un bug dans l'epic qui possède la fonction.
