---
id: 4
type: story
title: "L'assistant me prévient quand il ne peut pas consulter mes commandes"
parent: epic-conversation-agent
covers: [R5]
after: [2]
refined: true
hitl: true
risk: high
---

# L'assistant me prévient quand il ne peut pas consulter mes commandes

## Description

En tant que client, je veux être prévenu honnêtement quand mes commandes sont momentanément inaccessibles afin de ne pas recevoir d'information inventée. Elle met en place les pannes simulées côté serveur (AD-11) et la première alerte d'erreur honnête.

## Requirements

Verify: Sur Preview avec la panne orders_503, « Où en est CMD-0001 ? » affiche l'alerte « Je ne peux pas consulter vos commandes pour le moment. Rien n'a été modifié. » avec « Réessayer », sans aucun statut.

1. **Panne signalée** (R5 · TEST-16)
   **Étant donné** une Preview en APP_ENV=test avec la panne orders_503
   **Quand** Léa écrit « Où en est CMD-0001 ? »
   **Alors** une alerte rouge affiche « Je ne peux pas consulter vos commandes pour le moment. Rien n'a été modifié. » et « Réessayer »
   **Et** aucun statut ni aucune date n'apparaît

2. **Relais proposé** (R5)
   **Étant donné** la même panne
   **Quand** l'agent répond
   **Alors** son texte propose de transmettre la demande à un conseiller

3. **Mon espace aussi** (R5)
   **Étant donné** la même panne
   **Quand** Léa ouvre Mes commandes
   **Alors** elle voit « Impossible de charger vos commandes pour le moment. » et aucune ancienne liste

4. **Retour à la normale** (R5)
   **Étant donné** la panne levée
   **Quand** Léa clique « Réessayer »
   **Alors** elle obtient « livrée »

5. **Production protégée** (R5 · AD-11)
   **Étant donné** la production en APP_ENV=production avec FAULT_INJECTION déclarée
   **Quand** Léa pose la même question
   **Alors** aucune panne ne se produit

## Boundaries

- Aucun bouton, menu ou paramètre visible ne permet de simuler une panne (PRD, Exclus).
- Le bouton « Transmettre à un conseiller » de cette alerte arrive en 4.6.

## References

- parent — docs/initiative-nova-assist/tickets/epic-conversation-agent/epic-conversation-agent.md, section Requirements
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-8, AD-11, AD-12
- design — docs/ux-nova-assist/EXPERIENCE.md, écran 2 (erreur : outil indisponible), Confiance et honnêteté
- tests — kit/Autoevaluation/30-tests-avec-attendus.md, TEST-16

## Notes

- Étape humaine : déployer une Preview Vercel avec APP_ENV=test et FAULT_INJECTION=orders_503.
