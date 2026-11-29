---
id: 1
type: story
title: "Je me connecte et j'arrive dans mon espace"
parent: epic-socle-acces
covers: [R1, R2]
after: []
refined: true
hitl: true
risk: high
---

# Je me connecte et j'arrive dans mon espace

## Description

En tant que client, je veux me connecter avec mon e-mail et mon mot de passe afin d'accéder à mon espace sur l'application en ligne. Elle monte le socle de toute l'initiative (composants et jetons de DESIGN.md, client Supabase serveur, proxy.ts) et le premier déploiement en production.

## Requirements

Verify: Sur l'adresse de production, Léa (CLI-001) se connecte et voit Mon espace avec son nom affiché « Client Démo 01 » dans la barre supérieure ; un mauvais mot de passe affiche « E-mail ou mot de passe incorrect. »


1. **Connexion réussie** (R1)
   **Étant donné** le compte de Léa (CLI-001) existe et est lié à son client
   **Quand** elle saisit son e-mail et son mot de passe sur /connexion et valide
   **Alors** elle arrive sur Mon espace
   **Et** la barre supérieure affiche « Client Démo 01 », « Mon espace » et « Déconnexion »

2. **Identifiants refusés** (R1)
   **Étant donné** l'écran de connexion
   **Quand** le mot de passe est faux, ou l'e-mail n'a pas de compte
   **Alors** le même message « E-mail ou mot de passe incorrect. » s'affiche dans les deux cas
   **Et** le champ e-mail reste rempli

3. **Connexion en cours** (R1)
   **Étant donné** un réseau ralenti (mode « 3G lente » des outils du navigateur)
   **Quand** un client valide le formulaire
   **Alors** le bouton affiche « Connexion en cours… », désactivé, et les champs sont verrouillés jusqu'à la réponse

4. **Service indisponible** (R1)
   **Étant donné** le réseau coupé (mode hors ligne des outils du navigateur) sur l'écran de connexion déjà affiché
   **Quand** un client tente de se connecter
   **Alors** « Connexion impossible pour le moment. Réessayez dans un instant. » s'affiche
   **Et** le champ e-mail reste rempli

5. **En production** (R1, R2)
   **Étant donné** l'adresse de production Vercel
   **Quand** Léa s'y connecte
   **Alors** le parcours « Connexion réussie » se déroule à l'identique
   **Et** la page est en français et le bouton principal porte le bleu NOVA

## Boundaries

- Pas d'inscription libre ni de mot de passe oublié (PRD, Exclus).

## References

- parent — docs/initiative-nova-assist/tickets/epic-socle-acces/epic-socle-acces.md, section Requirements
- design — docs/ux-nova-assist/EXPERIENCE.md, écran 1 Connexion, tableau des états
- design — docs/ux-nova-assist/DESIGN.md, Colors, Typography, `button-primary`
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-1, AD-13, Stack, Arborescence de départ

## Notes

- Étapes humaines : appliquer les migrations 01 et 02 dans Supabase, créer le compte de Léa et le lier à CLI-001, créer le projet Vercel et y déclarer les variables publiques.
- Jusqu'à la story 3.1, la connexion mène à Mon espace ; 3.1 fait de la Conversation la page d'arrivée.
- Contrôle complémentaire : après build, rechercher `sb_secret_` et `sk-` dans `.next/static` : zéro occurrence.
