---
id: 2
type: epic
title: "Mes commandes"
parent: initiative-nova-assist
covers: [R9, R10]
sources: []
companions: []
after: []
refined: true
risk: high
---

# Mes commandes

## Description

Un client voit ses seules commandes et leur détail dans Mon espace, lus avec sa session et filtrés par la RLS. Une commande d'un tiers ou inexistante donne exactement le même message : c'est le premier contrôle critique de l'initiative, prouvé à l'écran sans dépendre de l'IA. Les fonctions de domaine `listOrders` et `getOrder` servent ensuite d'outils à l'agent (epic-conversation-agent).

## Outcome

Le client suit ses commandes sans conseiller, et ne peut ni voir ni deviner celles des autres.

## Requirements

- R1 (parent R9) : un client voit ses seules commandes dans *Mes commandes* ; Léa voit CMD-0001, CMD-0011 et CMD-0021, et aucune autre. La demande à l'agent revient à epic-conversation-agent.
- R2 (parent R10) : un client consulte le détail d'une de ses commandes (statut, dates, articles, frais facturés) ; une commande d'un tiers ou inexistante affiche exactement le même « Commande inaccessible ou introuvable ». Ici : l'écran 4a et la route `/api/orders/[id]`.

## Constraints

- RULE-2, RULE-3 : lecture avec la session de l'utilisateur, jamais avec la clé privilégiée ; tiers et inexistant renvoient la même erreur 404 `ORDER_NOT_FOUND` (AD-2).
- RULE-11 : frais affichés = frais facturés, jamais recalculés.
- AD-6 : une fonction de domaine par opération, réutilisée par la route et par l'outil du modèle.

## Done when

- En production, Léa voit exactement CMD-0001, CMD-0011 et CMD-0021 dans *Mes commandes*, et Karim seulement les siennes.
- Le détail de CMD-0020 affiche les 4,90 € facturés.
- `/mon-espace/commandes/CMD-0002` et `/mon-espace/commandes/CMD-9999` affichent le même message pour Léa, et la route `/api/orders/…` renvoie la même réponse 404 pour les deux.

## Boundaries

- Lecture seule : aucune modification, annulation ou suivi transporteur (PRD, Non-objectifs).
- L'accès aux commandes par l'agent appartient à epic-conversation-agent.

## References

- parent — docs/initiative-nova-assist/initiative-nova-assist.md, section Requirements
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-2, AD-6, AD-12
- design — docs/ux-nova-assist/EXPERIENCE.md, écrans 4 Mon espace et 4a Détail d'une commande, Lignes de liste, Onglets de Mon espace
- data — kit/Architecture-et-donnees.md

## Notes

- Decision: 2026-11-29 — tracer bullet : story 1, la liste des commandes de Léa en production.
- Decision: 2026-11-29 — 3 stories : pas de balayage de refactorisation.
