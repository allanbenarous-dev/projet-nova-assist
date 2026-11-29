---
id: 5
type: story
title: "Je sais quand ma demande n'a pas pu être transmise"
parent: epic-relais-ticket
covers: [R1]
after: [2]
refined: true
hitl: true
risk: high
---

# Je sais quand ma demande n'a pas pu être transmise

## Description

En tant que client, je veux savoir sans ambiguïté si ma demande a été transmise, non transmise ou en cours de vérification afin de ne jamais croire à tort qu'un conseiller l'a reçue. Elle distingue les trois issues d'une transmission : enregistrée, non enregistrée, inconnue.

## Requirements

Verify: Sur Preview avec une panne de création de ticket, la carte affiche « La demande n'a pas été transmise. Rien n'a été enregistré. » et « Réessayer » ; le nouvel essai crée un seul ticket.


1. **Échec confirmé** (R1)
   **Étant donné** une Preview en APP_ENV=test avec la panne tickets_503
   **Quand** Léa clique « Transmettre au conseiller »
   **Alors** la carte affiche « La demande n'a pas été transmise. Rien n'a été enregistré. » et « Réessayer »
   **Et** aucun bandeau vert ne s'affiche et Mes tickets ne change pas

2. **Nouvel essai** (R1 · RULE-9)
   **Étant donné** la panne levée
   **Quand** Léa clique « Réessayer »
   **Alors** le bandeau « Demande transmise · TIC-… » s'affiche
   **Et** Mes tickets contient une seule ligne pour cette demande

3. **Réponse perdue** (R1)
   **Étant donné** la panne tickets_lost_response
   **Quand** Léa clique « Transmettre au conseiller »
   **Alors** la carte affiche « Vérification de l'état de votre demande… », puis le bandeau avec la référence réelle
   **Et** Mes tickets contient une seule ligne pour cette demande

## Boundaries

- Must not change: la création normale (story 1).

## References

- parent — docs/initiative-nova-assist/tickets/epic-relais-ticket/epic-relais-ticket.md, section Requirements
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-4, AD-11
- design — docs/ux-nova-assist/EXPERIENCE.md, Carte de ticket (erreur), Confiance et honnêteté

## Notes

- Étape humaine : Preview avec FAULT_INJECTION=tickets_503, puis tickets_lost_response.
- Decision: 2026-11-29 — pannes tickets_503 et tickets_lost_response ajoutées à AD-11 ; la spine est à mettre à jour avant cette story.
- Contrôle complémentaire : le nouvel essai réutilise la clé d'idempotence du premier (AD-4).
