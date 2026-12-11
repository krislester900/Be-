// Agent Skills — capacités opérationnelles de l'agent CapHorizon.
// Principe (voir docs/AGENT-SPEC.md) : les calculs et les actions sont
// exécutés par du code déterministe contrôlé ; le LLM comprend, interprète
// et explique. Ces fonctions sont testables indépendamment du modèle.
import type { Goal, Profile } from './types';
import { JALONS, computeStats, moyenneSujet, fmtNote, type LyceeData } from './lycee';

export type SkillResult =
  | { kind: 'text'; text: string }
  | { kind: 'goals'; titles: string[]; category: Goal['category']; text: string }
  | { kind: 'jalon'; data: LyceeData; text: string }
  | { kind: 'lycee'; data: LyceeData; text: string };

export interface SkillContext {
  profile: Profile;
  lyceeData?: LyceeData;
  messages: Array<{ role: string; text: string }>;
}

const fmt = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} FCFA`;
const stripAccents = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

function parseFrNumber(s: string): number | null {
  let cleaned = String(s ?? '').replace(/[\s\u00a0]/g, '');
  // "250.000" = séparateur de milliers ; "12,5" = décimale française.
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(cleaned)) cleaned = cleaned.replace(/\.(?=\d{3}\b)/g, '').replace(',', '.');
  else cleaned = cleaned.replace(',', '.');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}
function labeledNumber(segment: string, labelRe: RegExp): number | null {
  const m = segment.match(new RegExp(`(?:${labelRe.source})[^0-9]{0,24}([0-9][0-9\\s\\u00a0.]*)`, 'i'));
  return m?.[1] !== undefined ? parseFrNumber(m[1]) : null;
}
function bigNumbers(segment: string): number[] {
  return (segment.match(/\d[\d\s\u00a0.]{3,}\d|\d{4,}/g) || [])
    .map(x => parseFrNumber(x)).filter((x): x is number => x !== null && x >= 1000);
}

// ---------- Financial Intelligence : comparaison de deux offres ----------
export interface OfferAmounts { salaire: number; transport: number; depenses: number; reste: number }
export function parseOfferAmounts(segment: string): OfferAmounts | null {
  const salaire = labeledNumber(segment, /salaire|net|mensuel|brut/) ?? bigNumbers(segment)[0] ?? null;
  if (salaire === null) return null;
  const nums = bigNumbers(segment);
  const transport = labeledNumber(segment, /transport/) ?? nums[1] ?? 0;
  const depenses = labeledNumber(segment, /d[pé]penses|charges|autres|loyer|nourriture/) ?? nums[2] ?? 0;
  return { salaire, transport, depenses, reste: salaire - transport - depenses };
}
export function parseOfferComparison(text: string): { a: OfferAmounts; b: OfferAmounts } | null {
  if (!/compar|offre\s*[ab]/i.test(text)) return null;
  const parts = text.split(/offre\s*(?:b|2)\b/i);
  if (parts.length < 2) return null;
  const a = parseOfferAmounts(parts[0]);
  const b = parseOfferAmounts(parts[1]);
  if (!a || !b) return null;
  return { a, b };
}
export function formatOfferComparison(c: { a: OfferAmounts; b: OfferAmounts }): string {
  const fmtLine = (label: string, o: OfferAmounts) =>
    `${label} : salaire ${fmt(o.salaire)} − transport ${fmt(o.transport)} − dépenses ${fmt(o.depenses)} = reste disponible ${fmt(o.reste)}`;
  const winnerSide = c.a.reste === c.b.reste ? null : c.a.reste > c.b.reste ? 'A' : 'B';
  const win = winnerSide === 'A' ? c.a : winnerSide === 'B' ? c.b : null;
  const ecartPct = win && Math.min(c.a.reste, c.b.reste) > 0 ? Math.round(((Math.max(c.a.reste, c.b.reste) - Math.min(c.a.reste, c.b.reste)) / Math.min(c.a.reste, c.b.reste)) * 100) : null;
  const lignes = [
    `Voici la comparaison, calculée avec tes chiffres :`,
    ``,
    `• ${fmtLine('Offre A', c.a)}`,
    `• ${fmtLine('Offre B', c.b)}`,
    ``,
    win
      ? `L’offre ${winnerSide} laisse plus de reste disponible${ecartPct !== null ? ` (+${ecartPct} %)` : ''} — c’est le reste réel qui compte, pas le salaire affiché.`
      : `À égalité sur le reste disponible : départage-les sur le trajet, les avantages et le temps de parcours.`,
  ];
  if (win && win.reste > 0) {
    const epargneCible = Math.round(win.reste * 0.3 / 1000) * 1000;
    lignes.push(``, `Simulation avec l’offre ${winnerSide} : en épargnant 30 % du reste (${fmt(epargneCible)}/mois), tu mettrais de côté ${fmt(epargneCible * 6)} en 6 mois — sans compter les imprévus. Tu veux que je simule un autre montant ou un autre objectif ?`);
  }
  return lignes.join('\n');
}

// ---------- Trust & Safety : vérification d'offre ----------
export function verifyOffer(text: string): string {
  const risques: string[] = [];
  const positifs: string[] = [];
  let scoreRisque = 0;
  const add = (points: number, msg: string) => { scoreRisque += points; risques.push(msg); };
  if (/frais de dossier|frais de recrutement|payer pour|paiement.*avant|virement|transfert d'argent|kit de formation|caution/i.test(text)) {
    add(3, 'Demande d’argent (frais, kit, caution, virement) : **aucune entreprise sérieuse ne fait payer un candidat pour être recruté**. C’est le signal d’arnaque n°1 en Côte d’Ivoire.');
  }
  if (/code.*mobile money|pin.*mobile|mot de passe.*(money|orange|wave|momo)|code otp/i.test(text)) {
    add(3, 'On te demande un code ou un mot de passe Mobile Money : **jamais**. Aucun recruteur sérieux ne demande ces codes.');
  }
  if (/(gmail\.|yahoo\.|hotmail\.|outlook\.)/i.test(text)) {
    add(2, 'Adresse email gratuite (Gmail/Yahoo…) au lieu du domaine de l’entreprise : vérifie que la même offre existe sur le site officiel de l’entreprise.');
  }
  if (/bit\.ly|tinyurl|wa\.me\/[a-z0-9]{6,}|lien court/i.test(text)) {
    add(1, 'Lien raccourci dans le message : ouvre-le avec prudence et préfère toujours le site officiel de l’entreprise saisi toi-même.');
  }
  if (/copie.*(cni|carte d'identité|passeport)|photo.*(cni|passeport)|envoie.*ta pièce/i.test(text)) {
    add(2, 'Demande de copie de pièce d’identité avant même un entretien : ne l’envoie pas par WhatsApp/email à un inconnu ; les recruteurs sérieux ne demandent ces documents qu’à l’étape administrative officielle.');
  }
  if (/WhatsApp uniquement|uniquement.*whatsapp|contact.*whatsapp.*seul/i.test(text)) {
    add(1, 'Contact uniquement par WhatsApp, sans site officiel : difficile à vérifier. Cherche l’entreprise par toi-même (site, localité, registre).');
  }
  if (/réponds dans l'heure|reponds dans l'heure|places limitées|urgent.*vite|décide-toi vite/i.test(text)) {
    add(1, 'Pression artificielle (« urgent », « vite », « places limitées ») : les recruteurs sérieux laissent le temps de réfléchir.');
  }
  if (!/https?:\/\/|www\.|@[\w.-]+\.(ci|com|org|net)/i.test(text)) {
    add(1, 'Aucun site officiel ni email professionnel dans le message : impossible de vérifier l’entreprise. Demande ces coordonnées et vérifie-les toi-même.');
  }
  const montants = bigNumbers(text);
  const maxMontant = montants.length ? Math.max(...montants) : 0;
  if (maxMontant >= 2000000) {
    add(2, `Salaire annoncé très élevé (${fmt(maxMontant)}) : promesse disproportionnée = prudence maximale.`);
  }
  if (/gagner.*par semaine|gain rapide|revenu facile/i.test(text)) {
    add(2, 'Promesse de gain rapide/facile : schéma classique d’arnaque (pyramide, faux trading, faux recrutement).');
  }
  if (/site officiel|www\.|https?:\/\//i.test(text)) positifs.push('Un lien/site officiel est fourni : tu peux y retrouver l’offre.');
  if (/contrat|cdi|cdd|stage/i.test(text)) positifs.push('Le type de contrat est précisé.');
  if (/abidjan|bouaké|korhogo|san pedro|yamoussoukro|cocody|yopougon/i.test(text)) positifs.push('Le lieu de travail est indiqué.');
  const niveau = scoreRisque >= 5 ? 'Élevé' : scoreRisque >= 2 ? 'Moyen' : 'Faible';
  const verdict = niveau === 'Élevé'
    ? 'Verdict de prudence : plusieurs signaux de risque. Ne paie rien, ne partage aucun code, et vérifie l’offre directement sur le site officiel de l’entreprise avant toute démarche.'
    : niveau === 'Moyen'
    ? 'Verdict : des signaux demandent vérification (voir ci-dessus). Reste prudent et passe par le site officiel de l’entreprise.'
    : 'Verdict : aucun signal d’arnaque détecté dans ce texte. Reste vigilant (jamais de paiement, jamais de code Mobile Money) et postule via le site officiel.';
  return [
    `Vérification de l’offre, point par point :`,
    `Niveau de risque estimé : **${niveau}**`,
    ...(risques.length ? risques.map(r => `⚠️ ${r}`) : [`✅ Aucun signal d’arnaque repéré dans le texte fourni.`]),
    ...positifs.map(r => `• ${r}`),
    ``,
    verdict,
  ].join('\n');
}

// ---------- Learning Intelligence : lacunes → compétences à acquérir ----------
export function learningAdvice(profile: Profile): string {
  const cible = profile.targetRole || 'ton poste cible';
  const metier = stripAccents(cible);
  let competences: string[] = [];
  if (/comptab|finance|banque/.test(metier)) competences = ['Excel avancé (tableaux croisés dynamiques, formules)', 'un logiciel comptable (Sage, QuickBooks ou équivalent)', 'les bases de la fiscalité ivoirienne', 'la rigueur comptable (rapprochement, clôture)'];
  else if (/dev|informat|logiciel|web|data|digital/.test(metier)) competences = ['HTML/CSS et JavaScript solides', 'un framework (React ou équivalent) + Git/GitHub', 'les bases de données (SQL)', 'un portfolio de 2-3 projets publiés'];
  else if (/santé|infirm|médecin|pharmac/.test(metier)) competences = ['anatomie et physiologie de base', 'vocabulaire médical', 'gestes de premiers secours', 'éthique et écoute du patient'];
  else if (/market|communication|commercial|vente/.test(metier)) competences = ['réseaux sociaux et création de contenu', 'copywriting (écrire pour convaincre)', 'CRM et suivi client', 'argumentation orale'];
  else if (/enseign|professeur|instituteur/.test(metier)) competences = ['pédagogie et gestion de classe', 'méthodes d’évaluation', 'maîtrise de la matière enseignée'];
  else competences = ['une compétence technique reconnue dans ton secteur (certifiante si possible)', 'des bases solides en communication écrite et orale', 'les outils numériques du métier (bureautique/internet)', 'un projet concret à montrer (portfolio, stage, bénévolat)'];
  // Écart réel : ce que l'utilisateur a déjà déclaré n'est plus « à acquérir ».
  const dejaNorm = (profile.skills || []).map(s => stripAccents(s));
  const isKnown = (c: string) => {
    const cn = stripAccents(c);
    return dejaNorm.some(s => s.length >= 4 && (cn.includes(s) || s.includes(cn.split(' ')[0])));
  };
  const aAcquerir = competences.filter(c => !isKnown(c));
  const dejaAcquis = competences.filter(c => isKnown(c));
  const lignes: string[] = [`Pour avancer vers « ${cible} », voici ton écart de compétences :`];
  if (dejaAcquis.length) lignes.push(``, `Déjà acquis (valorise-les dans ton CV) :`, ...dejaAcquis.map(c => `• ${c}`));
  lignes.push(``, `À acquérir en priorité :`, ...(aAcquerir.length ? aAcquerir.map((c, i) => `${i + 1}) ${c}`) : ['Rien de majeur repéré : approfondis et prouve ce que tu sais déjà par un projet concret.']));
  if (aAcquerir.length) {
    lignes.push(``, `Progression conseillée : semaines 1-2, les bases de « ${aAcquerir[0]} » par un cours guidé ; semaines 3-4, pratique quotidienne avec exercices corrigés ; semaines 5-6, un mini-projet concret à montrer.`);
    lignes.push(`Tu veux que je crée un objectif « Apprendre : ${aAcquerir[0]} » dans ton suivi ? Écris : ajoute objectif ${aAcquerir[0]}`);
  }
  return lignes.join('\n');
}

// ---------- Career Documents : lettre de motivation ----------
export function coverLetter(profile: Profile, poste: string, entreprise: string): string {
  const nom = [profile.firstName, profile.lastName].filter(Boolean).join(' ') || 'Votre candidat(e)';
  const competences = (profile.skills || []).slice(0, 4).join(', ') || 'mes compétences et ma motivation';
  const ville = profile.city || '';
  const exp = (profile.experiences || []).find(e => e.title || e.company);
  const expLine = exp
    ? `Lors de mon expérience comme ${exp.title || 'collaborateur'}${exp.company ? ` chez ${exp.company}` : ''}${exp.description ? `, j’ai notamment : ${exp.description.slice(0, 180)}` : '.'} `
    : '';
  return [
    `${nom}${ville ? ` — ${ville}` : ''}`,
    `${profile.email || ''}${profile.phone ? ` · ${profile.phone}` : ''}`,
    ``,
    `Objet : Candidature au poste de ${poste} — ${entreprise}`,
    ``,
    `Madame, Monsieur,`,
    ``,
    `Je me permets de vous adresser ma candidature pour le poste de ${poste} au sein de ${entreprise}. Votre entreprise m'attire parce que ${entreprise.toLowerCase().includes('wave') ? 'je partage votre mission de rendre les services financiers accessibles à tous' : 'ses activités correspondent à mon projet professionnel et aux compétences que je développe'}.`,
    ``,
    `Mon profil : ${competences}. ${expLine}${profile.about ? profile.about : 'Motivé(e), rigoureux(se) et désireux(se) d’apprendre, je saurai m’investir durablement dans ma mission.'}`,
    ``,
    `Je serais ravi(e) de vous rencontrer pour vous expliquer comment je peux contribuer à vos objectifs. Je vous remercie pour l’attention portée à ma candidature et reste à votre disposition pour un entretien.`,
    ``,
    `Cordialement,`,
    nom,
  ].join('\n');
}

