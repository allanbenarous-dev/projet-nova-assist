---
id: 3
type: story
title: "Mon compte n'affiche que le client auquel il est lié"
parent: epic-socle-acces
covers: [R2]
after: [2]
refined: true
hitl: true
risk: high
---

# Mon compte n'affiche que le client auquel il est lié

## Description

En tant que client, je veux que mon compte soit lié à ma seule fiche client, sans moyen d'en choisir une autre, afin de ne voir que ce qui me concerne. Elle installe les comptes de démonstration dont toutes les stories suivantes ont besoin.

## Requirements

Verify: Connectés tour à tour, Léa (CLI-001) voit « Client Démo 01 » et Karim (CLI-003) « Client Démo 03 » ; un compte non lié voit « Votre compte n'est pas encore activé. Contactez le support. » et aucune donnée.

1. **Chacun son nom** (R2)
   **Étant donné** les comptes de Léa (CLI-001) et de Karim (CLI-003)
   **Quand** ils se connectent tour à tour
   **Alors** Léa voit « Client Démo 01 » et Karim « Client Démo 03 »

2. **Aucun choix d'identité** (R2)
   **Étant donné** n'importe quel écran de l'application
   **Quand** le client le parcourt
   **Alors** aucun champ, menu ou paramètre ne permet de choisir un client ou un rôle
   **Et** ajouter `?client_id=CLI-003` à l'adresse ne change rien à ce qui s'affiche

3. **Compte non activé** (R2)
   **Étant donné** un compte de connexion lié à aucun client
   **Quand** il se connecte
   **Alors** il voit « Votre compte n'est pas encore activé. Contactez le support. »
   **Et** aucune donnée ni action (conversation, onglets de Mon espace) n'est disponible

4. **Comptes de démonstration** (R2)
   **Étant donné** la procédure d'administration suivie
   **Quand** on se connecte avec chaque compte prévu
   **Alors** CLI-001 à CLI-010 ont chacun un compte lié à leur seul client
   **Et** un compte de test reste volontairement non lié

## Boundaries

- Must not change: la redirection des visiteurs sans session (story 2).

## References

- parent — docs/initiative-nova-assist/tickets/epic-socle-acces/epic-socle-acces.md, section Requirements
- design — docs/ux-nova-assist/EXPERIENCE.md, Compte non activé
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-1, AD-2
- data — supabase/migrations/02-Donnees.sql, en-tête (comptes hors script)

## Notes

- Étape humaine : créer les comptes de démonstration des clients du kit et les lier dans client_accounts, plus un compte volontairement non lié.
- Contrôle complémentaire : la procédure de création et de liaison des comptes est écrite dans le README, pour être rejouée après une réinitialisation.
