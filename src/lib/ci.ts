// Côte d'Ivoire uniquement (v1 du service Jobs Matches).
// L'extension vers d'autres pays viendra plus tard : tout le spécifique CI
// est centralisé ici pour pouvoir ajouter un "pack pays" sans casser le reste.

import type { Place } from './geo';
import type { Profile } from './types';

export const CI_COUNTRY_LABEL = 'Côte d’Ivoire';
export const CI_CURRENCY = 'FCFA';

// Coordonnées par défaut : Plateau, Abidjan (point de départ si aucun profil/ville).
export const CI_DEFAULT_CENTER = { lat: 5.359951, lng: -4.008336, label: 'Abidjan, Côte d’Ivoire' };

// Villes et communes ivoiriennes proposées en accès rapide.
export const CI_QUICK_PLACES = [
  'Abidjan (Plateau)',
  'Cocody',
  'Yopougon',
  'Marcory',
  'Treichville',
  'Adjamé',
  'Koumassi',
  'Port-Bouët',
  'Bingerville',
  'Grand-Bassam',
  'Bouaké',
  'Yamoussoukro',
  'Korhogo',
  'San Pedro',
  'Daloa',
];

export type CIContract = 'Tous' | 'CDI' | 'CDD' | 'Stage' | 'Alternance' | 'Freelance' | 'Intérim';
export const CI_CONTRACTS: CIContract[] = ['Tous', 'CDI', 'CDD', 'Stage', 'Alternance', 'Freelance', 'Intérim'];

export type CIWorkModePref = 'Tous' | 'presentiel' | 'hybride' | 'teletravail';
export const CI_WORK_MODES: Array<{ value: CIWorkModePref; label: string }> = [
  { value: 'Tous', label: 'Tous les modes' },
  { value: 'presentiel', label: 'Sur site' },
  { value: 'hybride', label: 'Hybride' },
  { value: 'teletravail', label: 'Télétravail' },
];

export interface CISector {
  id: string;
  label: string;
  // Mots-clés (minuscules, sans accents) recherchés dans le nom/catégorie OSM.
  keywords: string[];
}

export const CI_SECTORS: CISector[] = [
  { id: 'banque-finance', label: 'Banque, finance & assurance', keywords: ['banque', 'bank', 'assurance', 'microfinance', 'finance', 'credit', 'caisse'] },
  { id: 'telecom-tech', label: 'Télécoms, tech & numérique', keywords: ['orange', 'mtn', 'moov', 'telecom', 'informatique', 'software', 'digital', 'tech', 'internet', 'reseau'] },
  { id: 'btp', label: 'BTP & construction', keywords: ['construction', 'btp', 'batiment', 'ingenierie', 'engineering', 'travaux', 'genie civil'] },
  { id: 'energie', label: 'Énergie & hydrocarbures', keywords: ['petrole', 'energie', 'solar', 'power', 'cie', 'gaz', 'electricite'] },
  { id: 'agro', label: 'Agro-industrie (cacao, café, hévéa…)', keywords: ['agro', 'cacao', 'cafe', 'alimentaire', 'hevea', 'huile', 'palmiers'] },
  { id: 'mines', label: 'Mines & carrières', keywords: ['mine', 'mining', 'carriere', 'or'] },
  { id: 'logistique', label: 'Logistique, port & transport', keywords: ['logistique', 'transport', 'port', 'shipping', 'transit', 'douane', 'fret'] },
  { id: 'commerce', label: 'Commerce & distribution', keywords: ['commerce', 'distribution', 'supermarche', 'retail', 'vente', 'boutique'] },
  { id: 'sante', label: 'Santé & pharmacie', keywords: ['sante', 'pharmacie', 'clinique', 'hopital', 'medical', 'laboratoire'] },
  { id: 'education', label: 'Éducation & formation', keywords: ['ecole', 'universite', 'formation', 'college', 'institut'] },
  { id: 'industrie', label: 'Industrie & manufacture', keywords: ['industrie', 'industriel', 'manufacture', 'usine', 'production'] },
  { id: 'ong-services', label: 'ONG, services & conseil', keywords: ['ong', 'conseil', 'consulting', 'service', 'association', 'bureau'] },
];

export interface JobMatchPrefs {
  contract: CIContract;
  workMode: CIWorkModePref;
  sectorId: string; // '' = tous
  cityWish: string; // ville/commune souhaitée (texte libre)
}

export const DEFAULT_JOB_PREFS: JobMatchPrefs = {
  contract: 'Tous',
  workMode: 'Tous',
  sectorId: '',
  cityWish: '',
};

