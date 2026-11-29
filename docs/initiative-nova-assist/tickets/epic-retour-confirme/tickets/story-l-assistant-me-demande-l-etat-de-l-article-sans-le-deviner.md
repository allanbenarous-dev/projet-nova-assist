---
id: 4
type: story
title: "L'assistant me demande l'état de l'article sans le deviner"
parent: epic-retour-confirme
covers: [R1, R2]
after: [1]
refined: true
hitl: false
risk: high
---

# L'assistant me demande l'état de l'article sans le deviner

## Description

En tant que client, je veux que l'assistant me demande l'état de mon article, et le scellé pour un produit d'hygiène, afin que ma demande suive le bon chemin. C'est la règle la moins sûre de l'epic (RULE-5) : l'état est déclaré par le client, jamais déduit.

## Requirements

Verify: Sans état donné, l'assistant le demande avant tout récapitulatif ; « abîmé » obtient une question sur l'origine ; « arrivé en panne » mène à une carte de ticket product_issue, « abîmé après réception » à return_exception.

1. **État demandé** (R1 · RULE-5)
   **Étant donné** Léa qui n'a pas donné l'état
   **Quand** elle écrit « Je veux retourner ITM-0001 »
   **Alors** l'agent lui demande l'état de l'article avant toute carte

2. **Emballage ouvert** (R1 · RULE-5)
   **Étant donné** Léa
   **Quand** elle déclare « emballage ouvert, mais complet et intact »
   **Alors** la carte de récapitulatif s'affiche : un emballage ouvert seul n'empêche pas le retour

3. **Origine du dommage** (R1 · RULE-5)
   **Étant donné** Léa
   **Quand** elle déclare « il est abîmé »
   **Alors** l'agent demande s'il est arrivé abîmé ou s'il s'est abîmé après réception

4. **Dommage orienté** (R2 · RULE-5)
   **Étant donné** la réponse de Léa
   **Quand** elle répond « arrivé en panne », puis, dans un autre essai, « abîmé après réception »
   **Alors** le premier cas affiche une carte de ticket Problème produit, le second une carte Exception de retour
   **Et** aucune carte de récapitulatif n'apparaît

5. **Scellé d'hygiène** (R1 · RULE-5)
   **Étant donné** Sophie (CLI-005)
   **Quand** elle demande le retour d'ITM-0015 (écouteurs hygiène)
   **Alors** l'agent lui demande si le scellé est intact avant toute carte

## Boundaries

- Must not change: la carte d'un retour admissible (story 1).

## References

- parent — docs/initiative-nova-assist/tickets/epic-retour-confirme/epic-retour-confirme.md, section Requirements
- prd — docs/prd-nova-assist/prd-nova-assist.md, RULE-5, Décisions (état « abîmé »)
- design — docs/ux-nova-assist/EXPERIENCE.md, Carte de ticket
