import { CLASSES, SERIES, MATIERES, type LyceeData } from '../lib/lycee';

/** Bloc commun des pages lycéen : classe, série, ville, matières forte/faible. Léger, une grille. */
export default function LyceeWhoForm({ data, onPatch }: { data: LyceeData; onPatch: (p: Partial<LyceeData>) => void }) {
  return (
    <section className="nb-card" style={{ padding: 20 }}>
      <h3 style={{ margin: '0 0 12px', fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 18, fontWeight: 700 }}>Qui es-tu au lycée ?</h3>
      <div className="filter-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <div>
          <label className="nb-label">Classe</label>
          <select className="nb-input" value={data.classe} onChange={e => onPatch({ classe: e.target.value })}>
            <option value="">Choisir…</option>
            {CLASSES.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="nb-label">Série</label>
          <select className="nb-input" value={data.serie} onChange={e => onPatch({ serie: e.target.value })}>
            <option value="">Je ne sais pas encore</option>
            {SERIES.map(s => <option key={s} value={s}>Série {s}</option>)}
          </select>
        </div>
        <div>
          <label className="nb-label">Ville / commune</label>
          <input className="nb-input" value={data.ville} onChange={e => onPatch({ ville: e.target.value })} placeholder="Ex. Abidjan (Yopougon), Bouaké…" />
        </div>
        <div>
          <label className="nb-label">Matière forte</label>
          <select className="nb-input" value={data.matiereForte} onChange={e => onPatch({ matiereForte: e.target.value })}>
            <option value="">Choisir…</option>
            {MATIERES.map(m => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <div>
          <label className="nb-label">Matière à travailler</label>
          <select className="nb-input" value={data.matiereFaible} onChange={e => onPatch({ matiereFaible: e.target.value })}>
            <option value="">Choisir…</option>
            {MATIERES.map(m => <option key={m} value={m}>{m}</option>)}
          </select>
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
