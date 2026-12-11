import { useEffect, useMemo, useState } from 'react';
import { NavLink } from 'react-router-dom';
import type { Goal, Profile } from '../lib/types';
import { uid } from '../lib/storage';

// Espace Lycéen — Côte d'Ivoire : orientation post-bac par série,
// suivi scolaire (notes/moyennes) et parcours étape par étape.
// Données locales (cet appareil) ; classe/série/ville synchronisées dans le profil.

const KEY = 'caphorizon_lycee_v1';

const CLASSES = ['Seconde', 'Première', 'Terminale'];
const SERIES = ['A1', 'A2', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const MATIERES = [
  'Mathématiques', 'Physique-Chimie', 'SVT', 'Français', 'Philosophie',
  'Histoire-Géographie', 'Anglais', 'Allemand', 'Espagnol', 'Économie', 'EPS',
];

interface LyceeNoteSubject { id: string; matiere: string; coefficient: number; valeurs: number[] }
interface LyceeData {
  classe: string;
  serie: string;
  ville: string;
  matiereForte: string;
  matiereFaible: string;
  matieres: LyceeNoteSubject[];
  jalonsFaits: string[];
}
const DEFAULT_DATA: LyceeData = {
  classe: '', serie: '', ville: '', matiereForte: '', matiereFaible: '',
  matieres: [], jalonsFaits: [],
};

function loadData(): LyceeData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_DATA;
    const p = JSON.parse(raw);
    return { ...DEFAULT_DATA, ...p, matieres: Array.isArray(p.matieres) ? p.matieres : [], jalonsFaits: Array.isArray(p.jalonsFaits) ? p.jalonsFaits : [] };
  } catch { return DEFAULT_DATA; }
}

interface Piste { id: string; titre: string; series: string[]; exemples: string; matieres: string[]; pourQuoi: string }
const PISTES: Piste[] = [
  { id: 'droit', titre: 'Droit & sciences juridiques', series: ['A1', 'A2', 'B'], exemples: 'Licence de Droit — UFHB (Cocody), universités régionales (Bouaké, Korhogo…)', matieres: ['français', 'histoire', 'philosophie'], pourQuoi: 'Argumenter, rédiger et analyser des textes : parfait si tu aimes les débats et les lettres.' },
  { id: 'lettres-com', titre: 'Lettres, communication & journalisme', series: ['A1', 'A2'], exemples: 'Licences de Lettres/Communication — UFHB, universités privées reconnues par l’État', matieres: ['français', 'philosophie', 'anglais', 'allemand', 'espagnol'], pourQuoi: 'Pour les plumes et les orateurs : écriture, médias, enseignement des langues.' },
  { id: 'eco-gestion', titre: 'Économie, gestion & comptabilité', series: ['B', 'A2', 'C'], exemples: 'Licence Économie/Gestion, BTS commerce & gestion — UFHB, INP-HB, écoles de commerce', matieres: ['mathématiques', 'économie'], pourQuoi: 'Comprendre les entreprises et les marchés, gérer les chiffres avec rigueur.' },
  { id: 'maths-info', titre: 'Maths, informatique & ingénierie', series: ['C', 'D', 'E'], exemples: 'INP-HB (Yamoussoukro), ENSA, licences Maths/Info — UFHB', matieres: ['mathématiques', 'physique'], pourQuoi: 'Résoudre des problèmes complexes : ingénieur, développeur, data analyste…' },
  { id: 'stat-data', titre: 'Statistique & data', series: ['C', 'B', 'D'], exemples: 'ENSA (Yamoussoukro), licences de mathématiques appliquées', matieres: ['mathématiques'], pourQuoi: 'Transformer les données en décisions : banques, instituts de statistiques, entreprises.' },
  { id: 'sante', titre: 'Médecine, pharmacie & métiers de santé', series: ['D', 'C'], exemples: 'Formations en santé — UFHB, écoles et instituts de santé reconnus', matieres: ['svt', 'physique', 'mathématiques'], pourQuoi: 'Soigner et aider : biologie et chimie sont tes alliées.' },
  { id: 'agro', titre: 'Agronomie, environnement & sciences de la vie', series: ['D', 'B'], exemples: 'Licences SVT/agronomie — UFHB, INP-HB, universités régionales', matieres: ['svt', 'mathématiques'], pourQuoi: 'La Côte d’Ivoire vit de son agriculture : cacao, café, agro-industrie recrutent.' },
  { id: 'banque', titre: 'Banque, assurance & finance', series: ['B', 'C', 'A2'], exemples: 'Licence/BTS banque-assurance — UFHB, écoles de commerce et centres BTS', matieres: ['mathématiques', 'économie'], pourQuoi: 'Le secteur financier ivoirien recrute régulièrement (banques, assurances, mobile money).' },
  { id: 'bts-tech', titre: 'BTS techniques & industriels', series: ['E', 'F', 'G', 'H', 'C', 'D'], exemples: 'BTS en centres de formation technique — maintenance, électronique, génie civil, informatique…', matieres: ['mathématiques', 'physique'], pourQuoi: 'Un diplôme professionnalisant en 2 ans, très demandé par les entreprises ivoiriennes.' },
  { id: 'enseignement', titre: 'Enseignement & sciences humaines', series: ['A1', 'A2', 'B', 'D'], exemples: 'Licences puis formations d’enseignants — UFHB, ENSA/ENS, universités régionales', matieres: ['français', 'histoire', 'philosophie', 'svt'], pourQuoi: 'Transmettre et accompagner : lettres, histoire, sciences… selon ta matière de cœur.' },
];

