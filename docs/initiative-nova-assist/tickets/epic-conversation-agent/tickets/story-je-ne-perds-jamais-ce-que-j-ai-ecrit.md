---
id: 7
type: story
title: "Je ne perds jamais ce que j'ai écrit"
parent: epic-conversation-agent
covers: [R1]
after: [3]
refined: true
hitl: false
risk: low
---

# Je ne perds jamais ce que j'ai écrit

## Description

En tant que client, je veux que mon message soit conservé en cas d'erreur ou de session expirée, et que la conversation reste lisible, afin d'écrire sans crainte. Elle complète la zone de saisie et le défilement décrits par l'UX.

## Requirements

Verify: Un envoi échoué laisse le texte en place avec « Renvoyer » ; après une session expirée puis reconnexion, le texte en cours est restitué ; au-delà de 1 800 caractères un compteur apparaît, et 2 000 est le maximum.


1. **Clavier** (R1)
   **Étant donné** la zone de saisie
   **Quand** Léa appuie sur Entrée, puis sur Maj + Entrée
   **Alors** Entrée envoie le message
   **Et** Maj + Entrée passe à la ligne

2. **Longueur** (R1)
   **Étant donné** un message long
   **Quand** il dépasse 1 800 caractères
   **Alors** un compteur apparaît
   **Et** la saisie s'arrête à 2 000 caractères

3. **Envoi échoué** (R1)
   **Étant donné** le réseau coupé (mode hors ligne des outils du navigateur)
   **Quand** Léa envoie un message
   **Alors** le texte reste dans la zone de saisie avec « Renvoyer »
   **Et** réseau rétabli, « Renvoyer » fait apparaître le message une seule fois dans le fil

4. **Session expirée** (R1)
   **Étant donné** un texte en cours de saisie
   **Quand** la session expire puis Léa se reconnecte
   **Alors** le texte est restitué dans la zone de saisie

5. **Défilement** (R1)
   **Étant donné** une réponse qui arrive
   **Quand** Léa a remonté le fil
   **Alors** le fil ne saute pas
   **Et** un bouton « Nouveau message ↓ » ramène au dernier message

6. **Lecteur d'écran** (R1)
   **Étant donné** VoiceOver actif
   **Quand** une réponse arrive
   **Alors** elle est annoncée, ainsi que le libellé de l'indicateur de réflexion

## Boundaries

- Must not change: la liste des conversations (story 3).

## References

- parent — docs/initiative-nova-assist/tickets/epic-conversation-agent/epic-conversation-agent.md, section Requirements
- design — docs/ux-nova-assist/EXPERIENCE.md, Zone de saisie, Interaction Primitives, Accessibility Floor, Session expirée

## Notes

- Assumption (UX) : le texte en cours est gardé dans le navigateur le temps de la reconnexion.
