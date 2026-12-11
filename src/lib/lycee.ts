// Espace Lycéen (Côte d'Ivoire) — données partagées entre les pages :
// Notes, Plan après le BAC, Profil (penchants) -> orientation humaine.
// Stockage local (cet appareil) ; classe/série/ville synchronisées dans le profil.

export const CLASSES = ['Seconde', 'Première', 'Terminale'];
export const SERIES = ['A1', 'A2', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
export const MATIERES = [
  'Mathématiques', 'Physique-Chimie', 'SVT', 'Français', 'Philosophie',
  'Histoire-Géographie', 'Anglais', 'Allemand', 'Espagnol', 'Économie', 'EPS',
];

export interface LyceeNoteSubject { id: string; matiere: string; coefficient: number; valeurs: number[] }
export interface LyceeVoeu { id: string; titre: string; priorite: string }
export interface LyceePsycho {
  interets: string[]; // ids de INTERETS
  valeurs: string[]; // ids de VALEURS
  style: string; // 'seul' | 'equipe' | 'terrain' | 'ecran' | 'public'
  environnement: string; // 'grande' | 'publique' | 'startup' | 'ong' | 'familiale' | 'inconnu'
}
export interface LyceeData {
  classe: string;
  serie: string;
  ville: string;
  matiereForte: string;
  matiereFaible: string;
  matieres: LyceeNoteSubject[];
  jalonsFaits: string[];
  voeux: LyceeVoeu[];
  psycho: LyceePsycho;
}
export const DEFAULT_LYCEE: LyceeData = {
  classe: '', serie: '', ville: '', matiereForte: '', matiereFaible: '',
  matieres: [], jalonsFaits: [], voeux: [],
  psycho: { interets: [], valeurs: [], style: '', environnement: '' },
};

const KEY = 'caphorizon_lycee_v1';
export const LYCEE_STORAGE_KEY = KEY;
export function loadLycee(): LyceeData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_LYCEE;
    const p = JSON.parse(raw);
    return {
      ...DEFAULT_LYCEE, ...p,
      matieres: Array.isArray(p.matieres) ? p.matieres : [],
      jalonsFaits: Array.isArray(p.jalonsFaits) ? p.jalonsFaits : [],
      voeux: Array.isArray(p.voeux) ? p.voeux : [],
      psycho: { ...DEFAULT_LYCEE.psycho, ...(p.psycho || {}) },
    };
  } catch { return DEFAULT_LYCEE; }
}
export function saveLycee(data: LyceeData) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {}
}

export function stripAccents(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}
export function moyenneSujet(m: LyceeNoteSubject): number | null {
  if (!m.valeurs.length) return null;
  return m.valeurs.reduce((a, b) => a + b, 0) / m.valeurs.length;
}
export function fmtNote(n: number | null) {
  return n === null ? '—' : (Math.round(n * 100) / 100).toString().replace('.', ',');
}
export interface LyceeStats {
  moyenneGenerale: number | null;
  meilleure: { matiere: string; moy: number } | null;
  matieresAvecNotes: Array<{ matiere: string; moy: number }>;
}
export function computeStats(data: LyceeData): LyceeStats {
  const list = data.matieres
    .map(m => ({ matiere: m.matiere, moy: moyenneSujet(m), coef: m.coefficient || 1 }))
    .filter(x => x.moy !== null) as Array<{ matiere: string; moy: number; coef: number }>;
  const coefTotal = list.reduce((a, x) => a + x.coef, 0);
  return {
    moyenneGenerale: coefTotal ? list.reduce((a, x) => a + x.moy * x.coef, 0) / coefTotal : null,
    meilleure: list.length ? list.reduce((a, b) => (b.moy > a.moy ? b : a)) : null,
    matieresAvecNotes: list,
  };
}

