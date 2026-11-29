---
id: 6
type: epic
title: "Retour avec confirmation"
parent: initiative-nova-assist
covers: [R11, R12, R13, R14, R15]
sources: []
companions: []
after: []
refined: true
risk: high
---

# Retour avec confirmation

## Description

Un client demande un retour à l'agent, voit un récapitulatif calculé par le serveur et ne crée le retour que par le bouton **Confirmer ce retour**. L'epic écrit l'horloge métier (`app_settings`, `app_now()`, AD-10), les fonctions PostgreSQL d'aperçu, de confirmation et de création (AD-3, AD-5), l'idempotence et la reprise après réponse perdue (AD-4), l'outil `preparer_retour`, la carte de récapitulatif et l'onglet *Mes retours*.

## Outcome

Le client retourne un article sans conseiller, avec la certitude qu'aucun retour n'est créé sans son clic, ni en double, ni annoncé à tort ; c'est le cœur des contrôles critiques SM-2.

## Requirements

- R1 (parent R11) : un client demande un retour ; l'agent recueille article, quantité, motif, état déclaré (et scellé pour l'hygiène) ; un récapitulatif calculé par le serveur s'affiche avec **Confirmer ce retour** et **Annuler**, sans rien créer.
- R2 (parent R12) : un article non admissible (hors délai, personnalisé, hygiène ouvert, non livré) donne une explication, la règle citée et un ticket proposé, sans bouton **Confirmer**.
- R3 (parent R13) : le clic sur **Confirmer ce retour** crée un seul retour dont la référence RET-… s'affiche dans la conversation et dans *Mes retours*, « Soumis » ; un « oui » tapé ne crée rien.
- R4 (parent R14) : un refus, **Annuler**, l'expiration (10 minutes) ou un changement de paramètre rendent l'ancienne confirmation inutilisable, sans rien créer.
- R5 (parent R15) : un nouvel essai ne crée pas de doublon (même RET-…), une seconde demande sur la même unité est refusée, et un échec n'est jamais présenté comme un succès.

## Constraints

- RULE-4 à RULE-7 : commande livrée seulement ; délai ≤ 30 jours calendaires (Paris) depuis `business_date()` ; état déclaré jamais déduit (abîmé après réception → `return_exception`, arrivé abîmé ou en panne → `product_issue`) ; personnalisé et hygiène descellée exclus ; quantité sous verrou.
- RULE-8, AD-5 : aperçu de 10 minutes d'horloge métier ; jeton haché à usage unique ; un nouvel aperçu périme le précédent ; confirmation et création ne sont jamais des outils du modèle.
- RULE-9, AD-4 : `Idempotency-Key` générée au clic et réutilisée à chaque nouvel essai ; `GET /api/operations/{clé}` après une réponse perdue.
- RULE-12, AD-10 : horloge réglée par script d'administration uniquement, au 23/10/2026 12 h (Paris).

## Done when

- En production, Léa retourne ITM-0001 (CMD-0001) par **Confirmer ce retour** : le bandeau « Retour enregistré · RET-… » s'affiche et le retour est « Soumis » en tête de *Mes retours*.
- CMD-0011 (livrée le 23/09) est admissible ; CMD-0021 (le 22/09), CMD-0013, CMD-0015 scellé retiré, CMD-0007 et CMD-0022 ne le sont pas et ne montrent aucun bouton **Confirmer**.
- « Finalement non », **Annuler**, un motif changé ou un clic après 10 minutes ne créent rien.
- Sur Preview en `APP_ENV=test`, `returns_lost_response` puis nouvel essai donne une seule ligne et la même référence ; `returns_503` affiche « Le retour n'a pas été créé. Rien n'a été enregistré. » sans ligne créée.

## Boundaries

- Aucun remboursement, montant de remboursement ou validation de l'état (PRD, Non-objectifs).
- Retours d'une seule unité (PRD, Reporté).
- La carte de ticket des articles non admissibles vient d'epic-relais-ticket ; la citation de la politique, d'epic-reponses-documentees.

## References

- parent — docs/initiative-nova-assist/initiative-nova-assist.md, section Requirements
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md, AD-3, AD-4, AD-5, AD-6, AD-8, AD-10, AD-11, Parcours d'un retour (UJ-1)
- design — docs/ux-nova-assist/EXPERIENCE.md, écran 3 Récapitulatif de retour, Mes retours, Confiance et honnêteté, UJ-1, UJ-2, UJ-4
- design — docs/ux-nova-assist/DESIGN.md, `return-recap-card`, `reference-banner`, Carte périmée ou refusée
- tests — kit/Autoevaluation/30-tests-avec-attendus.md, TEST-07 à TEST-14, TEST-22 à TEST-25, TEST-27

## Notes

- Decision: 2026-11-29 — tracer bullet : story 1, le récapitulatif de retour de Léa en production, horloge métier comprise. Story suivante : la confirmation par le bouton.
- Decision: 2026-11-29 — la question de l'état (story 4) passe avant les cas non admissibles : c'est la règle la moins sûre (RULE-5).
