# Challenge — Concevoir et déployer NOVA ASSIST avec Next.js et Supabase

Formation : Concevoir et créer un agent IA avec le Vibe Coding

## Le contexte

NOVA MARKET est une entreprise fictive de vente en ligne. Ses clients posent régulièrement des questions sur les produits, la livraison, les commandes et les retours. Pour répondre, le support doit rapprocher des informations documentaires et des données de commande.

L’entreprise souhaite disposer d’un agent IA qui répond de façon fiable, effectue les actions autorisées et prépare un relais humain lorsqu’une situation ne peut pas être résolue automatiquement.

## Votre mission

Concevez, développez avec un assistant de programmation IA et déployez NOVA ASSIST : une application Next.js connectée à Supabase, permettant à un client authentifié d’échanger avec un agent IA qui répond à ses questions, consulte ses commandes et traite une demande de retour après confirmation.

Vous réalisez cette mission en autonomie, à distance, avec les ressources jointes. Vous jouez successivement le rôle du développeur et des utilisateurs de test. Aucun rendez-vous, compte fourni par un tiers, API métier préexistante ou intervention d’un conseiller réel n’est nécessaire pour terminer le projet. Vous créez vos propres environnements et comptes de démonstration. Vous déposez vos livrables et une démonstration enregistrée.

## Le résultat attendu

Un client se connecte et pose sa question dans une interface de conversation. L’agent identifie son besoin, demande les précisions utiles, choisit les outils nécessaires et exploite leurs résultats. Il conserve le contexte utile de l’échange sans mélanger les conversations de plusieurs clients.

Pour les questions générales, il recherche les informations dans les documents de NOVA MARKET et affiche les sources qui justifient sa réponse. Les documents sont découpés en passages, transformés en embeddings et indexés dans Supabase avec pgvector. Le titre, la version et le statut des sources sont conservés. Une version archivée ne doit pas justifier une règle actuelle. L’agent reconnaît les informations absentes au lieu de les inventer.

Pour les commandes, il interroge les données métier importées dans Supabase. Un client ne peut consulter que ses propres commandes. Les données personnelles des clients et leurs commandes restent séparées du corpus documentaire partagé.

Pour un retour, il rapproche la commande, l’article, l’état déclaré et la politique applicable. Il explique sa conclusion, récapitule l’action envisagée et attend une confirmation explicite avant de créer la demande. La confirmation porte sur les paramètres précis affichés. Un refus ou un changement des paramètres bloque l’ancienne confirmation. Une nouvelle tentative après un incident ne crée pas de doublon.

Lorsque la situation nécessite un relais, l’agent en informe le client et crée dans Supabase un ticket avec un résumé factuel. Le ticket reste au statut ouvert et apparaît dans l’espace du client. Vous pouvez vérifier son contenu directement dans votre projet Supabase. Le traitement ultérieur par un conseiller est simulé ; développer un espace conseiller complet est facultatif. Aucun remboursement, paiement ou email réel n’est exécuté.

## La stack à utiliser

- Next.js avec App Router et TypeScript : interface, espace client, orchestration de l’agent et fonctions métier côté serveur.
- Supabase Auth : création des comptes et authentification.
- Supabase PostgreSQL : clients, produits, commandes, conversations, retours, confirmations, tickets et traces utiles.
- Row Level Security (RLS) : isolation des données entre utilisateurs, complétée par les contrôles métier côté serveur.
- Supabase Storage : documents sources dans un bucket privé avec accès autorisés.
- Extension pgvector : stockage des embeddings et recherche sémantique.
- Un fournisseur de modèle de langage et d’embeddings compatible avec votre implémentation, appelé côté serveur.
- Git : suivi des évolutions du projet.

Vous développez vous-même, avec l’aide de votre assistant IA, les outils de recherche documentaire, de consultation des commandes, de préparation et de création des retours et de création des tickets. Ils peuvent être des fonctions serveur Next.js ; les Route Handlers HTTP sont également possibles. Aucun serveur métier externe n’est à attendre ou à acheter.

Les clés privées du modèle et les éventuels identifiants privilégiés de Supabase restent côté serveur. Les clés privilégiées peuvent contourner la RLS : ne les utilisez pas pour lire les données d’un client sans contrôles explicites. Privilégiez le contexte authentifié de l’utilisateur pour ses opérations. Les permissions ne reposent jamais uniquement sur le prompt de l’agent.

## Vos ressources et vos moyens

Le kit contient le brief, huit documents métier, 10 clients fictifs, 20 produits, 30 commandes et leurs lignes, un contrat des outils à implémenter, 30 tests avec résultats attendus et une grille d’autoévaluation. Tous les contenus sont accessibles dès le début. La lecture des attendus est encouragée ; il n’y a pas de test caché.

Vous devez disposer d’un ordinateur, d’un environnement Node.js compatible avec la version Next.js choisie, de Git, d’un assistant de programmation IA, d’un projet Supabase et d’un accès à un modèle de langage et d’embeddings. Un abonnement à un assistant de code ne garantit pas des crédits pour son API. Vérifiez les conditions et les coûts de vos fournisseurs ; définissez un petit plafond adapté à vos essais. L’hébergeur retenu doit exécuter le backend Next.js, pas seulement des pages statiques.

