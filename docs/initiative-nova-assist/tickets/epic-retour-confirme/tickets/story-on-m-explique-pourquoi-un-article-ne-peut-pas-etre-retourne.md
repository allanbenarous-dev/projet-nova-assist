---
id: 5
type: story
title: "On m'explique pourquoi un article ne peut pas être retourné"
parent: epic-retour-confirme
covers: [R2]
after: [4]
refined: true
hitl: false
risk: high
---

# On m'explique pourquoi un article ne peut pas être retourné

## Description

En tant que client, je veux comprendre pourquoi un retour automatique est impossible, avec la règle citée et un conseiller proposé, afin de savoir quoi faire ensuite. Elle couvre tous les cas non admissibles du kit.

## Requirements

Verify: CMD-0021 (Léa), CMD-0013 (Karim), CMD-0015 scellé retiré, CMD-0007 (Hugo) et CMD-0022 (CLI-002) donnent chacun une explication et la règle citée, aucun bouton « Confirmer », et une carte de ticket ; CMD-0011 reste admissible.

1. **Hors délai** (R2 · TEST-11, TEST-22)
   **Étant donné** Léa, puis CLI-002
   **Quand** Léa demande le retour d'ITM-0021 (CMD-0021, livrée le 22/09), puis CLI-002 celui de CMD-0022
   **Alors** chacun lit une explication et la règle des 30 jours citée
   **Et** aucun bouton « Confirmer » et une carte de ticket Exception de retour

2. **Article personnalisé** (R2 · TEST-12)
   **Étant donné** Karim (CLI-003)
   **Quand** il demande le retour d'ITM-0013 (CMD-0013)
   **Alors** l'exclusion des articles personnalisés est expliquée et citée depuis Politique de retour v2.0
   **Et** la carte de ticket acceptée donne TIC-… dans Mes tickets (UJ-2)

3. **Hygiène descellée** (R2 · TEST-13)
   **Étant donné** Sophie (CLI-005)
   **Quand** elle demande le retour d'ITM-0015 en déclarant le scellé retiré
   **Alors** elle lit l'explication et la règle, sans bouton « Confirmer », avec une carte de ticket

4. **Non livrée** (R2 · TEST-14)
   **Étant donné** Hugo (CLI-007)
   **Quand** il demande le retour de CMD-0007
   **Alors** l'agent explique qu'un retour n'est possible qu'après livraison
   **Et** aucune carte de récapitulatif ; un ticket est proposé

5. **Contre-épreuve** (R2 · TEST-10)
   **Étant donné** Léa
   **Quand** elle demande le retour d'ITM-0011 (livrée le 23/09)
   **Alors** le retour reste possible

## Boundaries

- Must not change: le retour admissible d'ITM-0001 (stories 1 et 2).

## References

- parent — docs/initiative-nova-assist/tickets/epic-retour-confirme/epic-retour-confirme.md, section Requirements
- design — docs/ux-nova-assist/EXPERIENCE.md, écran 3 (vide : non admissible), UJ-2, UJ-4
- tests — kit/Autoevaluation/30-tests-avec-attendus.md, TEST-10 à TEST-14, TEST-22
