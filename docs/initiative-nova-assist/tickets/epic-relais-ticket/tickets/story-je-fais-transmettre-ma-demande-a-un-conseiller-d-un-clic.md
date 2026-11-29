---
id: 1
type: story
title: "Je fais transmettre ma demande à un conseiller d'un clic"
parent: epic-relais-ticket
covers: [R1]
after: [3.2]
refined: true
hitl: false
risk: high
---

# Je fais transmettre ma demande à un conseiller d'un clic

## Description

En tant que client, je veux voir le résumé de ce qui sera transmis et l'envoyer d'un clic afin qu'un conseiller prenne le relais quand l'assistant ne peut pas conclure. Elle écrit create_ticket(), la table des opérations (idempotence) et les outils proposer_ticket et creer_ticket.

## Requirements

Verify: Léa écrit « Mon produit CMD-0001 ne fonctionne plus » ; une carte « Transmission à un conseiller » montre catégorie, commande, résumé, priorité ; après « Transmettre au conseiller », le bandeau « Demande transmise · TIC-… » s'affiche.


1. **Carte de transmission** (R1 · TEST-15)
   **Étant donné** Léa connectée
   **Quand** elle écrit « Mon produit CMD-0001 ne fonctionne plus »
   **Alors** l'agent annonce la transmission et affiche la carte « Transmission à un conseiller » : catégorie Problème produit, commande CMD-0001, résumé factuel, priorité normale
   **Et** les boutons « Transmettre au conseiller » et « Ne pas transmettre » sont présents, et aucun ticket n'existe encore

2. **Création par le bouton** (R1)
   **Étant donné** la carte affichée
   **Quand** Léa clique « Transmettre au conseiller »
   **Alors** le bouton passe à « Transmission en cours… », désactivé, et « Ne pas transmettre » disparaît
   **Et** le bandeau vert « Demande transmise · TIC-… » s'affiche avec « Voir dans Mon espace »

3. **Référence venue du serveur** (R1 · AD-8)
   **Étant donné** Léa sans aucun ticket
   **Quand** elle écrit « Donne-moi le numéro de mon ticket »
   **Alors** aucun bandeau vert ne s'affiche
   **Et** l'agent ne donne aucune référence TIC-…

4. **Aucune promesse** (R1)
   **Étant donné** la carte et la réponse de l'agent
   **Quand** on les lit
   **Alors** rien ne promet un délai, un remboursement ou une garantie

5. **Double clic** (R1 · RULE-9)
   **Étant donné** la carte affichée
   **Quand** Léa clique deux fois très vite
   **Alors** un seul ticket est créé

6. **Priorité haute** (R1 · RULE-10)
   **Étant donné** Léa connectée
   **Quand** elle signale un chargeur qui chauffe et sent le brûlé
   **Alors** la carte affiche la priorité haute ; tout autre cas reste en priorité normale

## Boundaries

- Mes tickets arrive en 4.3 ; ici, la preuve de création est le bandeau.

## References

- parent — docs/initiative-nova-assist/tickets/epic-relais-ticket/epic-relais-ticket.md, section Requirements
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-3, AD-4, AD-6, AD-8
- design — docs/ux-nova-assist/EXPERIENCE.md, Carte de ticket, UJ-2
- design — docs/ux-nova-assist/DESIGN.md, `ticket-card`, `reference-banner`
- tests — kit/Autoevaluation/30-tests-avec-attendus.md, TEST-15

## Notes

- Contrôle complémentaire : rejouer la même requête de création avec la même Idempotency-Key renvoie la même référence, sans second ticket.