const JALONS: Array<{ id: string; label: string; classes: string[] }> = [
  { id: 'bilan', label: 'Identifier tes matières fortes et celles à travailler', classes: ['Toutes'] },
  { id: 'visite', label: 'Visiter un campus ou participer à une journée portes ouvertes (UFHB, INP-HB, ENSA…)', classes: ['Toutes'] },
  { id: 'conseiller', label: 'Rencontrer un conseiller d’orientation ou un professeur principal', classes: ['Toutes'] },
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

function moyenne(n: LyceeNoteSubject): number | null {
  if (!n.valeurs.length) return null;
  return n.valeurs.reduce((a, b) => a + b, 0) / n.valeurs.length;
}
function fmt(n: number | null) { return n === null ? '—' : (Math.round(n * 100) / 100).toString().replace('.', ','); }
function stripAccents(s: string) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }

export default function LyceePage({ profile, onProfileChange, onAddGoal }: {
  profile: Profile;
  onProfileChange: (p: Profile) => void;
  onAddGoal?: (g: Goal) => void;
}) {
  const [data, setData] = useState<LyceeData>(loadData);
  const [tab, setTab] = useState<'orientation' | 'notes' | 'parcours'>('orientation');
  const [newMatiere, setNewMatiere] = useState('');
  const [newCoef, setNewCoef] = useState(1);
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});

  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {} }, [data]);
  // Classe/série/ville du lycéen -> profil (utilisé par l'agent et l'orientation)
  const { classe, serie, ville } = data;
  useEffect(() => {
    if (!classe && !serie && !ville) return;
    onProfileChange({ ...profile, diploma: `${classe} ${serie}`.trim(), city: ville || profile.city });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classe, serie, ville]);

  const patch = (p: Partial<LyceeData>) => setData(d => ({ ...d, ...p }));

  const moyennes = useMemo(() => data.matieres.map(m => ({ m, moy: moyenne(m) })).filter(x => x.moy !== null) as Array<{ m: LyceeNoteSubject; moy: number }>, [data.matieres]);
  const moyenneGenerale = useMemo(() => {
    const withAvg = data.matieres.map(m => ({ m, moy: moyenne(m) })).filter(x => x.moy !== null) as Array<{ m: LyceeNoteSubject; moy: number }>;
    const coefTotal = withAvg.reduce((a, x) => a + (x.m.coefficient || 1), 0);
    if (!coefTotal) return null;
    return withAvg.reduce((a, x) => a + x.moy * (x.m.coefficient || 1), 0) / coefTotal;
  }, [data.matieres]);
  const meilleureMatiere = moyennes.length ? moyennes.reduce((a, b) => (b.moy > a.moy ? b : a)) : null;

  const pistes = useMemo(() => PISTES.map(piste => {
    let score = 0; const reasons: string[] = [];
    if (data.serie) {
      if (piste.series.includes(data.serie)) { score += 35; reasons.push(`Adaptée à la série ${data.serie}.`); }
    } else { score += 10; }
    if (data.matiereForte && piste.matieres.some(k => stripAccents(data.matiereForte).includes(k) || k.includes(stripAccents(data.matiereForte).split(' ')[0]))) {
      score += 30; reasons.push(`Ta matière forte (${data.matiereForte}) y est utile.`);
    }
    for (const { m, moy } of moyennes) {
      if (moy >= 12 && piste.matieres.some(k => stripAccents(m.matiere).includes(k))) {
        score += 8; reasons.push(`Tu es bon(ne) en ${m.matiere} (${fmt(moy)}/20).`);
        break;
      }
    }
    if (reasons.length === 0) reasons.push('Explore cette piste pour élargir tes choix.');
    return { piste, score: Math.min(100, score), reasons };
  }).sort((a, b) => b.score - a.score), [data.serie, data.matiereForte, moyennes]);

  const jalons = JALONS.filter(j => j.classes.includes('Toutes') || (data.classe && j.classes.includes(data.classe)));
  const jalonsFaitsCount = jalons.filter(j => data.jalonsFaits.includes(j.id)).length;

  function addMatiere(e: React.FormEvent) {
    e.preventDefault();
    const nom = newMatiere.trim();
    if (!nom) return;
    patch({ matieres: [...data.matieres, { id: uid('mat'), matiere: nom, coefficient: Math.max(1, Math.min(10, newCoef || 1)), valeurs: [] }] });
    setNewMatiere(''); setNewCoef(1);
  }
  function addNote(id: string) {
    const v = Number((noteInputs[id] || '').replace(',', '.'));
    if (Number.isNaN(v) || v < 0 || v > 20) return;
    patch({ matieres: data.matieres.map(m => m.id === id ? { ...m, valeurs: [...m.valeurs, Math.round(v * 100) / 100] } : m) });
    setNoteInputs(prev => ({ ...prev, [id]: '' }));
  }
  function toggleJalon(id: string) {
    patch({ jalonsFaits: data.jalonsFaits.includes(id) ? data.jalonsFaits.filter(x => x !== id) : [...data.jalonsFaits, id] });
  }

  const tabBtn = (key: typeof tab, label: string, icon: string) => (
    <button type="button" onClick={() => setTab(key)} className={`nb-btn ${tab === key ? 'primary' : ''}`} style={{ flex: '1 1 130px', justifyContent: 'center', padding: '10px 12px' }} aria-pressed={tab === key}>
      <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">{icon}</span>{label}
    </button>
  );

  return (
    <div className="page-grid">
      <div className="section-head">
        <div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
            <span className="nb-tag" style={{ background: '#FFD600' }}>Lycéens — Côte d’Ivoire</span>
            <span className="nb-tag" style={{ background: '#CFF7EC' }}>Orientation + Notes + Parcours</span>
          </div>
          <h2 className="section-title">Espace Lycéen</h2>
          <p className="section-sub">Trouve ta voie après le lycée, suis tes notes et avance étape par étape — sans te noyer.</p>
        </div>
      </div>

      <section className="nb-card" style={{ padding: 20 }}>
        <h3 style={{ margin: '0 0 12px', fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 18, fontWeight: 700 }}>Qui es-tu au lycée ?</h3>
        <div className="filter-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div>
            <label className="nb-label">Classe</label>
            <select className="nb-input" value={data.classe} onChange={e => patch({ classe: e.target.value })}>
              <option value="">Choisir…</option>
              {CLASSES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="nb-label">Série</label>
            <select className="nb-input" value={data.serie} onChange={e => patch({ serie: e.target.value })}>
              <option value="">Je ne sais pas encore</option>
              {SERIES.map(s => <option key={s} value={s}>Série {s}</option>)}
            </select>
          </div>
          <div>
            <label className="nb-label">Ville / commune</label>
            <input className="nb-input" value={data.ville} onChange={e => patch({ ville: e.target.value })} placeholder="Ex. Abidjan (Yopougon), Bouaké…" />
          </div>
          <div>
            <label className="nb-label">Matière forte</label>
            <select className="nb-input" value={data.matiereForte} onChange={e => patch({ matiereForte: e.target.value })}>
              <option value="">Choisir…</option>
              {MATIERES.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
          {[data.classe, data.serie ? `Série ${data.serie}` : '', data.ville, data.matiereForte].filter(Boolean).map(s => (
            <span key={s} className="nb-chip" style={{ background: '#FAF9F5' }}>{s}</span>
          ))}
          {(!data.classe && !data.serie) && <span style={{ fontSize: 13, color: '#434657' }}>Choisis ta classe et ta série : tes pistes d’orientation se classent automatiquement.</span>}
        </div>
      </section>

      {/* Onglets parallèles */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }} role="tablist" aria-label="Sections de l’espace lycéen">
        {tabBtn('orientation', 'Orientation', 'explore')}
        {tabBtn('notes', 'Mes notes', 'grade')}
        {tabBtn('parcours', 'Mon parcours', 'flag')}
      </div>

      {tab === 'orientation' && (
        <section className="nb-card" style={{ padding: 20 }}>
          <h3 style={{ margin: '0 0 4px', fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 18, fontWeight: 700 }}>Filières pour toi, en Côte d’Ivoire</h3>
          <p style={{ margin: '0 0 14px', color: '#434657', fontSize: 14 }}>Classées selon ta série{data.matiereForte ? ', ta matière forte' : ''} et tes bonnes notes. Ce sont des pistes à explorer, pas des promesses d’admission.</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {pistes.map(({ piste, score, reasons }) => (
              <article key={piste.id} className="nb-card-sm" style={{ padding: 14, boxShadow: 'none', background: '#fff' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
                  <strong style={{ fontSize: 15 }}>{piste.titre}</strong>
                  <span className="nb-tag" style={{ background: score >= 60 ? '#2ED4B5' : score >= 35 ? '#FFD600' : '#fff', whiteSpace: 'nowrap' }}>{score}%</span>
                </div>
                <div className="progress-track" style={{ marginTop: 8, height: 10 }}><div className="progress-fill" style={{ width: `${score}%` }} /></div>
                <p style={{ margin: '8px 0 0', fontSize: 13, color: '#333', lineHeight: '19px' }}>{piste.pourQuoi}</p>
                <p style={{ margin: '4px 0 0', fontSize: 12, color: '#434657', lineHeight: '18px' }}><strong>Exemples :</strong> {piste.exemples}</p>
                <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 12, color: '#434657', lineHeight: '17px' }}>
                  {reasons.slice(0, 2).map((r, i) => <li key={i}>{r}</li>)}
                </ul>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10, alignItems: 'center' }}>
                  <NavLink to="/orientation" className="nb-btn" style={{ padding: '8px 12px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>map</span>Écoles sur la carte</NavLink>
                  {onAddGoal && <button type="button" className="nb-btn yellow" style={{ padding: '8px 12px' }} onClick={() => onAddGoal({ id: uid('goal'), title: `Découvrir : ${piste.titre}`, category: 'orientation', status: 'todo', due: '' })}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>Objectif</button>}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {tab === 'notes' && (
        <section className="nb-card" style={{ padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'flex-start' }}>
            <div>
              <h3 style={{ margin: '0 0 4px', fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 18, fontWeight: 700 }}>Suivi scolaire</h3>
              <p style={{ margin: 0, color: '#434657', fontSize: 14 }}>Ajoute tes matières et tes notes (/20) : la moyenne de chaque matière et la moyenne générale se calculent toutes seules.</p>
            </div>
            <div className="nb-card-sm" style={{ padding: '10px 16px', boxShadow: 'none', background: '#FFFBEB', textAlign: 'center' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#434657' }}>MOYENNE GÉNÉRALE</div>
              <div style={{ fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 26, fontWeight: 800 }}>{moyenneGenerale === null ? '—' : `${fmt(moyenneGenerale)}/20`}</div>
            </div>
          </div>

          <form onSubmit={addMatiere} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 16, alignItems: 'flex-end' }}>
            <div style={{ flex: '1 1 200px' }}>
              <label className="nb-label">Nouvelle matière</label>
              <input className="nb-input" value={newMatiere} onChange={e => setNewMatiere(e.target.value)} placeholder="Ex. Mathématiques" list="matieres-list" />
              <datalist id="matieres-list">{MATIERES.map(m => <option key={m} value={m} />)}</datalist>
            </div>
            <div style={{ width: 110 }}>
              <label className="nb-label">Coefficient</label>
              <input className="nb-input" type="number" min={1} max={10} value={newCoef} onChange={e => setNewCoef(Number(e.target.value))} />
            </div>
            <button type="submit" className="nb-btn primary" style={{ padding: '10px 14px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>Ajouter</button>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 16 }}>
            {data.matieres.map(m => {
              const moy = moyenne(m);
              return (
                <div key={m.id} className="nb-card-sm" style={{ padding: 14, boxShadow: 'none', background: '#FAF9F5' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                    <strong style={{ fontSize: 15 }}>{m.matiere} <span style={{ fontSize: 12, color: '#434657', fontWeight: 600 }}>coef. {m.coefficient}</span></strong>
                    <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <span className="nb-tag" style={{ background: moy !== null && moy >= 12 ? '#CFF7EC' : moy !== null && moy < 10 ? '#FFE1E1' : '#fff' }}>{moy === null ? 'pas de note' : `${fmt(moy)}/20`}</span>
                      <button type="button" className="nb-btn ghost" style={{ padding: '4px 6px', color: '#BA1A1A' }} aria-label={`Supprimer ${m.matiere}`} onClick={() => patch({ matieres: data.matieres.filter(x => x.id !== m.id) })}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>delete</span></button>
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10, alignItems: 'center' }}>
                    {m.valeurs.map((v, i) => (
                      <span key={i} className="nb-chip" style={{ background: '#fff' }}>
                        {fmt(v)}
                        <button type="button" aria-label={`Retirer la note ${fmt(v)}`} style={{ border: 0, background: 'none', cursor: 'pointer', fontWeight: 800, padding: 0 }} onClick={() => patch({ matieres: data.matieres.map(x => x.id === m.id ? { ...x, valeurs: x.valeurs.filter((_, j) => j !== i) } : x) })}>×</button>
                      </span>
                    ))}
                    <input className="nb-input" style={{ width: 86, padding: '7px 10px' }} type="number" min={0} max={20} step="0.25" inputMode="decimal" placeholder="/20" value={noteInputs[m.id] || ''} onChange={e => setNoteInputs(prev => ({ ...prev, [m.id]: e.target.value }))} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addNote(m.id); } }} aria-label={`Ajouter une note en ${m.matiere}`} />
                    <button type="button" className="nb-btn" style={{ padding: '7px 12px' }} onClick={() => addNote(m.id)}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>Note</button>
                  </div>
                </div>
              );
            })}
            {data.matieres.length === 0 && (
              <div className="nb-card-sm" style={{ padding: 16, boxShadow: 'none', background: '#fff' }}>
                <strong style={{ fontSize: 14 }}>Commence par une matière</strong>
                <p style={{ margin: '4px 0 0', fontSize: 13, color: '#434657', lineHeight: '19px' }}>Ex. « Mathématiques », coefficient de ton bulletin, puis ajoute tes notes au fur et à mesure. Aucune note n’est pré-remplie : ce sont les tiennes.</p>
              </div>
            )}
          </div>

          {meilleureMatiere && (
            <p style={{ fontSize: 13, color: '#116B54', fontWeight: 700, margin: '12px 0 0' }}>
              Ta meilleure matière pour l’instant : {meilleureMatiere.m.matiere} ({fmt(meilleureMatiere.moy)}/20). C’est un vrai atout pour ton orientation.
            </p>
          )}
          <p style={{ fontSize: 12, color: '#434657', margin: '10px 0 0' }}>Notes conservées sur cet appareil. La moyenne générale est pondérée par les coefficients que tu saisis.</p>
        </section>
      )}

      {tab === 'parcours' && (
        <section className="nb-card" style={{ padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'baseline' }}>
            <h3 style={{ margin: 0, fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 18, fontWeight: 700 }}>Ton parcours, étape par étape</h3>
            <span className="nb-tag" style={{ background: '#FFD600' }}>{jalonsFaitsCount}/{jalons.length} fait{jalonsFaitsCount > 1 ? 's' : ''}</span>
          </div>
          <div className="progress-track" style={{ marginTop: 12 }}><div className="progress-fill" style={{ width: `${jalons.length ? (jalonsFaitsCount / jalons.length) * 100 : 0}%` }} /></div>
          <p style={{ margin: '8px 0 0', fontSize: 13, color: '#434657' }}>{data.classe ? `Étapes adaptées à la ${data.classe.toLowerCase()}${data.serie ? ` (série ${data.serie})` : ''}.` : 'Choisis ta classe en haut pour des étapes adaptées.'}</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14 }}>
            {jalons.map(j => {
              const done = data.jalonsFaits.includes(j.id);
              return (
                <button key={j.id} type="button" onClick={() => toggleJalon(j.id)} aria-pressed={done} className="nb-card-sm" style={{ padding: '12px 14px', boxShadow: 'none', background: done ? '#F2FFF8' : '#fff', display: 'flex', gap: 10, alignItems: 'center', textAlign: 'left', cursor: 'pointer', width: '100%' }}>
                  <span className="material-symbols-outlined" style={{ color: done ? '#116B54' : '#434657' }}>{done ? 'check_circle' : 'radio_button_unchecked'}</span>
                  <span style={{ flex: 1, fontSize: 14, textDecoration: done ? 'line-through' : 'none' }}>{j.label}</span>
                  {!j.classes.includes('Toutes') && <span className="nb-tag" style={{ background: '#F2F0E8' }}>{j.classes[0]}</span>}
                </button>
              );
            })}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 16 }}>
            <NavLink to="/orientation" className="nb-btn" style={{ padding: '9px 12px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>explore</span>Orientation & écoles</NavLink>
            <NavLink to="/agent" className="nb-btn primary" style={{ padding: '9px 12px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>smart_toy</span>Demander conseil à l’agent</NavLink>
            <NavLink to="/suivi" className="nb-btn yellow" style={{ padding: '9px 12px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>track_changes</span>Mes objectifs</NavLink>
          </div>
        </section>
      )}
    </div>
  );
}