// ---------- Questionnaire "penchants" (profil humain) ----------
export const INTERETS: Array<{ id: string; label: string }> = [
  { id: 'aider', label: 'Aider les autres' },
  { id: 'creer', label: 'Créer et imaginer' },
  { id: 'comprendre', label: 'Comprendre comment ça marche' },
  { id: 'nature', label: 'La nature et le vivant' },
  { id: 'entreprendre', label: 'Entreprendre, gagner ma vie' },
  { id: 'chiffres', label: 'Les chiffres et la logique' },
  { id: 'mots', label: 'Les mots et l’échange' },
  { id: 'mains', label: 'Travailler de mes mains' },
  { id: 'cultures', label: 'Découvrir d’autres cultures' },
  { id: 'problemes', label: 'Résoudre des problèmes concrets' },
];
export const VALEURS: Array<{ id: string; label: string }> = [
  { id: 'stabilite', label: 'Stabilité et sécurité' },
  { id: 'liberte', label: 'Liberté et autonomie' },
  { id: 'impact', label: 'Être utile à ma communauté' },
  { id: 'reussite', label: 'Réussite et reconnaissance' },
  { id: 'equilibre', label: 'Équilibre de vie' },
  { id: 'apprendre', label: 'Apprendre toujours' },
];
export const STYLES: Array<{ id: string; label: string }> = [
  { id: 'seul', label: 'Seul(e), concentré(e)' },
  { id: 'equipe', label: 'En équipe' },
  { id: 'terrain', label: 'Sur le terrain' },
  { id: 'ecran', label: 'Derrière un écran' },
  { id: 'public', label: 'Avec des clients / des usagers' },
];
export const ENVIRONNEMENTS: Array<{ id: string; label: string }> = [
  { id: 'grande', label: 'Grande entreprise' },
  { id: 'publique', label: 'Administration publique' },
  { id: 'startup', label: 'Startup / innovation' },
  { id: 'ong', label: 'ONG / humanitaire' },
  { id: 'familiale', label: 'Entreprise familiale' },
  { id: 'inconnu', label: 'Je ne sais pas encore' },
];

// ---------- Filières post-BAC (Côte d'Ivoire) ----------
export interface Piste {
  id: string;
  titre: string;
  series: string[];
  exemples: string;
  matieres: string[]; // matières lycée utiles (sans accents, minuscules)
  penchants: string[]; // ids INTERETS en lien
  pourQuoi: string;
}
export const PISTES: Piste[] = [
  { id: 'droit', titre: 'Droit & sciences juridiques', series: ['A1', 'A2', 'B'], exemples: 'Licence de Droit — UFHB (Cocody), universités régionales (Bouaké, Korhogo…)', matieres: ['français', 'histoire', 'philosophie'], penchants: ['aider', 'mots'], pourQuoi: 'Argumenter, rédiger et défendre une cause : pour celles et ceux qui aiment les débats et les textes.' },
  { id: 'lettres-com', titre: 'Lettres, communication & journalisme', series: ['A1', 'A2'], exemples: 'Licences de Lettres / Communication — UFHB, universités privées reconnues par l’État', matieres: ['français', 'philosophie', 'anglais', 'allemand', 'espagnol'], penchants: ['mots', 'creer', 'cultures'], pourQuoi: 'Raconter, convaincre, transmettre : pour les plumes et les orateurs.' },
  { id: 'eco-gestion', titre: 'Économie, gestion & comptabilité', series: ['B', 'A2', 'C'], exemples: 'Licence Économie/Gestion, BTS commerce & gestion — UFHB, INP-HB, écoles de commerce', matieres: ['mathématiques', 'économie'], penchants: ['chiffres', 'entreprendre'], pourQuoi: 'Comprendre les entreprises et gérer les chiffres avec rigueur.' },
  { id: 'maths-info', titre: 'Maths, informatique & ingénierie', series: ['C', 'D', 'E'], exemples: 'INP-HB (Yamoussoukro), ENSA, licences Maths/Info — UFHB', matieres: ['mathématiques', 'physique'], penchants: ['comprendre', 'chiffres', 'problemes', 'ecran'], pourQuoi: 'Résoudre des problèmes complexes : ingénieur, développeur, analyste…' },
  { id: 'stat-data', titre: 'Statistique & data', series: ['C', 'B', 'D'], exemples: 'ENSA (Yamoussoukro), licences de mathématiques appliquées', matieres: ['mathématiques'], penchants: ['chiffres', 'comprendre', 'problemes'], pourQuoi: 'Transformer les données en décisions, pour les banques, les instituts et les entreprises.' },
  { id: 'sante', titre: 'Médecine, pharmacie & métiers de santé', series: ['D', 'C'], exemples: 'Formations en santé — UFHB, écoles et instituts de santé reconnus', matieres: ['svt', 'physique', 'mathématiques'], penchants: ['aider'], pourQuoi: 'Soigner et aider : la biologie et la chimie sont tes alliées.' },
  { id: 'agro', titre: 'Agronomie, environnement & sciences de la vie', series: ['D', 'B'], exemples: 'Licences SVT / agronomie — UFHB, INP-HB, universités régionales', matieres: ['svt', 'mathématiques'], penchants: ['nature', 'aider'], pourQuoi: 'La Côte d’Ivoire vit de son agriculture : cacao, café, agro-industrie… un terrain immense.' },
  { id: 'banque', titre: 'Banque, assurance & finance', series: ['B', 'C', 'A2'], exemples: 'Licence / BTS banque-assurance — UFHB, écoles de commerce, centres BTS', matieres: ['mathématiques', 'économie'], penchants: ['chiffres', 'entreprendre'], pourQuoi: 'Le secteur financier ivoirien recrute régulièrement : banques, assurances, mobile money.' },
  { id: 'bts-tech', titre: 'BTS techniques & industriels', series: ['E', 'F', 'G', 'H', 'C', 'D'], exemples: 'BTS en centres de formation technique — maintenance, électronique, génie civil, informatique…', matieres: ['mathématiques', 'physique'], penchants: ['mains', 'comprendre', 'problemes'], pourQuoi: 'Un diplôme professionnalisant en 2 ans, très demandé par les entreprises ivoiriennes.' },
  { id: 'enseignement', titre: 'Enseignement & sciences humaines', series: ['A1', 'A2', 'B', 'D'], exemples: 'Licences puis formations d’enseignants — UFHB, ENS, universités régionales', matieres: ['français', 'histoire', 'philosophie', 'svt'], penchants: ['aider', 'mots'], pourQuoi: 'Transmettre et accompagner, dans ta matière de cœur.' },
];

