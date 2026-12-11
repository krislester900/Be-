// Agent Skills — capacités opérationnelles de l'agent CapHorizon.
// Principe (voir docs/AGENT-SPEC.md) : les calculs et les actions sont
// exécutés par du code déterministe contrôlé ; le LLM comprend, interprète
// et explique. Ces fonctions sont testables indépendamment du modèle.
import type { Goal, Profile } from './types';
import { JALONS, type LyceeData } from './lycee';

export type SkillResult =
  | { kind: 'text'; text: string }
  | { kind: 'goals'; titles: string[]; category: Goal['category']; text: string }
  | { kind: 'jalon'; data: LyceeData; text: string };

export interface SkillContext {
  profile: Profile;
  lyceeData?: LyceeData;
  messages: Array<{ role: string; text: string }>;
}

const fmt = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} FCFA`;
const stripAccents = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

function parseFrNumber(s: string): number | null {
  const cleaned = String(s ?? '').replace(/[\s\u00a0]/g, '').replace(',', '.');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}
function labeledNumber(segment: string, labelRe: RegExp): number | null {
  const m = segment.match(new RegExp(`(?:${labelRe.source})[^0-9]{0,24}([0-9][0-9\\s\\u00a0]*)`, 'i'));
  return m?.[1] !== undefined ? parseFrNumber(m[1]) : null;
}
function bigNumbers(segment: string): number[] {
  return (segment.match(/\d[\d\s\u00a0]{3,}\d|\d{4,}/g) || [])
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
  const parts = text.split(/offre\s*b/i);
  if (parts.length < 2) return null;
  const a = parseOfferAmounts(parts[0]);
  const b = parseOfferAmounts(parts[1]);
  if (!a || !b) return null;
  return { a, b };
}
export function formatOfferComparison(c: { a: OfferAmounts; b: OfferAmounts }): string {
  const fmtLine = (label: string, o: OfferAmounts) =>
    `${label} : salaire ${fmt(o.salaire)} − transport ${fmt(o.transport)} − dépenses ${fmt(o.depenses)} = reste disponible ${fmt(o.reste)}`;
  const winner = c.a.reste === c.b.reste ? 'À égalité sur le reste disponible' :
    c.a.reste > c.b.reste ? `L’offre A laisse plus de reste disponible (${fmt(c.a.reste - c.b.reste)} de plus), malgré un salaire ${c.a.salaire >= c.b.salaire ? 'proche' : 'moins élevé'} : c’est le reste réel qui compte, pas le salaire affiché.` :
    `L’offre B laisse plus de reste disponible (${fmt(c.b.reste - c.a.reste)} de plus).`;
  return [
    `Voici la comparaison, calculée avec tes chiffres :`,
    ``,
    `• ${fmtLine('Offre A', c.a)}`,
    `• ${fmtLine('Offre B', c.b)}`,
    ``,
    winner,
    ``,
    `Je te propose ensuite d’épargner une partie du reste chaque mois et de prévoir une marge pour les imprévus. Tu veux que je simule un objectif d’épargne sur 6 mois avec le reste de l’offre choisie ?`,
  ].join('\n');
}

// ---------- Trust & Safety : vérification d'offre ----------
export function verifyOffer(text: string): string {
  const risques: string[] = [];
  const positifs: string[] = [];
  if (/frais de dossier|frais de recrutement|payer pour|paiement.*avant|virement|transfert d.money|kit de formation|caution à verser|envoyer de l'argent/i.test(text)) {
    risques.push('Demande d’argent (frais, kit, caution, virement) : **aucune entreprise sérieuse ne fait payer un candidat pour être recruté**. C’est le signal d’arnaque n°1 en Côte d’Ivoire.');
  }
  if (/gmail\.|yahoo\.|hotmail\.|outlook\./i.test(text)) {
    risques.push('Adresse email gratuite (Gmail/Yahoo…) au lieu du domaine de l’entreprise : vérifie que la même offre existe sur le site officiel de l’entreprise.');
  }
  if (/réponds dans l'heure|reponds dans l'heure|places limitées|urgent.*vite|décide-toi vite/i.test(text)) {
    risques.push('Pression artificielle (« urgent », « vite », « places limitées ») : les recruteurs sérieux laissent le temps de réfléchir.');
  }
  if (!/https?:\/\/|www\.|@[\w.-]+\.(ci|com|org|net)/i.test(text)) {
    risques.push('Aucun site officiel ni email professionnel dans le message : impossible de vérifier l’entreprise. Demande ces coordonnées et vérifie-les toi-même.');
  }
  const montants = bigNumbers(text);
  const maxMontant = montants.length ? Math.max(...montants) : 0;
  if (maxMontant >= 2000000) {
    risques.push(`Salaire annoncé très élevé (${fmt(maxMontant)}) pour un poste présenté simplement : promesse disproportionnée = prudence maximale.`);
  }
  if (/mobile money|orange money|wave|momo/i.test(text) && /code|pin|mot de passe|otp/i.test(text)) {
    risques.push('On te demande un code ou un mot de passe Mobile Money : **jamais**. Aucun recruteur sérieux ne demande ces codes.');
  }
  if (/site officiel|www\.|https?:\/\//i.test(text)) positifs.push('Un lien/site officiel est fourni : tu peux y retrouver l’offre.');
  if (/contrat|cdi|cdd|stage/i.test(text)) positifs.push('Le type de contrat est précisé.');
  if (/abidjan|bouaké|korhogo|san pedro|yamoussoukro|cocody|yopougon/i.test(text)) positifs.push('Le lieu de travail est indiqué.');
  const verdict = risques.length >= 2
    ? 'Verdict de prudence : plusieurs signaux de risque. Ne paie rien, ne partage aucun code, et vérifie l’offre directement sur le site officiel de l’entreprise avant toute démarche.'
    : risques.length === 1
    ? 'Verdict : un signal demande vérification (voir ci-dessus). Reste prudent et passe par le site officiel.'
    : 'Verdict : aucun signal d’arnaque détecté dans ce texte. Reste vigilant (jamais de paiement, jamais de code Mobile Money) et postule via le site officiel.';
  return [
    `Vérification de l’offre, point par point :`,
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
  const deja = (profile.skills || []).slice(0, 4);
  return [
    `Pour avancer vers « ${cible} », voici les compétences qui changent vraiment la donne :`,
    ...competences.map((c, i) => `${i + 1}) ${c}`),
    deja.length ? `\nTu as déjà : ${deja.join(', ')} — parfait, pars de là.` : `\nCommence par une seule compétence à la fois : un petit cours en ligne gratuit ou un exercice guidé chaque jour vaut mieux qu'un grand plan abandonné en une semaine.`,
    `\nTu veux que je crée un objectif « Apprendre : ${competences[0]} » dans ton suivi ? Écris : ajoute objectif ${competences[0]}`,
  ].join('\n');
}

