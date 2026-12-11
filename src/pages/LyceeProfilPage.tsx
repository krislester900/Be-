import { NavLink } from 'react-router-dom';
import type { Goal, Profile } from '../lib/types';
import { uid } from '../lib/storage';
import { useLycee } from '../hooks/useLycee';
import LyceeWhoForm from '../components/LyceeWhoForm';
import {
  INTERETS, VALEURS, STYLES, ENVIRONNEMENTS,
  scorePistes, buildPortrait, type LyceePsycho,
} from '../lib/lycee';
import type { LyceeData } from '../lib/lycee';

/**
 * « Qui es-tu ? » — orientation à partir des penchants, des valeurs et des
 * notes, racontée en phrases humaines (pas un score robotique).
 */
export default function LyceeProfilPage({ profile, onProfileChange, onAddGoal, lycee, onLyceeChange }: {
  profile: Profile;
  onProfileChange: (p: Profile) => void;
  onAddGoal?: (g: Goal) => void;
  lycee?: LyceeData | null;
  onLyceeChange?: (l: LyceeData) => void;
}) {
  const { data, patch, stats } = useLycee(profile, onProfileChange, lycee, onLyceeChange);
  const psycho = data.psycho;
  const portrait = buildPortrait(data, stats);
  const pistes = scorePistes(data, stats);
  const hasAnswers = psycho.interets.length > 0 || psycho.valeurs.length > 0 || psycho.style || psycho.environnement;

  function toggleMulti(key: 'interets' | 'valeurs', id: string) {
    const next = psycho[key].includes(id) ? psycho[key].filter(x => x !== id) : [...psycho[key], id];
    patch({ psycho: { ...psycho, [key]: next } as LyceePsycho });
  }
  function setSingle(key: 'style' | 'environnement', id: string) {
    patch({ psycho: { ...psycho, [key]: psycho[key] === id ? '' : id } as LyceePsycho });
  }

  const chip = (active: boolean) => ({
    padding: '9px 14px', cursor: 'pointer' as const,
    background: active ? '#111111' : '#fff', color: active ? '#fff' : '#111111',
    boxShadow: active ? '3px 3px 0 #7a7a7a' : undefined,
  });

  const portraitCard = (
      <section className="nb-card" style={{ padding: 20, background: '#FFFBE6' }}>
        <div className="nb-tag" style={{ background: '#FFD600', marginBottom: 10 }}>Ton portrait</div>
        <p style={{ margin: 0, fontSize: 15, lineHeight: '24px', color: '#222' }}>{portrait.resume}</p>
        <div className="filter-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginTop: 16 }}>
          <div className="nb-card-sm" style={{ padding: 14, boxShadow: 'none', background: '#fff' }}>
            <strong style={{ fontSize: 14 }}>Tes atouts</strong>
            {portrait.atouts.length ? (
              <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 13, lineHeight: '20px', color: '#333' }}>
                {portrait.atouts.map((a, i) => <li key={i}>{a}</li>)}
              </ul>
            ) : <p style={{ fontSize: 13, color: '#434657', margin: '8px 0 0' }}>Réponds aux questions ci-dessus et ajoute tes notes : tes atouts apparaîtront ici.</p>}
          </div>
          <div className="nb-card-sm" style={{ padding: 14, boxShadow: 'none', background: '#fff' }}>
            <strong style={{ fontSize: 14 }}>Points de douceur</strong>
            <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 13, lineHeight: '20px', color: '#333' }}>
              {(portrait.vigilance.length ? portrait.vigilance : ['Rien à signaler pour l’instant : continue ainsi, étape par étape.']).map((a, i) => <li key={i}>{a}</li>)}
            </ul>
          </div>
        </div>
        {!hasAnswers && <p style={{ fontSize: 13, color: '#434657', margin: '12px 0 0' }}>Astuce : plus tu réponds simplement, plus ton portrait et tes filières te ressembleront.</p>}
      </section>

  );

  return (
    <div className="page-grid">
      <div>
        <NavLink to="/lycee" className="nb-btn ghost" style={{ padding: '6px 4px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">arrow_back</span>Espace Lycéen</NavLink>
        <h2 className="section-title" style={{ marginTop: 4 }}>Qui es-tu ? Tes penchants</h2>
        <p className="section-sub">Parce qu’une filière, ce n’est pas qu’une moyenne : c’est aussi ce que tu aimes, ce qui te motive, et l’environnement où tu t’épanouis. Réponds simplement, on te raconte ce qu’on comprend de toi.</p>
      </div>

      <LyceeWhoForm data={data} onPatch={patch} />
      {hasAnswers && portraitCard}


      <section className="nb-card" style={{ padding: 20 }}>
        <h3 style={{ margin: '0 0 4px', fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 18, fontWeight: 700 }}>Ce que tu aimes faire</h3>
        <p style={{ margin: '0 0 12px', color: '#434657', fontSize: 14 }}>Choisis tout ce qui te ressemble — il n’y a pas de mauvaise réponse.</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {INTERETS.map(i => (
            <button key={i.id} type="button" className="nb-chip" style={chip(psycho.interets.includes(i.id))} aria-pressed={psycho.interets.includes(i.id)} onClick={() => toggleMulti('interets', i.id)}>{i.label}</button>
          ))}
        </div>

        <h3 style={{ margin: '22px 0 4px', fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 18, fontWeight: 700 }}>Ce qui compte pour toi</h3>
        <p style={{ margin: '0 0 12px', color: '#434657', fontSize: 14 }}>Tes valeurs comptent autant que tes notes pour choisir une voie qui te convient.</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {VALEURS.map(v => (
            <button key={v.id} type="button" className="nb-chip" style={chip(psycho.valeurs.includes(v.id))} aria-pressed={psycho.valeurs.includes(v.id)} onClick={() => toggleMulti('valeurs', v.id)}>{v.label}</button>
          ))}
        </div>

        <div className="filter-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 22 }}>
          <div>
            <h3 style={{ margin: '0 0 8px', fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 17, fontWeight: 700 }}>Tu travailles plutôt…</h3>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {STYLES.map(s => (
                <button key={s.id} type="button" className="nb-chip" style={chip(psycho.style === s.id)} aria-pressed={psycho.style === s.id} onClick={() => setSingle('style', s.id)}>{s.label}</button>
              ))}
            </div>
          </div>
          <div>
            <h3 style={{ margin: '0 0 8px', fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 17, fontWeight: 700 }}>Ton environnement idéal</h3>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {ENVIRONNEMENTS.map(e => (
                <button key={e.id} type="button" className="nb-chip" style={chip(psycho.environnement === e.id)} aria-pressed={psycho.environnement === e.id} onClick={() => setSingle('environnement', e.id)}>{e.label}</button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {!hasAnswers && portraitCard}

      {/* Filières conseillées, expliquées humainement */}
      <section className="nb-card" style={{ padding: 20 }}>
        <h3 style={{ margin: '0 0 4px', fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 18, fontWeight: 700 }}>Des filières qui te ressemblent</h3>
        <p style={{ margin: '0 0 14px', color: '#434657', fontSize: 14 }}>Nous avons croisé ta série, tes penchants, ta matière forte et tes notes. Voici ce qui ressort — à explorer, jamais imposé.</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {pistes.map(({ piste, niveau, raisons }) => (
            <article key={piste.id} className="nb-card-sm" style={{ padding: 14, boxShadow: 'none', background: '#fff' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <strong style={{ fontSize: 15, minWidth: 0, flex: '1 1 180px' }}>{piste.titre}</strong>
                <span className="nb-tag" style={{ background: niveau === 'Très adapté à toi' ? '#CFF7EC' : niveau === 'Dans ta zone' ? '#FFD600' : '#fff', whiteSpace: 'nowrap' }}>{niveau}</span>
              </div>
              <p style={{ margin: '6px 0 0', fontSize: 13, color: '#333', lineHeight: '19px' }}>{piste.pourQuoi}</p>
              <p style={{ margin: '4px 0 0', fontSize: 12, color: '#434657', lineHeight: '18px' }}><strong>Exemples :</strong> {piste.exemples}</p>
              <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 12, color: '#434657', lineHeight: '18px' }}>
                {raisons.slice(0, 3).map((r, i) => <li key={i}>{r}</li>)}
              </ul>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10, alignItems: 'center' }}>
                <NavLink to="/lycee/plans" className="nb-btn" style={{ padding: '8px 12px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>flag</span>Ajouter à mon plan</NavLink>
                <NavLink to="/orientation" className="nb-btn" style={{ padding: '8px 12px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>map</span>Écoles sur la carte</NavLink>
                {onAddGoal && <button type="button" className="nb-btn yellow" style={{ padding: '8px 12px' }} onClick={() => onAddGoal({ id: uid('goal'), title: `Découvrir : ${piste.titre}`, category: 'orientation', status: 'todo', due: '' })}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>Objectif</button>}
              </div>
            </article>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 16 }}>
          <NavLink to="/lycee/notes" className="nb-btn" style={{ padding: '9px 12px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>grade</span>Mettre à jour mes notes</NavLink>
          <NavLink to="/agent" className="nb-btn primary" style={{ padding: '9px 12px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>smart_toy</span>En parler à l’agent</NavLink>
        </div>
        <p style={{ fontSize: 12, color: '#434657', margin: '10px 0 0' }}>Tes réponses sont conservées sur cet appareil. Ton portrait évolue avec toi : reviens quand tu veux le mettre à jour.</p>
      </section>
    </div>
  );
}