const labelOf = (list: Array<{ id: string; label: string }>, id: string) => list.find(x => x.id === id)?.label || id;

export interface PisteScoree { piste: Piste; score: number; niveau: string; raisons: string[] }

/** Orientation humaine : série + penchants + matière forte + notes, expliqués en phrases. */
export function scorePistes(data: LyceeData, stats: LyceeStats): PisteScoree[] {
  return PISTES.map(piste => {
    let score = 0;
    const raisons: string[] = [];
    if (data.serie) {
      if (piste.series.includes(data.serie)) { score += 25; raisons.push(`En série ${data.serie}, cette voie est dans ta zone.`); }
    } else { score += 8; }
    const penchantHits = piste.penchants.filter(p => data.psycho.interets.includes(p));
    if (penchantHits.length) {
      score += Math.min(30, penchantHits.length * 15);
      raisons.push(`Tu nous as dit aimer « ${penchantHits.map(id => labelOf(INTERETS, id)).join(' », « ')} » — c’est au cœur de cette voie.`);
    }
    if (data.matiereForte && piste.matieres.some(k => stripAccents(data.matiereForte).includes(k))) {
      score += 15; raisons.push(`Ta matière forte (${data.matiereForte}) y est vraiment utile.`);
    }
    const bonne = stats.matieresAvecNotes.find(s => s.moy >= 12 && piste.matieres.some(k => stripAccents(s.matiere).includes(k)));
    if (bonne) { score += 15; raisons.push(`Tes notes racontent aussi une histoire : ${fmtNote(bonne.moy)}/20 en ${bonne.matiere}.`); }
    if (data.matiereFaible && piste.matieres.some(k => stripAccents(data.matiereFaible).includes(k))) {
      raisons.push(`Point de vigilance doux : cette voie demande de bonnes bases en ${data.matiereFaible} — un plan de travail régulier peut t’y aider, sans pression.`);
    } else if (raisons.length === 0) {
      raisons.push('Une piste à explorer pour élargir tes choix, sans engagement.');
    }
    const niveau = score >= 60 ? 'Très adapté à toi' : score >= 38 ? 'Dans ta zone' : 'À explorer';
    return { piste, score: Math.min(100, score), niveau, raisons };
  }).sort((a, b) => b.score - a.score);
}

const ATOUTS_PAR_INTERET: Record<string, string> = {
  aider: 'ton sens de l’autre et ton envie d’être utile',
  creer: 'ton imagination',
  comprendre: 'ta curiosité pour comprendre les choses en profondeur',
  nature: 'ton lien avec le vivant et le terrain',
  entreprendre: 'ton sens pratique et ton goût du résultat',
  chiffres: 'ta rigueur et ton sens de la logique',
  mots: 'ta facilité à t’exprimer et à convaincre',
  mains: 'ton habileté pratique',
  cultures: 'ton ouverture sur le monde',
  problemes: 'ton goût pour trouver des solutions concrètes',
};

