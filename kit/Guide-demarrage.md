# Préparer votre environnement et démarrer seul

## Ce dont vous avez besoin
Un ordinateur, une connexion, un assistant de programmation IA, Node.js compatible avec votre Next.js, Git, un projet Supabase et un accès API pour le modèle et les embeddings. Le choix du fournisseur de modèles est libre. Ne confondez pas abonnement de chat et crédits API.

## Préparer votre projet
Demandez à votre assistant de créer un projet Next.js App Router en TypeScript et d’expliquer ses commandes d’installation et de démarrage. Initialisez Git et gardez un fichier de configuration d’exemple sans secrets. Votre assistant vous accompagne ; vous vérifiez les modifications avant de les accepter.

Créez votre projet Supabase, relevez son URL et sa clé publiable et configurez les connexions côté navigateur et serveur. Les secrets du modèle et toute clé Supabase privilégiée restent côté serveur. Suivez les instructions officielles correspondant aux versions que vous avez installées.

## Créer vos utilisateurs de test
Créez des comptes dans votre Supabase Auth de démonstration, via les outils administratifs ou un script exécuté hors du navigateur. Si vous utilisez des emails example.com, créez-les administrativement avec email confirmé et ne tentez pas d’envoyer un lien de connexion à cette adresse. Sinon utilisez vos adresses de test contrôlées.

Créez au moins deux clients indépendants. Pour tous les scénarios sans adaptation, créez les dix clients décrits dans Donnees/clients.csv. Attribuez vos mots de passe de test vous-même, hors dépôt. L’application se connecte avec ces identifiants via Supabase Auth. Une session réelle doit être nécessaire ; un sélecteur d’identité ne remplace pas l’authentification.

Associez chaque UUID Auth à un seul client_id dans la table de correspondance créée côté serveur. Notez les correspondances dans votre documentation privée. Ne donnez pas au formulaire d’inscription la possibilité de choisir librement client_id ou un rôle privilégié.

## Importer le jeu métier
À partir de Architecture-et-donnees.md, faites produire les migrations et les politiques par votre assistant, relisez-les et appliquez-les dans votre projet de test. Importez clients, produits, commandes puis lignes de commande depuis dataset.json OU les CSV. Contrôlez les quantités : 10 clients, 20 produits, 30 commandes, 30 lignes. Les correspondances Auth sont créées séparément avec vos UUID réels.

Vérifiez depuis l’application, sous chacune des deux sessions, que les commandes d’un client ne sont jamais visibles par l’autre. Un affichage filtré seulement dans le navigateur n’est pas une protection.

## Préparer les documents
Créez un bucket privé dans Supabase Storage et importez les huit documents. Enregistrez métadonnées et passages dans PostgreSQL, générez les embeddings côté serveur et stockez-les avec pgvector. Adaptez la dimension du vecteur au modèle réellement utilisé. Conservez l’archive mais excluez-la des règles courantes. Vérifiez que les sources affichées restent consultables uniquement par les personnes autorisées.

## Construire et vérifier
Développez les outils décrits dans Outils-a-developper.md, reliez-les à l’agent et exécutez tous les tests accessibles. Les retours et tickets sont créés dans votre propre base ; aucun conseiller ne doit intervenir. Vous vérifiez leur présence dans l’interface et Supabase.

## Déployer et terminer
Déployez sur un hébergeur compatible avec le backend Next.js. Configurez les variables côté hébergeur et les URLs de connexion autorisées dans votre Supabase. Testez les connexions, les droits et le parcours complet sur la version déployée. Enregistrez la démonstration, remplissez le rapport et déposez les livrables.

## Si vous êtes bloqué
Identifiez d’abord si le problème concerne Auth, données, outil métier, recherche RAG ou modèle. Reproduisez-le avec un cas minimal, relevez une erreur sans secret, donnez le résultat attendu à votre assistant IA et demandez une correction limitée. Rejouez le test après modification. Utilisez les liens officiels dans References.md. Le canal de support de votre formation reste disponible si nécessaire.
