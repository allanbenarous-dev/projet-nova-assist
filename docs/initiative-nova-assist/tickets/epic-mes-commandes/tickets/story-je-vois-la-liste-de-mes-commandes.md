---
id: 1
type: story
title: "Je vois la liste de mes commandes"
parent: epic-mes-commandes
covers: [R1]
after: [1.1]
refined: true
hitl: false
risk: high
---

# Je vois la liste de mes commandes

## Description

En tant que client, je veux voir la liste de mes commandes dans Mon espace afin de savoir où elles en sont sans écrire à l'assistant. Elle prouve à l'écran, sans IA, que la RLS isole les clients, et crée la fonction de domaine listOrders que l'agent réutilisera.

## Requirements

Verify: Léa ouvre Mon espace › Mes commandes et voit CMD-0001, CMD-0011 et CMD-0021 avec date et statut, et aucune autre ; Karim ne voit que les siennes.


1. **Mes seules commandes** (R1)
   **Étant donné** Léa (CLI-001) connectée
   **Quand** elle ouvre Mon espace › Mes commandes
   **Alors** elle voit exactement CMD-0001, CMD-0011 et CMD-0021, avec date de commande et badge de statut en français
   **Et** aucune autre commande n'apparaît

2. **Isolation entre clients** (R1)
   **Étant donné** Karim (CLI-003) connecté
   **Quand** il ouvre le même onglet
   **Alors** il voit CMD-0003, CMD-0013 et CMD-0023, et aucune commande de Léa

3. **Chargement et fraîcheur** (R1)
   **Étant donné** l'onglet qui s'ouvre
   **Quand** les données arrivent
   **Alors** 4 lignes squelettes précèdent la liste
   **Et** « Mis à jour à … » n'apparaît qu'après le chargement et « Actualiser » recharge la liste

4. **Échec de chargement** (R1)
   **Étant donné** une Preview en APP_ENV=test avec la panne orders_503
   **Quand** Léa ouvre Mes commandes
   **Alors** « Impossible de charger vos commandes pour le moment. » et « Réessayer » s'affichent
   **Et** aucune ancienne liste n'est présentée comme à jour

## Boundaries

- Mon espace n'a ici que l'onglet Mes commandes ; Mes tickets (4.3) et Mes retours (6.3) s'y ajoutent.
- L'onglet actif est dans l'adresse (`?onglet=commandes`).

## References

- parent — docs/initiative-nova-assist/tickets/epic-mes-commandes/epic-mes-commandes.md, section Requirements
- design — docs/ux-nova-assist/EXPERIENCE.md, écran 4 Mon espace, Onglets de Mon espace, Lignes de liste
- design — docs/ux-nova-assist/DESIGN.md, `status-badge`
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-2, AD-6, AD-12

## Notes

- L'état vide (« Aucune commande associée à votre compte. ») n'est pas reproductible avec les données du kit : chaque client a des commandes.
- Contrôle complémentaire : une requête directe dans Supabase avec la session de Léa sur `orders` ne renvoie que ses 3 lignes.