/** Portrait écrit en langage humain, à partir des réponses et des notes. */
export function buildPortrait(data: LyceeData, stats: LyceeStats) {
  const phrases: string[] = [];
  if (data.classe || data.serie) {
    phrases.push(`En ${data.classe || 'cours de lycée'}${data.serie ? ` série ${data.serie}` : ''}, tu construis ton avenir pas à pas — et c’est déjà une belle démarche.`);
  } else {
    phrases.push('Tu es au lycée et tu commences à tracer ta route : ces pages sont là pour t’aider à y voir clair, sans te mettre la pression.');
  }
  if (data.psycho.interets.length) {
    const labels = data.psycho.interets.slice(0, 3).map(id => labelOf(INTERETS, id).toLowerCase());
    phrases.push(`Quand on t’écoute, on entend surtout que tu aimes ${labels.join(', ')}. Ce n’est pas un détail : c’est souvent là que se cachent les métiers où l’on s’épanouit vraiment.`);
  }
  if (stats.meilleure) {
    phrases.push(`Tes notes confirment une force : ${fmtNote(stats.meilleure.moy)}/20 en ${stats.meilleure.matiere}. Capitalise dessus, c’est un atout réel pour la suite.`);
  } else if (data.matiereForte) {
    phrases.push(`Tu te sens fort(e) en ${data.matiereForte} : appuie-toi sur cette matière, elle peut ouvrir beaucoup de portes.`);
  }
  if (data.psycho.valeurs.length) {
    phrases.push(`Ce qui compte pour toi — ${data.psycho.valeurs.slice(0, 2).map(id => labelOf(VALEURS, id).toLowerCase()).join(' et ')} — nous aide à écarter les voies qui ne te ressembleraient pas.`);
  }
  if (data.psycho.style || data.psycho.environnement) {
    const morceaux: string[] = [];
    if (data.psycho.style) morceaux.push(`travailler ${labelOf(STYLES, data.psycho.style).toLowerCase()}`);
    if (data.psycho.environnement && data.psycho.environnement !== 'inconnu') morceaux.push(`évoluer dans ${labelOf(ENVIRONNEMENTS, data.psycho.environnement).toLowerCase()}`);
    if (morceaux.length) phrases.push(`Tu t’épanouis plutôt en ${morceaux.join(' et en ')} : garde cet environnement en tête quand tu choisiras.`);
  }

  const atouts: string[] = [];
  if (stats.meilleure) atouts.push(`De bons résultats en ${stats.meilleure.matiere} (${fmtNote(stats.meilleure.moy)}/20)`);
  data.psycho.interets.slice(0, 3).forEach(id => { if (ATOUTS_PAR_INTERET[id]) atouts.push(ATOUTS_PAR_INTERET[id]); });
  if (stats.moyenneGenerale !== null && stats.moyenneGenerale >= 12) atouts.push(`Une moyenne générale solide (${fmtNote(stats.moyenneGenerale)}/20)`);

  const vigilance: string[] = [];
  if (data.matiereFaible) vigilance.push(`La matière « ${data.matiereFaible} » demande un peu d’attention : un peu de régularité chaque semaine vaut mieux que de grandes séances la veille des devoirs.`);
  if (stats.matieresAvecNotes.length === 0) vigilance.push('Ajoute tes notes dans « Mes notes » : ton portrait deviendra encore plus juste.');
  if (data.classe === 'Terminale') vigilance.push('En Terminale, les inscriptions post-BAC arrivent vite : prépare tes choix dès maintenant, sans attendre les résultats.');

  return { resume: phrases.join(' '), atouts, vigilance };
}

// ---------- Jalons du parcours (page Plans) ----------
export const JALONS: Array<{ id: string; label: string; classes: string[] }> = [
  { id: 'bilan', label: 'Identifier tes matières fortes et celles à travailler', classes: ['Toutes'] },
  { id: 'visite', label: 'Visiter un campus ou participer à une journée portes ouvertes (UFHB, INP-HB, ENSA…)', classes: ['Toutes'] },
  { id: 'conseiller', label: 'Rencontrer un conseiller d’orientation ou ton professeur principal', classes: ['Toutes'] },
  { id: 'series', label: 'Explorer les filières des séries A, B, C, D… et leurs débouchés', classes: ['Seconde'] },
  { id: 'choix-serie', label: 'Choisir ta série de Première en fonction de tes résultats et de ton projet', classes: ['Seconde'] },
  { id: 'notes-serie', label: 'Consolider tes notes dans les matières clés de ta série', classes: ['Première'] },
  { id: 'formations', label: 'Découvrir les formations post-bac (licences, BTS, grandes écoles)', classes: ['Première'] },
  { id: 'bac', label: 'Préparer le BAC : révisions par matière et sujets types', classes: ['Terminale'] },
  { id: 'voeux', label: 'Lister 3 à 5 formations post-bac réalistes en Côte d’Ivoire', classes: ['Terminale'] },
  { id: 'inscriptions', label: 'Repérer les périodes d’inscription des universités et grandes écoles', classes: ['Terminale'] },
  { id: 'dossier', label: 'Préparer ton dossier : relevés de notes, pièce d’identité, photos', classes: ['Terminale'] },
  { id: 'resultats', label: 'Suivre tes résultats et ton affectation après le BAC', classes: ['Terminale'] },
];
