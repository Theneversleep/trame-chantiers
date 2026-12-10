---
name: "TRAME — Gestion de chantier"
description: "Système de design B2B clair de studio d'architecture pour la gestion de chantiers résidentiels au Togo."
---

## Overview

TRAME est une application métier interne destinée à une entreprise togolaise de construction de maisons et villas (Lomé, Kpalimé). L'interface adopte la rigueur d'un studio d'architecture : fond froid clair, cartes blanches finement bordées, hiérarchie typographique nette en Geist, grille stricte de 8 px et aucune décoration superflue.

Le ton est professionnel, factuel et direct. Les indicateurs financiers sont exprimés en FCFA avec alignement tabulaire, et les statuts utilisent exclusivement des pastilles textuelles à fort contraste (rouge pour retard, orange pour attente, vert pour terminé).

## Colors

La palette repose sur un contraste élevé entre le bleu nuit architectural (`#14223B`), le blanc pur des surfaces (`#FFFFFF`) et le fond froid (`#F5F7FB`). Le bleu action (`#2454D1`) est réservé de manière cohérente aux actions principales et états actifs.

- **Primary (`#2454D1`) :** Actions principales, liens actifs, barres de progression et sélection.
- **Background (`#F5F7FB`) & Surface (`#FFFFFF`) :** Fond froid général et cartes blanches délimitées par des bordures `#E0E7F1`.
- **On-Surface (`#14223B`) & On-Surface-Variant (`#455674`) :** Bleu nuit pour les titres et valeurs clés, gris-bleu secondaire pour les métadonnées.
- **Statuts sémantiques :** Rouge (`#DC2626`) pour les retards, orange (`#B45309`) pour l'attente, vert (`#15803D`) pour les lots terminés.

```yaml
colors:
  primary: "#2454D1"
  on-primary: "#FFFFFF"
  primary-container: "#E8EFFD"
  on-primary-container: "#14223B"
  secondary: "#455674"
  on-secondary: "#FFFFFF"
  secondary-container: "#EEF2F8"
  on-secondary-container: "#14223B"
  background: "#F5F7FB"
  on-background: "#14223B"
  surface: "#FFFFFF"
  on-surface: "#14223B"
  on-surface-variant: "#455674"
  surface-container-low: "#F5F7FB"
  surface-container: "#EEF2F8"
  surface-container-high: "#E0E7F1"
  outline: "#E0E7F1"
  outline-variant: "#CBD5E1"
  error: "#DC2626"
  on-error: "#FFFFFF"
  error-container: "#FEE2E2"
  on-error-container: "#991B1B"
  warning: "#B45309"
  on-warning: "#FFFFFF"
  warning-container: "#FEF3C7"
  on-warning-container: "#78350F"
  success: "#15803D"
  on-success: "#FFFFFF"
  success-container: "#DCFCE7"
  on-success-container: "#14532D"
```

## Typography

**Geist** assure l'ensemble de la hiérarchie éditoriale et fonctionnelle grâce à sa géométrie précise et sa lisibilité sur les tableaux denses et écrans mobiles de chantier. **Geist Mono** accompagne les références de lots, codes de factures et identifiants techniques. Toutes les valeurs chiffrées (montants FCFA, pourcentages, dates) utilisent `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Geist"
    fontSize: 36px
    fontWeight: 600
    lineHeight: 44px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Geist"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Geist"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.4px
  headline-md:
    fontFamily: "Geist"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.2px
  headline-sm:
    fontFamily: "Geist"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.1px
  title-md:
    fontFamily: "Geist"
    fontSize: 15px
    fontWeight: 500
    lineHeight: 22px
    letterSpacing: 0px
  body-md:
    fontFamily: "Geist"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Geist"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Geist"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Geist"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Geist"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-sm:
    fontFamily: "Geist Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

L'application desktop (1440 × 1000) repose sur une barre latérale fixe blanche de 230 px et une zone principale fluide sur fond `#F5F7FB` avec marges généreuses (24 px à 32 px) et grille stricte de 8 px. Sur mobile terrain (390 × 844), la mise en page passe en colonne unique avec zones tactiles d'au moins 44 px et barre d'onglets inférieure fixe.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

Hiérarchie plate et architecturale : les surfaces se distinguent par un contraste tonal subtil (`#F5F7FB` vers `#FFFFFF`) et des bordures fines de 1 px (`#E0E7F1`), sans ombres portées lourdes ni dégradés marketing. Les panneaux modaux ou menus contextuels utilisent une ombre très légère (`0 4px 16px rgba(20, 34, 59, 0.08)`).

## Shapes

Coins modérés compris entre 8 px et 14 px : `8px` pour les boutons, champs et vignettes, `12px` pour les cartes et tableaux, `14px` pour les modales et panneaux principaux.

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 10px
  lg: 12px
  xl: 14px
  full: 9999px
```

## Motion & Micro-interaction

Transitions rapides et nettes, sans effets décoratifs. Les retours d'état (survol, focus, onglets) s'exécutent en 120 ms, et l'ouverture des panneaux ou tiroirs en 200 ms.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Ton :** Précis, technique, sobre, sans jargon marketing ni superlatifs.
- **Capitalisation :** Casse de phrase française standard (majuscule uniquement au premier mot des titres, libellés de boutons et en-têtes de colonnes).
- **Terminologie :** Utiliser exclusivement *chantier*, *lot*, *compte rendu*, *réserve*, *PV de réception*, *maître d'ouvrage*.
- **Montants et dates :** Montants formatés avec espace insécable et devise `FCFA` (ex. `48 500 000 FCFA`), dates au format `10 déc. 2026` ou `10/12/2026`.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