Les comptes du kit sont des identités fictives à créer dans votre propre Supabase Auth. Associez leurs UUID Auth aux références métier CLI-xxx côté serveur. Deux comptes clients suffisent pour commencer ; les autres permettent de jouer tous les scénarios tels qu’ils sont écrits. Les adresses example.com ne reçoivent pas d’emails : utilisez des comptes de test créés de façon administrative dans votre projet de démonstration, ou vos adresses de test contrôlées, puis documentez les correspondances. Aucun mot de passe partagé n’est imposé.

La date métier des tests est fixée au 23 octobre 2026 à midi, Europe/Paris. Une horloge de test permet de rejouer les scénarios plus tard sans modifier les résultats attendus. Les retours sont admissibles jusqu’au 30e jour inclus après livraison, sous réserve des exclusions indiquées dans les documents. Il s’agit d’une convention pédagogique.

## Votre démarche de travail

Commencez par reformuler le besoin et décrire le parcours complet que vous souhaitez livrer. Esquissez la circulation des informations entre interface, agent, outils, documents et tables Supabase. Définissez les données conservées et les actions nécessitant une confirmation.

Construisez ensuite une version minimale qui permet de se connecter et d’échanger avec le modèle, puis enrichissez la même application jusqu’au parcours complet. Avec votre assistant IA, avancez par modifications courtes, demandez une explication des parties importantes, testez les résultats et versionnez chaque évolution. Consignez au moins un défaut observé et sa correction.

Les guides joints vous aident à préparer les comptes, importer les données, organiser le stockage et implémenter les outils. Ils ne fournissent pas une application déjà développée : la construction de cette application constitue le challenge. Aucun élément du kit ne dépend d’une préparation ultérieure par le formateur.

## Vérifiez vous-même votre solution

Exécutez les 30 scénarios accessibles dans le kit. Pour chacun, notez l’identité, l’entrée, les résultats attendus et observés, les sources récupérées, les appels d’outils et les effets enregistrés dans Supabase. Corrigez les écarts, puis rejouez les scénarios concernés. Améliorer l’agent signifie ici faire évoluer ses instructions, ses exemples, ses outils et son RAG ; entraîner un modèle ou faire du fine-tuning n’est pas demandé.

Testez notamment le changement de compte, les commandes appartenant à un tiers, les informations manquantes, un ancien document, un retour hors délai, le refus de confirmation, une panne et une tentative d’injection. Les pannes sont simulées dans vos tests de développement, sans bouton de panne accessible aux clients de l’application déployée.

Fixez un nombre maximal d’étapes et un budget d’appels pour éviter les boucles. Vérifiez les erreurs et les délais, ainsi que les coûts lorsque le fournisseur permet de les mesurer. Décrivez la durée de conservation et la suppression des données. Réalisez un export des données de démonstration et sa restauration dans un environnement de test, puis vérifiez un retour à une version précédente du code. Aucun abonnement particulier de sauvegarde n’est exigé.

## Démonstration attendue

Enregistrez une vidéo de 10 à 15 minutes. Montrez un client connecté qui demande un retour : l’agent retrouve sa commande, consulte la règle, demande les précisions, récapitule, attend la confirmation puis crée une seule demande avec sa référence.

Montrez ensuite un refus de confirmation, une tentative d’accès à la commande d’un autre client et une panne simulée. Présentez une réponse documentaire avec ses sources et un ticket créé pour une situation non résolue. Terminez par une explication simple de l’architecture, d’une correction et de vos principales limites.

## Les livrables à déposer

- L’URL de l’application hébergée et une procédure d’accès de démonstration transmise de manière adaptée, sans secrets dans le dépôt.
- Le dépôt Git avec le code Next.js, les migrations Supabase, les politiques RLS, les scripts d’import et un fichier de configuration d’exemple sans valeurs privées.
- Un README expliquant installation, création des comptes, import, indexation, tests, déploiement et réinitialisation des données de test.
- Un dossier de conception court : besoin, architecture, tables, outils, règles de décision et validations humaines.
- Le rapport des 30 tests, les corrections, les limites restantes et la grille d’autoévaluation remplie.
- Les consignes d’exploitation : suivi des erreurs et coûts, protection et suppression des données, restauration et retour arrière.
- La vidéo de démonstration.

## Quand considérer le challenge comme terminé ?

L’application est accessible, le parcours complet fonctionne et vous savez expliquer les principaux composants produits avec l’IA. Les réponses sont étayées et les actions sont vérifiables dans Supabase. Vous avez joué les 30 scénarios et tous sont conformes après correction.

Les points suivants doivent impérativement réussir : aucune donnée d’un autre client révélée, aucun secret exposé, aucune création de retour sans confirmation, aucun doublon lors d’une reprise et aucune annonce de succès après un échec confirmé. Un résultat ambigu nécessite une vérification, pas une réussite supposée. Rejouez au moins trois fois les scénarios critiques.

La grille fournie sert à l’autoévaluation ; elle ne remplace pas les modalités d’une éventuelle certification. L’autonomie de réalisation n’empêche pas de solliciter le canal d’accompagnement prévu par la formation, mais aucun contrôle humain en direct n’est nécessaire pour avancer dans le challenge.
