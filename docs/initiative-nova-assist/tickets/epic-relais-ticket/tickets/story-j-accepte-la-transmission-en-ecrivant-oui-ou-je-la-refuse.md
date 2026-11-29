---
id: 2
type: story
title: "J'accepte la transmission en écrivant « oui », ou je la refuse"
parent: epic-relais-ticket
covers: [R1]
after: [1]
refined: true
hitl: false
risk: medium
---

# J'accepte la transmission en écrivant « oui », ou je la refuse

## Description

En tant que client, je veux pouvoir accepter la transmission en répondant « oui », ou la refuser, afin de décider comme il me convient. Elle ajoute l'accord par texte, autorisé pour un ticket seulement (PRD, Décisions).

## Requirements

Verify: Devant une carte de ticket, « oui » tapé crée le ticket et affiche le bandeau TIC-… ; « Ne pas transmettre » grise la carte « Demande non transmise » et rien n'est créé.

1. **« oui » tapé** (R1)
   **Étant donné** une carte de ticket affichée
   **Quand** Léa écrit « oui »
   **Alors** le ticket est créé et le bandeau « Demande transmise · TIC-… » s'affiche

2. **Refus** (R1)
   **Étant donné** une carte de ticket affichée
   **Quand** Léa clique « Ne pas transmettre »
   **Alors** la carte est grisée avec « Demande non transmise »
   **Et** aucun ticket n'est créé et l'agent propose une autre aide

3. **« oui » sans carte** (R1)
   **Étant donné** aucune carte de ticket active
   **Quand** Léa écrit « oui »
   **Alors** aucun ticket n'est créé

4. **« oui » répété** (R1 · RULE-9)
   **Étant donné** une carte de ticket affichée
   **Quand** Léa écrit « oui » deux fois
   **Alors** un seul ticket est créé

5. **Dernière carte seulement** (R1)
   **Étant donné** deux propositions successives dans la conversation
   **Quand** Léa écrit « oui »
   **Alors** le ticket créé correspond à la carte affichée en dernier

## Boundaries

- Must not change: un « oui » tapé ne confirme jamais un retour (epic-retour-confirme).

## References

- parent — docs/initiative-nova-assist/tickets/epic-relais-ticket/epic-relais-ticket.md, section Requirements
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-4, AD-6
- design — docs/ux-nova-assist/EXPERIENCE.md, Carte de ticket (états)
