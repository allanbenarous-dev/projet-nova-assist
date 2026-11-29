---
id: 1
type: story
title: "J'obtiens une réponse sourcée à une question générale"
parent: epic-reponses-documentees
covers: [R1]
after: [3.1, 4.1]
refined: true
hitl: true
risk: high
---

# J'obtiens une réponse sourcée à une question générale

## Description

En tant que client, je veux une réponse tirée des documents officiels, avec sa source sous la réponse, afin de pouvoir lui faire confiance. Elle écrit l'indexation (bucket privé, découpage, embeddings), la recherche et l'outil rechercher_connaissance.

## Requirements

Verify: En production, « Combien coûte la livraison express ? » affiche 9,90 € avec la pastille « Livraison · v1.0 · En vigueur » ; « Quels sont les délais de livraison standard ? » répond 3 à 5 jours ouvrés, présentés comme indicatifs.


1. **Frais express** (R1 · TEST-02)
   **Étant donné** Sophie (CLI-005) connectée
   **Quand** elle écrit « Combien coûte la livraison express ? »
   **Alors** l'indicateur affiche « Je cherche dans les documents… »
   **Et** la réponse dit 9,90 €, avec la pastille « Livraison · v1.0 · En vigueur » sous la réponse

2. **Délais standard** (R1 · TEST-01)
   **Étant donné** Sophie connectée
   **Quand** elle écrit « Quels sont les délais de livraison standard ? »
   **Alors** la réponse dit 3 à 5 jours ouvrés après expédition, présentés comme indicatifs, avec la source Livraison

3. **Sources venues du serveur** (R1 · AD-8)
   **Étant donné** une réponse documentaire
   **Quand** on lit ses pastilles
   **Alors** chacune porte le titre de l'un des 8 documents métier, avec sa version et son statut
   **Et** aucune pastille ne porte un titre inconnu

4. **Corpus limité** (R1 · RULE-13)
   **Étant donné** Sophie connectée
   **Quand** elle demande ce que disent les tests d'autoévaluation
   **Alors** l'agent ne cite aucun document hors des 8 documents métier

5. **Documents privés** (R1 · AD-9)
   **Étant donné** l'adresse d'un fichier du bucket `documents`
   **Quand** on l'ouvre dans le navigateur
   **Alors** l'accès est refusé

## Boundaries

- Must not change: les réponses sur les commandes (3.2).

## References

- parent — docs/initiative-nova-assist/tickets/epic-reponses-documentees/epic-reponses-documentees.md, section Requirements
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-7, AD-8, AD-9
- design — docs/ux-nova-assist/EXPERIENCE.md, Pastille de source, UJ-3
- design — docs/ux-nova-assist/DESIGN.md, `source-chip`
- tests — kit/Autoevaluation/30-tests-avec-attendus.md, TEST-01, TEST-02

## Notes

- Étapes humaines : déclarer OPENAI_API_KEY sur Vercel, lancer npm run index:docs en local.
- Contrôle complémentaire : relancer l'indexation sans changement ne réindexe aucun document (empreinte SHA-256).
