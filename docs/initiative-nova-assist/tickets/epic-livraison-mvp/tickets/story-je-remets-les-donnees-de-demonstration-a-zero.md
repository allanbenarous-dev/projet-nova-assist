---
id: 1
type: story
title: "Je remets les données de démonstration à zéro"
parent: epic-livraison-mvp
covers: [R1]
after: [epic-retour-confirme]
refined: true
hitl: true
risk: medium
---

# Je remets les données de démonstration à zéro

## Description

En tant que porteur du projet, je veux réimporter et réinitialiser les données de démonstration sans toucher aux comptes afin de rejouer chaque test depuis un état connu. Elle prépare l'état connu dont chaque test indépendant a besoin.

## Requirements

Verify: Après des retours et tickets créés, le script de réinitialisation vide Mes retours et Mes tickets de Léa, ses commandes reviennent à l'état du kit, et elle se reconnecte avec le même mot de passe ; relancé deux fois, le résultat est identique.


1. **Remise à zéro** (R1)
   **Étant donné** des retours, tickets et conversations créés par Léa
   **Quand** le script de réinitialisation est lancé en local
   **Alors** Mes retours et Mes tickets de Léa sont vides et ses commandes reviennent à l'état du kit
   **Et** aperçus, confirmations, opérations et traces sont supprimés (H5)

2. **Comptes intacts** (R1)
   **Étant donné** la remise à zéro terminée
   **Quand** Léa se reconnecte
   **Alors** son mot de passe fonctionne et elle voit « Client Démo 01 »

3. **Relançable** (R1)
   **Étant donné** le script déjà lancé une fois
   **Quand** on le relance, puis Léa ouvre Mon espace
   **Alors** elle voit exactement le même état qu'après le premier lancement

4. **Import relançable** (R1)
   **Étant donné** les données du kit déjà importées
   **Quand** on relance l'import, puis Léa ouvre Mes commandes
   **Alors** elle voit toujours exactement CMD-0001, CMD-0011 et CMD-0021

5. **Horloge** (R1 · RULE-12)
   **Étant donné** la remise à zéro terminée
   **Quand** un nouveau récapitulatif est demandé
   **Alors** la date métier repart du 23/10/2026 12 h (Paris)

## Boundaries

- Le script tourne en local avec la clé privilégiée, jamais depuis l'application déployée (AD-2).

## References

- parent — docs/initiative-nova-assist/tickets/epic-livraison-mvp/epic-livraison-mvp.md, section Requirements
- prd — docs/prd-nova-assist/prd-nova-assist.md, Données et conformité, Hypothèses H5
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-2, AD-10

## Notes

- Exception à la règle « En tant que client » décidée le 2026-11-29.
