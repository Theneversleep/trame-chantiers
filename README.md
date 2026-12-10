# Trame

Trame est un frontend Next.js et TypeScript pour gérer les chantiers d’une entreprise togolaise. Il s’ouvre sur un espace de démonstration avec des chantiers fictifs à Lomé et à Kpalimé.

## Démarrer

Avec Node.js 24, installez les dépendances, compilez le projet et lancez la version de démonstration.

```bash
npm ci
npm run build
npm run preview
```

Ouvrez [l’aperçu local](http://127.0.0.1:3210/). Le port peut être défini avec la variable `PORT`. Pour développer à partir des sources, démarrez Next.js après avoir installé les dépendances.

```bash
npm run dev -- --hostname 127.0.0.1 --port 3212
```

`npm test` exécute les tests métier. `npm run build` produit la version installable et précache ses ressources dans le service worker.

## Parcours à essayer

- **Chantiers** — Créez une villa depuis un modèle, puis ouvrez son planning ou son espace Terrain. Les onglets conservent le chantier sélectionné.
- **Terrain** — Dans Paramètres → Application, simulez une coupure. Ajoutez une photo au journal d’un chantier téléchargé, rechargez la page, puis rétablissez la connexion simulée.
- **Finances** — Créez un brouillon avec des prestations, des quantités, des prix unitaires HT et des taux saisis. Sur une facture enregistrée, ajoutez un règlement partiel et exportez le suivi. Utilisez l’action de rattachement pour enregistrer un document émis par le circuit officiel de l’entreprise.
- **Rapports clients** — Choisissez un chantier et une période, sélectionnez les photos, rédigez une note au client, puis exportez le PDF ou le CSV. Le PDF reprend les statistiques, les lots, les prochaines étapes et les photos sélectionnées.
- **Assistant Trame** — Ouvrez la barre en bas à droite. Essayez « Résume la Villa Agbalépédogan », « Crée une facture », « Archive l’intervenant Kodjo Amegah » ou « Export PDF du rapport client de la Villa Baguida ». L’assistant interprète les commandes localement et ouvre les outils associés. Les formulaires appliquent les modifications après validation.

## Démonstration locale

Les aperçus de facturation et de rapport sont rendus depuis les modèles A4 exportés de Stitch. Les PDF téléchargés reproduisent ce rendu en image haute définition. Les données textuelles et chiffrées structurées sont disponibles dans les exports CSV.

Les données, pièces jointes et saisies en attente sont stockées dans IndexedDB sur l’origine utilisée. Le profil de démonstration se change depuis le menu du compte. Le stockage hors connexion réel s’active dans la version compilée après une première ouverture en ligne et l’installation du service worker. La synchronisation distante, l’authentification de production et le circuit fiscal officiel constituent les raccordements de la phase suivante.

[Design system](DESIGN.md) · [Spécification des composants exportée de Stitch](STITCH-DESIGN.md)
