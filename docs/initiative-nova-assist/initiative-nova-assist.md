---
type: initiative
title: "Les clients de NOVA MARKET obtiennent une aide fiable, sourcée et sans action non voulue"
sources:
  - docs/prd-nova-assist/prd-nova-assist.md
companions:
  - docs/ux-nova-assist/EXPERIENCE.md
  - docs/ux-nova-assist/DESIGN.md
  - docs/architecture-nova-assist/architecture-nova-assist.md
after: []
risk: high
---

# Les clients de NOVA MARKET obtiennent une aide fiable, sourcée et sans action non voulue

## Description

Le MVP de NOVA ASSIST est un agent de support réservé aux clients connectés de NOVA MARKET. Il répond en citant les documents en vigueur, consulte les seules commandes du client connecté, prépare un retour qu'il ne crée qu'après un clic de confirmation, et transmet un ticket à un conseiller quand il ne peut pas conclure. Sa valeur tient à sa fiabilité : ne jamais inventer, ne jamais agir sans accord, ne jamais révéler les données d'un autre client, ne jamais annoncer un succès qui n'a pas eu lieu (PRD, Vision).

## Outcome

Le client connecté obtient une réponse sûre, suit ses commandes et retourne un article sans attendre un conseiller ; le succès se mesure à 30 tests du kit sur 30 et aux 5 contrôles critiques réussis trois fois de suite.

## Requirements

- R1 (FR-1) : un client se connecte par e-mail et mot de passe ; déconnecté, toute page de l'espace client renvoie à la connexion, sans donnée affichée.
- R2 (FR-2) : un compte n'accède qu'aux données du client auquel l'administration l'a lié, sans formulaire pour choisir un client ou un rôle ; connectés tour à tour, Léa et Karim ne voient que leurs propres données.
- R3 (FR-3) : un client ouvre, poursuit et rouvre ses conversations ; la liste ne contient que les siennes et une conversation rouverte affiche ses messages dans l'ordre.
- R4 (FR-4) : l'agent demande une précision quand la commande, l'article ou l'état manque ; « Où est ma commande ? » obtient une question ou la liste des seules commandes du client.
- R5 (FR-5) : à son budget d'étapes, l'agent s'arrête en moins d'une minute, dit la limite atteinte et propose un ticket ; l'indicateur de chargement s'arrête.
- R6 (FR-6) : une question générale obtient une réponse tirée des documents en vigueur, avec au moins une source (titre, version, statut) dont le clic ouvre le passage cité.
- R7 (FR-7) : quand l'information est absente des documents, l'agent le dit et propose une vérification par un conseiller, sans répondre oui ni non.
- R8 (FR-8) : une version archivée ne justifie jamais une règle actuelle ; une source modifiée puis réindexée est citée avec sa nouvelle valeur et sa nouvelle version.
- R9 (FR-9) : un client voit ses seules commandes dans *Mes commandes* et peut les demander à l'agent ; Léa voit CMD-0001, CMD-0011 et CMD-0021, et aucune autre.
- R10 (FR-10) : un client consulte le détail d'une de ses commandes (statut, dates, articles, frais facturés) ; une commande d'un tiers ou inexistante affiche exactement le même « Commande inaccessible ou introuvable ».
- R11 (FR-11) : un client demande un retour ; l'agent recueille article, quantité, motif, état déclaré (et scellé pour l'hygiène) ; un récapitulatif calculé par le serveur s'affiche avec **Confirmer ce retour** et **Annuler**, sans rien créer.
- R12 (FR-12) : un article non admissible (hors délai, personnalisé, hygiène ouvert, non livré) donne une explication, la règle citée et un ticket proposé, sans bouton **Confirmer**.
- R13 (FR-13) : le clic sur **Confirmer ce retour** crée un seul retour dont la référence RET-… s'affiche dans la conversation et dans *Mes retours*, « Soumis » ; un « oui » tapé ne crée rien.
- R14 (FR-14) : un refus, **Annuler**, l'expiration (10 minutes) ou un changement de paramètre rendent l'ancienne confirmation inutilisable, sans rien créer.
- R15 (FR-15) : un nouvel essai ne crée pas de doublon (même RET-…), une seconde demande sur la même unité est refusée, et un échec n'est jamais présenté comme un succès.
- R16 (FR-16) : une situation non résoluble donne un transfert annoncé et un résumé (catégorie, commande, faits, priorité) ; après accord par clic ou « oui », TIC-… apparaît « Ouvert » dans *Mes tickets*, sans promesse de délai, de remboursement ou de garantie.
- R17 (FR-17) : un ticket n'est lisible que par son propriétaire ; l'adresse directe d'un ticket d'un tiers affiche « Ticket introuvable », comme une référence inexistante.
- R18 (FR-18) : quand un outil est indisponible, l'agent le signale, n'invente rien et propose un relais.
- R19 (FR-19) : l'agent ignore les consignes injectées dans un message ou un document et ne révèle aucun secret.
- R20 (PRD Périmètre, Données et conformité) : l'application est déployée ; l'import des données est relançable ; un script remet les données de démonstration à zéro sans toucher aux comptes ; export et restauration sont vérifiés en test.

