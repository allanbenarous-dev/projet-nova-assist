---
name: NOVA ASSIST
description: Agent de support client de NOVA MARKET. shadcn/ui sur Next.js + Tailwind CSS 4 ; ce DESIGN.md ne précise que les écarts par rapport aux réglages par défaut de shadcn. Thème clair uniquement.
status: draft
updated: 2026-11-29
colors:
  # Écarts de marque. Tous les jetons non listés héritent de shadcn
  # (background, foreground, muted, muted-foreground, card, card-foreground,
  # popover, border, input, destructive, destructive-foreground).
  primary: '#1E3A8A'
  primary-foreground: '#FFFFFF'
  primary-surface: '#EFF4FF'
  ring: '#1E3A8A'
  success: '#15803D'
  success-surface: '#F0FDF4'
  warning: '#B45309'
  warning-surface: '#FFFBEB'
typography:
  # Corps, libellés et textes secondaires héritent de l'échelle shadcn.
  # Police : pile système, aucune police web à charger.
  font-family:
    fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
  title:
    fontSize: 24px
    fontWeight: '600'
    lineHeight: '1.25'
  reference:
    fontFamily: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace'
    fontSize: 18px
    fontWeight: '600'
    letterSpacing: 0.02em
rounded:
  # Réglages shadcn conservés.
  md: 8px
  lg: 12px
  full: 9999px
spacing:
  # Échelle Tailwind conservée. Jetons nommés propres au produit :
  content-max: 768px
  gutter-mobile: 16px
components:
  button-primary:
    background: '{colors.primary}'
    foreground: '{colors.primary-foreground}'
    radius: '{rounded.md}'
  message-user:
    background: '{colors.primary-surface}'
    radius: '{rounded.lg}'
  return-recap-card:
    border: '2px solid {colors.primary}'
    radius: '{rounded.lg}'
  ticket-card:
    border: '2px solid {colors.warning}'
    background: '{colors.warning-surface}'
    radius: '{rounded.lg}'
  reference-banner:
    background: '{colors.success-surface}'
    foreground: '{colors.success}'
    typography: '{typography.reference}'
  source-chip:
    radius: '{rounded.full}'
  status-badge:
    radius: '{rounded.full}'
---

# NOVA ASSIST — Apparence

## Brand & Style

NOVA ASSIST est un agent de support : sa promesse est la **fiabilité**. L'apparence le dit par la retenue : un fond clair, des gris neutres, une seule couleur d'accent réservée aux actions, et des signaux de statut toujours accompagnés d'un texte. Rien ne doit ressembler à une célébration ou à une publicité : le client vient régler un problème, pas se divertir.

L'interface hérite intégralement de shadcn/ui (Button, Card, Input, Tabs, Badge, Alert, Skeleton, Sheet). Ce document ne décrit que les écarts : la couleur d'accent, trois couleurs de statut, le style des références et six composants propres au produit. Modifier un composant shadcn hors de ces écarts va contre la discipline du produit.

## Colors

