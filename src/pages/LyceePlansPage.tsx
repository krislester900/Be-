import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import type { Goal, Profile } from '../lib/types';
import { uid } from '../lib/storage';
import { useLycee } from '../hooks/useLycee';
import { JALONS } from '../lib/lycee';
import NbSelect from '../components/NbSelect';

const PRIORITES = ['Choix 1', 'Choix 2', 'Choix 3', 'À confirmer'];

export default function LyceePlansPage({ profile, onProfileChange, onAddGoal }: {
  profile: Profile;
  onProfileChange: (p: Profile) => void;
  onAddGoal?: (g: Goal) => void;
}) {
  const { data, patch } = useLycee(profile, onProfileChange);
  const [voeuTitre, setVoeuTitre] = useState('');
  const [voeuPriorite, setVoeuPriorite] = useState('Choix 1');

  const jalons = JALONS.filter(j => j.classes.includes('Toutes') || (data.classe && j.classes.includes(data.classe)));
  const faits = jalons.filter(j => data.jalonsFaits.includes(j.id)).length;

  function addVoeu(e: React.FormEvent) {
    e.preventDefault();
    const titre = voeuTitre.trim();
    if (!titre) return;
    patch({ voeux: [...data.voeux, { id: uid('voeu'), titre, priorite: voeuPriorite }] });
    setVoeuTitre('');
  }
  function toggleJalon(id: string) {
    patch({ jalonsFaits: data.jalonsFaits.includes(id) ? data.jalonsFaits.filter(x => x !== id) : [...data.jalonsFaits, id] });
  }

  return (
    <div className="page-grid">
      <div>
        <NavLink to="/lycee" className="nb-btn ghost" style={{ padding: '6px 4px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">arrow_back</span>Espace Lycéen</NavLink>
        <h2 className="section-title" style={{ marginTop: 4 }}>Mon plan après le BAC</h2>
        <p className="section-sub">Tes vœux de formations et tes étapes, de la Seconde jusqu’aux inscriptions. Avance à ton rythme, coche au fur et à mesure.</p>
      </div>

      {/* Mes vœux */}
      <section className="nb-card" style={{ padding: 20 }}>
        <h3 style={{ margin: '0 0 4px', fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 18, fontWeight: 700 }}>Mes vœux après le BAC</h3>
        <p style={{ margin: '0 0 14px', color: '#434657', fontSize: 14 }}>Les formations qui te font rêver — dans l’ordre. Tu peux en ajouter à tout moment, et les changer aussi.</p>
        <form onSubmit={addVoeu} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={{ flex: '1 1 220px', minWidth: 0 }}>
            <label className="nb-label">Formation souhaitée</label>
            <input className="nb-input" value={voeuTitre} onChange={e => setVoeuTitre(e.target.value)} placeholder="Ex. Licence de Droit (UFHB), BTS informatique…" />
            <div className="mob-scroll-chips" style={{ marginTop: 8 }}>
              {['Licence de Droit — UFHB', 'Ingénierie — INP-HB', 'Statistique — ENSA', 'BTS informatique', 'Licence SVT / Agronomie', 'Licence Économie-Gestion'].map(s => (
                <button key={s} type="button" className="nb-chip" style={{ cursor: 'pointer', background: voeuTitre === s ? '#FFD600' : '#fff' }} onClick={() => setVoeuTitre(s)}>{s}</button>
              ))}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap', flex: '0 1 auto' }}>
            <div style={{ width: 150 }}>
              <label className="nb-label">Priorité</label>
              <NbSelect value={voeuPriorite} onChange={setVoeuPriorite} ariaLabel="Priorité du vœu" options={PRIORITES} />
            </div>
            <button type="submit" className="nb-btn primary" style={{ padding: '10px 14px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>Ajouter</button>
          </div>
        </form>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14 }}>
          {data.voeux.map((v, i) => (
            <div key={v.id} className="nb-card-sm" style={{ padding: '12px 14px', boxShadow: 'none', background: '#fff', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flex: '1 1 200px', minWidth: 0 }}>
                <span className="nb-tag" style={{ background: '#FFD600', flexShrink: 0 }}>{i + 1}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <strong style={{ fontSize: 14 }}>{v.titre}</strong>
                  <span style={{ display: 'block', fontSize: 12, color: '#434657' }}>{v.priorite}</span>
                </span>
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexShrink: 0 }}>
                {onAddGoal && (
                  <button type="button" className="nb-btn yellow" style={{ padding: '7px 10px' }} aria-label={`Ajouter « ${v.titre} » à mes objectifs`} onClick={() => onAddGoal({ id: uid('goal'), title: `Post-BAC : ${v.titre} (${v.priorite})`, category: 'orientation', status: 'todo', due: '' })}>
                    <span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>Objectif
                  </button>
                )}
                <button type="button" className="nb-btn ghost" style={{ padding: '6px', color: '#BA1A1A' }} aria-label={`Retirer le vœu ${v.titre}`} onClick={() => patch({ voeux: data.voeux.filter(x => x.id !== v.id) })}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>delete</span></button>
              </div>
            </div>
          ))}
          {data.voeux.length === 0 && (
            <div className="nb-card-sm" style={{ padding: 16, boxShadow: 'none', background: '#FAF9F5' }}>
              <strong style={{ fontSize: 14 }}>Pas encore de vœu ? C’est normal.</strong>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: '#434657', lineHeight: '19px' }}>Commence par la page « Qui es-tu ? » : tes penchants et tes notes te proposeront des filières à découvrir — tu pourras ensuite les ajouter ici.</p>
            </div>
          )}
        </div>
      </section>

      {/* Jalons */}
      <section className="nb-card" style={{ padding: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'baseline' }}>
          <h3 style={{ margin: 0, fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 18, fontWeight: 700 }}>Mes étapes</h3>
          <span className="nb-tag" style={{ background: '#FFD600' }}>{faits}/{jalons.length} fait{faits > 1 ? 's' : ''}</span>
        </div>
        <div className="progress-track" style={{ marginTop: 12 }}><div className="progress-fill" style={{ width: `${jalons.length ? (faits / jalons.length) * 100 : 0}%` }} /></div>
        <p style={{ margin: '8px 0 0', fontSize: 13, color: '#434657' }}>
          {data.classe ? `Étapes adaptées à la ${data.classe.toLowerCase()}${data.serie ? ` (série ${data.serie})` : ''}.` : 'Choisis ta classe dans l’Espace Lycéen pour des étapes adaptées.'}
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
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
          <NavLink to="/lycee/profil" className="nb-btn" style={{ padding: '9px 12px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>favorite</span>Découvrir mes filières</NavLink>
          <NavLink to="/orientation" className="nb-btn" style={{ padding: '9px 12px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>explore</span>Écoles sur la carte</NavLink>
          <NavLink to="/agent" className="nb-btn primary" style={{ padding: '9px 12px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>smart_toy</span>Conseil de l’agent</NavLink>
          <NavLink to="/suivi" className="nb-btn yellow" style={{ padding: '9px 12px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>track_changes</span>Mes objectifs</NavLink>
        </div>
        <p style={{ fontSize: 12, color: '#434657', margin: '10px 0 0' }}>Vœux et étapes conservés sur cet appareil. Les dates officielles d’inscription sont annoncées par les universités et grandes écoles.</p>
      </section>
    </div>
  );
}
