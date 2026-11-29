---
id: 3
type: story
title: "Je retrouve mes conversations précédentes"
parent: epic-conversation-agent
covers: [R1]
after: [1]
refined: true
hitl: false
risk: medium
---

# Je retrouve mes conversations précédentes

## Description

En tant que client, je veux rouvrir une conversation passée ou en commencer une nouvelle afin de reprendre là où je m'étais arrêté. Elle rend visibles l'historique et l'isolation des conversations entre clients.

## Requirements

Verify: Léa voit ses conversations de la plus récente à la plus ancienne, en rouvre une et lit ses messages dans l'ordre ; connectée comme Karim, aucune n'apparaît ; l'adresse d'une conversation de Léa affiche « Conversation introuvable. »


1. **Liste des conversations** (R1)
   **Étant donné** Léa avec plusieurs conversations
   **Quand** elle ouvre la Conversation
   **Alors** ses conversations apparaissent de la plus récente à la plus ancienne
   **Et** la conversation ouverte est mise en évidence

2. **Rouvrir et poursuivre** (R1)
   **Étant donné** la liste affichée
   **Quand** Léa clique une ancienne conversation
   **Alors** ses messages s'affichent dans l'ordre
   **Et** elle peut y écrire un nouveau message

3. **Nouvelle conversation** (R1)
   **Étant donné** une conversation en cours
   **Quand** Léa clique « Nouvelle conversation »
   **Alors** l'écran d'accueil s'affiche
   **Et** l'ancienne conversation reste dans la liste

4. **Isolation** (R1)
   **Étant donné** des conversations de Léa
   **Quand** Karim se connecte puis ouvre l'adresse d'une conversation de Léa
   **Alors** aucune conversation de Léa n'apparaît dans sa liste
   **Et** l'adresse affiche « Conversation introuvable. » et un lien vers une nouvelle conversation

5. **Vide et erreur** (R1)
   **Étant donné** un client sans conversation, puis le réseau coupé (mode hors ligne des outils du navigateur)
   **Quand** il ouvre la Conversation, puis clique « Actualiser » la liste
   **Alors** il voit d'abord « Aucune conversation pour l'instant. » et « Nouvelle conversation »
   **Et** hors ligne : « Impossible de charger vos conversations. » et « Réessayer », la conversation en cours restant affichée

6. **Selon la largeur d'écran** (R1)
   **Étant donné** la Conversation
   **Quand** la fenêtre fait 1 024 px ou plus, puis entre 640 et 1 023 px
   **Alors** la liste est à gauche du fil
   **Et** en dessous, un bouton « Conversations » l'ouvre dans un panneau escamotable

## Boundaries

- Must not change: l'enregistrement des messages (story 1).

## References

- parent — docs/initiative-nova-assist/tickets/epic-conversation-agent/epic-conversation-agent.md, section Requirements
- design — docs/ux-nova-assist/EXPERIENCE.md, Liste des conversations, Responsive & Platform
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-14