export function formatFCFA(n: number): string {
  if (!n || Number.isNaN(n)) return '0 FCFA';
  return `${new Intl.NumberFormat('fr-FR').format(Math.round(n))} FCFA`;
}

/** Texte propre pour le grand public : décode les entités puis retire tout HTML/balise. */
export function plainText(input: string): string {
  let s = String(input || '');
  for (let i = 0; i < 3; i++) {
    const d = s
      .replace(/&nbsp;/gi, ' ')
      .replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
      .replace(/&amp;/gi, '&');
    if (d === s) break;
    s = d;
  }
  return s
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripAccents(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function tokens(s: string): string[] {
  return stripAccents(s).split(/[^a-z0-9]+/).filter(t => t.length >= 2);
}

export function detectSector(place: Place): CISector | null {
  const hay = stripAccents(`${place.name} ${place.category}`);
  for (const sector of CI_SECTORS) {
    if (sector.keywords.some(k => hay.includes(k))) return sector;
  }
  return null;
}

export interface MatchBreakdown {
  total: number; // 0-100
  role: number; // /40 poste + secteur
  proximity: number; // /25 distance
  zone: number; // /15 ville souhaitée / zone de recherche
  contact: number; // /10 joignable (site/téléphone publics)
  kind: number; // /10 type de lieu
  reasons: string[];
  sectorLabel?: string;
}

/**
 * Score de correspondance transparent, inspiré des "matches" (profil +
 * préférences + zone), calculé UNIQUEMENT à partir :
 *  - du profil CapHorizon (poste cible, compétences, ville, expériences),
 *  - des préférences Jobs Matches (secteur souhaité, ville souhaitée),
 *  - des informations publiques du lieu (OpenStreetMap : nom, catégorie,
 *    adresse, ville, site, téléphone, distance).
 * Il ne prétend pas qu'une offre existe chez cette entreprise.
 */
export function computeMatch(place: Place, profile: Profile, prefs: JobMatchPrefs, queryRole: string): MatchBreakdown {
  const reasons: string[] = [];
  const roleText = `${queryRole || ''} ${profile.targetRole || ''}`.trim();
  const placeText = stripAccents(`${place.name} ${place.category} ${place.city || ''}`);
  const sector = detectSector(place);

  // 1) Poste / secteur — /40
  let role = 0;
  const roleTokens = [...new Set(tokens(roleText))];
  const hitTokens = roleTokens.filter(t => placeText.includes(t));
  if (roleTokens.length > 0) {
    role += Math.round(20 * (hitTokens.length / roleTokens.length));
    if (hitTokens.length > 0) reasons.push(`Ton poste cible (${roleText.trim()}) évoque directement cette activité.`);
  }
  const skillTokens = [...new Set(tokens((profile.skills || []).join(' ')))];
  const skillHits = skillTokens.filter(t => placeText.includes(t));
  if (skillTokens.length > 0 && skillHits.length > 0) {
    role += Math.min(10, skillHits.length * 4);
    reasons.push(`Compétence(s) en commun avec ton profil : ${skillHits.slice(0, 3).join(', ')}.`);
  }
  if (sector) {
    const wanted = CI_SECTORS.find(s => s.id === prefs.sectorId);
    if (wanted && wanted.id === sector.id) {
      role += 10;
      reasons.push(`Secteur que tu vises : ${sector.label}.`);
    } else if (!wanted) {
      role += 4;
    }
  }
  role = Math.min(40, role);

  // 2) Proximité — /25
  let proximity = 10;
  const d = typeof place.distanceKm === 'number' ? place.distanceKm : null;
  if (d !== null) {
    if (d <= 1) proximity = 25;
    else if (d <= 3) proximity = 22;
    else if (d <= 5) proximity = 18;
    else if (d <= 10) proximity = 12;
    else if (d <= 20) proximity = 6;
    else proximity = 2;
    if (proximity >= 18) reasons.push(`Proche de ta zone de recherche (${d} km) : transport plus simple.`);
  }

  // 3) Zone souhaitée — /15
  let zone = 6;
  const wish = prefs.cityWish.trim() || profile.city || '';
  if (wish) {
    const wishTokens = tokens(wish.replace(/\(.*\)/, ''));
    const hay = stripAccents(`${place.city || ''} ${place.address || ''}`);
    if (wishTokens.length > 0 && wishTokens.some(t => hay.includes(t))) {
      zone = 15;
      reasons.push(`Dans la ville/zone que tu as indiquée (${wish}).`);
    } else if (d !== null && d <= 5) {
      zone = 10;
    }
  }

  // 4) Joignable — /10
  let contact = 0;
  if (place.website) contact += 5;
  if (place.phone) contact += 5;
  if (contact === 10) reasons.push('Entreprise joignable : site et téléphone publics disponibles.');

  // 5) Type de lieu — /10
  const kindPts = place.kind === 'entreprise' ? 10 : place.kind === 'formation' ? 6 : 5;

  const total = Math.max(0, Math.min(100, role + proximity + zone + contact + kindPts));
  if (reasons.length === 0) reasons.push('Correspondance estimée surtout sur la distance et le type de lieu.');
  return {
    total,
    role,
    proximity,
    zone,
    contact,
    kind: kindPts,
    reasons: reasons.slice(0, 3),
    sectorLabel: sector?.label,
  };
}

/** Complétude du profil pour le matching (0-100) + manques actionnables. */
export function profileCompleteness(profile: Profile): { score: number; missing: string[] } {
  const checks: Array<[boolean, string]> = [
    [Boolean(profile.targetRole?.trim()), 'poste cible'],
    [Boolean(profile.city?.trim()), 'ville en Côte d’Ivoire'],
    [(profile.skills || []).length >= 3, 'au moins 3 compétences'],
    [Boolean(profile.targetSalary && profile.targetSalary > 0), 'salaire visé (FCFA)'],
    [(profile.languages || []).length > 0, 'au moins une langue'],
    [(profile.experiences || []).length > 0 || (profile.education || []).length > 0, 'une expérience ou un diplôme'],
  ];
  const ok = checks.filter(c => c[0]).length;
  return { score: Math.round((ok / checks.length) * 100), missing: checks.filter(c => !c[0]).map(c => c[1]) };
}

/** Liens de recherche d'offres réelles (sites ivoiriens) avec les critères CI. */
export function ciJobSearchLinks(role: string, city: string, prefs: JobMatchPrefs) {
  const sector = CI_SECTORS.find(s => s.id === prefs.sectorId);
  const bits = [role, sector?.label.replace(/\(.*\)/, '').trim(), prefs.contract !== 'Tous' ? prefs.contract : '', city, CI_COUNTRY_LABEL]
    .filter(Boolean)
    .join(' ');
  const q = encodeURIComponent(bits);
  const linkedinQ = encodeURIComponent([role, city].filter(Boolean).join(' '));
  return [
    {
      name: 'Emploi.ci',
      detail: bits,
      url: `https://www.google.com/search?q=${encodeURIComponent(`site:emploi.ci ${bits}`)}`,
    },
    {
      name: 'LinkedIn Jobs (Côte d’Ivoire)',
      detail: [role, city].filter(Boolean).join(' · ') || 'Côte d’Ivoire',
      url: `https://www.linkedin.com/jobs/search/?keywords=${linkedinQ}&location=C%C3%B4te%20d%27Ivoire`,
    },
    {
      name: 'Offres via Google (sites ivoiriens)',
      detail: bits,
      url: `https://www.google.com/search?q=${q}`,
    },
  ];
}

export function googleMapsUrl(name: string, city?: string) {
  const q = encodeURIComponent([name, city, CI_COUNTRY_LABEL].filter(Boolean).join(' '));
  return `https://www.google.com/maps/search/?api=1&query=${q}`;
}

export function whatsappShareUrl(text: string) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

// --- Établissements d'enseignement supérieur de Côte d'Ivoire (publics de référence) ---
// Sites officiels quand ils sont établis ; sinon recherche officielle via Google.
export interface CIUniversity {
  name: string;
  sigle: string;
  ville: string;
  type: 'Université publique' | 'Grande école';
  site?: string;
  series: string[]; // séries de BAC principalement concernées
  matieres: string[]; // mots-clés de matières/filières (sans accents, minuscules)
  note: string;
}

export const CI_UNIVERSITIES: CIUniversity[] = [
  { name: 'Université Félix Houphouët-Boigny', sigle: 'UFHB', ville: 'Abidjan (Cocody)', type: 'Université publique', site: 'https://univ-fhb.edu.ci', series: ['A1', 'A2', 'B', 'C', 'D', 'E', 'F', 'G', 'H'], matieres: ['français', 'philosophie', 'svt', 'maths', 'économie', 'droit', 'médecine'], note: 'La référence historique : médecine, droit, sciences, économie, lettres.' },
  { name: 'Université Nangui Abrogoua', sigle: 'UNA', ville: 'Abidjan (Abobo-Adjamé)', type: 'Université publique', site: 'https://univ-na.ci', series: ['C', 'D', 'B'], matieres: ['svt', 'maths', 'physique', 'agronomie', 'environnement'], note: 'Sciences, agronomie et environnement.' },
  { name: 'Université Alassane Ouattara', sigle: 'UAO', ville: 'Bouaké', type: 'Université publique', site: 'https://univ-ao.edu.ci', series: ['A1', 'A2', 'B', 'C', 'D'], matieres: ['droit', 'économie', 'communication', 'français', 'histoire'], note: 'Droit, économie, communication, sciences humaines.' },
  { name: 'Université Jean Lorougnon Guédé', sigle: 'UJLoG', ville: 'Daloa', type: 'Université publique', site: 'https://ujlog.edu.ci', series: ['B', 'D', 'A2', 'C'], matieres: ['agroforesterie', 'environnement', 'sciences sociales', 'économie', 'svt'], note: 'Agroforesterie, environnement, sciences sociales.' },
  { name: 'Université Peleforo Gon Coulibaly', sigle: 'UPGC', ville: 'Korhogo', type: 'Université publique', site: 'https://univ-pgc.edu.ci', series: ['D', 'B', 'A2'], matieres: ['santé', 'agriculture', 'sciences sociales', 'svt'], note: 'Santé, agriculture, sciences sociales (nord du pays).' },
  { name: 'Université de Man', sigle: 'UMan', ville: 'Man', type: 'Université publique', site: 'https://univ-man.edu.ci', series: ['C', 'D', 'B'], matieres: ['maths', 'physique', 'sciences', 'tourisme'], note: 'Sciences et formations liées à la région des montagnes.' },
  { name: 'Université Polytechnique de San-Pédro', sigle: 'USP', ville: 'San-Pédro', type: 'Université publique', site: 'https://usp.edu.ci', series: ['C', 'D', 'E'], matieres: ['maths', 'physique', 'sciences de la mer', 'technologie'], note: 'Polytechnique, sciences et technologie (ville portuaire).' },
  { name: 'Université de Bondoukou', sigle: 'UBKOU', ville: 'Bondoukou', type: 'Université publique', series: ['A1', 'A2', 'B', 'D'], matieres: ['lettres', 'sciences humaines', 'économie'], note: 'Université publique récente (est du pays).' },
  { name: 'Université Virtuelle de Côte d’Ivoire', sigle: 'UVCI', ville: 'En ligne', type: 'Université publique', site: 'https://uvci.online', series: ['A1', 'A2', 'B', 'C', 'D', 'E', 'F', 'G', 'H'], matieres: ['informatique', 'droit', 'économie', 'communication'], note: 'Formations à distance, accessible partout.' },
  { name: 'Institut National Polytechnique Félix Houphouët-Boigny', sigle: 'INP-HB', ville: 'Yamoussoukro', type: 'Grande école', series: ['C', 'D', 'E', 'F', 'G', 'H'], matieres: ['maths', 'physique', 'ingénierie', 'agronomie'], note: 'Grande école d’ingénieurs et techniciens (classes préparatoires et cycles ingénieurs).' },
  { name: 'École Nationale Supérieure de Statistique et d’Économie Appliquée', sigle: 'ENSA', ville: 'Yamoussoukro', type: 'Grande école', series: ['C', 'B', 'D'], matieres: ['maths', 'statistique', 'économie'], note: 'Statisticiens et économistes (INP-HB site de Yamoussoukro).' },
  { name: 'École Normale Supérieure', sigle: 'ENS', ville: 'Abidjan', type: 'Grande école', series: ['A1', 'A2', 'B', 'C', 'D'], matieres: ['français', 'maths', 'svt', 'histoire', 'philosophie'], note: 'Formation des enseignants du secondaire.' },
  { name: 'École Nationale d’Administration', sigle: 'ENA', ville: 'Abidjan', type: 'Grande école', series: ['A1', 'A2', 'B'], matieres: ['droit', 'économie', 'français'], note: 'Cadres de l’administration publique (concours).' },
  { name: 'École Supérieure Africaine des Technologies de l’Information et de la Communication', sigle: 'ESATIC', ville: 'Abidjan', type: 'Grande école', series: ['A2', 'B', 'C'], matieres: ['communication', 'informatique', 'médias'], note: 'Communication et technologies de l’information.' },
  { name: 'Institut National de Formation des Agents de Santé', sigle: 'INFAS', ville: 'Abidjan', type: 'Grande école', series: ['D', 'C'], matieres: ['svt', 'santé', 'biologie'], note: 'Formations des professionnels de santé.' },
];

// --- Entreprises ivoiriennes connectées : offres récupérées sur LEUR site
// officiel (flux automatisé) ou lien direct vers leur page carrières. ---
export interface CICompany {
  name: string;
  sectorId: string;
  careersUrl: string;
  mode: 'flux' | 'lien-direct';
  note: string;
}

export const CI_COMPANIES: CICompany[] = [
  {
    name: 'Wave',
    sectorId: 'telecom-tech',
    careersUrl: 'https://www.wave.com/en/careers/',
    mode: 'flux',
    note: 'Offres récupérées automatiquement depuis le site carrières Wave (postes Abidjan & Bouaké).',
  },
  {
    name: 'MTN Côte d’Ivoire',
    sectorId: 'telecom-tech',
    careersUrl: 'https://www.mtn.ci/careers/',
    mode: 'lien-direct',
    note: 'Portail carrières officiel MTN CI (offres « Y’ello » à Abidjan).',
  },
  {
    name: 'Orange Côte d’Ivoire',
    sectorId: 'telecom-tech',
    careersUrl: 'https://orange.jobs/gb/en/africa-middle-east/cote-ivoire',
    mode: 'lien-direct',
    note: 'Portail Orange Jobs filtré sur la Côte d’Ivoire (stages et emplois).',
  },
  {
    name: 'Société Générale Côte d’Ivoire',
    sectorId: 'banque-finance',
    careersUrl: 'https://careers.societegenerale.com/rechercher',
    mode: 'lien-direct',
    note: 'Portail carrières officiel Société Générale (banque & services, Abidjan/Korhogo…).',
  },
];

export interface JobOffer {
  id: string;
  company: string;
  title: string;
  location: string;
  contract: string;
  url: string;
  description: string;
  postedAt: string;
  source: string;
  fetchedAt: string;
}

/**
 * Match d'une OFFRE réelle (site de l'entreprise) avec le profil/péférences :
 * titre vs poste cible & compétences (50), lieu vs ville souhaitée (25),
 * contrat vs préférence (15), entreprise/secteur (10).
 */
export function computeJobMatch(job: JobOffer, profile: Profile, prefs: JobMatchPrefs, queryRole: string): { total: number; reasons: string[] } {
  const reasons: string[] = [];
  const hay = stripAccents(`${job.title} ${job.company} ${job.description || ''}`);
  const roleText = `${queryRole || ''} ${profile.targetRole || ''}`.trim();
  let score = 0;

  const roleTokens = [...new Set(tokens(roleText))];
  const titleHay = stripAccents(job.title);
  const roleHits = roleTokens.filter(t => titleHay.includes(t));
  if (roleTokens.length > 0) {
    score += Math.round(30 * (roleHits.length / roleTokens.length));
    if (roleHits.length > 0) reasons.push(`Titre proche de ton poste cible (${roleHits.slice(0, 3).join(', ')}).`);
  } else {
    score += 10;
  }
  const skillTokens = [...new Set(tokens((profile.skills || []).join(' ')))];
  const skillHits = skillTokens.filter(t => hay.includes(t));
  if (skillTokens.length > 0 && skillHits.length > 0) {
    score += Math.min(20, skillHits.length * 5);
    reasons.push(`Compétence(s) citée(s) dans l’offre : ${skillHits.slice(0, 3).join(', ')}.`);
  }

  const wish = prefs.cityWish.trim() || profile.city || '';
  if (wish) {
    const wishTokens = tokens(wish.replace(/\(.*\)/, ''));
    if (wishTokens.some(t => stripAccents(job.location).includes(t))) {
      score += 25;
      reasons.push(`Lieu conforme à ta zone souhaitée (${job.location}).`);
    } else if (/abidjan|bouak/i.test(stripAccents(job.location)) && /abidjan|bouak/i.test(stripAccents(wish))) {
      score += 12;
    }
  } else {
    score += 10;
  }

  if (prefs.contract !== 'Tous') {
    if (job.contract && job.contract === prefs.contract) {
      score += 15;
      reasons.push(`Contrat recherché : ${job.contract}.`);
    } else if (!job.contract) {
      score += 6;
    }
  } else {
    score += 8;
  }

  const company = CI_COMPANIES.find(c => stripAccents(c.name) === stripAccents(job.company) || stripAccents(job.company).includes(stripAccents(c.name).split(' ')[0]));
  if (company && prefs.sectorId && company.sectorId === prefs.sectorId) {
    score += 10;
    reasons.push(`Secteur que tu vises (${CI_SECTORS.find(s => s.id === company.sectorId)?.label}).`);
  } else if (company) {
    score += 4;
  }

  if (reasons.length === 0) reasons.push('Classée selon la distance entre l’offre et ton profil.');
  return { total: Math.max(0, Math.min(100, score)), reasons: reasons.slice(0, 3) };
}
