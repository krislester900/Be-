# Déploiement stable du backend (Render) — bouton Google définitif

Pourquoi : le tunnel depuis le téléphone change d’adresse à chaque session
(Android tue les processus en arrière-plan), ce qui impose de retoucher
Google Cloud et Cloudflare Pages à chaque fois. Un hébergeur Node gratuit
avec adresse fixe supprime ce cycle : **une seule configuration, pour de bon**.

Le blueprint est déjà dans le dépôt : `render.yaml` (service `caphorizon`).

## 1. Créer le service Render (une fois)
1. Sur [render.com](https://render.com), inscription gratuite **avec ton GitHub** (`krislester900`).
2. **New → Blueprint** → sélectionne le dépôt `Be-` → Render lit `render.yaml` → **Apply**.
3. Renseigne les variables demandées (`sync: false` dans le blueprint) :
   - `OPENROUTER_API_KEY` : ta clé OpenRouter (celle que tu m’as donnée)
   - `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` : depuis ton fichier JSON Google
   - `APP_URL` et `OAUTH_REDIRECT_BASE` : laisse vide pour l’instant, étape 2
   - `LINKEDIN_CLIENT_ID/SECRET` : laisse vide (optionnel)
4. Attends le premier déploiement (build `npm install --include=dev && npm run build`, démarrage `node server.mjs`)

## 2. Brancher l’adresse fixe du backend
Render affiche l’URL du service, format `https://caphorizon-xxxx.onrender.com`.
1. Dans Render → ton service → *Environment* : mets
   - `APP_URL` = cette URL
   - `OAUTH_REDIRECT_BASE` = cette URL
   (sans slash final), puis *Manual Deploy → Deploy latest commit*.
2. Dans **Google Cloud** → ton client OAuth (`161592597832-m0ra…`) → *URI de redirection autorisées*, ajoute :
   ```
   https://caphorizon-xxxx.onrender.com/api/auth/google/callback
   https://caphorizon-xxxx.onrender.com/api/auth/google/link/callback
   ```
   **Enregistrer** (une seule fois : l’adresse ne changera plus).

## 3. Brancher Cloudflare Pages sur ce backend (une fois)
1. Pages → projet `caphorizon` → *Settings → Variables and secrets* (Production) :
   `VITE_API_BASE` = `https://caphorizon-xxxx.onrender.com`
2. *Clear Cache*, puis **Retry latest deployment**.
3. Teste le bouton Google sur https://caphorizon.krislester900.workers.dev

## Limites du plan gratuit Render (à connaître)
- **Mise en veille** après ~15 min d’inactivité : le 1er appel après réveil peut prendre ~50 s (l’app retombe alors sur le mode local le temps du réveil).
- **Disque éphémère** (`DATA_DIR=/tmp/caphorizon-data` dans le blueprint) : les comptes/données SQLite sont perdus à chaque redéploiement/redémarrage du service gratuit. Parfait pour valider le bouton Google ; pour des données durables, passer à un plan payant avec disque persistant (pointer `DATA_DIR` dessus) ou migrer vers Cloudflare D1.

Le tunnel téléphone (`scripts/start-tunnel.sh`) reste un dépannage temporaire uniquement.

## Si la connexion GitHub échoue pendant la création du Blueprint (404 / auth)
Causes fréquentes :
- L’application GitHub de Render n’est pas installée sur le dépôt `Be-`
  (Render répond alors « repo not found » / 404).
- Popup ou cookies tiers bloqués par le navigateur (Brave : bouclier actif).
- Session GitHub ouverte sur un autre compte que `krislester900`.

Correctif auth : installe l’app GitHub de Render en sélectionnant
**uniquement** le dépôt `Be-`, désactive les boucliers Brave sur
`render.com` et `github.com`, autorise les popups, puis relance le Blueprint.

### Contournement sans connexion GitHub : « Public Git repository »
Le dépôt est public (accessible sans authentification). Dans Render :
**New → Web Service → Public Git repository**, URL :
`https://github.com/krislester900/Be-.git`
puis réglages :
- Branch : `main` · Root Directory : *(vide)*
- Build Command : `npm install --include=dev && npm run build`
- Start Command : `node server.mjs`
- Plan : Free · Health Check Path : `/api/health`
- Variables d’environnement : celles du `render.yaml` (secrets à coller :
  `OPENROUTER_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` ;
  `NODE_VERSION=24`, `DATA_DIR=/tmp/caphorizon-data`, `NODE_ENV=production`,
  `ADMIN_EMAIL`, `OPENROUTER_MODEL`, `AI_PROVIDER=auto`,
  `CORS_ORIGIN=https://caphorizon.krislester900.workers.dev`)

Limite : pas de redéploiement automatique à chaque push (bouton
*Manual Deploy*), suffisant pour tester et faire fonctionner le bouton Google.
