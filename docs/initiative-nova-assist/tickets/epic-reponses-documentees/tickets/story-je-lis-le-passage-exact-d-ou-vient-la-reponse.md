---
id: 2
type: story
title: "Je lis le passage exact d'où vient la réponse"
parent: epic-reponses-documentees
covers: [R1]
after: [1]
refined: true
hitl: false
risk: low
---

# Je lis le passage exact d'où vient la réponse

## Description

En tant que client, je veux ouvrir une source pour lire le passage cité afin de vérifier la réponse par moi-même. Elle ajoute le panneau des sources.

## Requirements

Verify: Un clic (ou Entrée) sur la pastille ouvre le panneau avec titre, version, statut et passage cité mis en évidence ; Échap le ferme ; sous 640 px il s'ouvre en plein écran.


1. **Ouvrir le passage** (R1)
   **Étant donné** une réponse avec une pastille
   **Quand** Sophie clique la pastille ou la sélectionne au clavier et appuie sur Entrée
   **Alors** un panneau s'ouvre à droite avec titre, version, statut et passage cité mis en évidence

2. **Fermer** (R1)
   **Étant donné** le panneau ouvert
   **Quand** Sophie appuie sur Échap
   **Alors** le panneau se ferme et le focus revient sur la pastille

3. **Sur mobile** (R1)
   **Étant donné** un écran de moins de 640 px
   **Quand** Sophie ouvre une pastille
   **Alors** le panneau s'ouvre en plein écran

4. **Chargement et erreur** (R1)
   **Étant donné** un réseau ralenti, puis le réseau coupé (mode hors ligne des outils du navigateur)
   **Quand** Sophie ouvre une pastille
   **Alors** un squelette de 3 lignes précède le passage
   **Et** hors ligne : « Ce passage n'est pas disponible pour le moment. » et « Réessayer », la réponse restant affichée

## Boundaries

- Must not change: les pastilles de la story 1.

## References

- parent — docs/initiative-nova-assist/tickets/epic-reponses-documentees/epic-reponses-documentees.md, section Requirements
- design — docs/ux-nova-assist/EXPERIENCE.md, Panneau des sources, Interaction Primitives
- design — docs/ux-nova-assist/DESIGN.md, Panneau des sources
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-9 (`GET /api/sources/<chunk_id>`)
