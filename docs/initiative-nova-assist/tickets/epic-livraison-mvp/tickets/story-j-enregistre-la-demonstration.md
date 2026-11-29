---
id: 5
type: story
title: "J'enregistre la démonstration"
parent: epic-livraison-mvp
covers: [R3]
after: [4]
refined: true
hitl: true
risk: low
---

# J'enregistre la démonstration

## Description

En tant que porteur du projet, je veux enregistrer une démonstration de 10 à 15 minutes sur la version déployée afin de montrer les quatre parcours. Elle clôt l'initiative par la preuve SM-4.

## Requirements

Verify: La vidéo dure 10 à 15 minutes et montre UJ-1 (Léa), UJ-2 (Karim), UJ-3 (Sophie) et UJ-4 (Hugo) sur l'adresse de production.

1. **Quatre parcours** (R3 · SM-4)
   **Étant donné** la version de production
   **Quand** on enregistre la démonstration
   **Alors** la vidéo dure 10 à 15 minutes et montre UJ-1 (Léa), UJ-2 (Karim), UJ-3 (Sophie) et UJ-4 (Hugo)

2. **Preuves à l'écran** (R3)
   **Étant donné** la vidéo
   **Quand** on la regarde
   **Alors** chaque retour et ticket créé y est montré dans Mon espace avec sa référence

3. **Données fictives** (R3 · RULE-14)
   **Étant donné** la vidéo
   **Quand** on la regarde
   **Alors** aucune donnée personnelle réelle n'y apparaît

## References

- parent — docs/initiative-nova-assist/tickets/epic-livraison-mvp/epic-livraison-mvp.md, section Requirements
- prd — docs/prd-nova-assist/prd-nova-assist.md, Utilisateurs et parcours
- design — docs/ux-nova-assist/EXPERIENCE.md, Key Flows

## Notes

- Exception à la règle « En tant que client » décidée le 2026-11-29.