// ---------- Career Strategy : plan 3 / 6 / 12 mois ----------
export function roadmapTitles(profile: Profile, lyceeData?: LyceeData): string[] {
  const cible = profile.targetRole || 'mon poste cible';
  const isLycee = Boolean(lyceeData?.classe);
  const dansMois = (n: number) => {
    const d = new Date();
    d.setMonth(d.getMonth() + n);
    return d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  };
  const voeu = lyceeData?.voeux?.[0]?.titre;
  return [
    isLycee
      ? `D’ici ${dansMois(3)} (3 mois) : consolider mes notes${lyceeData?.matiereFaible ? ` (surtout ${lyceeData.matiereFaible})` : ''} et avancer sur mes vœux${voeu ? ` — première cible : ${voeu}` : ''}`
      : `D’ici ${dansMois(3)} (3 mois) : cibler des offres/stages pour « ${cible} » et adapter mon CV`,
    (profile.skills || []).length
      ? `D’ici ${dansMois(6)} (6 mois) : renforcer ${profile.skills[0]} et ajouter une expérience concrète (stage, projet, bénévolat)`
      : `D’ici ${dansMois(6)} (6 mois) : acquérir une première compétence clé et la prouver par un projet`,
    `D’ici ${dansMois(12)} (12 mois) : ${isLycee ? `intégrer une formation post-BAC (licence, BTS, grande école) alignée avec mes penchants` : `décrocher le poste « ${cible} » ou un tremplin équivalent`}`,
  ];
}

