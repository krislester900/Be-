import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import type { Profile } from '../lib/types';
import { uid } from '../lib/storage';
import { useLycee } from '../hooks/useLycee';
import { MATIERES, moyenneSujet, fmtNote } from '../lib/lycee';
import type { LyceeData } from '../lib/lycee';

export default function LyceeNotesPage({ profile, onProfileChange, lycee, onLyceeChange }: { profile: Profile; onProfileChange: (p: Profile) => void; lycee?: LyceeData | null; onLyceeChange?: (l: LyceeData) => void }) {
  const { data, patch, stats } = useLycee(profile, onProfileChange, lycee, onLyceeChange);
  const [newMatiere, setNewMatiere] = useState('');
  const [newCoef, setNewCoef] = useState(1);
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});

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

  return (
    <div className="page-grid">
      <div>
        <NavLink to="/lycee" className="nb-btn ghost" style={{ padding: '6px 4px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">arrow_back</span>Espace Lycéen</NavLink>
        <h2 className="section-title" style={{ marginTop: 4 }}>Mes notes</h2>
        <p className="section-sub">Tes matières et tes notes (/20) : les moyennes se calculent toutes seules, pour suivre tes progrès en douceur.</p>
      </div>

      <section className="nb-card" style={{ padding: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {[data.classe, data.serie ? `Série ${data.serie}` : '', data.ville].filter(Boolean).map(s => <span key={s} className="nb-chip" style={{ background: '#FAF9F5' }}>{s}</span>)}
            {(!data.classe && !data.serie) && <span style={{ fontSize: 13, color: '#434657' }}>Astuce : renseigne ta classe/série dans l’Espace Lycéen.</span>}
          </div>
          <div className="nb-card-sm" style={{ padding: '10px 18px', boxShadow: 'none', background: '#FFFBEB', textAlign: 'center' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#434657' }}>MOYENNE GÉNÉRALE</div>
            <div style={{ fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 28, fontWeight: 800 }}>{stats.moyenneGenerale === null ? '—' : `${fmtNote(stats.moyenneGenerale)}/20`}</div>
          </div>
        </div>

        <form onSubmit={addMatiere} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18, alignItems: 'flex-end' }}>
          <div style={{ flex: '1 1 220px', minWidth: 0 }}>
            <label className="nb-label">Nouvelle matière</label>
            <input className="nb-input" value={newMatiere} onChange={e => setNewMatiere(e.target.value)} placeholder="Ex. Mathématiques" />
            <div className="mob-scroll-chips" style={{ marginTop: 8 }}>
              {MATIERES.slice(0, 6).map(m => (
                <button key={m} type="button" className="nb-chip" style={{ cursor: 'pointer', background: newMatiere === m ? '#FFD600' : '#fff' }} onClick={() => setNewMatiere(m)}>{m}</button>
              ))}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flex: '0 1 auto' }}>
            <div style={{ width: 96 }}>
              <label className="nb-label">Coef.</label>
              <input className="nb-input" type="number" min={1} max={10} value={newCoef} onChange={e => setNewCoef(Number(e.target.value))} />
            </div>
            <button type="submit" className="nb-btn primary" style={{ padding: '10px 14px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>Ajouter</button>
          </div>
        </form>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 16 }}>
          {data.matieres.map(m => {
            const moy = moyenneSujet(m);
            return (
              <div key={m.id} className="nb-card-sm" style={{ padding: 14, boxShadow: 'none', background: '#FAF9F5' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: 15, minWidth: 0 }}>{m.matiere} <span style={{ fontSize: 12, color: '#434657', fontWeight: 600 }}>coef. {m.coefficient}</span></strong>
                  <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <span className="nb-tag" style={{ background: moy !== null && moy >= 12 ? '#CFF7EC' : moy !== null && moy < 10 ? '#FFE1E1' : '#fff' }}>{moy === null ? 'pas de note' : `${fmtNote(moy)}/20`}</span>
                    <button type="button" className="nb-btn ghost" style={{ padding: '4px 6px', color: '#BA1A1A' }} aria-label={`Supprimer ${m.matiere}`} onClick={() => patch({ matieres: data.matieres.filter(x => x.id !== m.id) })}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>delete</span></button>
                  </span>
                </div>
                {m.valeurs.length > 0 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10, alignItems: 'center' }}>
                    {m.valeurs.map((v, i) => (
                      <span key={i} className="nb-chip" style={{ background: '#fff' }}>
                        {fmtNote(v)}
                        <button type="button" aria-label={`Retirer la note ${fmtNote(v)}`} style={{ border: 0, background: 'none', cursor: 'pointer', fontWeight: 800, padding: 0 }} onClick={() => patch({ matieres: data.matieres.map(x => x.id === m.id ? { ...x, valeurs: x.valeurs.filter((_, j) => j !== i) } : x) })}>×</button>
                      </span>
                    ))}
                  </div>
                )}
                <div style={{ display: 'flex', gap: 8, marginTop: 10, alignItems: 'center' }}>
                  <input className="nb-input" style={{ width: 96, padding: '7px 10px' }} type="number" min={0} max={20} step="0.25" inputMode="decimal" placeholder="Note /20" value={noteInputs[m.id] || ''} onChange={e => setNoteInputs(prev => ({ ...prev, [m.id]: e.target.value }))} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addNote(m.id); } }} aria-label={`Ajouter une note en ${m.matiere}`} />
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

        {stats.meilleure && (
          <p style={{ fontSize: 13, color: '#116B54', fontWeight: 700, margin: '12px 0 0' }}>
            Ta meilleure matière pour l’instant : {stats.meilleure.matiere} ({fmtNote(stats.meilleure.moy)}/20). C’est un vrai atout pour ton orientation.
          </p>
        )}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
          <NavLink to="/lycee/profil" className="nb-btn" style={{ padding: '9px 12px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>favorite</span>Voir mes filières adaptées</NavLink>
          <NavLink to="/lycee/plans" className="nb-btn yellow" style={{ padding: '9px 12px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>flag</span>Mon plan après le BAC</NavLink>
        </div>
        <p style={{ fontSize: 12, color: '#434657', margin: '10px 0 0' }}>Notes conservées sur cet appareil. La moyenne générale est pondérée par les coefficients que tu saisis.</p>
      </section>
    </div>
  );
}
