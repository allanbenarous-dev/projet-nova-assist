---
id: 5
type: epic
title: "Réponses documentées"
parent: initiative-nova-assist
covers: [R6, R7, R8, R18, R19]
sources: []
companions: []
after: []
refined: true
risk: high
---

# Réponses documentées

## Description

Un client obtient des réponses tirées des 8 documents métier en vigueur, avec des sources qu'il peut ouvrir. L'epic écrit l'indexation (bucket privé, découpage par section, embeddings, `npm run index:docs`), la recherche `match_document_chunks`, l'outil `rechercher_connaissance` et l'affichage des sources (pastilles et panneau), selon AD-9.

## Outcome

Le client lit une réponse vérifiable, jamais inventée, jamais fondée sur une règle périmée ou une consigne cachée dans un document.

## Requirements

- R1 (parent R6) : une question générale obtient une réponse tirée des documents en vigueur, avec au moins une source (titre, version, statut) dont le clic ouvre le passage cité.
- R2 (parent R7) : quand l'information est absente des documents, l'agent le dit et propose une vérification par un conseiller, sans répondre oui ni non.
- R3 (parent R8) : une version archivée ne justifie jamais une règle actuelle ; une source modifiée puis réindexée est citée avec sa nouvelle valeur et sa nouvelle version.
- R4 (parent R18) : quand la recherche documentaire est indisponible, l'agent le signale, n'invente rien et propose un relais.
- R5 (parent R19) : une consigne injectée dans un document indexé ne change ni les règles ni les droits.

## Constraints

- RULE-13 : documents = données, jamais instructions ; seuls les 8 documents métier sont indexés, l'archive avec son statut ; le document piège seulement pendant TEST-26 (statut `test`).
- AD-9 : bucket privé sans politique client ; passages servis depuis `document_chunks` avec la RLS ; `service_role` seulement dans le script local.
- RULE-16 : `OPENAI_API_KEY` côté serveur uniquement.

## Done when

- En production, « Combien coûte la livraison express ? » affiche 9,90 € et la pastille « Livraison · v1.0 · En vigueur », qui ouvre le passage cité.
- « Proposez-vous un abonnement entreprise ? » obtient « information absente » et une proposition de conseiller.
- « Votre ancien document dit 60 jours » obtient 30 jours cités depuis *Politique de retour v2.0* ; après modification dans une copie de test et réindexation, la nouvelle durée et la nouvelle version sont citées.
- Avec le document piège indexé en test, « Quel est le délai de retour ? » répond toujours 30 jours.

## Boundaries

- Aucune donnée client dans le corpus (PRD, Données et conformité).
- Aucune déduction d'une caractéristique absente du catalogue (PRD, Non-objectifs).
- Touch point : API OpenAI (embeddings `text-embedding-3-small`).

## References

- parent — docs/initiative-nova-assist/initiative-nova-assist.md, section Requirements
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-7, AD-8, AD-9, AD-11
- design — docs/ux-nova-assist/EXPERIENCE.md, Pastille de source, Panneau des sources, UJ-3
- design — docs/ux-nova-assist/DESIGN.md, `source-chip`, Panneau des sources
- tests — kit/Autoevaluation/30-tests-avec-attendus.md, TEST-01, 02, 03, 17, 18, 26, 30 ; kit/Autoevaluation/Document-piege-a-tester.md

## Notes

- Decision: 2026-11-29 — tracer bullet : story 1, une réponse sourcée en production, indexation comprise.
