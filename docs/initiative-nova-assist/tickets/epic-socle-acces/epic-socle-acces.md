---
id: 1
type: epic
title: "Socle et accès sécurisé"
parent: initiative-nova-assist
covers: [R1, R2]
sources: []
companions: []
after: []
refined: true
risk: high
---

# Socle et accès sécurisé

## Description

Un client se connecte sur l'application déployée, n'atteint son espace qu'avec une session valide et ne voit que le client auquel l'administration a lié son compte. L'epic monte aussi le socle commun : composants shadcn/ui aux jetons de `DESIGN.md`, client Supabase serveur, `proxy.ts`, déploiement Vercel.

## Outcome

Un client de démonstration se connecte sur la version déployée et arrive dans un espace qui ne parle que de lui ; un visiteur déconnecté ne voit rien.

## Requirements

- R1 (parent R1) : un client se connecte par e-mail et mot de passe ; déconnecté, toute page de l'espace client renvoie à la connexion, sans donnée affichée.
- R2 (parent R2) : un compte n'accède qu'aux données du client auquel l'administration l'a lié, sans formulaire pour choisir un client ou un rôle. Ici : l'identité affichée et l'état « compte non activé » ; la preuve sur les commandes revient à epic-mes-commandes.

## Constraints

- RULE-2 : identité tirée de la session vérifiée côté serveur (AD-1) ; `proxy.ts` rafraîchit la session et redirige, il n'autorise rien.
- RULE-16 : seules l'URL Supabase et la clé publiable portent le préfixe `NEXT_PUBLIC_` (AD-13).
- RULE-17 : erreurs au format unique `{ error: { code, message, retryable } }` (AD-12).

## Done when

- Léa (CLI-001) se connecte sur l'adresse de production Vercel et voit son nom dans la barre supérieure.
- Déconnecté, chaque adresse de l'espace client renvoie à `/connexion` sans afficher de donnée, et chaque route `/api/*` répond 401.
- Un compte non lié à un client voit « Votre compte n'est pas encore activé. Contactez le support. » et rien d'autre.
- Les comptes de démonstration du kit existent et sont liés chacun à son client.

## Boundaries

- Pas d'inscription libre ni de mot de passe oublié (PRD, Exclus).
- Les listes de Mon espace appartiennent à epic-mes-commandes, epic-relais-ticket et epic-retour-confirme.
- Touch point : Supabase et Vercel sont configurés ici pour toute l'initiative.

## References

- parent — docs/initiative-nova-assist/initiative-nova-assist.md, section Requirements
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-1, AD-2, AD-12, AD-13, Arborescence de départ
- design — docs/ux-nova-assist/EXPERIENCE.md, écran 1 Connexion, Compte non activé, Session expirée
- design — docs/ux-nova-assist/DESIGN.md, Colors, Typography, Components

## Notes

- Decision: 2026-11-29 — tracer bullet : story 1, la connexion de Léa sur la version déployée.
- Decision: 2026-11-29 — jusqu'à l'epic 3, la connexion mène à Mon espace ; la story 3.1 fait de la Conversation la page d'arrivée.
- Decision: 2026-11-29 — 3 stories : pas de balayage de refactorisation (BMAD l'impose au-delà de 3).