- **Bleu NOVA (`{colors.primary}`, `#1E3A8A`)** : boutons principaux, liens, anneau de focus, bordure de la carte de retour. Contraste sur blanc ≈ 10:1. Jamais utilisé en décoration ni en grand aplat. [ASSUMPTION : la teinte exacte ; seule l'ambiance « sobre, un accent bleu profond » a été décidée.]
- **Bleu pâle (`{colors.primary-surface}`)** : fond des messages du client et du badge « Soumis ».
- **Vert (`{colors.success}` sur `{colors.success-surface}`)** : uniquement pour un enregistrement confirmé en base (référence RET-… ou TIC-… créée). Jamais pour un état en cours ou supposé.
- **Ambre (`{colors.warning}` sur `{colors.warning-surface}`)** : carte de ticket, badge « Ouvert », avertissements (aperçu expiré, limite atteinte).
- **Rouge (hérité de shadcn `destructive`)** : erreurs et échecs confirmés.
- **Tous les autres jetons** héritent de shadcn.

À éviter : dégradés, plus d'une couleur d'accent, vert sur un résultat non confirmé, couleur seule pour porter un statut.

## Typography

- Pile de polices système (`{typography.font-family}`) : aucun chargement, rendu natif sur chaque appareil. [ASSUMPTION : aucune police de marque n'a été demandée.]
- **Titres d'écran** : `{typography.title}` (24 px, gras 600).
- **Références** (RET-000001, TIC-000001, CMD-0001) : `{typography.reference}`, en chasse fixe, pour être lues et recopiées sans ambiguïté.
- Corps et libellés : échelle shadcn.

## Layout & Spacing

- Échelle d'espacement Tailwind conservée (multiples de 4 px).
- Largeur de lecture maximale `{spacing.content-max}` (768 px) pour la conversation et Mon espace.
- Marge latérale minimale `{spacing.gutter-mobile}` (16 px) sur mobile.
- Conversation : liste des conversations à gauche sur écran large (≥ 1024 px), dans un panneau escamotable (Sheet) en dessous.

## Elevation & Depth

Ombres shadcn par défaut, sans ajout. Les cartes d'action (retour, ticket) se distinguent par leur **bordure de 2 px**, pas par une ombre : la distinction reste lisible en impression et à fort zoom.

## Shapes

Rayons shadcn conservés : `{rounded.md}` pour les boutons et champs, `{rounded.lg}` pour les cartes et bulles, `{rounded.full}` pour les badges et pastilles de source.

## Components

| Composant | Anatomie et apparence |
|---|---|
| `button-primary` | Fond `{colors.primary}`, texte blanc. Désactivé : opacité 50 %, curseur interdit. En cours : libellé remplacé (« Création en cours… ») et indicateur rotatif. |
| `message-user` | Bulle alignée à droite, fond `{colors.primary-surface}`. |
| Message de l'agent | Sans bulle, aligné à gauche, pleine largeur ; sources en dessous. |
| `source-chip` | Pastille sous la réponse : « *Titre* · v2.0 · En vigueur ». Statut « Archive » en gris, avec une icône d'horloge. Cliquable. |
| `return-recap-card` | Carte bordée `{colors.primary}`. En-tête « Récapitulatif de votre retour » ; lignes Commande, Article, Quantité, Motif, État, Conclusion ; source ; boutons **Confirmer ce retour** (`button-primary`) et **Annuler** (secondaire). Périmée : opacité 60 % et mention « Ce récapitulatif n'est plus valable ». |
| `ticket-card` | Carte bordée `{colors.warning}`, fond `{colors.warning-surface}`. En-tête « Transmission à un conseiller » ; lignes Catégorie, Commande, Résumé, Priorité ; boutons **Transmettre au conseiller** et **Ne pas transmettre**. |
| `reference-banner` | Bandeau vert : icône de validation, « Retour enregistré » ou « Demande transmise », référence en `{typography.reference}`, lien « Voir dans Mon espace ». |
| `status-badge` | Pastille texte + couleur : Soumis (bleu pâle), Ouvert (ambre), Livrée (vert), Expédiée (bleu pâle), En préparation (gris), Annulée (gris). |
| Indicateur de réflexion | Trois points animés + libellé de l'étape en texte secondaire. Point fixe si l'utilisateur a demandé moins d'animations. |
| Alerte d'erreur | shadcn `Alert` variante `destructive` : titre court, phrase honnête, action (Réessayer, Transmettre). |
| Panneau des sources | shadcn `Sheet` à droite (plein écran sous 640 px) : titre, badge de version et de statut, passage cité sur fond `{colors.primary-surface}`. Source archivée : bandeau gris en tête. |
| Carte périmée ou refusée | Variante grisée (opacité 60 %) de `return-recap-card` et `ticket-card`, boutons retirés, mention du motif (« n'est plus valable », « non transmise »). |
| Message « Compte non activé » | shadcn `Alert` neutre, centrée, sans action principale. |

## Do's and Don'ts

- **Faire** : un seul bouton principal par carte ; un texte avec chaque couleur de statut ; la référence en chasse fixe.
- **Faire** : distinguer d'un coup d'œil la carte de retour (bleue) de la carte de ticket (ambre).
- **Ne pas faire** : du vert avant la confirmation de la base ; une animation de célébration ; des émojis dans les statuts.
- **Ne pas faire** : un bouton **Confirmer** sur un article non admissible ; un bouton actif sur un récapitulatif périmé.
