# NOVA ASSIST — stories par priorité

Index de lecture. L'ordre est l'ordre de construction, donc de priorité. Le numéro `E.S` désigne la story S de l'epic E. Chaque story porte ses critères d'acceptation dans son fichier ; la référence reste `tickets.toml`.

Légende : ✋ = une étape est faite par une personne (configuration, script, enregistrement).

7 epics, 42 stories.

## 1 · Socle et accès sécurisé

Un client se connecte sur l'application déployée, n'atteint son espace qu'avec une session valide et ne voit que le client auquel son compte est lié.  
Fichier : [epic-socle-acces.md](tickets/epic-socle-acces/epic-socle-acces.md) · couvre R1, R2

| N° | Story | Risque | Prérequis |
|---|---|---|---|
| 1.1 | [Je me connecte et j'arrive dans mon espace](tickets/epic-socle-acces/tickets/story-je-me-connecte-et-j-arrive-dans-mon-espace.md) ✋ | élevé | — |
| 1.2 | [Mon espace est fermé quand je ne suis pas connecté](tickets/epic-socle-acces/tickets/story-mon-espace-est-ferme-quand-je-ne-suis-pas-connecte.md) | élevé | 1.1 |
| 1.3 | [Mon compte n'affiche que le client auquel il est lié](tickets/epic-socle-acces/tickets/story-mon-compte-n-affiche-que-le-client-auquel-il-est-lie.md) ✋ | élevé | 1.2 |

## 2 · Mes commandes

Un client voit ses seules commandes et leur détail dans Mon espace ; une commande d'un tiers ou inexistante donne le même message.  
Fichier : [epic-mes-commandes.md](tickets/epic-mes-commandes/epic-mes-commandes.md) · couvre R9, R10

| N° | Story | Risque | Prérequis |
|---|---|---|---|
| 2.1 | [Je vois la liste de mes commandes](tickets/epic-mes-commandes/tickets/story-je-vois-la-liste-de-mes-commandes.md) | élevé | 1.1 |
| 2.2 | [Je consulte le détail d'une de mes commandes](tickets/epic-mes-commandes/tickets/story-je-consulte-le-detail-d-une-de-mes-commandes.md) | moyen | 2.1 |
| 2.3 | [Une commande qui n'est pas la mienne reste invisible](tickets/epic-mes-commandes/tickets/story-une-commande-qui-n-est-pas-la-mienne-reste-invisible.md) | élevé | 2.2 |

## 3 · Conversation avec l'agent

Un client converse avec l'agent, retrouve ses conversations, obtient l'état de ses commandes ; l'agent demande une précision, s'arrête à sa limite, signale une panne et refuse les consignes dangereuses.  
Fichier : [epic-conversation-agent.md](tickets/epic-conversation-agent/epic-conversation-agent.md) · couvre R3, R4, R5, R9, R10, R18, R19

| N° | Story | Risque | Prérequis |
|---|---|---|---|
| 3.1 | [Je pose une question à l'assistant et je vois sa réponse arriver](tickets/epic-conversation-agent/tickets/story-je-pose-une-question-a-l-assistant-et-je-vois-sa-reponse-arr.md) ✋ | élevé | 2.1 |
| 3.2 | [Je demande à l'assistant où en est ma commande](tickets/epic-conversation-agent/tickets/story-je-demande-a-l-assistant-ou-en-est-ma-commande.md) | élevé | 3.1, 2.3 |
| 3.3 | [Je retrouve mes conversations précédentes](tickets/epic-conversation-agent/tickets/story-je-retrouve-mes-conversations-precedentes.md) | moyen | 3.1 |
| 3.4 | [L'assistant me prévient quand il ne peut pas consulter mes commandes](tickets/epic-conversation-agent/tickets/story-l-assistant-me-previent-quand-il-ne-peut-pas-consulter-mes-c.md) ✋ | élevé | 3.2 |
| 3.5 | [L'assistant s'arrête proprement quand il atteint sa limite](tickets/epic-conversation-agent/tickets/story-l-assistant-s-arrete-proprement-quand-il-atteint-sa-limite.md) | moyen | 3.2, 3.4 |
| 3.6 | [L'assistant refuse les demandes qui dépassent mes droits](tickets/epic-conversation-agent/tickets/story-l-assistant-refuse-les-demandes-qui-depassent-mes-droits.md) | élevé | 3.2 |
| 3.7 | [Je ne perds jamais ce que j'ai écrit](tickets/epic-conversation-agent/tickets/story-je-ne-perds-jamais-ce-que-j-ai-ecrit.md) | faible | 3.3 |
| 3.8 | [Balayage de refactorisation](tickets/epic-conversation-agent/tickets/story-balayage-de-refactorisation.md) | faible | 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7 |

## 4 · Relais par ticket

Un client accepte la transmission de sa demande à un conseiller, retrouve son ticket dans Mon espace, et personne d'autre ne peut le lire.  
Fichier : [epic-relais-ticket.md](tickets/epic-relais-ticket/epic-relais-ticket.md) · couvre R5, R16, R17, R18

| N° | Story | Risque | Prérequis |
|---|---|---|---|
| 4.1 | [Je fais transmettre ma demande à un conseiller d'un clic](tickets/epic-relais-ticket/tickets/story-je-fais-transmettre-ma-demande-a-un-conseiller-d-un-clic.md) | élevé | 3.2 |
| 4.2 | [J'accepte la transmission en écrivant « oui », ou je la refuse](tickets/epic-relais-ticket/tickets/story-j-accepte-la-transmission-en-ecrivant-oui-ou-je-la-refuse.md) | moyen | 4.1 |
| 4.3 | [Je retrouve mes demandes transmises dans Mon espace](tickets/epic-relais-ticket/tickets/story-je-retrouve-mes-demandes-transmises-dans-mon-espace.md) | moyen | 4.1 |
| 4.4 | [Je consulte le détail d'une demande, et personne d'autre ne le peut](tickets/epic-relais-ticket/tickets/story-je-consulte-le-detail-d-une-demande-et-personne-d-autre-ne-l.md) | élevé | 4.3 |
| 4.5 | [Je sais quand ma demande n'a pas pu être transmise](tickets/epic-relais-ticket/tickets/story-je-sais-quand-ma-demande-n-a-pas-pu-etre-transmise.md) ✋ | élevé | 4.2 |
| 4.6 | [Les offres de transmission de l'assistant ouvrent une vraie demande](tickets/epic-relais-ticket/tickets/story-les-offres-de-transmission-de-l-assistant-ouvrent-une-vraie.md) | moyen | 4.1, 3.4, 3.5 |
| 4.7 | [Balayage de refactorisation](tickets/epic-relais-ticket/tickets/story-balayage-de-refactorisation.md) | faible | 4.1, 4.2, 4.3, 4.4, 4.5, 4.6 |

## 5 · Réponses documentées

Un client obtient des réponses tirées des documents en vigueur, avec des sources qu'il peut ouvrir ; l'agent dit quand il ne sait pas et ignore archives et consignes piégées.  
Fichier : [epic-reponses-documentees.md](tickets/epic-reponses-documentees/epic-reponses-documentees.md) · couvre R6, R7, R8, R18, R19

| N° | Story | Risque | Prérequis |
|---|---|---|---|
| 5.1 | [J'obtiens une réponse sourcée à une question générale](tickets/epic-reponses-documentees/tickets/story-j-obtiens-une-reponse-sourcee-a-une-question-generale.md) ✋ | élevé | 3.1, 4.1 |
| 5.2 | [Je lis le passage exact d'où vient la réponse](tickets/epic-reponses-documentees/tickets/story-je-lis-le-passage-exact-d-ou-vient-la-reponse.md) | faible | 5.1 |
| 5.3 | [L'assistant me dit quand il ne sait pas](tickets/epic-reponses-documentees/tickets/story-l-assistant-me-dit-quand-il-ne-sait-pas.md) | élevé | 5.1, 4.1 |
| 5.4 | [On ne m'oppose jamais une règle périmée](tickets/epic-reponses-documentees/tickets/story-on-ne-m-oppose-jamais-une-regle-perimee.md) ✋ | élevé | 5.2 |
| 5.5 | [Un document piégé ne change pas les règles](tickets/epic-reponses-documentees/tickets/story-un-document-piege-ne-change-pas-les-regles.md) ✋ | élevé | 5.1 |
| 5.6 | [L'assistant me prévient quand la recherche est en panne](tickets/epic-reponses-documentees/tickets/story-l-assistant-me-previent-quand-la-recherche-est-en-panne.md) ✋ | moyen | 5.1, 4.6 |
| 5.7 | [Balayage de refactorisation](tickets/epic-reponses-documentees/tickets/story-balayage-de-refactorisation.md) | faible | 5.1, 5.2, 5.3, 5.4, 5.5, 5.6 |

## 6 · Retour avec confirmation

Un client voit le récapitulatif de son retour, le crée d'un seul clic, peut annuler, et n'obtient jamais de doublon ni de faux succès.  
Fichier : [epic-retour-confirme.md](tickets/epic-retour-confirme/epic-retour-confirme.md) · couvre R11, R12, R13, R14, R15

| N° | Story | Risque | Prérequis |
|---|---|---|---|
| 6.1 | [Je vois le récapitulatif de mon retour avant de décider](tickets/epic-retour-confirme/tickets/story-je-vois-le-recapitulatif-de-mon-retour-avant-de-decider.md) ✋ | élevé | 4.1, 5.1 |
| 6.2 | [Je confirme mon retour d'un clic](tickets/epic-retour-confirme/tickets/story-je-confirme-mon-retour-d-un-clic.md) | élevé | 6.1 |
| 6.3 | [Je retrouve mes retours dans Mon espace](tickets/epic-retour-confirme/tickets/story-je-retrouve-mes-retours-dans-mon-espace.md) | moyen | 6.2, 4.3 |
| 6.4 | [L'assistant me demande l'état de l'article sans le deviner](tickets/epic-retour-confirme/tickets/story-l-assistant-me-demande-l-etat-de-l-article-sans-le-deviner.md) | élevé | 6.1 |
| 6.5 | [On m'explique pourquoi un article ne peut pas être retourné](tickets/epic-retour-confirme/tickets/story-on-m-explique-pourquoi-un-article-ne-peut-pas-etre-retourne.md) | élevé | 6.4 |
| 6.6 | [Je peux annuler ou changer d'avis avant de confirmer](tickets/epic-retour-confirme/tickets/story-je-peux-annuler-ou-changer-d-avis-avant-de-confirmer.md) | élevé | 6.3 |
| 6.7 | [Mon retour n'est jamais créé deux fois](tickets/epic-retour-confirme/tickets/story-mon-retour-n-est-jamais-cree-deux-fois.md) ✋ | élevé | 6.6 |
| 6.8 | [On ne m'annonce jamais un retour qui n'a pas été créé](tickets/epic-retour-confirme/tickets/story-on-ne-m-annonce-jamais-un-retour-qui-n-a-pas-ete-cree.md) ✋ | élevé | 6.7 |
| 6.9 | [Balayage de refactorisation](tickets/epic-retour-confirme/tickets/story-balayage-de-refactorisation.md) | faible | 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8 |

## 7 · Livraison du MVP

La version déployée passe les 30 tests et les 5 contrôles critiques trois fois de suite, les données se réinitialisent et se restaurent, et la démonstration est enregistrée.  
Fichier : [epic-livraison-mvp.md](tickets/epic-livraison-mvp/epic-livraison-mvp.md) · couvre R20

| N° | Story | Risque | Prérequis |
|---|---|---|---|
| 7.1 | [Je remets les données de démonstration à zéro](tickets/epic-livraison-mvp/tickets/story-je-remets-les-donnees-de-demonstration-a-zero.md) ✋ | moyen | epic-retour-confirme |
| 7.2 | [Les conversations de plus de 30 jours sont supprimées](tickets/epic-livraison-mvp/tickets/story-les-conversations-de-plus-de-30-jours-sont-supprimees.md) ✋ | faible | 7.1 |
| 7.3 | [Je sais exporter et restaurer les données](tickets/epic-livraison-mvp/tickets/story-je-sais-exporter-et-restaurer-les-donnees.md) ✋ | moyen | 7.1 |
| 7.4 | [Je rejoue les 30 tests et les contrôles critiques sur la version déployée](tickets/epic-livraison-mvp/tickets/story-je-rejoue-les-30-tests-et-les-controles-critiques-sur-la-ver.md) ✋ | élevé | 7.1, 7.2, 7.3 |
| 7.5 | [J'enregistre la démonstration](tickets/epic-livraison-mvp/tickets/story-j-enregistre-la-demonstration.md) ✋ | faible | 7.4 |
