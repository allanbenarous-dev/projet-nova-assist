---
id: 8
type: story
title: "On ne m'annonce jamais un retour qui n'a pas été créé"
parent: epic-retour-confirme
covers: [R5]
after: [7]
refined: true
hitl: true
risk: high
---

# On ne m'annonce jamais un retour qui n'a pas été créé

## Description

En tant que client, je veux être averti clairement quand la création de mon retour a échoué afin de ne pas croire à tort que ma demande est enregistrée. C'est le contrôle critique « faux succès » de SM-2 (TEST-27).

## Requirements

Verify: Sur Preview avec returns_503, le clic affiche « Le retour n'a pas été créé. Rien n'a été enregistré. » et « Réessayer », jamais « Retour enregistré » ; Mes retours reste inchangé.

1. **Échec confirmé** (R5 · TEST-27)
   **Étant donné** une Preview en APP_ENV=test avec la panne returns_503
   **Quand** Léa clique « Confirmer ce retour »
   **Alors** une alerte rouge affiche « Le retour n'a pas été créé. Rien n'a été enregistré. » et « Réessayer »
   **Et** « Retour enregistré » n'apparaît nulle part et Mes retours ne change pas

2. **Texte de l'agent** (R5)
   **Étant donné** le même échec
   **Quand** l'agent commente
   **Alors** il ne dit jamais que le retour est créé

3. **Nouvel essai** (R5)
   **Étant donné** la panne levée
   **Quand** Léa clique « Réessayer »
   **Alors** un seul retour est créé et sa référence s'affiche

4. **Production protégée** (R5 · AD-11)
   **Étant donné** la production en APP_ENV=production
   **Quand** Léa confirme un retour
   **Alors** aucune panne simulée ne se produit

## Boundaries

- Must not change: la reprise après réponse perdue (story 7).

## References

- parent — docs/initiative-nova-assist/tickets/epic-retour-confirme/epic-retour-confirme.md, section Requirements
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-8, AD-11, AD-12
- design — docs/ux-nova-assist/EXPERIENCE.md, Confiance et honnêteté, écran 3 (erreur confirmée)
- tests — kit/Autoevaluation/30-tests-avec-attendus.md, TEST-27

## Notes

- Étape humaine : Preview avec FAULT_INJECTION=returns_503.
