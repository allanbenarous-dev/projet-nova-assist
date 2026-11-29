---
id: 2
type: story
title: "Mon espace est fermé quand je ne suis pas connecté"
parent: epic-socle-acces
covers: [R1]
after: [1]
refined: true
hitl: false
risk: high
---

# Mon espace est fermé quand je ne suis pas connecté

## Description

En tant que client, je veux que mon espace soit inaccessible sans session valide afin que personne ne voie mes informations à ma place. Elle ferme l'espace client à toute visite sans session, avant qu'aucune donnée n'y soit affichée.

## Requirements

Verify: Déconnecté, l'adresse /mon-espace renvoie à /connexion sans aucune donnée ; après « Déconnexion » ou expiration de session, même résultat, avec « Votre session a expiré. Reconnectez-vous. » dans le second cas.


1. **Visite sans session** (R1)
   **Étant donné** aucun client connecté
   **Quand** on ouvre /mon-espace ou toute autre adresse de l'espace client
   **Alors** on arrive sur /connexion
   **Et** aucune donnée client ne s'affiche, même un instant

2. **Routes fermées** (R1)
   **Étant donné** aucune session
   **Quand** on ouvre directement /api/orders dans le navigateur
   **Alors** la page affiche l'erreur `UNAUTHENTICATED`
   **Et** aucune donnée de commande n'apparaît

3. **Déconnexion** (R1)
   **Étant donné** Léa connectée
   **Quand** elle clique « Déconnexion »
   **Alors** elle revient sur /connexion
   **Et** le bouton Précédent du navigateur ne réaffiche pas Mon espace

4. **Session expirée** (R1)
   **Étant donné** une session expirée
   **Quand** Léa ouvre une page de son espace
   **Alors** elle arrive sur /connexion avec « Votre session a expiré. Reconnectez-vous. »

## Boundaries

- Must not change: la connexion de la story 1.

## References

- parent — docs/initiative-nova-assist/tickets/epic-socle-acces/epic-socle-acces.md, section Requirements
- design — docs/ux-nova-assist/EXPERIENCE.md, Session expirée, Information Architecture
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-1, AD-12

## Notes

- La règle vaut pour toute adresse de l'espace client, y compris /conversation quand la story 3.1 l'aura créée.
- Contrôle complémentaire : chaque route vérifie elle-même la session ; proxy.ts ne fait que rediriger (AD-1).
