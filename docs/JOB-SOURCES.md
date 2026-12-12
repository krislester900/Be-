# Sources d’emploi connectées (Côte d’Ivoire)

Registre backend : `server/jobSources.mjs` (36 sources), exposé via
`GET /api/jobs/sources`. L’application les présente dans **Emploi → Offres directes →
Sites connectés**, avec la recherche de l’utilisateur pré-remplie.

| Mode | Nombre | Comportement |
|------|--------|--------------|
| `flux` | 1 (Wave) | Offres récupérées automatiquement par le backend (API Greenhouse), stockées en SQLite (`company_jobs`), rafraîchies au démarrage et via « Actualiser » |
| `portail` | 22 | Page carrières officielle de l’entreprise (lien direct, aucun intermédiaire). MTN CI et Orange CI sont aussi tentés en extraction JSON-LD (`server/jobs.mjs`) : tant qu’aucune offre structurée n’est exposée, ils restent affichés en portail avec 0 offre en flux |
| `site-emploi` | 13 | Plateformes d’offres ivoiriennes/panafricaines : l’app construit la recherche (métier + ville) et ouvre le site avec les critères déjà remplis |

## Ajouter une source
1. Ajouter une entrée dans `JOB_SOURCES` (nom, catégorie, url, mode, note).
2. Si la source expose un flux exploitable (API publique type Greenhouse/Lever,
   RSS, ou offres structurées schema.org `JobPosting` en JSON-LD), ajouter le
   connecteur correspondant dans `server/jobs.mjs` (`SOURCES`) et passer le mode
   à `flux` une fois vérifié par un vrai rafraîchissement.
3. Ne jamais inventer d’offres : une source sans flux reste en mode portail.

## Universités & Lycées (page Emploi → section dédiée)
- **Après le BAC** : catalogue des universités publiques et grandes écoles
  ivoiriennes (`CI_UNIVERSITIES` dans `src/lib/ci.ts` : UFHB, UNA, UAO, UJLoG,
  UPGC, UMan, USP, UBKOU, UVCI, INP-HB, ENSA, ENS, ENA, ESATIC, INFAS), filtré par
  type/ville/série et classé selon le profil (série, matière forte, notes, ville).
  Chaque fiche explique les raisons du classement, les séries concernées, et renvoie
  vers le site officiel + la carte.
- **Après la 3ᵉ** : recherche de lycées réels autour d’une ville via OpenStreetMap
  (rayon 5/10/15 km), avec itinéraire. L’inscription se fait auprès du lycée choisi.
- L’agent (chat) sait proposer des établissements en croisant classe/série, notes,
  penchants et budget, en expliquant les conditions générales — sans jamais
  inventer de dates d’inscription officielles.
