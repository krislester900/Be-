import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Profile, Goal, Application } from '../lib/types';
import { uid, type Conversation } from '../lib/storage';
import { useAuth } from '../lib/auth';
import { api } from '../lib/api';
import { executeAgentSkill } from '../lib/agentSkills';
import { NavLink } from 'react-router-dom';
import {
  loadLycee, saveLycee, computeStats, buildPortrait, JALONS, INTERETS, VALEURS, STYLES, ENVIRONNEMENTS,
  moyenneSujet, fmtNote, scorePistes, stripAccents, type LyceeData,
} from '../lib/lycee';

type Msg = { id: string; role: 'user' | 'agent'; text: string };

const CONVS_KEY = 'caphorizon_conversations_v1';
function loadConvsSaved(): { conversations: Conversation[]; activeId: string | null } | null {
  try {
    const raw = localStorage.getItem(CONVS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed?.conversations)) return null;
    const conversations = parsed.conversations.filter((c: any) => c && typeof c.id === 'string' && Array.isArray(c.messages)).slice(0, 30);
    return conversations.length ? { conversations, activeId: typeof parsed.activeId === 'string' ? parsed.activeId : null } : null;
  } catch { return null; }
}

function fmtFCFA(n: number) { return `${Math.round(n).toLocaleString('fr-FR')} FCFA`; }

/** Mise en forme propre des réponses : titres, gras, listes — aucun symbole de code visible. */
function renderInline(text: string, prefix: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/g).map((part, i) => {
    const key = `${prefix}-${i}`;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={key}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) return <em key={key}>{part.slice(1, -1)}</em>;
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return <code key={key} style={{ background: '#F2F0E8', border: '1.5px solid #111', borderRadius: 5, padding: '0 5px', fontFamily: '"Source Code Pro",monospace', fontSize: 12 }}>{part.slice(1, -1)}</code>;
    }
    return <span key={key}>{part}</span>;
  });
}
function renderRich(text: string): ReactNode[] {
  return String(text || '').split('\n').map((line, idx) => {
    const trimmed = line.trim();
    const key = `line-${idx}`;
    if (!trimmed) return <div key={key} style={{ height: 6 }} />;
    const heading = trimmed.match(/^#{1,4}\s+(.*)$/);
    if (heading) return <div key={key} style={{ fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 16, fontWeight: 800, margin: '10px 0 4px' }}>{renderInline(heading[1], key)}</div>;
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const cells = trimmed.slice(1, -1).split('|').map(c => c.trim());
      if (cells.every(c => /^:?-{2,}:?$/.test(c))) return <div key={key} style={{ height: 2 }} />;
      return (
        <div key={key} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', borderBottom: '1px dashed #C4C5DA', padding: '3px 0' }}>
          {cells.map((cell, ci) => <span key={ci} style={{ flex: '1 1 120px', minWidth: 0 }}>{renderInline(cell, `${key}-c${ci}`)}</span>)}
        </div>
      );
    }
    const bullet = trimmed.match(/^[-•]\s+(.*)$/);
    if (bullet) return <div key={key} style={{ display: 'flex', gap: 8, marginLeft: 2 }}><span aria-hidden="true" style={{ fontWeight: 800 }}>•</span><span>{renderInline(bullet[1], key)}</span></div>;
    const numbered = trimmed.match(/^(\d+)[.)]\s+(.*)$/);
    if (numbered) return <div key={key} style={{ display: 'flex', gap: 8, marginLeft: 2 }}><span style={{ fontWeight: 800, color: '#0047FF', flexShrink: 0 }}>{numbered[1]}.</span><span>{renderInline(numbered[2], key)}</span></div>;
    return <div key={key}>{renderInline(trimmed, key)}</div>;
  });
}

function labelOf(list: Array<{ id: string; label: string }>, id: string) { return list.find(x => x.id === id)?.label || id; }

/** Résumé structuré de l'Espace Lycéen, envoyé au serveur avec chaque question. */
export function buildLyceeSummary(data: LyceeData) {
  const stats = computeStats(data);
  const jalons = JALONS.filter(j => j.classes.includes('Toutes') || (data.classe && j.classes.includes(data.classe)));
  const portrait = buildPortrait(data, stats);
  const labelById = (id: string) => (jalons.find(j => j.id === id)?.label || JALONS.find(j => j.id === id)?.label || id);
  return {
    classe: data.classe || null,
    serie: data.serie || null,
    ville: data.ville || null,
    matiereForte: data.matiereForte || null,
    matiereATravailler: data.matiereFaible || null,
    moyenneGenerale: stats.moyenneGenerale === null ? null : Math.round(stats.moyenneGenerale * 100) / 100,
    meilleureMatiere: stats.meilleure ? { matiere: stats.meilleure.matiere, moyenne: Math.round(stats.meilleure.moy * 100) / 100 } : null,
    matieres: data.matieres.map(m => ({ matiere: m.matiere, coefficient: m.coefficient, notes: m.valeurs, moyenne: moyenneSujet(m) === null ? null : Math.round((moyenneSujet(m) as number) * 100) / 100 })),
    voeuxApresBac: data.voeux,
    etapesFaites: data.jalonsFaits.map(labelById),
    etapesRestantes: jalons.filter(j => !data.jalonsFaits.includes(j.id)).map(j => j.label),
    penchants: data.psycho.interets.map(id => labelOf(INTERETS, id)),
    valeurs: data.psycho.valeurs.map(id => labelOf(VALEURS, id)),
    styleDeTravail: data.psycho.style ? labelOf(STYLES, data.psycho.style) : null,
    environnementIdeal: data.psycho.environnement ? labelOf(ENVIRONNEMENTS, data.psycho.environnement) : null,
    portrait: portrait.resume,
    atouts: portrait.atouts,
    pointsDeDouceur: portrait.vigilance,
  };
}

