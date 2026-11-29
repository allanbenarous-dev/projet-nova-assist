---
id: 1
type: story
title: "Je pose une question à l'assistant et je vois sa réponse arriver"
parent: epic-conversation-agent
covers: [R1]
after: [2.1]
refined: true
hitl: true
risk: high
---

# Je pose une question à l'assistant et je vois sa réponse arriver

## Description

En tant que client, je veux écrire à l'assistant et voir sa réponse s'afficher au fil de l'eau afin d'obtenir de l'aide sans attendre un conseiller. Elle monte la boucle d'agent bornée, le flux d'événements NDJSON, l'enregistrement des messages et des traces.

## Requirements

Verify: En production, après connexion, Léa arrive sur la Conversation (« Bonjour, comment puis-je vous aider ? » et 3 suggestions), envoie un message, voit l'indicateur de réflexion puis la réponse s'écrire.


1. **Accueil** (R1)
   **Étant donné** Léa qui vient de se connecter
   **Quand** la page s'affiche
   **Alors** elle est sur /conversation avec « Bonjour, comment puis-je vous aider ? »
   **Et** trois suggestions : « Où en est ma commande ? », « Je veux retourner un article », « Quels sont les délais de livraison ? »

2. **Réponse au fil de l'eau** (R1)
   **Étant donné** Léa sur la Conversation
   **Quand** elle écrit un message et appuie sur Entrée
   **Alors** son message apparaît à droite, l'indicateur de réflexion affiche l'étape en cours, puis la réponse s'écrit progressivement à gauche
   **Et** la zone de saisie est désactivée pendant la réponse, puis réactivée

3. **Suggestion cliquable** (R1)
   **Étant donné** l'écran d'accueil
   **Quand** Léa clique une suggestion
   **Alors** son texte est envoyé comme un message

4. **Conversation enregistrée** (R1)
   **Étant donné** un échange terminé
   **Quand** Léa recharge la page
   **Alors** l'adresse /conversation/[id] réaffiche ses messages dans l'ordre

5. **Échec honnête** (R1)
   **Étant donné** le réseau coupé (mode hors ligne des outils du navigateur)
   **Quand** Léa envoie un message
   **Alors** un message d'erreur sobre s'affiche et l'indicateur s'arrête
   **Et** aucune réponse n'apparaît comme venant de l'assistant

## Boundaries

- Must not change: Mon espace, atteint par le lien de la barre supérieure.

## References

- parent — docs/initiative-nova-assist/tickets/epic-conversation-agent/epic-conversation-agent.md, section Requirements
- design — docs/ux-nova-assist/EXPERIENCE.md, écran 2 Conversation, Zone de saisie, Indicateur de réflexion, Voice and Tone
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-7, AD-8, AD-13, AD-14

## Notes

- Étape humaine : déclarer ANTHROPIC_API_KEY sur Vercel (Preview et Production).
- Contrôle complémentaire : chaque message enregistré porte un identifiant de corrélation, et la table `traces` ne contient aucun texte saisi par le client.
