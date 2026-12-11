import { CLASSES, SERIES, MATIERES, type LyceeData } from '../lib/lycee';
import NbSelect from './NbSelect';

/** Bloc commun des pages lycéen : classe, série, ville, matières forte/faible. Léger, une grille. */
export default function LyceeWhoForm({ data, onPatch }: { data: LyceeData; onPatch: (p: Partial<LyceeData>) => void }) {
  return (
    <section className="nb-card" style={{ padding: 20 }}>
      <h3 style={{ margin: '0 0 12px', fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 18, fontWeight: 700 }}>Qui es-tu au lycée ?</h3>
      <div className="filter-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <div>
          <label className="nb-label">Classe</label>
          <NbSelect value={data.classe} onChange={v => onPatch({ classe: v })} placeholder="Choisir…" ariaLabel="Classe"
            options={[{ value: '', label: 'Choisir…' }, ...CLASSES]} />
        </div>
        <div>
          <label className="nb-label">Série</label>
          <NbSelect value={data.serie} onChange={v => onPatch({ serie: v })} placeholder="Je ne sais pas encore" ariaLabel="Série"
            options={[{ value: '', label: 'Je ne sais pas encore' }, ...SERIES.map(s => ({ value: s, label: `Série ${s}` }))]} />
        </div>
        <div>
          <label className="nb-label">Ville / commune</label>
          <input className="nb-input" value={data.ville} onChange={e => onPatch({ ville: e.target.value })} placeholder="Ex. Abidjan (Yopougon), Bouaké…" />
        </div>
        <div>
          <label className="nb-label">Matière forte</label>
          <NbSelect value={data.matiereForte} onChange={v => onPatch({ matiereForte: v })} placeholder="Choisir…" ariaLabel="Matière forte"
            options={[{ value: '', label: 'Choisir…' }, ...MATIERES]} />
        </div>
        <div>
          <label className="nb-label">Matière à travailler</label>
          <NbSelect value={data.matiereFaible} onChange={v => onPatch({ matiereFaible: v })} placeholder="Choisir…" ariaLabel="Matière à travailler"
            options={[{ value: '', label: 'Choisir…' }, ...MATIERES]} />
          <div className="helper">Sans honte : c’est juste pour t’aider à progresser.</div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
        {[data.classe, data.serie ? `Série ${data.serie}` : '', data.ville, data.matiereForte ? `Fort(e) en ${data.matiereForte}` : ''].filter(Boolean).map(s => (
          <span key={s} className="nb-chip" style={{ background: '#FAF9F5' }}>{s}</span>
        ))}
        {(!data.classe && !data.serie) && <span style={{ fontSize: 13, color: '#434657' }}>Choisis ta classe et ta série : tes pages s’adaptent automatiquement.</span>}
      </div>
    </section>
  );
}
