// Registre des sources d'emploi consultées par le backend (Côte d'Ivoire).
// Modes :
//  - 'flux'        : offres récupérées automatiquement par le backend (voir server/jobs.mjs)
//  - 'portail'     : page carrières officielle de l'entreprise (lien direct, aucun intermédiaire)
//  - 'site-emploi' : plateforme d'offres ivoirienne — l'app construit la recherche
//                    avec les critères de l'utilisateur ({q} = métier, {ville} = ville)
// Objectif : 30-40 sources réelles et maintenues ; une source sans flux exploitable
// reste honnêtement en mode 'portail'/'site-emploi' plutôt que d'inventer des offres.

export const JOB_SOURCES = [
  // ---------- Sites d'emploi ivoiriens / plateformes ----------
  { name: 'Emploi.ci', category: 'Site emploi CI', url: 'https://www.emploi.ci/recherche-jobs-cote-ivoire', searchUrl: 'https://www.google.com/search?q=site%3Aemploi.ci+{q}+{ville}', mode: 'site-emploi', note: 'Leader ivoirien, offres Abidjan et intérieur' },
  { name: 'Educarrière', category: 'Site emploi CI', url: 'https://www.educarriere.ci/', mode: 'site-emploi', note: 'Plateforme historique du recrutement en Côte d’Ivoire' },
  { name: 'Jobivoire.ci', category: 'Site emploi CI', url: 'https://www.jobivoire.ci/', mode: 'site-emploi', note: 'Focus marché ivoirien, offres vérifiées' },
  { name: 'IvoireEmploi', category: 'Site emploi CI', url: 'https://ivoiremploi.com/', mode: 'site-emploi', note: 'Offres quotidiennes, CDI/CDD/stages/freelance' },
  { name: 'Abidjan.net Emploi', category: 'Site emploi CI', url: 'https://www.abidjan.net/', mode: 'site-emploi', note: 'Portail ivoirien généraliste (emploi, annonces)' },
  { name: 'NovoJob Côte d’Ivoire', category: 'Site emploi CI', url: 'https://www.novojob.com/cote-d-ivoire/offres-d-emploi', mode: 'site-emploi', note: 'Plateforme pan-africaine présente en CI' },
  { name: 'Jobartis', category: 'Site emploi CI', url: 'https://www.jobartis.com/', mode: 'site-emploi', note: 'Offres francophones, présence CI' },
  { name: 'Africawork', category: 'Site emploi CI', url: 'https://www.africawork.com/', mode: 'site-emploi', note: 'Recrutement en Afrique, section CI' },
  { name: 'Emploi.gouv.ci', category: 'Public & jeunes', url: 'https://emploi.gouv.ci/', mode: 'site-emploi', note: 'Portail public de l’emploi en Côte d’Ivoire' },
  { name: 'Agence Emploi Jeunes', category: 'Public & jeunes', url: 'https://agenceemploijeunes.ci/', mode: 'site-emploi', note: 'Insertion des jeunes : stages, formations, emploi' },
  { name: 'LinkedIn Jobs (Côte d’Ivoire)', category: 'Site emploi CI', url: 'https://www.linkedin.com/jobs/search/?location=C%C3%B4te%20d%27Ivoire', searchUrl: 'https://www.linkedin.com/jobs/search/?keywords={q}&location=C%C3%B4te%20d%27Ivoire', mode: 'site-emploi', note: 'Cadres, tech, banque, ingénierie' },
  { name: 'Indeed (Côte d’Ivoire)', category: 'Site emploi CI', url: 'https://www.indeed.com/jobs?l=C%C3%B4te+d%27Ivoire', searchUrl: 'https://www.indeed.com/jobs?q={q}&l=C%C3%B4te+d%27Ivoire', mode: 'site-emploi', note: 'Agrégateur d’offres locales et internationales' },
  { name: 'ReKrute', category: 'Site emploi CI', url: 'https://www.rekrute.com/', mode: 'site-emploi', note: 'Recrutement Afrique francophone' },

  // ---------- Grandes entreprises : portails carrières officiels ----------
  { name: 'Wave', category: 'Télécoms & Tech', url: 'https://www.wave.com/en/careers/', mode: 'flux', note: 'Offres récupérées automatiquement (Greenhouse), postes CI' },
  { name: 'Orange Côte d’Ivoire', category: 'Télécoms & Tech', url: 'https://orange.jobs/gb/en/africa-middle-east/cote-ivoire', mode: 'portail', note: 'Portail Orange Jobs filtré Côte d’Ivoire (emplois et stages)' },
  { name: 'MTN Côte d’Ivoire', category: 'Télécoms & Tech', url: 'https://www.mtn.ci/careers/', mode: 'portail', note: 'Offres « Y’ello » sur mtn.ci/carrieres' },
  { name: 'Djamo', category: 'Banque & Finance', url: 'https://djamo.com/', mode: 'portail', note: 'Fintech ivoirienne (compte courant, carte)' },
  { name: 'Société Générale Côte d’Ivoire', category: 'Banque & Finance', url: 'https://careers.societegenerale.com/rechercher', mode: 'portail', note: 'Portail carrières groupe (banque, services, Abidjan/Korhogo…)' },
  { name: 'Ecobank', category: 'Banque & Finance', url: 'https://www.ecobank.com/', mode: 'portail', note: 'Groupe bancaire panafricain, présence CI' },
  { name: 'NSIA (Banque & Assurances)', category: 'Banque & Finance', url: 'https://www.nsia.com/', mode: 'portail', note: 'Groupe NSIA — banque et assurances en Côte d’Ivoire (domaine nsia-banque.com injoignable depuis cet environnement, vérifié)' },
  { name: 'SIB (Attijariwafa)', category: 'Banque & Finance', url: 'https://www.sib.ci/', mode: 'portail', note: 'Société Ivoirienne de Banque' },
  { name: 'Banque Atlantique', category: 'Banque & Finance', url: 'https://www.banqueatlantique.com/', mode: 'portail', note: 'Banque régionale, agences en CI' },
  { name: 'Prosuma', category: 'Distribution', url: 'https://www.prosuma.ci/', mode: 'portail', note: 'Distribution (Carrefour CI, King Cash…) : recrutement terrain et siège' },
  { name: 'CFAO', category: 'Distribution', url: 'https://www.cfaogroup.com/', mode: 'portail', note: 'Distribution automobile et équipement (présence CI)' },
  { name: 'AGL (Africa Global Logistics)', category: 'Logistique & Port', url: 'https://www.aglgroup.com/', mode: 'portail', note: 'Logistique portuaire et transport (ex-Bolloré Ports)' },
  { name: 'Port Autonome d’Abidjan', category: 'Logistique & Port', url: 'https://www.portabidjan.ci/', mode: 'portail', note: 'Autorité portuaire d’Abidjan' },
  { name: 'CIE', category: 'Énergie', url: 'https://www.cie.ci/', mode: 'portail', note: 'Compagnie Ivoirienne d’Électricité' },
  { name: 'SODECI', category: 'Énergie', url: 'https://www.sodeci.ci/', mode: 'portail', note: 'Société de distribution d’eau en Côte d’Ivoire' },
  { name: 'TotalEnergies Côte d’Ivoire', category: 'Énergie', url: 'https://careers.totalenergies.com/', mode: 'portail', note: 'Carrières groupe (postes CI via la recherche)' },
  { name: 'Nestlé Côte d’Ivoire', category: 'Industrie & Agro', url: 'https://www.nestle.com/jobs', mode: 'portail', note: 'Agro-industrie (cacao, café) — carrières groupe' },
  { name: 'Unilever', category: 'Industrie & Agro', url: 'https://careers.unilever.com/', mode: 'portail', note: 'Biens de consommation, présence CI' },
  { name: 'Air Côte d’Ivoire', category: 'Logistique & Port', url: 'https://www.aircotedivoire.com/', mode: 'portail', note: 'Compagnie aérienne nationale' },
  { name: 'Huawei Côte d’Ivoire', category: 'Télécoms & Tech', url: 'https://career.huawei.com/', mode: 'portail', note: 'Tech et réseaux (présence CI)' },
  { name: 'Julaya', category: 'Télécoms & Tech', url: 'https://www.julaya.com/', mode: 'portail', note: 'Fintech/paiements B2B (Abidjan)' },
  { name: 'ManJaa', category: 'Télécoms & Tech', url: 'https://manjaa.com/', mode: 'portail', note: 'Startup tech ivoirienne (mobilité/services)' },
  { name: 'Société des Ciments de Côte d’Ivoire (SCCI)', category: 'Industrie & Agro', url: 'https://www.scci.ci/', mode: 'portail', note: 'Cimenterie et matériaux (Abidjan, Soubré)' },
  { name: 'Optioncarriere Côte d’Ivoire', category: 'Site emploi CI', url: 'https://www.optioncarriere.ci/', mode: 'site-emploi', note: 'Agrégateur d’annonces d’emploi ivoiriennes' },
  { name: 'FaroJob', category: 'Site emploi CI', url: 'https://farojob.net/', mode: 'site-emploi', note: 'Jeunes diplômés : stages et premiers emplois' },
  { name: 'MonCV225', category: 'Site emploi CI', url: 'https://moncv225.com/', mode: 'site-emploi', note: 'Conseils CV et recherche d’emploi en Côte d’Ivoire (vérifié HTTP 200)' },
  { name: 'Glassdoor', category: 'Site emploi CI', url: 'https://www.glassdoor.fr/', searchUrl: 'https://www.glassdoor.fr/Emplois/{q}-emploi.htm', mode: 'site-emploi', note: 'Salaires et avis entreprises (multinationales en CI)' },
  { name: 'Malt (freelance)', category: 'Site emploi CI', url: 'https://www.malt.fr/', searchUrl: 'https://www.malt.fr/search?query={q}', mode: 'site-emploi', note: 'Missions freelance tech et conseil' },
  { name: 'Monster', category: 'Site emploi CI', url: 'https://www.monster.fr/', mode: 'site-emploi', note: 'Plateforme emploi historique (Europe/Afrique)' },
  { name: 'SUNU Assurances', category: 'Banque & Finance', url: 'https://www.sunu-group.com/', mode: 'portail', note: 'Assurances (présence en Côte d’Ivoire)' },
  { name: 'Bridge Bank Group', category: 'Banque & Finance', url: 'https://www.bridgebankgroup.com/', mode: 'portail', note: 'Banque de proximité en Côte d’Ivoire' },
  { name: 'Endeavour Mining', category: 'Industrie & Agro', url: 'https://www.endeavourmining.com/', mode: 'portail', note: 'Mines d’or en Côte d’Ivoire (groupe minier)' },
  { name: 'Canal+ (groupe)', category: 'Télécoms & Tech', url: 'https://www.canalplus.com/', mode: 'portail', note: 'Médias et divertissement — carrières via le groupe (sous-domaine carrières injoignable depuis cet environnement, vérifié)' },
  { name: 'Petroci', category: 'Énergie', url: 'https://www.petroci.ci/', mode: 'portail', note: 'Société nationale d’opérations pétrolières de Côte d’Ivoire' },
  { name: 'Colas (groupe)', category: 'Industrie & Agro', url: 'https://www.colas.com/', mode: 'portail', note: 'Travaux publics et routes — présence CI via le groupe (domaine .ci injoignable depuis cet environnement, vérifié)' },
  { name: 'Eiffage', category: 'Industrie & Agro', url: 'https://www.eiffage.com/', mode: 'portail', note: 'Construction et infrastructures (groupe, présence CI)' },
  { name: 'KPMG Côte d’Ivoire', category: 'Banque & Finance', url: 'https://kpmg.com/ci/fr/home.html', mode: 'portail', note: 'Audit et conseil (bureau d’Abidjan)' },
];

export function jobSourcesSummary() {
  const byMode = {};
  const byCategory = {};
  for (const s of JOB_SOURCES) {
    byMode[s.mode] = (byMode[s.mode] || 0) + 1;
    byCategory[s.category] = (byCategory[s.category] || 0) + 1;
  }
  return { total: JOB_SOURCES.length, byMode, byCategory };
}