function buildReply(input: string, profile: Profile, goals: Goal[], applications: Application[], lyceeData?: LyceeData): string {
  const q = input.toLowerCase();
  const name = profile.firstName || 'toi';
  const salary = profile.targetSalary || 0;
  const transport = profile.transportMonthly || 0;
  const charges = (profile.housingMonthly||0) + (profile.foodMonthly||0) + (profile.otherMonthly||0);
  const afterTransport = salary - transport;
  const afterCharges = afterTransport - charges;
  const afterSavings = afterCharges - (profile.savingsGoal||0);

  if (q.match(/budget|salaire|épargne|epargne|charge|transport|reste/)) {
    const viable = afterSavings >= 0;
    return [
      `Voici ton estimation (avec les infos de ton profil) :`,
      `• Salaire visé : ${fmtFCFA(salary)}/mois`,
      `• Transport : -${fmtFCFA(transport)} → reste ${fmtFCFA(afterTransport)}`,
      `• Charges (logement/nourriture/autres) : -${fmtFCFA(charges)} → reste après charges ${fmtFCFA(afterCharges)}`,
      `• Objectif épargne : -${fmtFCFA(profile.savingsGoal||0)} → reste pour vivre ${fmtFCFA(afterSavings)}`,
      '',
      viable
        ? `✅ C’est tenable : tu peux épargner ${fmtFCFA(profile.savingsGoal||0)}/mois.`
        : `⚠️ C’est juste : il manque ${fmtFCFA(Math.abs(afterSavings))}/mois pour tenir ton objectif.`,
      !viable ? `Pistes concrètes : viser ${fmtFCFA(salary + Math.abs(afterSavings))} net, réduire le transport (poste plus proche/télétravail), ou revoir l’objectif d’épargne.` : `Piste : si tu veux augmenter ta marge, vise un salaire au-dessus de ${fmtFCFA(salary + 100)} ou réduis le transport.`,
      '',
      `Tu veux que j’ajoute un objectif “Budget” dans ton suivi ? (écris : "ajoute objectif budget")`
    ].join('\n');
  }

  // --- Question précise de santé règle (répondre directement, sans diagnostic) ---
  if (q.match(/mal à la dent|mal aux dents|dent|maux de tête|mal à la tête|fièvre|fever|mal au ventre|malade|blessure|entorse|coupure|brûlure/)) {
    return [
      `Pour une douleur dentaire, je ne peux pas poser de diagnostic, mais en général :`,
      `• Si la douleur est légère, sans fièvre ni gonflement, beaucoup d'élèves peuvent aller à l'école — avec un antalgique adapté à ton âge selon la notice (par exemple du paracétamol, si tu n'as pas de contre-indication), du repos, et en évitant de mâcher du côté douloureux.`,
      `• Préviens un parent ou un adulte, et bois de l'eau régulièrement.`,
      `• Consulte vite un dentiste, un infirmier scolaire ou un médecin si : douleur forte ou qui augmente, gonflement de la joue ou de la gencive, fièvre, difficulté à avaler ou à ouvrir la bouche, ou saignement.`,
      ``,
      `Dis-moi ce que tu ressens exactement (intensité, fièvre, gonflement ?) et de quand ça date : je t'aiderai à décider et à organiser ton retour à l'école ou ta visite.`,
    ].join('\n');
  }

  // --- Accompagnement élève : stress / écoute (prioritaire, ton doux) ---
  if (q.match(/stress|angoiss|peur|panique|dormir|insomnie|décourag|motivation|abandonner/)) {
    return [
      `Je t'entends, ${name} — et c'est normal de ressentir ça quand les examens approchent. Tu n'es pas seul(e) là-dedans, on va avancer doucement, ensemble.`,
      ``,
      `Quelques gestes simples qui aident vraiment :`,
      `• Respiration lente : inspire 4 temps, bloque 4 temps, souffle doucement 4 temps — 5 cycles, surtout avant de dormir.`,
      `• Révisions courtes et actives : 25 minutes concentré(e) sur une matière, 5 minutes de pause — mieux vaut ça que de grandes séances épuisantes.`,
      `• Sommeil et écrans : éteins les écrans 30 minutes avant de dormir quand tu peux; le cerveau consolide ce que tu as appris pendant la nuit.`,
      `• Découpe ton travail : écris les 3 petites choses à faire aujourd'hui, pas tout le programme du BAC.`,
      ``,
      `Dis-moi : qu'est-ce qui te stresse le plus en ce moment — une matière, une échéance, ou l'avenir après le BAC ? On commence par là.`,
      `Si ça devient trop lourd, parle-en à un adulte de confiance, un enseignant ou le conseiller d'orientation de ton lycée : demander de l'aide, c'est courageux, pas faible.`,
    ].join('\n');
  }

  // --- Accompagnement élève : notes (calculs réels de l'Espace Lycéen) ---
  if (q.match(/mes notes|ma moyenne|mon bulletin|mes résultats scolaires|analyse.*notes/)) {
    if (!lyceeData || lyceeData.matieres.length === 0) {
      return `Je veux bien analyser tes notes, ${name} — mais je n'en vois pas encore dans ton Espace Lycéen. Va dans « Espace Lycéen > Mes notes », ajoute tes matières, coefficients et notes (/20), puis reviens : je t'expliquerai tes forces, tes moyennes et un plan de travail simple, avec les calculs.`;
    }
    const st = computeStats(lyceeData);
    const avecMoy = lyceeData.matieres.map(m => ({ m, moy: moyenneSujet(m) })).filter(x => x.moy !== null) as Array<{ m: LyceeData['matieres'][number]; moy: number }>;
    const plusFaible = avecMoy.length ? avecMoy.reduce((a, b) => (b.moy < a.moy ? b : a)) : null;
    return [
      `Voici ce que racontent tes notes, ${name} :`,
      st.moyenneGenerale !== null ? `• Moyenne générale (pondérée par tes coefficients) : ${fmtNote(st.moyenneGenerale)}/20` : `• Moyenne générale : pas encore calculable (ajoute des notes).`,
      st.meilleure ? `• Ta meilleure matière : ${st.meilleure.matiere} (${fmtNote(st.meilleure.moy)}/20) — appuie-toi dessus, c'est un vrai atout pour ton orientation.` : ``,
      plusFaible && (!st.meilleure || plusFaible.m.matiere !== st.meilleure.matiere) ? `• Matière à travailler : ${plusFaible.m.matiere} (${fmtNote(plusFaible.moy)}/20). Petit plan doux : 3 séances courtes par semaine sur cette matière, en commençant par les bases du chapitre en cours.` : ``,
      ``,
      `Pour une suite juste, dis-moi ton objectif (par exemple « 13/20 de moyenne générale ») : on regardera ensemble l'écart et les petits pas pour le combler, matière par matière.`,
    ].filter(Boolean).join('\n');
  }

  // --- Accompagnement élève : plan après le BAC (vœux + jalons) ---
  if (q.match(/plan après|plan apres|après le bac|voeux|vœux|mes étapes|mon parcours/)) {
    if (!lyceeData || (!lyceeData.voeux.length && !lyceeData.jalonsFaits.length)) {
      return `Ton plan après le BAC se construit dans « Espace Lycéen > Mon plan après le BAC » : tes vœux de formations et tes étapes, coche par coche. ${lyceeData?.classe ? `En ${lyceeData.classe}, commence par les petites étapes ci-dessous, une à la fois.` : 'Commence par indiquer ta classe et ta série dans l’Espace Lycéen.'} Tu veux que je t'aide à choisir tes premiers vœux ? Dis-moi ce que tu aimes faire et tes matières fortes.`;
    }
    const jalons = JALONS.filter(j => j.classes.includes('Toutes') || (lyceeData.classe && j.classes.includes(lyceeData.classe)));
    const restants = jalons.filter(j => !lyceeData.jalonsFaits.includes(j.id)).slice(0, 3);
    const st = computeStats(lyceeData);
    return [
      `Voici ton plan actuel, ${name} :`,
      lyceeData.voeux.length ? `Tes vœux : ${lyceeData.voeux.map(v => `${v.titre} (${v.priorite})`).join(' · ')}` : `Tes vœux : pas encore ajoutés — c'est l'étape suivante, sans pression.`,
      st.meilleure ? `Ton atout notes : ${st.meilleure.matiere} (${fmtNote(st.meilleure.moy)}/20) — relie tes vœux à tes forces quand tu les choisiras.` : ``,
      restants.length ? `Prochaines étapes :\n${restants.map((j, i) => `${i + 1}) ${j.label}`).join('\n')}` : `Toutes les étapes de ta classe sont cochées : bravo ! Passe à la préparation concrète de tes inscriptions.`,
      ``,
      `On s'y met ensemble : par quelle étape veux-tu commencer cette semaine ?`,
    ].filter(Boolean).join('\n');
  }

  // --- Accompagnement élève : portrait des penchants ---
  if (q.match(/mon portrait|qui suis-je|mes penchants|mon profil psychologique|me décrire|me connaitre/)) {
    if (!lyceeData || (!lyceeData.psycho.interets.length && !lyceeData.matieres.length)) {
      return `Pour te décrire avec justesse, j'ai besoin de toi : va dans « Espace Lycéen > Qui es-tu ? » et coche ce que tu aimes faire, ce qui compte pour toi, ton style de travail. Ajoute aussi tes notes. Ensuite je te raconterai ce que je comprends de toi — tes forces, tes penchants, les environnements où tu t'épanouis — et les filières qui te ressemblent.`;
    }
    const portrait = buildPortrait(lyceeData, computeStats(lyceeData));
    return `${portrait.resume}\n\nTes atouts : ${portrait.atouts.length ? portrait.atouts.join(' · ') : 'à découvrir avec tes réponses et tes notes'}.\n\nPoints de douceur : ${portrait.vigilance.join(' ')}.`;
  }

  // --- Questions précises sur l'école elle-même (réponses directes) ---
  if (q.match(/pourquoi.*(école|ecole)|comment.*école|à quoi sert|utilité de l'école|but de l'école|role de l'école|rôle de l'école/)) {
    return [
      `Bonne question, ${name} — l'école existe pour quatre grandes raisons :`,
      `• Transmettre les savoirs : lire, écrire, compter, comprendre le monde (sciences, histoire, langues…).`,
      `• Apprendre à vivre ensemble : respecter les autres, travailler en équipe, écouter.`,
      `• Préparer ton avenir : développer tes talents pour choisir ensuite une formation et un métier.`,
      `• Donner les mêmes chances à tous les enfants, quelle que soit leur famille ou leur quartier.`,
      ``,
      `C'est pour ça qu'elle est organisée en classes et en séries : petit à petit, tu construis les bases qui ouvriront les filières après le BAC. Tu veux qu'on regarde ce que ton école peut t'apporter, avec tes matières fortes ?`,
    ].join('\n');
  }
  if (q.match(/(ne vais pas|vais pas|manque|manquer|absent).*(école|ecole)|école.*(absent|manquer|raté|rate)|si je sèche| sécher les cours/) || q.includes('pas à l\'école')) {
    return [
      `Si tu ne vas pas à l'école, ${name}, voici ce qui se passe concrètement :`,
      `• Tu manques des cours : les apprentissages s'accumulent et les devoirs/examens deviennent vite plus difficiles.`,
      `• Tu peux prendre du retard pour le BAC et pour tes projets après le lycée.`,
      `• L'école et ta famille sont prévenues : des absences répétées finissent par attirer l'attention, car l'école est là pour te protéger et t'aider.`,
      ``,
      `Si quelque chose t'empêche d'y aller (santé, transport, peur, harcèlement, problèmes à la maison…), dis-le à un adulte de confiance, un enseignant ou le conseiller d'orientation : on peut trouver une solution ensemble, sans que tu restes seul(e) avec le problème.`,
      `Qu'est-ce qui te ferait manquer l'école en ce moment ?`,
    ].join('\n');
  }

  // --- "Tu sais quel est mon niveau / ce que contient mon profil ?" : données réelles ---
  if (q.match(/niveau scolaire|tu sais.*profil|que sais-tu|connais-tu.*(niveau|profil)|qu'est-ce que tu sais.*(sur moi|de moi)|mes informations|mon profil scolaire|ce que j'ai mis sur mon profil/i)) {
    const st = lyceeData ? computeStats(lyceeData) : null;
    const niveau = [lyceeData?.classe, lyceeData?.serie ? `série ${lyceeData.serie}` : ''].filter(Boolean).join(' ') || profile.diploma || null;
    if (!niveau && !profile.city && !profile.targetRole) {
      return `Pas encore, ${name} — ton profil ne contient pas encore ton niveau scolaire. Renseigne-le dans « Espace Lycéen » (classe + série) ou dans « Mon profil » (diplôme/niveau), puis repose-moi la question : je te le réciterai aussitôt, avec tes matières fortes et ta moyenne si tu les as ajoutées.`;
    }
    return [
      `Oui, je peux te le dire à partir de ce que tu as mis dans ton espace :`,
      niveau ? `• Niveau scolaire : ${niveau}` : ``,
      (lyceeData?.ville || profile.city) ? `• Ville / commune : ${lyceeData?.ville || profile.city}` : ``,
      lyceeData?.matiereForte ? `• Matière forte déclarée : ${lyceeData.matiereForte}` : ``,
      lyceeData?.matiereFaible ? `• Matière à travailler : ${lyceeData.matiereFaible}` : ``,
      st?.moyenneGenerale !== null && st?.moyenneGenerale !== undefined ? `• Moyenne générale (tes notes) : ${fmtNote(st.moyenneGenerale)}/20${st.meilleure ? ` — meilleure matière : ${st.meilleure.matiere} (${fmtNote(st.meilleure.moy)}/20)` : ''}` : ``,
      profile.targetRole ? `• Objectif : ${profile.targetRole}` : ``,
      lyceeData?.voeux.length ? `• Vœux après BAC : ${lyceeData.voeux.map(v => v.titre).join(' · ')}` : ``,
      ``,
      `C’est exactement ces infos que j’utilise pour tes analyses de notes, ton plan et ton orientation. Besoin que je mette quelque chose à jour ? Dis-moi par exemple « je suis en Première C » et j’enregistre.`,
    ].filter(Boolean).join('\n');
  }

  if (q.match(/orient|filière|filiere|école|ecole|universit|métier|metier|bac|étude|etude/)) {
    if (lyceeData && (lyceeData.serie || lyceeData.psycho.interets.length || lyceeData.matieres.length)) {
      const top = scorePistes(lyceeData, computeStats(lyceeData)).slice(0, 3);
      return [
        `${name}, pour ton orientation, je croise ta série${lyceeData.serie ? ` ${lyceeData.serie}` : ''}, tes penchants et tes notes — pas seulement tes moyennes. Voici ce qui te ressemble :`,
        ``,
        ...top.map((s, i) => `${i + 1}) ${s.piste.titre} (${s.niveau.toLowerCase()}) — ${s.piste.pourQuoi} ${s.raisons[0] || ''}`),
        ``,
        `Ton portrait complet et tes atouts sont dans « Espace Lycéen > Qui es-tu ? ». Dis-moi ce qui t'attire le plus, on affinera ensemble.`,
      ].join('\n');
    }
    const interests = profile.interests || 'tes centres d’intérêt';
    const qualities = profile.qualities || 'tes qualités';
    return [
      `Pour ton orientation (${profile.diploma || 'ton niveau'}), je me base sur toi, pas seulement sur les notes :`,
      `• Ce que tu aimes : ${interests}`,
      `• Tes atouts : ${qualities}`,
      `• Direction visée : ${profile.targetRole || 'à préciser'}`,
      '',
      `Pistes qui te correspondent souvent :`,
      `1) BUT/Informatique ou développement web — si tu aimes créer et résoudre des problèmes (débouchés concrets, alternance possible).`,
      `2) Licence + master (info/numérique) — si tu veux une base solide et garder des portes ouvertes.`,
      `3) MMI / design numérique — si tu aimes mêler création, web et communication.`,
      '',
      `Prochaine étape : va sur “Orientation & Écoles” pour voir les pistes notées et les écoles autour de ${profile.city || 'ta ville'}.`,
      `Tu peux aussi me dire : "j'aime …" et "je suis fort en …" pour que j’affine.`
    ].join('\n');
  }

  if (q.match(/cv|curriculum|lettre|candidature|postuler/)) {
    const missing: string[] = [];
    if (!profile.email) missing.push('email');
    if (!profile.phone) missing.push('téléphone');
    if (!profile.about) missing.push('résumé/accroche');
    if ((profile.skills||[]).length < 3) missing.push('au moins 3 compétences');
    if ((profile.experiences||[]).length === 0) missing.push('une expérience (stage/projet/job)');
    return [
      `Conseils CV pour ${name} :`,
      `• Titre clair : “${profile.targetRole || 'Poste recherché'}” (adapte-le à chaque offre).`,
      `• Accroche : 2-3 lignes sur ta valeur et ton objectif.`,
      `• Compétences : mets en avant celles demandées dans l’offre (ex. ${profile.skills.slice(0,4).join(', ') || 'React, HTML/CSS, JS'}).`,
      `• Expériences : action + résultat (“J’ai intégré…” / “J’ai corrigé…”).`,
      '',
      missing.length ? `À compléter dans ton profil/CV : ${missing.join(', ')}.` : `Ton profil est déjà bien rempli — tu peux exporter ton CV en PDF depuis l’onglet “CV & Formations”.`,
      `Prochaine étape : ouvre “CV & Formations” pour générer ton PDF.`
    ].join('\n');
  }

  if (q.match(/ajoute objectif budget/)) {
    return `__ADD_GOAL__::Mettre en place mon budget (transport + charges + épargne) autour d’un salaire de ${fmtFCFA(salary)}::budget`;
  }
  if (q.match(/ajoute objectif/)) {
    return `__ADD_GOAL__::${input.replace(/ajoute objectif/i,'').trim() || 'Nouvel objectif'}::emploi`;
  }

  if (q.match(/prochaine|quoi faire|plan|étape|commencer/)) {
    const next = goals.find(g => g.status !== 'done');
    return [
      `Plan simple pour avancer, ${name} :`,
      `1) Complète ton profil (ville, objectif, salaire visé, compétences).`,
      `2) Génère ton CV et exporte-le en PDF.`,
      `3) Regarde les offres proches dans “Emploi & Budget” et vérifie ton salaire réel.`,
      `4) Ajoute 2-3 candidatures au suivi et fais un point chaque semaine.`,
      next ? `\nObjectif en cours : “${next.title}” (échéance ${next.due || '—'}).` : `\nTu n’as pas d’objectif en cours — ajoute-en un dans “Mon suivi”.`,
      `\nTu veux un conseil budget, orientation, ou CV ?`
    ].join('\n');
  }

  if (q.match(/emploi|offre|travail|job|poste|alternance/)) {
    return [
      `Pour ta recherche (${profile.targetRole || 'ton poste cible'} à ${profile.city || 'ta ville'}) :`,
      `• Cible des offres qui matchent tes compétences : ${profile.skills.slice(0,5).join(', ') || 'à renseigner dans ton profil'}.`,
      `• Vérifie le salaire réel (transport + charges + épargne) avant d’accepter.`,
      `• Priorité aux offres proches ou hybrides si le transport pèse sur ton budget.`,
      '',
      `Va dans “Emploi & Budget” : tu verras la carte des offres, le score de matching et le calcul du reste à vivre.`,
      `Tu as ${applications.length} candidature(s) dans ton suivi.`
    ].join('\n');
  }

  return [
    `Je suis ton conseiller CapHorizon, ${name}. Je peux t’aider concrètement sur :`,
    `• le budget d’une offre (salaire réel, transport, épargne),`,
    `• l’orientation (filières/métiers/écoles selon ton profil),`,
    `• ton CV et tes candidatures,`,
    `• un plan d’action étape par étape.`,
    '',
    `Pose-moi une question, par exemple : “Est-ce que mon salaire visé me suffit avec mon transport et mes charges ?”`
  ].join('\n');
}

