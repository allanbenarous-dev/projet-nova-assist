# Revue — grille de planification (rubric-planning)

**Verdict.** Le PRD est prêt à servir de base : décisions tranchées, exigences vérifiables à l'écran, périmètre honnête. Il dépasse son plafond de longueur (≈ 3 600 mots pour 3 000) et contient une règle mal définie.

**Les trois corrections qui comptent**
1. Ramener le corps sous 3 000 mots : supprimer les redites entre « Comportement de l'IA », FR-19 et les règles ; resserrer les sources, la vision, les non-objectifs, les données et les décisions.
2. Définir RULE-1 comme les autres règles (aujourd'hui seulement citée dans un titre).
3. Marquer comme hypothèse la conservation des aperçus, retours, tickets et traces : seule la durée des conversations (30 jours) a été décidée.

## Constats par dimension

| Dimension | Note | Constat | Lieu | Correction |
|---|---|---|---|---|
| Prêt à décider | solide | Décisions et alternatives écartées explicites | Décisions | — |
| Mérité | correct | Liste « ne doit jamais » redit FR-13, FR-15, FR-19 et RULE-1 ; tableau des sources long | Comportement de l'IA, Objet | Renvoyer aux ids au lieu de répéter (moyen) |
| Vérifiable | solide | Chaque FR a un critère à l'écran et ses tests | Fonctions | — |
| Périmètre honnête | correct | Durées de conservation hors conversations inférées, non taguées | Données et conformité | Ajouter une hypothèse H5 (élevé) |
| Utilisable ensuite | correct | RULE-1 non défini ; longueur au-dessus du plafond | Règles ; ensemble | Définir RULE-1 (élevé) ; couper (élevé) |

## « Terminé quand »

- Chaque FR vérifiable et rattaché à un parcours ou un besoin : oui (FR-1, FR-2, FR-5 rattachés au besoin de sécurité et de robustesse).
- Chaque étape de parcours a son FR : oui.
- Non-objectifs et exclusions explicites : oui.
- Contre-indicateurs nommés : oui (SM-5, SM-6).
- Rien d'inventé pour remplir : à corriger (conservation des données, voir H5).
