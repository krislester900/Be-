# Kris Ndri Corp — site du groupe

Site vitrine autonome du groupe **Kris Ndri Corp** (Abidjan, Côte d’Ivoire).
Aucun build, aucune dépendance : HTML + CSS + un peu de JavaScript.

## Pages

| Fichier | Contenu |
| --- | --- |
| `index.html` | Accueil : ambition, chiffres, aperçu des sites |
| `groupe.html` | Histoire du groupe (Be → CapHorizon → réseau) |
| `sites.html` | Tous les liens officiels des sites, avec statut |
| `contact.html` | Canaux de contact officiels |

## Liens du réseau

- **CapHorizon** — https://caphorizon.krislester900.workers.dev
- **Be** (prototype) — https://github.com/krislester900/Be-
- **Reinvent Labs Academy** — https://academy.reinvent-labs.com

Pour ajouter un site : compléter les cartes de `index.html`, la liste de `sites.html`
et les pieds de page (bloc « Nos sites »).

## Aperçu local

```bash
python3 -m http.server 4175 --bind 127.0.0.1
# http://127.0.0.1:4175
```

## Publication

Le site est copié automatiquement dans `public/corp` par `scripts/copy-corp.mjs`
(au `npm run build`) et servi sur **`/corp/`** :

- https://caphorizon.krislester900.workers.dev/corp/
- https://be-1-3adh.onrender.com/corp/

Il reste 100 % statique : il peut aussi être déployé seul sur Cloudflare Pages,
GitHub Pages, Netlify ou Render Static Site, sans build ni variable d’environnement.
