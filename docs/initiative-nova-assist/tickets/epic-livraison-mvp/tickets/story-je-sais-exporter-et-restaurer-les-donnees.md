---
id: 3
type: story
title: "Je sais exporter et restaurer les données"
parent: epic-livraison-mvp
covers: [R1]
after: [1]
refined: true
hitl: true
risk: medium
---

# Je sais exporter et restaurer les données

## Description

En tant que porteur du projet, je veux exporter les données et les restaurer dans un environnement de test afin de pouvoir revenir en arrière avant la livraison. Elle garantit un retour arrière possible avant la livraison.

## Requirements

Verify: Un export restauré dans un environnement de test redonne à Léa les mêmes commandes, retours et tickets qu'avant l'export.

1. **Export restauré** (R1)
   **Étant donné** des retours et tickets de Léa
   **Quand** un export est restauré dans un environnement de test
   **Alors** Léa y voit les mêmes commandes, retours et tickets qu'avant l'export

2. **Production intacte** (R1)
   **Étant donné** la restauration en test
   **Quand** on ouvre la production
   **Alors** rien n'y a changé

3. **Procédure écrite** (R1)
   **Étant donné** le README
   **Quand** un autre développeur le suit
   **Alors** il refait l'export et la restauration sans aide

## References

- parent — docs/initiative-nova-assist/tickets/epic-livraison-mvp/epic-livraison-mvp.md, section Requirements
- prd — docs/prd-nova-assist/prd-nova-assist.md, Données et conformité
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, Environnements

## Notes

- Exception à la règle « En tant que client » décidée le 2026-11-29.
