---
name: Trame
description: Application interne de gestion de chantier résidentiel au Togo.
colors:
  primary: "#2454D1"
  primary-container: "#E8EFFD"
  on-primary: "#FFFFFF"
  background: "#F5F7FB"
  surface: "#FFFFFF"
  on-surface: "#14223B"
  secondary: "#455674"
  outline: "#E0E7F1"
  error: "#B42330"
  warning: "#8F4A16"
  success: "#157340"
---

# Design system Trame

## Identité

Geist pour l’interface et Geist Mono pour les références techniques. Les montants, dates et pourcentages utilisent des chiffres tabulaires. La marque associe un carré bleu et deux équerres évoquant les traits d’un plan. Les fichiers PDF reprennent le monogramme, les couleurs de Trame et une hiérarchie typographique conçue pour la lecture sur papier.

Les surfaces blanches sont dessinées par une bordure de 1 px et un rayon de 12 px. Les titres de page vont de 29 à 36 px. Les tailles intermédiaires sont de 16 px pour les panneaux et de 12 à 14 px pour la lecture courante. Sur téléphone, les boutons principaux et les actions terrain ont une cible de 48 px.

## Composants et états

| Composant | Règle |
|---|---|
| Indicateur | Libellé, valeur et contexte d’usage. Le clic ouvre la liste filtrée pertinente. |
| Tableau | Alignement à droite des montants et statuts nommés. Les lignes deviennent des fiches empilées sur téléphone. |
| Fiche latérale | Un formulaire à la fois avec validation visible et retour du focus après fermeture. L’archivage se confirme dans cette fiche. |
| État de connexion | Libellé visible Hors connexion, En attente d’envoi ou Synchronisé. Les entrées en attente restent dans le journal après réouverture. |
| Planning | Le Gantt et la liste utilisent les mêmes données. Les dates, le statut et les dépendances sont édités dans la fiche de la tâche. |
| Assistant | Lanceur repliable et accès aux outils. Les commandes locales pointent vers les mêmes formulaires, autorisations de démo et exports que l’interface. |

## Navigation

**Terrain** réunit le journal et les documents. **Finances** réunit le budget et la facturation. La fiche du chantier mène au planning, au terrain, aux finances, aux rapports et à la réception en conservant le chantier sélectionné.

## Rapports clients et facturation

Les trois modèles A4 proviennent du HTML exporté par Stitch. Leurs classes et proportions sont conservées dans `public/stitch`. Les aperçus et les PDF utilisent ce même HTML, ses polices Geist locales et les données de l’application. Le [design system exporté de Stitch](STITCH-DESIGN.md) accompagne le projet.

Le PDF A4 commence par le chantier, la période et la première photographie sélectionnée. Quatre chiffres résument l’avancement. Le détail par lot, les échéances et le commentaire documentent l’état des travaux. Les autres photos sont légendées et disposées sur deux colonnes lorsque le rapport s’étend sur plusieurs pages. Le PDF budgétaire et la synthèse de facturation utilisent les mêmes repères et folios.

Les premières maquettes, les composants et la mise en page A4 ont été conçus dans Google Stitch. Les références de structure métier incluent [Buildbone](https://www.behance.net/gallery/136580577/Buildbone-Construction-Project-Management-Dashboard), [le Gantt de Halal Lab](https://dribbble.com/shots/21099259-Projects-Gantt-View), [le journal de Triolla](https://www.behance.net/gallery/188715031/Construction-management-app) et [la facturation de Zain’s Studio](https://dribbble.com/shots/27351564-Construction-Management-Dashboard). Pour la facture, la mise en page s’appuie aussi sur les références [INDICIA Consulting](https://www.behance.net/gallery/246734861/INDICIA-Consulting-Invoice-Design-System) et [Invoice Template Layout](https://dribbble.com/shots/25753052-Invoice-Template-Layout). Pour le PDF client, la photographie et le rythme éditorial s’inspirent de [Catalogo](https://www.behance.net/gallery/243907039/Catalogo-Editorial) et de [l’Editorial Design Report d’Oana Maries](https://dribbble.com/shots/19684828-Editorial-Design-Report).

Les photos d’illustration sont fictives. Elles ont été créées avec ImageGen à partir d’un brief documentaire montrant une villa en construction à Lomé, une maison en blocs à Kpalimé et des maçons sur un chantier résidentiel.