// ---------- Coaching : simulation d'entretien ----------
const INTERVIEW_QUESTIONS = [
  'Présente-toi en deux minutes : ton parcours, tes forces, ce que tu recherches.',
  'Pourquoi ce poste et cette entreprise plutôt qu’un autre ?',
  'Donne-moi un exemple concret où tu as réussi quelque chose dont tu es fier/fière.',
  'Raconte-moi une difficulté rencontrée et comment tu l’as surmontée.',
  'Qu’est-ce que tu aimerais me demander sur le poste ou l’équipe ?',
];
export function interviewFeedback(messages: Array<{ role: string; text: string }>): string | null {
  if (!Array.isArray(messages)) return null;
  const lastAgent = [...messages].reverse().find(m => m.role === 'agent');
  if (!lastAgent || !/Question d['’ ]entretien/i.test(lastAgent.text)) return null;
  const answer = [...messages].reverse().find(m => m.role === 'user')?.text || '';
  const asked = messages.filter(m => m.role === 'agent' && /Question d['’ ]entretien/i.test(m.text)).length;
  const a = stripAccents(answer);
  const points: string[] = [];
  if (answer.trim().length >= 60) points.push('Bonne longueur de réponse — on retient l’essentiel.');
  else points.push('Réponse un peu courte : étoffe-la avec un exemple concret (situation → action → résultat).');
  if (/\d|%|par exemple|notamment/.test(a)) points.push('Bien : tu illustres par du concret — c’est exactement ce qu’un recruteur veut entendre.');
  else points.push('Conseil STAR : donne un exemple précis (la Situation, ton Action, le Résultat obtenu).');
  if (/\bje\b|\bj'ai\b|\bje suis\b/i.test(answer)) points.push('Personnalisation : tu parles de toi à la première personne, parfait.');
  else points.push('Recentrage : parle de TOI (« j’ai fait… ») plutôt que de généralités.');
  const next = INTERVIEW_QUESTIONS[asked];
  if (!next) {
    return `Fin de la simulation, bravo d’avoir joué le jeu.\n\n${points.join('\n')}\n\nMon conseil : prépare tes réponses par écrit sur ces 5 questions, puis entraîne-toi à voix haute. Tu veux que je t’aide à améliorer ton CV pour ce poste ?`;
  }
  return `${points.join('\n')}\n\nQuestion d'entretien ${asked + 1}/${INTERVIEW_QUESTIONS.length} : ${next}`;
}

// ---------- Student Intelligence A : profil scolaire + bilan ----------
export function parseStudentProfileText(text: string): { classe?: string; serie?: string } | null {
  const classeMatch = text.match(/(seconde|2nde|première|premiere|1ère|1ere|terminale|6e|5e|4e|3e)/i);
  const serieMatch = text.match(/série\s*([a-h])\b/i) || text.match(/(?:seconde|2nde|première|premiere|1ère|1ere|terminale)\s*[- ]?\s*([a-h])\b/i);
  const bacMatch = text.match(/bac\s*[- ]?\s*([a-h])\b/i);
  if (!motivationIntent(text) && !classeMatch && !serieMatch && !bacMatch) return null;
  const out: { classe?: string; serie?: string } = {};
  if (classeMatch) {
    const c = classeMatch[1].toLowerCase();
    out.classe = (c === 'premiere' || c === '1ère' || c === '1ere') ? 'Première' : c === '2nde' ? 'Seconde' : c.charAt(0).toUpperCase() + c.slice(1);
  }
  if (serieMatch) out.serie = serieMatch[1].toUpperCase();
  else if (bacMatch) { out.serie = bacMatch[1].toUpperCase(); if (!out.classe) out.classe = 'Terminale'; }
  return (out.classe || out.serie) ? out : null;
}
function motivationIntent(text: string) { return /(profil scolaire|crée|créer|enregistre|mets à jour)/i.test(text); }

export function studentReport(data: LyceeData): string {
  const stats = computeStats(data);
  if (!data.matieres.length && !data.classe) {
    return `Je veux bien faire ton bilan scolaire, mais je n'ai pas encore tes données. Dans l'Espace Lycéen : indique ta classe/série, ajoute tes matières avec coefficients et notes (/20) dans « Mes notes », puis reviens — je te ferai un bilan clair : forces, difficultés, signaux à surveiller et prochain pas.`;
  }
  const avecMoy = data.matieres.map(m => ({ m, moy: moyenneSujet(m) })).filter(x => x.moy !== null) as Array<{ m: LyceeData['matieres'][number]; moy: number }>;
  const forces = avecMoy.filter(x => x.moy >= 12).sort((x, y) => y.moy - x.moy).slice(0, 2);
  const difficultes = avecMoy.filter(x => x.moy < 10).sort((x, y) => (y.m.coefficient - x.m.coefficient) || (x.moy - y.moy));
  const baisses: string[] = [];
  for (const m of data.matieres) {
    if (m.valeurs.length >= 4) {
      const half = Math.floor(m.valeurs.length / 2);
      const d1 = m.valeurs.slice(0, half).reduce((a, b) => a + b, 0) / half;
      const d2 = m.valeurs.slice(half).reduce((a, b) => a + b, 0) / (m.valeurs.length - half);
      if (d2 - d1 <= -2) baisses.push(`${m.matiere} (de ${fmtNote(d1)} à ${fmtNote(d2)}/20 selon l'ordre saisi)`);
    }
  }
  const signaux: string[] = [];
  if (stats.moyenneGenerale !== null && stats.moyenneGenerale < 10) signaux.push('moyenne générale sous 10/20 pour le moment');
  if (difficultes.filter(x => x.m.coefficient >= 3).length >= 2) signaux.push('plusieurs matières à fort coefficient sous 10/20');
  if (baisses.length) signaux.push(`baisse récente sur : ${baisses.join(', ')}`);
  const jalonsClasse = JALONS.filter(j => j.classes.includes('Toutes') || (data.classe && j.classes.includes(data.classe)));
  const jalonsFaits = jalonsClasse.filter(j => data.jalonsFaits.includes(j.id)).length;
  const lignes: string[] = [
    `Voici ton bilan scolaire${data.classe ? ` (${data.classe}${data.serie ? ` ${data.serie}` : ''})` : ''} — à partir de tes données actuelles :`,
    ``,
    stats.moyenneGenerale !== null ? `• Moyenne générale pondérée : ${fmtNote(stats.moyenneGenerale)}/20` : `• Moyenne générale : pas encore de notes saisies.`,
    ...forces.map(x => `• Force : ${x.m.matiere} (${fmtNote(x.moy)}/20, coefficient ${x.m.coefficient})`),
    ...difficultes.slice(0, 3).map(x => `• À travailler : ${x.m.matiere} (${fmtNote(x.moy)}/20, coefficient ${x.m.coefficient})`),
    `• Étapes du plan : ${jalonsFaits}/${jalonsClasse.length} faites`,
    data.voeux.length ? `• Vœux après BAC : ${data.voeux.map(v => v.titre).join(' · ')}` : `• Vœux après BAC : pas encore ajoutés (page « Mon plan »).`,
  ];
  if (signaux.length) {
    lignes.push(``, `Signaux à surveiller (ce ne sont pas des prédictions, juste des points d'attention) : ${signaux.join(' ; ')}. Le plus utile maintenant : un petit plan régulier sur la matière à fort coefficient la plus faible, et en parler à un enseignant si ça dure.`);
  } else if (avecMoy.length) {
    lignes.push(``, `Aucun signal préoccupant dans tes données actuelles : continue sur cette dynamique, matière par matière.`);
  }
  const priorite = difficultes[0];
  lignes.push(``, priorite ? `Prochain pas concret : 3 courtes séances cette semaine sur ${priorite.m.matiere} en commençant par les bases du chapitre en cours, puis une auto-correction. Dis-moi « plan de révision » si tu veux le planning complet.` : `Prochain pas : consolide tes forces et choisis tes vœux dans « Mon plan après le BAC ».`);
  return lignes.join('\n');
}

// ---------- Student Intelligence C : Exam Intelligence (BAC/BEPC) ----------
export function revisionSchedule(data: LyceeData): string {
  const jours = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
  const matieres = (data?.matieres || []).map(m => ({ nom: m.matiere, coef: m.coefficient || 1, moy: moyenneSujet(m) }));
  const subjects = (matieres.length ? matieres : [
    ...(data.matiereFaible ? [{ nom: data.matiereFaible, coef: 3, moy: 9 }] : []),
    ...(data.matiereForte ? [{ nom: data.matiereForte, coef: 2, moy: 14 }] : []),
    { nom: 'Mathématiques', coef: 3, moy: null as number | null },
    { nom: 'Français', coef: 2, moy: null as number | null },
  ]);
  const scored = subjects.map(s => {
    const moy = s.moy ?? 11;
    const sessions = Math.max(1, Math.min(4, (moy < 10 ? 3 : moy < 14 ? 2 : 1) + (s.coef >= 3 ? 1 : 0)));
    const priorite = s.coef * (15 - moy);
    return { ...s, sessions, priorite };
  }).sort((a, b) => b.priorite - a.priorite);
  const plan: string[][] = jours.map(() => []);
  // Liste de séances triées par priorité, réparties à tour de rôle lundi→samedi (dimanche = repos).
  const TYPES_SEANCE = ['révision du cours', 'exercices types', 'annale corrigée', 'auto-évaluation'];
  const seances: Array<{ nom: string; duree: number; type: string }> = [];
  for (const s of scored) {
    for (let i = 0; i < s.sessions; i++) seances.push({ nom: s.nom, duree: s.moy !== null && s.moy < 10 ? 60 : 45, type: TYPES_SEANCE[Math.min(i, TYPES_SEANCE.length - 1)] });
  }
  seances.sort((a, b) => b.duree - a.duree);
  seances.forEach((s, i) => { plan[i % 6].push(`${s.nom} — ${s.type} (${s.duree} min)`); });
  const exam = /3e|BEPC/i.test(data.classe || '') ? 'BEPC' : 'BAC';
  return [
    `Voici un planning de révision réaliste pour le ${exam}, construit à partir de tes notes et coefficients :`,
    ``,
    ...jours.map((j, i) => plan[i].length ? `• ${j} : ${plan[i].join(' + ')}` : `• ${j} : repos / rattrapage léger`),
    ``,
    `Méthode par séance : exercices types d'abord, correction ensuite, puis note ce que tu as raté pour la séance suivante. Le dimanche léger sert à souffler : le sommeil consolide la mémoire.`,
    `Dis-moi « valide l'étape bac » quand tes révisions du chapitre en cours sont terminées, je suivrai ta progression.`,
  ].join('\n');
}

const EXAM_BANK: Record<string, Array<{ q: string; attendus: string[] }>> = {
  'Mathématiques': [
    { q: 'Résous 2x + 6 = 14. Quelle est la valeur de x ?', attendus: ['4'] },
    { q: 'Calcule 15 % de 240.', attendus: ['36'] },
    { q: 'Un rectangle mesure 12 cm sur 5 cm. Quelle est son aire ?', attendus: ['60'] },
    { q: 'Si f(x) = 3x + 2, calcule f(4).', attendus: ['14'] },
    { q: 'Calcule 7² + 3².', attendus: ['58'] },
  ],
  'SVT': [
    { q: 'Qu’est-ce que la photosynthèse ? Donne les entrées et les produits.', attendus: ['dioxyde', 'oxygène', 'lumière', 'glucose'] },
    { q: 'Quelle est la différence entre respiration et photosynthèse ?', attendus: ['oxygène', 'dioxyde', 'énergie', 'glucose'] },
    { q: 'Cite deux organes du système digestif et leur rôle.', attendus: ['estomac', 'intestin', 'foie'] },
    { q: 'Qu’est-ce qu’une chaîne alimentaire ? Donne un exemple avec trois maillons.', attendus: ['producteur', 'consommateur', 'décomposeur', 'plante', 'prédateur'] },
    { q: 'Cite les deux grandes parties du système nerveux.', attendus: ['central', 'périphérique', 'cerveau', 'nerfs'] },
  ],
  'Français': [
    { q: 'Accorde : « Les élèves (être) attentifs. » Conjugue le verbe entre parenthèses.', attendus: ['sont'] },
    { q: 'Quelle est la nature du mot « rapidement » ? Et sa fonction ?', attendus: ['adverbe'] },
    { q: 'Donne un synonyme de « courageux ».', attendus: ['brave', 'vaillant', 'intrépide'] },
    { q: 'Quelle est la fonction de « au marché » dans : « Aya achète des mangues au marché » ?', attendus: ['complément circonstanciel', 'lieu', 'cc'] },
    { q: 'Conjugue « aller » au futur simple à la 1re personne du singulier.', attendus: ['irai'] },
  ],
  'Physique-Chimie': [
    { q: 'Un véhicule parcourt 100 km en 2 h. Calcule sa vitesse moyenne.', attendus: ['50'] },
    { q: 'Quelle est la formule chimique de l’eau ? Que contient une molécule d’eau ?', attendus: ['h2o', 'hydrogène', 'oxygène'] },
    { q: 'Quelle est l’unité de la force ? Et celle de la tension ?', attendus: ['newton', 'volt'] },
    { q: 'Un objet de masse 2 kg est soumis à la gravité (g ≈ 10 N/kg). Calcule son poids.', attendus: ['20'] },
    { q: 'Quelle réaction produit du dioxyde de carbone et de l’eau quand on brûle du butane ? Nomme-la.', attendus: ['combustion'] },
  ],
  'Histoire-Géographie': [
    { q: 'Quelle est la capitale politique de la Côte d’Ivoire, et quelle est sa capitale économique ?', attendus: ['yamoussoukro', 'abidjan'] },
    { q: 'Donne deux causes de la Première Guerre mondiale.', attendus: ['alliance', 'empire', 'nationalis', 'colon'] },
  ],
  'Anglais': [
    { q: 'Translate into English: « Je vais à l’école chaque jour. »', attendus: ['school', 'every day', 'go'] },
    { q: 'What is the past tense of “go”?', attendus: ['went'] },
    { q: 'Give a synonym of “happy”.', attendus: ['glad', 'joyful', 'cheerful'] },
  ],
  'default': [
    { q: 'Calcule 15 % de 240.', attendus: ['36'] },
    { q: 'Donne la définition de la photosynthèse en une phrase.', attendus: ['lumière', 'dioxyde', 'oxygène'] },
    { q: 'Conjugue « être » au présent à la 3e personne du pluriel.', attendus: ['sont'] },
  ],
};
function examSubject(data?: LyceeData): string {
  if (!data) return 'default';
  if (data.matiereFaible && EXAM_BANK[data.matiereFaible]) return data.matiereFaible;
  const avecMoy = (data?.matieres || []).map(m => ({ m, moy: moyenneSujet(m) })).filter(x => x.moy !== null) as Array<{ m: LyceeData['matieres'][number]; moy: number }>;
  const faible = avecMoy.sort((a, b) => a.moy - b.moy)[0];
  if (faible && EXAM_BANK[faible.m.matiere]) return faible.m.matiere;
  if (data.matiereForte && EXAM_BANK[data.matiereForte]) return data.matiereForte;
  return 'default';
}
export function examFeedback(messages: Array<{ role: string; text: string }>): string | null {
  if (!Array.isArray(messages)) return null;
  const lastAgent = [...messages].reverse().find(m => m.role === 'agent');
  const marker = lastAgent?.text.match(/Question d'examen\s*(\d+)(?:\s*\/\s*\d+)?\s*\(([^)]+)\)/i);
  if (!marker) return null;
  const idx = Number(marker[1]) - 1;
  const subject = marker[2];
  const bank = EXAM_BANK[subject] || EXAM_BANK['default'];
  const current = bank[idx];
  if (!current) return null;
  const answer = stripAccents([...messages].reverse().find(m => m.role === 'user')?.text || '');
  const ok = current.attendus.some(a => answer.includes(stripAccents(a)));
  const verdict = ok
    ? 'Exact, bravo ! C’est bien assimilé.'
    : `Pas tout à fait — la réponse attendue tournait autour de : ${current.attendus.join(', ')}. Relis ce point dans ton cours, c’est exactement ce type de détail qui rapporte des points.`;
  const next = bank[idx + 1];
  if (!next) return `${verdict}\n\nSimulation terminée pour cette matière. Pour continuer : demande-moi une autre simulation, ou un plan de révision ciblé.`;
  return `${verdict}\n\nQuestion d'examen ${idx + 2}/${bank.length} (${subject}) : ${next.q}`;
}
export function examStart(data?: LyceeData): string {
  const subject = examSubject(data);
  const bank = EXAM_BANK[subject] || EXAM_BANK['default'];
  return `On simule un examen blanc en ${subject === 'default' ? 'culture générale' : subject}. Réponds simplement, je corrige après chaque question.\n\nQuestion d'examen 1/${bank.length} (${subject}) : ${bank[0].q}`;
}

// ---------- Student Intelligence D : psychopédagogie (borné, non clinique) ----------
export function studyAdvice(data: LyceeData | undefined, text: string): string {
  const style = data?.psycho.style || '';
  const parStyle: Record<string, string[]> = {
    seul: ['Travaille seul(e) avec la technique Pomodoro : 25 minutes concentré(e), 5 minutes de pause, téléphone dans une autre pièce.', 'Fais-toi des fiches courtes : une notion par fiche, avec un exemple.'],
    equipe: ['Formez un petit groupe de révision (2-3 élèves) : chacun explique un chapitre aux autres — enseigner, c’est la meilleure façon d’apprendre.', 'Fixez des objectifs communs par séance pour garder le cap.'],
    terrain: ['Ancre chaque notion dans du concret : schémas, manipulations, exemples de la vie quotidienne ivoirienne (marché, transport, agriculture…).', 'Fais des exercices pratiques plutôt que de longues relectures.'],
    ecran: ['Alterne vidéos/cours courts et exercices corrigés : regarde, puis refais sans regarder.', 'Garde une playlist de révisions courtes pour tes trajets.'],
    public: ['Récite à voix haute comme si tu expliquais à un camarade : ce qui bloque à l’oral montre ce qui n’est pas acquis.', 'Entraîne-toi avec des annales en temps limité.'],
  };
  const base = parStyle[style] || parStyle['seul'];
  const lowMotivation = /plus motiv|démotiv|demotiv|je n'aime plus|j'aime plus/i.test(text);
  return [
    lowMotivation
      ? `Je t’entends — perdre la motivation arrive à tout le monde, surtout quand la matière devient difficile. Ce n’est pas un défaut de caractère, c’est souvent un signal : fatigue, surcharge, ou peur de l’échec. On avance doucement :`
      : `Voici une méthode simple et efficace, adaptée à ta façon de travailler :`,
    ``,
    ...base.map((b, i) => `${i + 1}) ${b}`),
    `3) Découpe le travail : une seule notion à la fois, avec un exercice corrigé juste après.`,
    `4) Note tes progrès chaque semaine dans « Mes notes » : voir une moyenne monter donne envie de continuer.`,
    ``,
    `Dis-moi ton obstacle principal — manque de temps, fatigue, écrans, peur de l’échec, ou difficulté à retenir — et je t’adapte le plan. Et si le découragement dure, parle-en à un enseignant ou au conseiller d’orientation de ton lycée : ils sont là pour ça.`,
  ].join('\n');
}

// ---------- Student Intelligence E : transition universitaire ----------
export function universityTransition(profile: Profile, data: LyceeData): string {
  const voeuxData = data?.voeux || [];
  const voeux = voeuxData.length ? voeuxData.map(v => `• ${v.titre} (${v.priorite})`).join('\n') : `• Pas encore de vœu ajouté — commence par la page « Qui es-tu ? » pour découvrir des filières qui te ressemblent, puis ajoute tes vœux dans « Mon plan ».`;
  const budgetLines: string[] = [];
  if (profile.housingMonthly > 0) budgetLines.push(`Logement étudiant estimé dans ton budget : ${fmt(profile.housingMonthly)}/mois`);
  if (profile.transportMonthly > 0) budgetLines.push(`Transport estimé : ${fmt(profile.transportMonthly)}/mois`);
  return [
    `Préparer ton entrée à l’université, étape par étape :`,
    ``,
    `Tes vœux actuels :`,
    voeux,
    ``,
    `Ton dossier à préparer (selon l’établissement) : relevés de notes du lycée, copie de la pièce d’identité, photos d’identité, et inscription en ligne sur le site officiel de l’université/école. Vérifie les dates officielles directement auprès de l’établissement — je ne vais pas inventer de dates.`,
    ...(budgetLines.length ? budgetLines.map(l => `• ${l}`) : [`• Prévoyez ton budget étudiant (logement + transport + nourriture) : renseigne-le dans Profil > Budget, je calculerai ton reste à vivre.`]),
    ``,
    `Pendant les études, je continuerai à te suivre : chaque semestre, ajoute tes matières et notes dans « Mes notes » (même page, nouvelles matières) et demande-moi un bilan. Dis-moi « valide l’étape dossier » quand ton dossier est prêt.`,
  ].join('\n');
}

// ---------- Orchestrateur : exécute le skill adapté à la demande ----------
export function executeAgentSkill(text: string, ctx: SkillContext): SkillResult | null {
  const q = text;
  const qn = stripAccents(q.toLowerCase());
  // Comparaison d'offres (calcul déterministe)
  const comp = parseOfferComparison(q);
  if (comp) return { kind: 'text', text: formatOfferComparison(comp) };

  // Vérification d'offre suspecte
  if (/verifie|arnaque|offre suspecte|est-ce une arnaque/i.test(qn) && q.length > 25) {
    return { kind: 'text', text: verifyOffer(q) };
  }

  // Student Intelligence C : correction d'examen simulé (prioritaire si en cours)
  const examFb = examFeedback(ctx.messages);
  if (examFb) return { kind: 'text', text: examFb };

  // Student Intelligence A : création/mise à jour du profil scolaire depuis une phrase
  if (ctx.lyceeData && q.length <= 140) {
    const parsed = parseStudentProfileText(q);
    const wantsProfile = /(je suis en|en classe de|classe de|profil scolaire|crée|créer|enregistre|mets à jour)/i.test(q);
    if (parsed && wantsProfile) {
      const data: LyceeData = { ...ctx.lyceeData, classe: parsed.classe || ctx.lyceeData.classe, serie: parsed.serie || ctx.lyceeData.serie };
      return { kind: 'lycee', data, text: `Profil scolaire enregistré ✅ ${data.classe ? `${data.classe}` : ''}${data.serie ? ` série ${data.serie}` : ''} — je m'appuierai dessus pour tes notes, ton plan et ton orientation. Tu peux le modifier à tout moment dans l'Espace Lycéen.` };
    }
  }

  // Student Intelligence A : bilan scolaire (notes, difficultés, signaux prudents)
  if (/(bilan scolaire|analyse mes notes|mes resultats|ou j'en suis)/i.test(qn)) {
    return { kind: 'text', text: studentReport(ctx.lyceeData ?? ({ classe: '', serie: '', ville: '', matiereForte: '', matiereFaible: '', matieres: [], jalonsFaits: [], voeux: [], psycho: { interets: [], valeurs: [], style: '', environnement: '' } } as LyceeData)) };
  }

  // Student Intelligence C : planning de révision BAC/BEPC
  if (/plan de revision|programme de revision|organise mes revisions|prepare.*(bac|bepc)/i.test(qn)) {
    return { kind: 'text', text: revisionSchedule(ctx.lyceeData ?? ({} as LyceeData)) };
  }

  // Student Intelligence C : démarrage d'un examen simulé
  if (/(simule|examen blanc|entra[iî]ne.*(bac|bepc|examen))/i.test(q)) {
    return { kind: 'text', text: examStart(ctx.lyceeData) };
  }

  // Student Intelligence D : méthodes d'étude / motivation (borné, non clinique)
  if (/comment (bien )?reviser|methode.*(travail|revision)|je n'arrive pas a retenir|je remets a demain|procrastine|pas concent|plus motiv|demotiv|je n'aime plus/i.test(qn)) {
    return { kind: 'text', text: studyAdvice(ctx.lyceeData, q) };
  }

  // Student Intelligence E : transition universitaire
  if (/inscription.*universite|prepare.*universite|transition.*universitaire|entrer a l'universite|apres le bac.*inscription/i.test(qn)) {
    return { kind: 'text', text: universityTransition(ctx.profile, ctx.lyceeData ?? ({} as LyceeData)) };
  }

  // Validation d'étape du plan (action réelle sur les données lycéen)
  if (ctx.lyceeData && /(valide|coche|termine|complète|complete|marque[^.]*fait).*(étape|etape)|(étape|etape).*(valid|coch|termin|fait)/i.test(q)) {
    const hay = stripAccents(q);
    const jalons = JALONS.filter(j => j.classes.includes('Toutes') || (ctx.lyceeData!.classe && j.classes.includes(ctx.lyceeData!.classe)));
    let best: (typeof jalons)[number] | null = null;
    let bestScore = 0;
    for (const j of jalons) {
      if (ctx.lyceeData.jalonsFaits.includes(j.id)) continue;
      const words = stripAccents(j.label).split(/[^a-z0-9]+/).filter(w => w.length >= 4);
      const score = words.filter(w => hay.includes(w)).length;
      if (score > bestScore) { bestScore = score; best = j; }
    }
    if (best) {
      const data: LyceeData = { ...ctx.lyceeData, jalonsFaits: [...ctx.lyceeData.jalonsFaits, best.id] };
      const total = jalons.length;
      const done = data.jalonsFaits.filter(id => jalons.some(j => j.id === id)).length;
      return { kind: 'jalon', data, text: `Étape cochée ✅ « ${best.label} »\n\nTa progression : ${done}/${total} étapes. Continue comme ça, un petit pas à la fois.` };
    }
    return { kind: 'text', text: `Je n’ai pas trouvé l’étape à valider dans ton plan. Dis-moi laquelle (par exemple « valide l’étape dossier ») ou ouvre « Espace Lycéen > Mon plan après le BAC » pour cocher directement.` };
  }

  // Plan de carrière / roadmap 3-6-12 mois (crée les objectifs)
  if (/plan de carrière|plan de carriere|roadmap|objectifs? (à )?3.*6.*12|3.*6.*12 mois/i.test(q)) {
    const titles = roadmapTitles(ctx.profile, ctx.lyceeData);
    const isLycee = Boolean(ctx.lyceeData?.classe);
    return {
      kind: 'goals',
      titles,
      category: isLycee ? 'orientation' : 'emploi',
      text: `Voici ton plan d’évolution, je l’ajoute à ton suivi :\n\n${titles.map(t => `• ${t}`).join('\n')}\n\nOn le réévaluera ensemble au fil du temps — dis-moi « fais le point » quand tu veux ajuster.`,
    };
  }

  // Lettre de motivation générée
  if (/lettre de motivation|redige.*lettre|ecrire.*lettre|genere.*lettre/i.test(qn)) {
    const m = q.match(/(?:pour|poste de)\s+(.+?)(?:\s+chez\s+|\s+à\s+|\s+au\s+)(.+)$/i);
    const poste = (m?.[1]?.trim().replace(/\s+/g, ' ')) || ctx.profile.targetRole || 'le poste visé';
    const entreprise = (m?.[2]?.trim().replace(/[.?]+$/, '')) || 'votre entreprise';
    return { kind: 'text', text: `Voici une lettre prête à adapter (remplace les passages entre crochets par tes éléments précis) :\n\n${coverLetter(ctx.profile, poste, entreprise)}` };
  }

  // Simulation d'entretien : suivi d'abord, puis démarrage
  const fb = interviewFeedback(ctx.messages);
  if (fb) return { kind: 'text', text: fb };
  if (/(simule|pr[ée]pare|entra[iî]ne).*(entretien|interview)|mock interview/i.test(q)) {
    const poste = ctx.profile.targetRole || 'le poste visé';
    return { kind: 'text', text: `Parfait, on simule un entretien pour « ${poste} ». Réponds comme en vrai, je te ferai un retour après chaque question.\n\nQuestion d'entretien 1/${INTERVIEW_QUESTIONS.length} : ${INTERVIEW_QUESTIONS[0]}` };
  }

  // Compétences à acquérir / lacunes
  if (/competences? a acquerir|lacunes?|me former|apprendre pour|quels cours|recommand.*(cours|formation)/i.test(qn)) {
    return { kind: 'text', text: learningAdvice(ctx.profile) };
  }

  return null;
}
