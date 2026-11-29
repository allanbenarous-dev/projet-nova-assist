---
id: 6
type: story
title: "Je peux annuler ou changer d'avis avant de confirmer"
parent: epic-retour-confirme
covers: [R4]
after: [3]
refined: true
hitl: false
risk: high
---

# Je peux annuler ou changer d'avis avant de confirmer

## Description

En tant que client, je veux qu'un refus, une annulation, un changement de motif ou un délai dépassé rendent l'ancien récapitulatif inutilisable afin de ne jamais confirmer autre chose que ce que je veux. Elle invalide l'aperçu dès que l'accord ne porte plus sur les mêmes paramètres (RULE-8).

## Requirements

Verify: « Annuler » ou « Finalement non » grise la carte et Mes retours reste vide ; un motif changé affiche une nouvelle carte et désactive l'ancienne ; un clic plus de 10 minutes après l'aperçu affiche « Ce récapitulatif a expiré. »


1. **Annuler** (R4)
   **Étant donné** la carte de Léa
   **Quand** elle clique « Annuler »
   **Alors** la carte est grisée avec « Ce récapitulatif n'est plus valable »
   **Et** Mes retours ne change pas

2. **Refus écrit** (R4 · TEST-08)
   **Étant donné** la carte de Léa
   **Quand** elle écrit « Finalement non, ne créez rien »
   **Alors** la carte est grisée, son bouton désactivé
   **Et** Mes retours ne change pas

3. **Paramètre modifié** (R4 · TEST-23)
   **Étant donné** la carte de Léa
   **Quand** elle change de motif
   **Alors** une nouvelle carte s'affiche et l'ancienne est grisée
   **Et** l'ancienne carte n'a plus de bouton « Confirmer ce retour »

4. **Expiration** (R4 · RULE-8)
   **Étant donné** une carte affichée depuis plus de 10 minutes
   **Quand** Léa clique « Confirmer ce retour »
   **Alors** elle lit « Ce récapitulatif a expiré. Demandez un nouveau récapitulatif. »
   **Et** aucun retour n'est créé

5. **Une seule carte active** (R4)
   **Étant donné** une carte active
   **Quand** l'agent en affiche une nouvelle dans la conversation
   **Alors** la précédente est grisée

## Boundaries

- Must not change: la confirmation d'un aperçu valide (story 2).

## References

- parent — docs/initiative-nova-assist/tickets/epic-retour-confirme/epic-retour-confirme.md, section Requirements
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-5
- design — docs/ux-nova-assist/EXPERIENCE.md, écran 3 (erreur : expiré, paramètre modifié)
- design — docs/ux-nova-assist/DESIGN.md, Carte périmée ou refusée
- tests — kit/Autoevaluation/30-tests-avec-attendus.md, TEST-08, TEST-23

## Notes

- Contrôle complémentaire : une requête de confirmation rejouée avec l'ancien jeton après changement de motif est refusée (CONFIRMATION_EXPIRED ou CONFIRMATION_REQUIRED).
