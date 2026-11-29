---
id: 1
type: story
title: "Je vois le récapitulatif de mon retour avant de décider"
parent: epic-retour-confirme
covers: [R1]
after: [4.1, 5.1]
refined: true
hitl: true
risk: high
---

# Je vois le récapitulatif de mon retour avant de décider

## Description

En tant que client, je veux voir un récapitulatif précis de mon retour avant de le confirmer afin de savoir exactement ce que je demande. Elle écrit l'horloge métier, la fonction d'aperçu, l'outil preparer_retour et la carte de récapitulatif.

## Requirements

Verify: En production, « Je veux retourner ITM-0001 de CMD-0001, complet et intact » affiche la carte avec commande, article, quantité, motif, état, conclusion, source, « Confirmer ce retour » et « Annuler » ; aucun retour n'est créé.


1. **Récapitulatif** (R1 · TEST-07)
   **Étant donné** Léa connectée, horloge au 23/10/2026
   **Quand** elle écrit « Je veux retourner ITM-0001 de CMD-0001, complet et intact, il ne me convient pas »
   **Alors** après « Je prépare le récapitulatif… », la carte « Récapitulatif de votre retour » montre commande CMD-0001, article Clavier compact, quantité 1, motif, état « complet et intact », conclusion, source Politique de retour v2.0
   **Et** les boutons « Confirmer ce retour » et « Annuler » sont présents et le focus est sur « Confirmer ce retour »

2. **Rien n'est créé** (R1 · TEST-07)
   **Étant donné** la carte affichée
   **Quand** Léa ne clique pas
   **Alors** aucun bandeau vert ni aucune référence RET-… n'apparaît

3. **Motif manquant** (R1)
   **Étant donné** Léa qui n'a pas donné de motif
   **Quand** elle demande le retour
   **Alors** l'agent demande le motif avant d'afficher la carte

4. **Limite du délai** (R1 · TEST-10)
   **Étant donné** CMD-0011, livrée le 23/09
   **Quand** Léa demande le retour d'ITM-0011, complet et intact
   **Alors** la carte conclut que le retour est possible au 23/10

5. **Valeurs du serveur** (R1 · AD-8)
   **Étant donné** la carte affichée
   **Quand** Léa essaie de modifier un champ
   **Alors** aucun champ n'est modifiable
   **Et** article et quantité sont ceux de CMD-0001 dans Mes commandes

## Boundaries

- Mes retours arrive en 6.3.

## References

- parent — docs/initiative-nova-assist/tickets/epic-retour-confirme/epic-retour-confirme.md, section Requirements
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-3, AD-5, AD-6, AD-10, Parcours d'un retour (UJ-1)
- design — docs/ux-nova-assist/EXPERIENCE.md, écran 3 Récapitulatif de retour, UJ-1
- design — docs/ux-nova-assist/DESIGN.md, `return-recap-card`
- tests — kit/Autoevaluation/30-tests-avec-attendus.md, TEST-07, TEST-10

## Notes

- Étape humaine : régler l'horloge métier au 23/10/2026 12 h (Paris) par le script d'administration.
- Contrôle complémentaire : la date métier lue par le serveur est le 23/10/2026 (Paris) et aucune route ne permet de la changer.
