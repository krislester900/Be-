# Kris Ndri Corp — site du groupe

Site vitrine autonome de **Kris Ndri Corp** (Abidjan, Côte d’Ivoire).
Aucun build, aucune dépendance : HTML + CSS + un peu de JavaScript.
Palette blanc / noir, logo « K by kris n’dri ».

## Pages

| Fichier | Contenu |
| --- | --- |
| `index.html` | Page de garde : logo, ambition, site en ligne |
| `groupe.html` | Histoire du groupe (de la question de départ à CapHorizon) |
| `sites.html` | Le site en ligne, lien officiel |
| `contact.html` | Canaux de contact officiels |

## Sites en ligne

- **CapHorizon** — https://be-1-3adh.onrender.com
- **Lisière** — https://lisi-re.krislester900.workers.dev
  (récits personnels, confessions et échanges humains, dans un environnement zen)

Deux sites du groupe sont en ligne aujourd’hui. Les prochains seront ajoutés
dans `index.html`, `sites.html` et les pieds de page (bloc « Nos sites »).

## Aperçu local

```bash
python3 -m http.server 4175 --bind 127.0.0.1
# http://127.0.0.1:4175
```

## Publication

Le site est copié automatiquement dans `public/corp` par `scripts/copy-corp.mjs`
(au `npm run build`) et servi sur **`/corp/`** :

- https://caphorizon.krislester900.workers.dev/corp/  (adresse actuelle du site du groupe)
- https://be-1-3adh.onrender.com/corp/  (une fois Render à jour)

Il reste 100 % statique : il peut aussi être déployé seul sur Cloudflare Pages,
GitHub Pages, Netlify ou Render Static Site, sans build ni variable d’environnement.