export default function AgentPage({ profile, goals, applications, onAddGoal, chatConversations, onConversationsChange }: { profile: Profile; goals: Goal[]; applications: Application[]; onAddGoal: (g: Goal) => void; chatConversations?: { conversations: Conversation[]; activeId: string | null } | null; onConversationsChange?: (conversations: Conversation[], activeId: string | null) => void }) {
  const { user } = useAuth();
  const isAdmin = Boolean(user?.isAdmin);
  const welcomeMsg = (): Msg => ({ id: 'm1', role: 'agent', text: `Salut ${profile.firstName ? `${profile.firstName} ` : ''}👋 Comment ça va ? T'es prêt à te lancer ? Dis-moi ce qui te préoccupe, je suis là pour t'aider.` });
  function makeConv(msgs?: Msg[]): Conversation {
    return { id: uid('conv'), title: 'Nouvelle discussion', updatedAt: new Date().toISOString(), messages: msgs && msgs.length ? msgs : [welcomeMsg()] };
  }
  const [convState, setConvState] = useState<{ conversations: Conversation[]; activeId: string }>(() => {
    const saved = loadConvsSaved();
    if (saved) return { conversations: saved.conversations, activeId: saved.activeId && saved.conversations.some(c => c.id === saved.activeId) ? saved.activeId : saved.conversations[0].id };
    if (chatConversations?.conversations?.length) {
      const convs = chatConversations.conversations;
      return { conversations: convs, activeId: chatConversations.activeId && convs.some(c => c.id === chatConversations.activeId) ? chatConversations.activeId : convs[0].id };
    }
    const legacy = (() => { try { const raw = localStorage.getItem('caphorizon_chat_v1'); const arr = raw ? JSON.parse(raw) : null; return Array.isArray(arr) && arr.length ? arr : null; } catch { return null; } })();
    const c = makeConv(legacy || undefined);
    if (legacy) c.title = 'Conversation';
    return { conversations: [c], activeId: c.id };
  });
  const [showConvs, setShowConvs] = useState(false);
  const [convQuery, setConvQuery] = useState('');
  const conversations = convState.conversations;
  const activeId = convState.activeId;
  const activeConv = conversations.find(c => c.id === activeId) || conversations[0];
  const messages: Msg[] = activeConv?.messages || [];
  const setMessages = (v: Msg[] | ((m: Msg[]) => Msg[])) => {
    setConvState(prev => ({
      ...prev,
      conversations: prev.conversations.map(c => c.id !== prev.activeId ? c : { ...c, messages: (typeof v === 'function' ? v(c.messages) : v).slice(-80), updatedAt: new Date().toISOString() }),
    }));
  };
  useEffect(() => {
    try { localStorage.setItem(CONVS_KEY, JSON.stringify({ conversations: conversations.slice(0, 30), activeId })); } catch {}
    onConversationsChange?.(conversations, activeId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversations, activeId]);
  useEffect(() => {
    if (!chatConversations?.conversations?.length) return;
    setConvState(prev => {
      const byId = new Map(prev.conversations.map(c => [c.id, c] as const));
      let changed = false;
      for (const rc of chatConversations.conversations) {
        const local = byId.get(rc.id);
        if (!local || String(rc.updatedAt || '') > String(local.updatedAt || '')) { byId.set(rc.id, rc); changed = true; }
      }
      if (!changed) return prev;
      const merged = [...byId.values()].sort((x, y) => String(y.updatedAt || '').localeCompare(String(x.updatedAt || ''))).slice(0, 30);
      const aid = chatConversations.activeId && merged.some(c => c.id === chatConversations.activeId) ? chatConversations.activeId : prev.activeId;
      return { conversations: merged, activeId: aid };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatConversations]);
  function newConversation() {
    const c = makeConv();
    setConvState(prev => ({ conversations: [c, ...prev.conversations].slice(0, 30), activeId: c.id }));
    setShowConvs(true);
  }
  function deleteConversation(id: string) {
    if (!window.confirm('Supprimer cette conversation ? Cette action est définitive.')) return;
    setConvState(prev => {
      const rest = prev.conversations.filter(c => c.id !== id);
      if (!rest.length) { const c = makeConv(); return { conversations: [c], activeId: c.id }; }
      return { conversations: rest, activeId: prev.activeId === id ? rest[0].id : prev.activeId };
    });
  }
  function archiveConversation(id: string) {
    setConvState(prev => {
      const mapped = prev.conversations.map(c => c.id === id ? { ...c, archived: true, updatedAt: new Date().toISOString() } : c);
      if (prev.activeId === id) {
        const actives = mapped.filter(c => !c.archived);
        if (actives.length) return { conversations: mapped, activeId: actives[0].id };
        const c = makeConv();
        return { conversations: [c, ...mapped], activeId: c.id };
      }
      return { conversations: mapped, activeId: prev.activeId };
    });
  }
  function unarchiveConversation(id: string) {
    setConvState(prev => ({ conversations: prev.conversations.map(c => c.id === id ? { ...c, archived: false, updatedAt: new Date().toISOString() } : c), activeId: id }));
    setShowConvs(true);
  }
  function clearChat() {
    if (!activeConv) return;
    deleteConversation(activeConv.id);
  }
  // Données live : le contexte se rafraîchit dès que notes/plan/profil changent
  // (autre onglet, retour sur la page, mise à jour dans l'Espace Lycéen...).
  const [lyceeVersion, setLyceeVersion] = useState(0);
  useEffect(() => {
    const bump = () => setLyceeVersion(v => v + 1);
    const onStorage = (e: StorageEvent) => { if (e.key === 'caphorizon_lycee_v1' || e.key === 'caphorizon_v2') bump(); };
    const onVis = () => { if (document.visibilityState === 'visible') bump(); };
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', bump);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', bump);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);
  const [input, setInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pageTab, setPageTab] = useState<'discussion' | 'parametres'>('discussion');
  const [adminStats, setAdminStats] = useState<any>(null);
  useEffect(() => {
    if (pageTab === 'parametres' && isAdmin) {
      api.adminStudentStats().then(r => setAdminStats(r.stats)).catch(() => setAdminStats(null));
    }
  }, [pageTab, isAdmin]);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, loading, pageTab]);

  const lyceeDataMemo = (() => { try { return loadLycee(); } catch { return undefined; } })();
  // Public détecté depuis les données à jour : lycéen, étudiant ou travailleur.
  const audience = ((): 'lycée' | 'étudiant' | 'travailleur' | 'inconnu' => {
    const txt = stripAccents(`${profile.diploma || ''} ${lyceeDataMemo?.classe || ''} ${lyceeDataMemo?.serie || ''}`);
    if (lyceeDataMemo?.classe || /seconde|premiere|terminale|\b(3e|4e|5e|6e)\b|lycee/.test(txt)) return 'lycée';
    if (/licence|master|bts|dut|universit|grande ecole|ecole d|prepa|doctorat|etudiant/.test(txt)) return 'étudiant';
    if (profile.targetRole || profile.targetSalary > 0) return 'travailleur';
    return 'inconnu';
  })();
  const quick = audience === 'étudiant'
    ? ['Fais le point sur mon semestre', 'Trouve un stage près de chez moi', 'Compare deux offres (salaires)', 'Prépare-moi à un entretien', 'Estime mon salaire réel', 'Quelles compétences acquérir ?']
    : audience === 'travailleur'
    ? ['Trouve des offres pour moi', 'Compare deux offres (salaires)', 'Rédige une lettre de motivation', 'Prépare-moi à un entretien', 'Estime mon salaire réel', 'Fais mon plan de carrière 3 6 12 mois']
    : [
        ...(lyceeDataMemo?.matieres.length ? ['Analyse mes notes'] : []),
        ...(lyceeDataMemo?.classe ? ['Fais-moi un plan après le BAC'] : []),
        ...(lyceeDataMemo?.psycho.interets.length ? ['Fais mon portrait'] : []),
        'Quelle orientation pour moi ?',
        'Quel temps fait-il à Abidjan ?',
        'Je stresse avant les examens',
        'Prépare-moi à un entretien',
        'Estime mon salaire réel',
      ].slice(0, 7);

  async function send(text: string) {
    const value = text.trim();
    if (!value || loading) return;
    const user: Msg = { id: uid('m'), role: 'user', text: value };
    const nextMessages = [...messages, user];
    setMessages(nextMessages);
    setInput('');
    if (activeConv?.title === 'Nouvelle discussion') {
      const titre = value.slice(0, 42);
      setConvState(prev => ({ ...prev, conversations: prev.conversations.map(c => c.id === prev.activeId ? { ...c, title: titre } : c) }));
    }

    // Données de l'Espace Lycéen (notes, plan, penchants) — l'agent s'y connecte
    let lyceeData: LyceeData | undefined;
    try { lyceeData = loadLycee(); } catch { lyceeData = undefined; }

    // Skills opérationnels (code déterministe) : calculs, actions, vérifications...
    const skill = executeAgentSkill(value, { profile, lyceeData, messages: nextMessages.slice(0, -1) });
    if (skill) {
      if (skill.kind === 'goals') {
        skill.titles.forEach(title => onAddGoal({ id: uid('goal'), title, category: skill.category, status: 'todo', due: '' }));
      }
      if (skill.kind === 'jalon' || skill.kind === 'lycee') {
        saveLycee(skill.data);
        setLyceeVersion(v => v + 1);
      }
      setMessages(m => [...m, { id: uid('m'), role: 'agent', text: skill.text }]);
      return;
    }

    // local commands first
    const local = buildReply(value, profile, goals, applications, lyceeData);
    if (local.startsWith('__ADD_GOAL__::')) {
      const [, title, category] = local.split('::');
      onAddGoal({ id: uid('goal'), title, category: (category as Goal['category']) || 'emploi', status: 'todo', due: '' });
      setMessages(m => [...m, { id: uid('m'), role: 'agent', text: `C’est fait ✅ J’ai ajouté l’objectif “${title}” dans ton suivi.` }]);
      return;
    }

    setLoading(true);
    const ctrl = new AbortController();
    const fetchTimer = setTimeout(() => ctrl.abort(), 75000);
    try {
      const r = await fetch('/api/chat', {
        method: 'POST',
        signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextMessages.slice(-8).map(m => ({ role: m.role, text: m.text })),
          profile, goals, applications,
          lycee: lyceeData ? buildLyceeSummary(lyceeData) : null,
        }),
      });
      clearTimeout(fetchTimer);
      const data = await r.json();
      if (data?.reply) {
        setMessages(m => [...m, { id: uid('m'), role: 'agent', text: data.reply }]);
      } else {
        // fallback local si pas de clé / erreur
        const reason = isAdmin
          ? (data?.error === 'NO_API_KEY'
            ? "Mode conseil local (aucune clé IA configurée côté serveur)."
            : (data?.message ? `Mode conseil local (${data.message})` : "Mode conseil local."))
          : "Mode conseil local.";
        const fallback = buildReply(value, profile, goals, applications, lyceeData);
        setMessages(m => [...m, { id: uid('m'), role: 'agent', text: `${fallback}\n\n—\n*${reason}*` }]);
      }
    } catch (e) {
      clearTimeout(fetchTimer);
      const fallback = buildReply(value, profile, goals, applications, lyceeData);
      setMessages(m => [...m, { id: uid('m'), role: 'agent', text: `${fallback}\n\n—\n*${isAdmin ? 'Mode conseil local (serveur IA injoignable).' : 'Mode conseil local.'}*` }]);
    } finally {
      setLoading(false);
    }
  }


  const context = useMemo(() => {
    void lyceeVersion; // recalcul à chaque actualisation des données
    void audience;
    const base = [
      ...(audience !== 'inconnu' ? [{ k: 'Profil', v: audience === 'lycée' ? 'Lycéen(ne)' : audience === 'étudiant' ? 'Étudiant(e)' : 'Travailleur / chercheur d’emploi' }] : []),
      { k: 'Objectif', v: profile.targetRole || '—' },
      { k: 'Ville', v: profile.city || '—' },
      { k: 'Salaire visé', v: profile.targetSalary ? `${profile.targetSalary.toLocaleString('fr-FR')} FCFA/mois` : '—' },
      { k: 'Compétences', v: profile.skills.slice(0, 4).join(', ') || '—' },
    ];
    try {
      const l = loadLycee();
      const extra: Array<{ k: string; v: string }> = [];
      if (l.classe || l.serie) extra.push({ k: 'Lycée', v: [l.classe, l.serie ? `Série ${l.serie}` : ''].filter(Boolean).join(' ') });
      const st = computeStats(l);
      if (st.moyenneGenerale !== null) extra.push({ k: 'Moyenne générale', v: `${fmtNote(st.moyenneGenerale)}/20` });
      if (l.voeux.length) extra.push({ k: 'Vœux post-BAC', v: `${l.voeux.length} vœu(x)` });
      if (l.jalonsFaits.length) extra.push({ k: 'Étapes du plan', v: `${l.jalonsFaits.length} faite(s)` });
      if (l.psycho.interets.length) extra.push({ k: 'Penchants', v: l.psycho.interets.slice(0, 3).map(id => labelOf(INTERETS, id)).join(', ') });
      return [...base, ...extra];
    } catch { return base; }
  }, [profile, lyceeVersion]);

  const importRef = useRef<HTMLInputElement | null>(null);
  const [backupMsg, setBackupMsg] = useState('');
  function downloadFile(filename: string, text: string, mime = 'application/json') {
    const blob = new Blob([text], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 600);
  }
  function exportConversationsJson() {
    downloadFile(`caphorizon-conversations-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ app: 'CapHorizon', type: 'conversations-backup', exportedAt: new Date().toISOString(), conversations, activeId }, null, 2));
    setBackupMsg('Sauvegarde JSON téléchargée — tu pourras la réimporter ici.');
  }
  function exportConversationsTxt() {
    const txt = conversations.map(c => `=== ${c.title} (${c.updatedAt || ''}) ===\n` + c.messages.map(m => `${m.role === 'user' ? 'Vous' : 'Agent'} : ${m.text}`).join('\n\n')).join('\n\n\n');
    downloadFile(`caphorizon-conversations-${new Date().toISOString().slice(0, 10)}.txt`, txt, 'text/plain;charset=utf-8');
    setBackupMsg('Transcription texte téléchargée.');
  }
  async function importConversations(file: File | null) {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const raw = Array.isArray(parsed) ? parsed : parsed?.conversations;
      if (!Array.isArray(raw) || !raw.length) throw new Error('format');
      const sanitized = raw.slice(0, 30).map((c: any) => ({
        id: String(c?.id || uid('conv')).slice(0, 60),
        title: String(c?.title || 'Conversation').slice(0, 80),
        updatedAt: String(c?.updatedAt || ''),
        messages: (Array.isArray(c?.messages) ? c.messages : []).filter((m: any) => m && (m.role === 'user' || m.role === 'agent') && typeof m.text === 'string').slice(-80).map((m: any) => ({ id: String(m.id || uid('m')).slice(0, 40), role: m.role, text: String(m.text).slice(0, 4000) })),
      })).filter((c: any) => c.messages.length);
      if (!sanitized.length) throw new Error('vide');
      if (!window.confirm(`Importer ${sanitized.length} conversation(s) ? Elles remplaceront les discussions actuelles sur cet appareil et ton compte.`)) return;
      const aid = sanitized.some(c => c.id === parsed.activeId) ? parsed.activeId : sanitized[0].id;
      setConvState({ conversations: sanitized, activeId: aid });
      setBackupMsg('Sauvegarde importée : tes discussions sont restaurées et synchronisées.');
    } catch {
      setBackupMsg('Fichier invalide : choisis une sauvegarde CapHorizon (.json) téléchargée depuis cette page.');
    }
  }
  async function backupDbAdmin() {
    try {
      const r = await api.adminBackupDb();
      setBackupMsg(`Base de données sauvegardée : ${r.file}`);
    } catch {
      setBackupMsg('Échec de la sauvegarde de la base (compte admin requis).');
    }
  }

  const visibleConvs = conversations.filter(c => !c.archived);
  const archivedConvs = conversations.filter(c => c.archived);
  const convMatches = (c: Conversation) => {
    const q = stripAccents(convQuery.trim());
    if (!q) return true;
    return stripAccents(`${c.title} ${c.messages.map(m => m.text).join(' ')}`).includes(q);
  };
  const filteredVisible = visibleConvs.filter(convMatches);
  const filteredArchived = archivedConvs.filter(convMatches);
  function renderConvRow(c: Conversation, archived: boolean) {
    const lastUser = [...c.messages].reverse().find(m => m.role === 'user')?.text || c.messages[c.messages.length - 1]?.text || '';
    const dateLabel = c.updatedAt && !Number.isNaN(Date.parse(c.updatedAt))
      ? new Date(c.updatedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ' · ' + new Date(c.updatedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
      : '';
    return (
      <div key={c.id} style={{ display: 'flex', gap: 6, alignItems: 'stretch', opacity: archived ? 0.75 : 1 }}>
        <button type="button" onClick={() => archived ? unarchiveConversation(c.id) : setConvState(prev => ({ ...prev, activeId: c.id }))}
          className="nb-card-sm" style={{ flex: 1, minWidth: 0, padding: '10px 12px', boxShadow: 'none', background: c.id === activeId && !archived ? '#FFFBE6' : '#fff', cursor: 'pointer', textAlign: 'left' }}
          aria-pressed={c.id === activeId && !archived}>
          <div style={{ fontWeight: 800, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.title}</div>
          <div style={{ fontSize: 11, color: '#434657', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{lastUser}</div>
          {dateLabel && <div style={{ fontSize: 11, color: '#434657' }}>{dateLabel}</div>}
        </button>
        {archived ? (
          <button type="button" className="icon-btn" style={{ width: 38, boxShadow: 'none', flexShrink: 0 }} aria-label={`Restaurer la conversation ${c.title}`} title="Restaurer" onClick={() => unarchiveConversation(c.id)}>
            <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">unarchive</span>
          </button>
        ) : (
          <button type="button" className="icon-btn" style={{ width: 38, boxShadow: 'none', flexShrink: 0 }} aria-label={`Archiver la conversation ${c.title}`} title="Archiver" onClick={() => archiveConversation(c.id)}>
            <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">archive</span>
          </button>
        )}
        <button type="button" className="icon-btn" style={{ width: 38, boxShadow: 'none', flexShrink: 0, color: '#BA1A1A' }} aria-label={`Supprimer la conversation ${c.title}`} onClick={() => deleteConversation(c.id)}>
          <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">delete</span>
        </button>
      </div>
    );
  }

  const pageTabBtn = (key: typeof pageTab, label: string, icon: string) => (
    <button type="button" onClick={() => setPageTab(key)} className={`nb-btn ${pageTab === key ? 'primary' : ''}`} style={{ padding: '9px 14px' }} aria-pressed={pageTab === key}>
      <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">{icon}</span>{label}
    </button>
  );

  return (
    <div className="page-grid" style={{ gap: 14 }}>
      <div className="section-head" style={{ marginBottom: 0, alignItems: 'center' }}>
        <div>
          <h2 className="section-title" style={{ fontSize: 22, lineHeight: '28px' }}>Agent CapHorizon</h2>
          <p className="section-sub" style={{ marginTop: 2 }}>Psychologue scolaire & conseiller d’orientation — pose ta question, je réponds directement.</p>
        </div>
        <div className="mob-tabs" role="tablist" aria-label="Discussion et paramètres">
          {pageTabBtn('discussion', 'Discussion', 'chat')}
          {pageTabBtn('parametres', 'Paramètres', 'settings')}
        </div>
      </div>

      {pageTab === 'discussion' ? (
        <>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button type="button" className={`nb-btn ${showConvs ? 'primary' : ''}`} style={{ padding: '9px 12px' }} onClick={() => setShowConvs(v => !v)} aria-expanded={showConvs}>
            <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">history</span>Conversations ({visibleConvs.length})
          </button>
          <button type="button" className="nb-btn yellow" style={{ padding: '9px 12px' }} onClick={newConversation}>
            <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">add</span>Nouvelle discussion
          </button>
          {activeConv && <span className="nb-tag" style={{ background: '#fff', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{activeConv.title}</span>}
        </div>
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        {showConvs && (
          <aside className="nb-card" style={{ padding: 14, flex: '1 1 250px', maxWidth: 340, display: 'flex', flexDirection: 'column', gap: 8 }} aria-label="Anciennes conversations">
            <div style={{ fontWeight: 800, fontSize: 14 }}>Tes discussions</div>
            <input className="nb-input" value={convQuery} onChange={e => setConvQuery(e.target.value)} placeholder="Rechercher une discussion…" aria-label="Rechercher une discussion" style={{ padding: '9px 12px' }} />
            {filteredVisible.map(c => renderConvRow(c, false))}
            {filteredVisible.length === 0 && <p style={{ fontSize: 13, color: '#434657', margin: 0 }}>{convQuery ? 'Aucune discussion ne correspond à ta recherche.' : 'Aucune discussion pour le moment.'}</p>}
            {archivedConvs.length > 0 && (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 10, fontWeight: 800, fontSize: 13 }}>
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">archive</span>Archives ({archivedConvs.length})
                </div>
                {filteredArchived.map(c => renderConvRow(c, true))}
                {filteredArchived.length === 0 && convQuery && <p style={{ fontSize: 12, color: '#434657', margin: 0 }}>Aucune archive ne correspond à ta recherche.</p>}
                <p style={{ fontSize: 11, color: '#434657', margin: 0 }}>Les discussions archivées sont conservées dans ta sauvegarde, hors de la liste principale. Restaure-les quand tu veux.</p>
              </>
            )}
          </aside>
        )}
        <section className="nb-card agent-chat agent-chat-full" style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', flex: '2 1 420px', minWidth: 0 }} aria-label="Conversation avec l'agent">
          <div style={{ padding: '12px 16px', borderBottom: '2px solid #111', background: '#fff', display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 36, height: 36, borderRadius: 8, background: '#0047FF', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid #111', flexShrink: 0 }}>
              <span className="material-symbols-outlined" style={{ fontSize: 20 }}>smart_toy</span>
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 800 }}>CapHorizon Agent</div>
              <div style={{ fontSize: 12, color: '#434657', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Orientation · Notes · Plan après BAC · Budget · Questions générales</div>
            </div>
            <span className="nb-tag" style={{ background: '#CFF7EC', marginLeft: 'auto', whiteSpace: 'nowrap' }}>En ligne</span>
            <button type="button" className="icon-btn" style={{ width: 36, height: 36, boxShadow: 'none', flexShrink: 0 }} aria-label="Archiver la conversation" title="Archiver la conversation" onClick={() => activeConv && archiveConversation(activeConv.id)}>
              <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">archive</span>
            </button>
            <button type="button" className="icon-btn" style={{ width: 36, height: 36, boxShadow: 'none', flexShrink: 0 }} aria-label="Effacer la conversation" title="Effacer la conversation" onClick={clearChat}>
              <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">delete_sweep</span>
            </button>
          </div>

          <div ref={scrollRef} style={{ padding: 16, flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 12, background: '#FAF9F5' }}>
            {messages.map(m => (
              <div key={m.id} style={{ display: 'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start' }}>
                <div style={{
                  maxWidth: '85%', padding: '12px 14px', border: '2px solid #111', borderRadius: 12,
                  background: m.role === 'user' ? '#DDE1FF' : '#FFFFFF',
                  boxShadow: '3px 3px 0 #111', whiteSpace: 'pre-wrap', fontSize: 14, lineHeight: '21px'
                }}>
                  {renderRich(m.text)}
                </div>
              </div>
            ))}
            {loading && (
              <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                <div className="thinking-bubble" aria-label="L’agent réfléchit">
                  <div className="thinking-avatar">
                    <span className="material-symbols-outlined" style={{ fontSize: 16 }}>smart_toy</span>
                  </div>
                  <div>
                    <div className="thinking-label">CapHorizon réfléchit…</div>
                    <div className="thinking-dots">
                      <span></span><span></span><span></span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div style={{ padding: 12, borderTop: '2px solid #111', background: '#fff' }}>
            <div className="agent-quick" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              {quick.map(q => <button key={q} className="nb-chip" style={{ cursor: 'pointer' }} onClick={() => send(q)}>{q}</button>)}
            </div>
            <form onSubmit={(e) => { e.preventDefault(); send(input); }} style={{ display: 'flex', gap: 8 }}>
              <input className="nb-input" value={input} onChange={e => setInput(e.target.value)} placeholder="Pose ta question (notes, orientation, budget, météo, culture…)" />
              <button type="submit" className="nb-btn primary" disabled={loading} aria-busy={loading} aria-label="Envoyer"><span className="material-symbols-outlined" style={{ fontSize: 18 }}>{loading ? 'hourglass_top' : 'send'}</span></button>
            </form>
          </div>
        </section>
        </div>
        </>
      ) : (
        <div className="page-grid" style={{ gap: 16 }}>
          {showKey && isAdmin && (
            <section className="nb-card" style={{ padding: 20, background: '#FFFDF0' }}>
              <h3 style={{ margin: '0 0 6px', fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 18, fontWeight: 700 }}>Connexion IA de l’agent <span className="nb-tag" style={{ background: '#FFD600' }}>Admin</span></h3>
              <p style={{ margin: '0 0 12px', color: '#434657', fontSize: 14 }}>
                L’agent utilise une IA hébergée via le serveur : par défaut <strong>OpenRouter</strong> (modèles gratuits performants), sinon Gemini. La clé reste côté serveur (<code>OPENROUTER_API_KEY</code> dans le fichier <code>.env</code>) et n’est jamais exposée dans le navigateur. Sans clé, l’agent bascule en mode conseil local (règles intégrées).
              </p>
              <div className="nb-card-sm" style={{ padding: 12, boxShadow: 'none', background: '#fff' }}>
                <div style={{ fontSize: 13, color: '#333' }}><strong>Pour activer l’IA :</strong> crée une clé gratuite sur <strong>openrouter.ai</strong>, puis mets <code>OPENROUTER_API_KEY=sk-or-...</code> dans le fichier <code>.env</code> du serveur et redémarre-le. Modèle par défaut : <code>nvidia/nemotron-3-ultra-550b-a55b:free</code> (modifiable via <code>OPENROUTER_MODEL</code>). Alternative : <code>GEMINI_API_KEY</code> (Google AI Studio).</div>
              </div>
            </section>
          )}

          {isAdmin && (
            <section className="nb-card" style={{ padding: 20, background: '#FFFDF0' }}>
              <h3 style={{ margin: '0 0 4px', fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 18, fontWeight: 700 }}>Population scolaire <span className="nb-tag" style={{ background: '#FFD600' }}>Admin · Agrégé</span></h3>
              <p style={{ margin: '0 0 12px', color: '#434657', fontSize: 13 }}>Statistiques anonymisées de tous les comptes (aucun nom, aucun détail individuel). Réservé à ton compte admin.</p>
              {adminStats ? (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10 }}>
                    {[
                      ['Élèves suivis', adminStats.élèvesSuivis],
                      ['Candidats examen', adminStats.candidatsExamen],
                      ['Demandes d’orientation', adminStats.demandesOrientation],
                      ['Candidatures suivies', adminStats.candidatures],
                      ['Taux de suivi', `${adminStats.tauxSuiviPourcent} %`],
                      ['Comptes total', adminStats.comptes],
                    ].map(([label, val]) => (
                      <div key={label as string} className="nb-card-sm" style={{ padding: 12, boxShadow: 'none', background: '#fff', textAlign: 'center' }}>
                        <div style={{ fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 24, fontWeight: 800 }}>{val}</div>
                        <div style={{ fontSize: 11, fontWeight: 700, color: '#434657' }}>{label}</div>
                      </div>
                    ))}
                  </div>
                  <p style={{ fontSize: 12, color: '#434657', margin: '10px 0 0' }}>
                    Répartition par niveau : Seconde {adminStats.repartition.seconde} · Première {adminStats.repartition.premiere} · Terminale {adminStats.repartition.terminale} · Autre scolarité {adminStats.repartition.autreScolarite}
                  </p>
                </>
              ) : <p style={{ fontSize: 13, color: '#434657', margin: 0 }}>Chargement des statistiques…</p>}
            </section>
          )}

          <section className="nb-card" style={{ padding: 20, background: '#F2FFF8' }}>
            <h3 style={{ margin: '0 0 4px', fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 18, fontWeight: 700 }}>Sauvegarde de l’IA (conversations)</h3>
            <p style={{ margin: '0 0 12px', color: '#434657', fontSize: 14 }}>Chaque conversation est sauvegardée automatiquement sur ton appareil <strong>et</strong> sur ton compte dans la base — tu les retrouves partout. Tu peux aussi télécharger une copie (JSON restaurable ici, ou texte lisible) :</p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <button type="button" className="nb-btn primary" style={{ padding: '9px 12px' }} onClick={exportConversationsJson}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>download</span>Télécharger (JSON)</button>
              <button type="button" className="nb-btn" style={{ padding: '9px 12px' }} onClick={exportConversationsTxt}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>article</span>Télécharger (texte)</button>
              <button type="button" className="nb-btn yellow" style={{ padding: '9px 12px' }} onClick={() => importRef.current?.click()}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>upload</span>Importer une sauvegarde</button>
              <input ref={importRef} type="file" accept=".json,application/json" hidden onChange={e => { importConversations(e.target.files?.[0] || null); e.target.value = ''; }} aria-label="Importer une sauvegarde de conversations" />
              {isAdmin && <button type="button" className="nb-btn" style={{ padding: '9px 12px' }} onClick={backupDbAdmin}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>database</span>Sauvegarder la base (admin)</button>}
            </div>
            {backupMsg && <p style={{ fontSize: 13, color: '#116B54', fontWeight: 700, margin: '10px 0 0' }}>{backupMsg}</p>}
            <p style={{ fontSize: 12, color: '#434657', margin: '10px 0 0' }}>{conversations.length} conversation(s) • sauvegarde automatique à chaque message, sur l’appareil et sur le compte.</p>
          </section>

          <div className="two-col">
            <section className="nb-card" style={{ padding: 20 }}>
              <h3 style={{ margin: '0 0 12px', fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 18, fontWeight: 700 }}>Contexte utilisé</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {context.map(c => (
                  <div key={c.k} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 14, borderBottom: '1px solid #E8E6DF', paddingBottom: 8 }}>
                    <span style={{ color: '#434657' }}>{c.k}</span><strong style={{ textAlign: 'right' }}>{c.v}</strong>
                  </div>
                ))}
              </div>
              <p style={{ fontSize: 12, color: '#434657', margin: '12px 0 10px' }}>L’agent s’appuie sur ces infos (profil, notes, plan, penchants). Mets-les à jour pour des réponses plus justes.</p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <NavLink to="/profil" className="nb-btn" style={{ padding: '8px 12px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>person</span>Mon profil</NavLink>
                <NavLink to="/lycee" className="nb-btn yellow" style={{ padding: '8px 12px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>school</span>Espace Lycéen</NavLink>
                {isAdmin && <button type="button" className="nb-btn" style={{ padding: '8px 12px' }} onClick={() => setShowKey(v => !v)}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>settings</span>{showKey ? 'Masquer la connexion IA' : 'Connexion IA (admin)'}</button>}
              </div>
            </section>

            <section className="nb-card" style={{ padding: 20 }}>
              <h3 style={{ margin: '0 0 12px', fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 18, fontWeight: 700 }}>Ce que l’agent peut faire</h3>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14, lineHeight: '22px', color: '#333' }}>
                <li>Répondre à tes <strong>questions précises</strong> d’abord (santé générale prudente, culture, devoirs expliqués, météo en direct…)</li>
                <li>Analyser tes <strong>notes</strong> et t’aider à choisir des <strong>filières qui te ressemblent</strong> (série, penchants, valeurs)</li>
                <li>Bâtir ton <strong>plan après le BAC</strong> à partir de tes vœux et de tes étapes</li>
                <li>Calculer ton <strong>salaire réel</strong> en FCFA (transport, charges, épargne) en détaillant le calcul</li>
                <li>Exécuter des <strong>skills</strong> : comparer deux offres au FCFA près, vérifier une offre suspecte, valider une étape de ton plan, créer ton plan 3/6/12 mois dans ton suivi</li>
                <li>Rédiger ta <strong>lettre de motivation</strong>, simuler un <strong>entretien</strong> avec retours, et te recommander les <strong>compétences à acquérir</strong></li>
                <li>T’aider pour ton <strong>CV</strong>, tes candidatures et tes <strong>objectifs</strong> (ex. « ajoute objectif budget »)</li>
                <li>T’écouter et t’aider à gérer le <strong>stress</strong> avant les examens, par petits pas</li>
              </ul>
              <p style={{ fontSize: 12, color: '#434657', margin: '12px 0 0', lineHeight: '18px' }}>Limites honnêtes : information générale (pas de diagnostic médical), pas de dates officielles inventées, météo via services en direct quand disponible.</p>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
