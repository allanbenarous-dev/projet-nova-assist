---
id: 4
type: epic
title: "Relais par ticket"
parent: initiative-nova-assist
covers: [R5, R16, R17, R18]
sources: []
companions: []
after: []
refined: true
risk: high
---

# Relais par ticket

## Description

Quand l'agent ne peut pas conclure, il annonce le transfert, affiche une carte de ticket et ne crée le ticket qu'après l'accord du client, par clic ou par « oui ». Le ticket apparaît dans *Mes tickets* et n'est lisible que par son propriétaire. L'epic écrit la fonction PostgreSQL `create_ticket()`, la table `operations` pour l'idempotence (AD-3, AD-4), les outils `proposer_ticket` et `creer_ticket` (AD-6), et branche les offres de relais laissées en texte par epic-conversation-agent.

## Outcome

Le client obtient une suite concrète quand l'agent ne peut pas l'aider, sans fausse promesse, et son dossier reste privé.

## Requirements

- R1 (parent R16) : une situation non résoluble donne un transfert annoncé et un résumé (catégorie, commande, faits, priorité) ; après accord par clic ou « oui », TIC-… apparaît « Ouvert » dans *Mes tickets*, sans promesse de délai, de remboursement ou de garantie.
- R2 (parent R17) : un ticket n'est lisible que par son propriétaire ; l'adresse directe d'un ticket d'un tiers affiche « Ticket introuvable », comme une référence inexistante.
- R3 (parent R5, R18) : la limite atteinte et l'outil de commandes indisponible proposent une transmission qui ouvre la carte de ticket.

## Constraints

- RULE-1 : ticket « à confirmer » ; accord par clic ou « oui », sans jeton (PRD, Décisions).
- RULE-9 : idempotence par `Idempotency-Key` ; pour un « oui » tapé, clé dérivée de la proposition (`ticket:<proposal_id>`) (AD-4).
- RULE-10 : 6 catégories, priorité `high` seulement pour un risque de sécurité produit, résumé ≤ 2 000 caractères.
- AD-6 : `creer_ticket` ne crée que si la proposition existe dans la conversation ; `create_ticket()` revérifie tout.

## Done when

- En production, « Mon produit CMD-0001 ne fonctionne plus » mène à une carte `product_issue` ; après **Transmettre au conseiller**, le bandeau « Demande transmise · TIC-… » s'affiche et le ticket est « Ouvert » en tête de *Mes tickets*.
- Connecté comme CLI-002, le ticket de Léa n'apparaît pas et son adresse affiche « Ticket introuvable. », comme une référence inexistante ; une requête directe dans Supabase avec cette session ne renvoie aucune ligne.
- Un nouvel essai avec la même clé ne crée pas de second ticket.

## Boundaries

- Pas de console conseiller : les tickets restent « Ouvert » (PRD, Reporté).
- Les tickets des articles non admissibles au retour sont déclenchés par epic-retour-confirme, avec la carte de cet epic.

## References

- parent — docs/initiative-nova-assist/initiative-nova-assist.md, section Requirements
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-3, AD-4, AD-6, AD-8, AD-11
- design — docs/ux-nova-assist/EXPERIENCE.md, Carte de ticket, écran 4b Détail d'un ticket, Mes tickets, Confiance et honnêteté
- design — docs/ux-nova-assist/DESIGN.md, `ticket-card`, `reference-banner`
- tests — kit/Autoevaluation/30-tests-avec-attendus.md, TEST-15, TEST-29

## Notes

- Decision: 2026-11-29 — tracer bullet : story 1, un ticket créé par le bouton de la carte, référence affichée, en production.
- Decision: 2026-11-29 — les pannes simulées `tickets_503` et `tickets_lost_response` s'ajoutent à la liste de AD-11, pour vérifier à l'écran les erreurs de la story 5.
- Source conflict: AD-11 — la spine d'architecture liste quatre pannes simulées, sans panne de ticket ; à mettre à jour avec `bmad-architecture` avant la story 5.