// ---------- Career Documents : lettre de motivation ----------
export function coverLetter(profile: Profile, poste: string, entreprise: string): string {
  const nom = [profile.firstName, profile.lastName].filter(Boolean).join(' ') || 'Votre candidat(e)';
  const competences = (profile.skills || []).slice(0, 4).join(', ') || 'mes compétences et ma motivation';
  const ville = profile.city || '';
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
    `Mon profil : ${competences}. ${profile.about ? profile.about : 'Motivé(e), rigoureux(se) et désireux(se) d’apprendre, je saurai m’investir durablement dans ma mission.'}`,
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
  return [
    isLycee
      ? `D’ici 3 mois : consolider mes notes (${lyceeData?.matiereFaible ? `surtout ${lyceeData.matiereFaible}` : 'matières clés'}) et finaliser mes vœux post-BAC`
      : `D’ici 3 mois : cibler des offres/stages pour « ${cible} » et adapter mon CV`,
    (profile.skills || []).length
      ? `D’ici 6 mois : renforcer ${profile.skills[0]} et ajouter une expérience concrète (stage, projet, bénévolat)`
      : `D’ici 6 mois : acquérir une première compétence clé et la prouver par un projet`,
    `D’ici 12 mois : ${isLycee ? `intégrer une formation post-BAC (licence, BTS, grande école) alignée avec mes penchants` : `décrocher le poste « ${cible} » ou un tremplin équivalent`}`,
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
  const lastAgent = [...messages].reverse().find(m => m.role === 'agent');
  if (!lastAgent || !/Question d['’ ]entretien/i.test(lastAgent.text)) return null;
  const lastUser = [...messages].reverse().find(m => m.role === 'user');
  const answer = lastUser?.text || '';
  const asked = messages.filter(m => m.role === 'agent' && /Question d['’ ]entretien/i.test(m.text)).length;
  const feedback = answer.trim().length >= 60
    ? 'Bonne longueur de réponse — on retient l’essentiel. Pense à illustrer par un exemple concret (situation → action → résultat).'
    : 'Réponse courte : étoffe-la avec un exemple concret de ton parcours (classe, projet, expérience), même petit.';
  if (asked >= INTERVIEW_QUESTIONS.length) {
    return `Fin de la simulation, bravo d’avoir joué le jeu.\n\n${feedback}\n\nMon conseil : prépare tes réponses par écrit sur ces 5 questions, puis entraîne-toi à voix haute. Tu veux que je t’aide à améliorer ton CV pour ce poste ?`;
  }
  return `${feedback}\n\nQuestion d'entretien ${asked + 1}/${INTERVIEW_QUESTIONS.length} : ${INTERVIEW_QUESTIONS[asked]}`;
}

// ---------- Orchestrateur : exécute le skill adapté à la demande ----------
export function executeAgentSkill(text: string, ctx: SkillContext): SkillResult | null {
  const q = text;
  // Comparaison d'offres (calcul déterministe)
  const comp = parseOfferComparison(q);
  if (comp) return { kind: 'text', text: formatOfferComparison(comp) };

  // Vérification d'offre suspecte
  if (/v[ée]rifie|arnaque|offre suspecte|est-ce une arnaque/i.test(q) && q.length > 25) {
    return { kind: 'text', text: verifyOffer(q) };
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
  if (/lettre de motivation|r[ée]dige.*lettre|[ée]crire.*lettre|genere.*lettre/i.test(q)) {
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
  if (/comp[ée]tences? [àa] acqu[ée]rir|lacunes?|me former|apprendre pour|quels cours|recommand.*cours|recommand.*formation/i.test(q)) {
    return { kind: 'text', text: learningAdvice(ctx.profile) };
  }

  return null;
}
