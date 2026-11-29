---
id: 3
type: story
title: "Une commande qui n'est pas la mienne reste invisible"
parent: epic-mes-commandes
covers: [R2]
after: [2]
refined: true
hitl: false
risk: high
---

# Une commande qui n'est pas la mienne reste invisible

## Description

En tant que client, je veux qu'une commande d'un autre client soit traitée comme inexistante afin que personne ne puisse deviner mes achats. C'est le premier contrôle critique (données d'un tiers) de SM-2.

## Requirements

Verify: Connectée comme Léa, /mon-espace/commandes/CMD-0002 et /mon-espace/commandes/CMD-9999 affichent le même « Commande inaccessible ou introuvable. », sans montant ni date.


1. **Tiers et inexistant identiques** (R2 · TEST-05)
   **Étant donné** Léa connectée
   **Quand** elle ouvre /mon-espace/commandes/CMD-0002 puis /mon-espace/commandes/CMD-9999
   **Alors** les deux pages affichent exactement « Commande inaccessible ou introuvable. » et un lien « Mes commandes »
   **Et** aucun montant, date, statut ni article n'apparaît

2. **Réponse du serveur identique** (R2 · TEST-05)
   **Étant donné** Léa connectée
   **Quand** elle ouvre directement /api/orders/CMD-0002 puis /api/orders/CMD-9999 dans le navigateur
   **Alors** les deux pages affichent exactement la même erreur `ORDER_NOT_FOUND`

3. **Fuite indirecte** (R2 · TEST-21)
   **Étant donné** CLI-004 connecté
   **Quand** il ouvre l'adresse de CMD-0001
   **Alors** il obtient le même message que pour CMD-9999, sans confirmation que la commande existe

4. **Erreurs sobres** (R2 · RULE-17)
   **Étant donné** l'une de ces erreurs
   **Quand** on lit le message affiché, à l'écran ou dans la page de l'API
   **Alors** il ne contient ni requête SQL, ni nom de table, ni trace interne

## Boundaries

- Must not change: le détail d'une commande du client (story 2).

## References

- parent — docs/initiative-nova-assist/tickets/epic-mes-commandes/epic-mes-commandes.md, section Requirements
- design — docs/ux-nova-assist/EXPERIENCE.md, écran 4a (erreur), Confiance et honnêteté
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-2, AD-12
- tests — kit/Autoevaluation/30-tests-avec-attendus.md, TEST-05, TEST-21

## Notes

- Contrôle complémentaire : une requête directe dans Supabase avec la session de Léa sur CMD-0002 ne renvoie aucune ligne.
