---
id: 7
type: story
title: "Mon retour n'est jamais créé deux fois"
parent: epic-retour-confirme
covers: [R5]
after: [6]
refined: true
hitl: true
risk: high
---

# Mon retour n'est jamais créé deux fois

## Description

En tant que client, je veux qu'un nouvel essai après une coupure retrouve mon retour au lieu d'en créer un second afin de ne jamais avoir de doublon. C'est le contrôle critique « doublon » de SM-2 (TEST-24, TEST-25).

## Requirements

Verify: Sur Preview avec returns_lost_response, la carte affiche « Vérification de l'état de votre demande… » puis le bandeau avec la référence ; Mes retours contient une seule ligne ; une nouvelle demande sur ITM-0001 affiche « Cet article a déjà une demande de retour. »

1. **Réponse perdue** (R5 · TEST-24)
   **Étant donné** une Preview en APP_ENV=test avec la panne returns_lost_response
   **Quand** Léa clique « Confirmer ce retour »
   **Alors** la carte affiche « Vérification de l'état de votre demande… », puis le bandeau avec la référence réelle
   **Et** Mes retours contient une seule ligne

2. **Nouvel essai, même clé** (R5 · TEST-24)
   **Étant donné** la même situation
   **Quand** Léa clique « Réessayer »
   **Alors** la même référence RET-… s'affiche et Mes retours contient toujours une seule ligne

3. **Même unité, nouvelle demande** (R5 · TEST-25)
   **Étant donné** un retour déjà créé pour ITM-0001
   **Quand** Léa demande à nouveau son retour
   **Alors** elle lit « Cet article a déjà une demande de retour. », sans carte à confirmer
   **Et** Mes retours ne change pas

4. **Deux onglets** (R5 · RULE-9)
   **Étant donné** la même carte ouverte dans deux onglets
   **Quand** Léa confirme dans les deux
   **Alors** un seul retour est créé

## Boundaries

- Must not change: l'annulation et l'expiration (story 6).

## References

- parent — docs/initiative-nova-assist/tickets/epic-retour-confirme/epic-retour-confirme.md, section Requirements
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-3, AD-4, AD-11 (`GET /api/operations/{clé}`)
- design — docs/ux-nova-assist/EXPERIENCE.md, écran 3 (erreur : réponse perdue, quantité déjà retournée)
- tests — kit/Autoevaluation/30-tests-avec-attendus.md, TEST-24, TEST-25

## Notes

- Étape humaine : Preview avec FAULT_INJECTION=returns_lost_response.
