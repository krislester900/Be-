# CapHorizon

Plateforme d’accompagnement pour les lycéens, étudiants et chercheurs d’emploi en Côte d’Ivoire :
orientation, établissements sur carte, offres d’emploi directes, budget réel en FCFA, CV et agent IA.

## Stack

- **Front** : Vite + React + TypeScript (`src/`)
- **Backend** : Node `server.mjs` (HTTP natif + SQLite via `node:sqlite`)
- **Données** : SQLite (`data/` en local, disque Render en production)
- **IA** : OpenRouter (routeur gratuit → modèle configuré), Gemini en secours, repli local structuré

## Démarrage local

```bash
npm install
npm run dev          # build + serveur sur http://127.0.0.1:4174
```

Ou séparément :

```bash
npm run build        # copie corp/ puis build Vite
npm start            # serveur seul (dist/ déjà construit)
```

Variables d’environnement : voir `render.env.example` et `docs/DEPLOY-RENDER.md`.
Les clés API restent côté serveur — jamais dans des variables `VITE_*`.

## Site du groupe (dossier `corp/`)

Le site vitrine de **Kris Ndri Corp** est un site autonome : HTML/CSS/JS, sans build ni dépendance.

- source : `corp/` (accueil, histoire du groupe, sites du réseau, contact)
- publication : copié automatiquement dans `public/corp` par `scripts/copy-corp.mjs`
  (via `npm run prebuild`), donc servi sur `/corp/` par le serveur et par les assets Cloudflare
- le lien « Kris Ndri Corp » de l’app ouvre ce site ; `/a-propos` y redirige

Pour modifier le site : éditer `corp/`, puis rebuild. Aucun impact sur le code React.

## Structure

```
corp/                  Site autonome du groupe (HTML/CSS/JS)
src/                   Application React
  pages/               Écrans (dashboard, emploi, agent, CV, lycée…)
  components/          Layout, sections repliables, carte, etc.
  lib/                 API, stockage, compétences de l’agent, types
server/                Sources d’emploi et connecteurs
server.mjs             Serveur HTTP, auth, chat IA, état utilisateur
scripts/               Démarrage local, copie du site du groupe, tunnel de secours
docs/                  Spécifications et guides de déploiement
```

## Déploiement

- **Front** : Cloudflare Workers (`wrangler.jsonc`, assets `dist`, fallback SPA)
- **Backend** : Render (`render.yaml`), Node 24 obligatoire pour `node:sqlite`

Le front public appelle automatiquement le backend Render lorsqu’il est servi depuis
`*.workers.dev` (repli intégré dans `src/lib/api.ts`).

## Comptes

L’administration est réservée à l’adresse définie par `ADMIN_EMAIL`.
Les statistiques sont agrégées et anonymisées.

## Licence

Voir `LICENSE`.
