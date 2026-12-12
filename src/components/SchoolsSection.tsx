import { useMemo, useState } from 'react';
import type { Profile } from '../lib/types';
import NbSelect from './NbSelect';
import MapView, { type MapMarker } from './MapView';
import { CI_UNIVERSITIES, googleMapsUrl } from '../lib/ci';
import { fetchNearbyPlaces, geocodeCity, placePopup, type GeoPoint, type Place } from '../lib/geo';
import { loadLycee, moyenneSujet } from '../lib/lycee';

type Mode = 'sup' | 'lycee';

const VILLE_COORDS: Record<string, [number, number]> = {
  'Abidjan (Cocody)': [-4.01, 5.36],
  'Abidjan (Abobo-Adjamé)': [-4.03, 5.43],
  'Abidjan': [-4.01, 5.36],
  'Bouaké': [-5.03, 7.72],
  'Daloa': [-6.45, 6.88],
  'Korhogo': [-5.63, 9.46],
  'Man': [-7.55, 7.4],
  'San-Pédro': [-6.64, 4.75],
  'Bondoukou': [-2.8, 8.04],
  'Yamoussoukro': [-5.29, 6.83],
  'En ligne': [-4.01, 5.36],
};

function stripAccents(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/**
 * Recherche d'établissements (Côte d'Ivoire), en deux modes indépendants :
 * - 'sup'   : universités & grandes écoles, filtrées/classées selon le profil
 * - 'lycee' : lycées réels autour d'une ville (OpenStreetMap), après la 3e
 * Utilisable en page dédiée (fixedMode, avec sa propre carte) ou embarquée.
 */
export default function SchoolsSection({ profile, onLocate, fixedMode, withMap }: {
  profile: Profile;
  onLocate?: (p: GeoPoint) => void;
  fixedMode?: Mode;
  withMap?: boolean;
}) {
  const lycee = (() => { try { return loadLycee(); } catch { return undefined; } })();
  const [mode, setMode] = useState<Mode>(fixedMode || 'sup');
  const [filterType, setFilterType] = useState('');
  const [filterCity, setFilterCity] = useState('');
  const [filterSerie, setFilterSerie] = useState(() => {
    if (lycee?.serie) return lycee.serie;
    const m = (profile.diploma || '').match(/\b([A-H])\b/);
    return m ? m[1] : '';
  });
  const [lyceeCity, setLyceeCity] = useState(lycee?.ville || profile.city || 'Abidjan');
  const [lyceeRadius, setLyceeRadius] = useState('10');
  const [lyceeResults, setLyceeResults] = useState<Place[]>([]);
  const [lyceeLoading, setLyceeLoading] = useState(false);
  const [lyceeError, setLyceeError] = useState('');
  const [mapCenter, setMapCenter] = useState<[number, number]>([-4.008336, 5.359951]);
  const [selectedUni, setSelectedUni] = useState<string | null>(null);

  const villes = useMemo(() => [...new Set(CI_UNIVERSITIES.map(u => u.ville))], []);

  const ranked = useMemo(() => {
    const matiereForte = stripAccents(lycee?.matiereForte || profile.specialties || '');
    const villeSouhaitee = stripAccents(lycee?.ville || profile.city || '');
    const bonnesMatieres = (lycee?.matieres || [])
      .map(m => ({ nom: m.matiere, moy: moyenneSujet(m) }))
      .filter(x => x.moy !== null && (x.moy as number) >= 12)
      .map(x => stripAccents(x.nom));
    return CI_UNIVERSITIES
      .filter(u => !filterType || u.type === filterType)
      .filter(u => !filterCity || u.ville === filterCity)
      .map(u => {
        let score = 15;
        const raisons: string[] = [];
        if (filterSerie && u.series.includes(filterSerie)) { score += 30; raisons.push(`Compatible avec la série ${filterSerie}.`); }
        else if (filterSerie) { score += 5; }
        if (matiereForte && u.matieres.some(k => matiereForte.includes(stripAccents(k)) || stripAccents(k).includes(matiereForte.split(' ')[0]))) {
          score += 25; raisons.push(`Ta matière forte (${lycee?.matiereForte || profile.specialties}) y est utile.`);
        }
        const bonne = bonnesMatieres.find(b => u.matieres.some(k => b.includes(stripAccents(k))));
        if (bonne) { score += 15; raisons.push(`Tes bonnes notes correspondent à ses domaines.`); }
        if (villeSouhaitee && stripAccents(u.ville).includes(villeSouhaitee.split(' ')[0])) { score += 15; raisons.push(`Près de chez toi (${u.ville}).`); }
        if (raisons.length === 0) raisons.push('À explorer selon tes goûts et tes résultats.');
        return { u, score: Math.min(100, score), raisons };
      })
      .sort((a, b) => b.score - a.score);
  }, [filterType, filterCity, filterSerie, lycee, profile]);

  const markers: MapMarker[] = useMemo(() => {
    if (mode === 'lycee') {
      return lyceeResults.map(p => ({ id: p.id, lng: p.lng, lat: p.lat, color: '#2ED4B5', shape: 'square', popup: placePopup(p) }));
    }
    return ranked
      .filter(r => VILLE_COORDS[r.u.ville])
      .map(r => {
        const c = VILLE_COORDS[r.u.ville];
        return { id: r.u.sigle, lng: c[0], lat: c[1], color: selectedUni === r.u.sigle ? '#FF5A5F' : '#0047FF', shape: 'square', popup: `<strong>${r.u.name} (${r.u.sigle})</strong><br/>${r.u.ville}<br/>${r.u.type}` };
      });
  }, [mode, ranked, lyceeResults, selectedUni]);

  async function locateUniversity(u: (typeof CI_UNIVERSITIES)[number]) {
    const coords = VILLE_COORDS[u.ville];
    if (onLocate) {
      const g = await geocodeCity(`${u.ville.replace(/\s*\(.*\)/, '').trim()}, Côte d’Ivoire`);
      if (g) onLocate({ ...g, label: g.label || `${u.name} — ${u.ville}` });
      return;
    }
    if (coords) {
      setMapCenter(coords);
      setSelectedUni(u.sigle);
      requestAnimationFrame(() => document.getElementById('schools-map')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  }

  async function searchLycees() {
    setLyceeLoading(true); setLyceeError(''); setLyceeResults([]);
    try {
      const g = await geocodeCity(`${lyceeCity.trim()}, Côte d’Ivoire`);
      if (!g) { setLyceeError('Ville introuvable. Essaie une ville ivoirienne (Abidjan, Bouaké, Daloa…).'); return; }
      setMapCenter([g.lng, g.lat]);
      const res = await fetchNearbyPlaces(g, Number(lyceeRadius) * 1000, ['ecole']);
      setLyceeResults(res);
      if (!res.length) setLyceeError('Aucun lycée/école trouvé dans ce rayon sur OpenStreetMap. Élargis le rayon (15 km) ou change de ville.');
    } catch {
      setLyceeError('Impossible de charger les lycées (OpenStreetMap). Vérifie ta connexion et réessaie.');
    } finally { setLyceeLoading(false); }
  }

  const mapBlock = withMap ? (
    <div id="schools-map" style={{ scrollMarginTop: 90 }}>
      <MapView center={mapCenter} zoom={mode === 'lycee' ? 12 : 6.5} markers={markers} selectedId={mode === 'sup' ? selectedUni : undefined} height={360} />
      <p style={{ fontSize: 12, color: '#434657', margin: '8px 0 0' }}>
        {mode === 'sup' ? 'Carte des établissements filtrés — clique sur « Voir sur la carte » d’une fiche pour centrer.' : 'Carte des lycées trouvés — clique sur un résultat dans la liste pour le retrouver ici.'}
      </p>
    </div>
  ) : null;

  return (
    <section className="nb-card" style={{ padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div>
          <h3 style={{ margin: '0 0 4px', fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 20, fontWeight: 700 }}>Universités & Lycées — Côte d’Ivoire</h3>
          <p style={{ margin: 0, color: '#434657', fontSize: 14, maxWidth: 640 }}>
            Après le BAC : universités et grandes écoles classées selon ta série, ta ville, ta matière forte et tes notes. Après la 3ᵉ : trouve de vrais lycées autour de chez toi sur la carte.
          </p>
        </div>
        {!fixedMode && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }} role="tablist" aria-label="Type d'établissement recherché">
            <button type="button" className={`nb-btn ${mode === 'sup' ? 'primary' : ''}`} style={{ padding: '9px 12px' }} onClick={() => setMode('sup')} aria-pressed={mode === 'sup'}>
              <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">account_balance</span>Après le BAC
            </button>
            <button type="button" className={`nb-btn ${mode === 'lycee' ? 'primary' : ''}`} style={{ padding: '9px 12px' }} onClick={() => setMode('lycee')} aria-pressed={mode === 'lycee'}>
              <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">school</span>Après la 3ᵉ
            </button>
          </div>
        )}
      </div>

      {mode === 'sup' ? (
        <>
          <div className="filter-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginTop: 16 }}>
            <div>
              <label className="nb-label">Type d’établissement</label>
              <NbSelect value={filterType} onChange={setFilterType} ariaLabel="Type d'établissement"
                options={[{ value: '', label: 'Tous' }, { value: 'Université publique', label: 'Université publique' }, { value: 'Grande école', label: 'Grande école' }]} />
            </div>
            <div>
              <label className="nb-label">Ville</label>
              <NbSelect value={filterCity} onChange={setFilterCity} ariaLabel="Ville" placeholder="Toutes les villes"
                options={[{ value: '', label: 'Toutes les villes' }, ...villes.map(v => ({ value: v, label: v }))]} />
            </div>
            <div>
              <label className="nb-label">Ta série du BAC</label>
              <NbSelect value={filterSerie} onChange={setFilterSerie} ariaLabel="Série du BAC" placeholder="Toutes les séries"
                options={[{ value: '', label: 'Toutes les séries' }, ...['A1', 'A2', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map(s => ({ value: s, label: `Série ${s}` }))]} />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'flex-start', marginTop: 16 }}>
            <div style={{ flex: '2 1 380px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10, maxHeight: withMap ? 720 : 520, overflow: 'auto', paddingRight: 4 }}>
              {ranked.map(({ u, score, raisons }) => (
                <article key={u.sigle} className="nb-card-sm" style={{ padding: 14, boxShadow: 'none', background: selectedUni === u.sigle ? '#FFFBE6' : '#fff' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
                    <div style={{ minWidth: 0 }}>
                      <strong style={{ fontSize: 15 }}>{u.name} <span style={{ color: '#0047FF' }}>({u.sigle})</span></strong>
                      <div style={{ fontSize: 12, color: '#434657', marginTop: 2 }}>{u.ville} · {u.type}</div>
                    </div>
                    <span className="nb-tag" style={{ background: score >= 60 ? '#2ED4B5' : score >= 40 ? '#FFD600' : '#fff', whiteSpace: 'nowrap' }}>{score} %</span>
                  </div>
                  <div className="progress-track" style={{ marginTop: 8, height: 9 }}><div className="progress-fill" style={{ width: `${score}%` }} /></div>
                  <p style={{ margin: '8px 0 0', fontSize: 13, color: '#333', lineHeight: '19px' }}>{u.note}</p>
                  <p style={{ margin: '4px 0 0', fontSize: 12, color: '#434657' }}>Séries concernées : {u.series.join(', ')}</p>
                  <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 12, color: '#434657', lineHeight: '18px' }}>
                    {raisons.slice(0, 2).map((r, i) => <li key={i}>{r}</li>)}
                  </ul>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10, alignItems: 'center' }}>
                    <button type="button" className="nb-btn" style={{ padding: '8px 12px' }} onClick={() => locateUniversity(u)}>
                      <span className="material-symbols-outlined" style={{ fontSize: 18 }}>map</span>Voir sur la carte
                    </button>
                    <a className="nb-btn" style={{ padding: '8px 12px' }} href={u.site || `https://www.google.com/search?q=${encodeURIComponent(`${u.name} Côte d'Ivoire site officiel inscription`)}`} target="_blank" rel="noreferrer">
                      <span className="material-symbols-outlined" style={{ fontSize: 18 }}>open_in_new</span>Site officiel
                    </a>
                    <a className="nb-btn mint" style={{ padding: '8px 12px' }} href={googleMapsUrl(u.name, u.ville)} target="_blank" rel="noreferrer">
                      <span className="material-symbols-outlined" style={{ fontSize: 18 }}>directions</span>Itinéraire
                    </a>
                  </div>
                  <p style={{ fontSize: 11, color: '#434657', margin: '8px 0 0' }}>Admission : dossier et inscription auprès de l’établissement (conditions et dates sur son site officiel — jamais inventées ici).</p>
                </article>
              ))}
              {ranked.length === 0 && <p style={{ fontSize: 14, color: '#434657', margin: 0 }}>Aucun établissement pour ces filtres. Élargis la ville ou la série.</p>}
            </div>
            {withMap && (
              <div style={{ flex: '1 1 300px', minWidth: 0, position: 'sticky', top: 88 }}>{mapBlock}</div>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="nb-card-sm" style={{ padding: 14, marginTop: 16, boxShadow: 'none', background: '#FAF9F5' }}>
            <strong style={{ fontSize: 14 }}>Tu sors de 3ᵉ ? Voici tes choix après le collège :</strong>
            <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 13, lineHeight: '20px', color: '#333' }}>
              <li><strong>Seconde générale et technologique</strong> — vers le BAC (A, B, C, D…) si tu vises des études longues.</li>
              <li><strong>Seconde professionnelle / CAP</strong> — vers un métier précis, en alternance possible.</li>
              <li><strong>Seconde technologique/technique</strong> — vers les séries techniques et les BTS ensuite.</li>
            </ul>
            <p style={{ margin: '8px 0 0', fontSize: 12, color: '#434657' }}>Choisis selon tes notes et tes goûts, puis inscris-toi directement auprès du lycée. Demande aussi conseil à ton professeur principal.</p>
          </div>
          <div className="filter-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 14 }}>
            <div>
              <label className="nb-label">Ville / commune</label>
              <input className="nb-input" value={lyceeCity} onChange={e => setLyceeCity(e.target.value)} placeholder="Ex. Bouaké, Daloa, Cocody…" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); searchLycees(); } }} />
            </div>
            <div>
              <label className="nb-label">Rayon de recherche</label>
              <NbSelect value={lyceeRadius} onChange={setLyceeRadius} ariaLabel="Rayon de recherche"
                options={[{ value: '5', label: '5 km' }, { value: '10', label: '10 km' }, { value: '15', label: '15 km' }]} />
            </div>
          </div>
          <button type="button" className="nb-btn primary" style={{ marginTop: 12 }} onClick={searchLycees} disabled={lyceeLoading}>
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>search</span>{lyceeLoading ? 'Recherche des lycées…' : 'Rechercher des lycées autour de moi'}
          </button>
          {lyceeError && <p style={{ fontSize: 13, color: '#BA1A1A', fontWeight: 600, margin: '10px 0 0' }}>{lyceeError}</p>}
          {withMap && <div style={{ marginTop: 14 }}>{mapBlock}</div>}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14, maxHeight: 520, overflow: 'auto', paddingRight: 4 }}>
            {lyceeResults.map(p => (
              <article key={p.id} className="nb-card-sm" style={{ padding: 14, boxShadow: 'none', background: '#fff' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ fontSize: 15 }}>{p.name}</strong>
                    <div style={{ fontSize: 12, color: '#434657', marginTop: 2 }}>{p.category}{p.city ? ` · ${p.city}` : ''}{typeof p.distanceKm === 'number' ? ` · à ${p.distanceKm} km` : ''}</div>
                  </div>
                  <span className="nb-tag" style={{ background: '#CFF7EC', whiteSpace: 'nowrap' }}>Lycée / École</span>
                </div>
                {p.address && <div style={{ fontSize: 12, color: '#434657', marginTop: 6 }}>{p.address}</div>}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                  <a className="nb-btn mint" style={{ padding: '8px 12px' }} href={googleMapsUrl(p.name, p.city || lyceeCity)} target="_blank" rel="noreferrer">
                    <span className="material-symbols-outlined" style={{ fontSize: 18 }}>directions</span>Itinéraire
                  </a>
                  {p.website && <a className="nb-btn" style={{ padding: '8px 12px' }} href={p.website} target="_blank" rel="noreferrer"><span className="material-symbols-outlined" style={{ fontSize: 18 }}>open_in_new</span>Site de l’établissement</a>}
                </div>
              </article>
            ))}
          </div>
          <p style={{ fontSize: 12, color: '#434657', margin: '10px 0 0' }}>Lycées réels autour de toi via OpenStreetMap (couverture variable selon les communes). Pour l’orientation précise après la 3ᵉ, ton professeur principal et le conseiller d’orientation restent tes meilleurs relais.</p>
        </>
      )}
    </section>
  );
}