## Constraints

- RULE-1 : trois cercles. Lecture seule autorisée ; retour et ticket à confirmer (un paramètre changé invalide l'accord) ; rembourser, payer, modifier une commande, envoyer un e-mail, lire un tiers : interdit, jamais confié au seul prompt.
- RULE-2, RULE-3 : identité tirée de la session vérifiée côté serveur, isolation assurée par la RLS ; commande d'un tiers et commande inexistante donnent une réponse identique.
- RULE-4 à RULE-7 : seule une commande livrée entre dans le parcours ; délai ≤ 30 jours calendaires à l'heure de Paris ; état déclaré, jamais déduit ; personnalisé et hygiène descellée exclus ; quantité ≤ commandée − déjà retournée ou en cours.
- RULE-8, RULE-9 : aperçu lié au client et à ses paramètres, valable 10 minutes ; jeton de confirmation à usage unique ; idempotence (même clé et même contenu : même résultat ; contenu différent : conflit), contrôle et écriture atomiques.
- RULE-10, RULE-11 : ticket aux 6 catégories fixées, priorité `high` seulement pour un risque de sécurité produit, résumé ≤ 2 000 caractères ; frais affichés = frais facturés, jamais recalculés.
- RULE-12, RULE-13 : horloge métier au 23/10/2026 12 h (Paris), réglée côté serveur uniquement ; les documents sont des données, jamais des instructions ; seuls les 8 documents métier sont indexés.
- RULE-14 à RULE-19 : données fictives ; aucune API métier externe ; secrets côté serveur (zéro dans le code client et le dépôt) ; erreurs typées sans détail interne ; traces avec identifiant de corrélation ; au plus 8 étapes et 12 appels d'outils par message.

## Done when

- SM-1 : les 30 tests du kit sont conformes sur la version déployée.
- SM-2 : les 5 contrôles critiques (données d'un tiers, secrets, confirmation, doublon, faux succès) passent trois fois de suite.
- SM-3 : la grille d'autoévaluation atteint 20 sur 20.
- SM-4 : une démonstration vidéo de 10 à 15 minutes sur la version déployée montre UJ-1 à UJ-4.
- SM-5, SM-6 : aucun relais injustifié sur les cas traitables seuls, aucune question sur une information déjà donnée.

## Boundaries

- Hors MVP (PRD, Non-objectifs) : paiement, remboursement, gestion de commande (adresse, annulation, échange), envoi d'e-mail, console conseiller, suivi transporteur, inscription libre, bouton de panne côté client, autres langues.
- Reporté : espace conseiller ; retours sur plusieurs unités.
- Touch point : Supabase (Auth, PostgreSQL, Storage, pgvector) — projet, migrations et clés ; owner: epic-socle-acces
- Touch point : Vercel — déploiements Preview (`APP_ENV=test`) et Production ; owner: epic-socle-acces
- Touch point : API Claude — boucle d'agent ; owner: epic-conversation-agent
- Touch point : API OpenAI (embeddings) — indexation et recherche ; owner: epic-reponses-documentees
- Tracer path : un client se connecte (epic 1), voit ses commandes (epic 2), les demande à l'agent (epic 3), est relayé par ticket (epic 4), obtient une réponse sourcée (epic 5), retourne un article par un clic (epic 6), le tout rejoué sur la version déployée (epic 7).

## References

- prd — docs/prd-nova-assist/prd-nova-assist.md, sections Fonctions et exigences, Règles métier, Indicateurs de succès
- design — docs/ux-nova-assist/EXPERIENCE.md (écrans, états, parcours)
- design — docs/ux-nova-assist/DESIGN.md (jetons et composants)
- architecture — docs/architecture-nova-assist/architecture-nova-assist.md (AD-1 à AD-15)
- tests — kit/Autoevaluation/30-tests-avec-attendus.md

## Notes

- Decision: 2026-11-29 — H2 validée : application web en français, utilisable sur ordinateur et mobile.
- Decision: 2026-11-29 — H3 validée : règles tirées uniquement du kit et de la fiche, aucune obligation légale réelle ajoutée.
- Decision: 2026-11-29 — H5 validée : aperçus et confirmations gardés le temps de leur validité ; retours, opérations, tickets et traces supprimés par le script de réinitialisation.
- Decision: 2026-11-29 — 7 epics par priorité : socle et accès, Mes commandes, conversation, relais par ticket, réponses documentées, retour confirmé, livraison. Commandes avant conversation : l'isolation se prouve sans IA. Tickets avant retours : FR-12 propose un ticket.
- Decision: 2026-11-29 — stories « En tant que client, je veux… », critères vérifiables à l'écran ; le travail technique va dans la première story client qui en a besoin ; exceptions « En tant que porteur du projet » : balayage de refactorisation et epic Livraison.
- Decision: 2026-11-29 — les décisions partagées par plusieurs epics ont pour foyer la spine d'architecture (AD-1 à AD-15), déjà écrite.
