# Sources d’emploi connectées (Côte d’Ivoire)

Registre backend : `server/jobSources.mjs` (50 sources), exposé via
`GET /api/jobs/sources`. L’application les présente dans **Emploi → Offres directes →
Sites connectés**, avec la recherche de l’utilisateur pré-remplie.

| Mode | Nombre | Comportement |
|------|--------|--------------|
| `flux` | 1 (Wave) | Offres récupérées automatiquement par le backend (API Greenhouse), stockées en SQLite (`company_jobs`), rafraîchies au démarrage et via « Actualiser » |
| `portail` | 30 | Page carrières officielle de l’entreprise (lien direct, aucun intermédiaire). MTN CI et Orange CI sont aussi tentés en extraction JSON-LD (`server/jobs.mjs`) : tant qu’aucune offre structurée n’est exposée, ils restent affichés en portail avec 0 offre en flux |
| `site-emploi` | 19 | Plateformes d’offres ivoiriennes/panafricaines : l’app construit la recherche (métier + ville) et ouvre le site avec les critères déjà remplis |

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

## Audit de vérification (2026-12-12, depuis l’environnement de développement)
- **34/50 sources répondent HTTP 200 directement** (dont les nouvelles : Optioncarriere,
  FaroJob, MonCV225, SUNU, Bridge Bank, Endeavour, Petroci, Eiffage, KPMG…).
- **403 anti-bots** (Emploi.ci, Africawork, Indeed, Nestlé, ManJaa, Glassdoor, Malt,
  Monster) : sites réels qui bloquent les robots — ils s’ouvrent normalement dans un
  navigateur ; le backend ne peut pas les aspirer automatiquement.
- **Injoignables depuis cet environnement** (DNS/certificat/timeout propres au réseau
  de dev, sites réels par ailleurs) : Banque Atlantique, Prosuma, SIB et Julaya
  (répondent en curl `-k`), Ecobank (boucle de redirection détectée par les bots).
- **Aucune page testée n’expose d’offres structurées JSON-LD** (`JobPosting` = 0 partout) :
  seul Wave fournit un vrai flux (API Greenhouse). Les autres sources restent donc en
  mode portail/site-emploi avec recherche pré-remplie — jamais d’offres inventées.
- Corrections issues de l’audit : Recruit.ci (domaine mort) remplacé par MonCV225
  (200), Canal+ et Colas ramenés à leurs domaines groupe joignables, NSIA basculé sur
  nsia.com (200), Indeed sur www.indeed.com.

