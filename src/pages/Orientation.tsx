import { useEffect, useMemo, useState } from 'react';
import { NavLink } from 'react-router-dom';
import MapView, { type MapMarker } from '../components/MapView';
import Section from '../components/Section';
import type { Profile } from '../lib/types';
import { fetchNearbyPlaces, geocodeCity, reverseGeocode, placePopup, mapsSearchUrl, type Place, type GeoPoint } from '../lib/geo';

type Track = { id: string; title: string; forWho: string; jobs: string[]; why: string; tags: string[]; };
const TRACKS: Track[] = [
  { id:'t1', title:'BUT Informatique / Développement', forWho:'Tu aimes coder, résoudre des problèmes, créer des applis/sites.', jobs:['Développeur web', 'Développeur d’applications', 'Intégrateur web'], why:'Très concret, alternance possible, débouchés forts.', tags:['informatique','code','logique','création'] },
  { id:'t2', title:'Licence Info / Sciences', forWho:'Tu aimes comprendre en profondeur et tu veux garder des portes ouvertes.', jobs:['Développeur', 'Data/IA (avec suite)', 'Poursuite master'], why:'Solide base théorique, poursuit vers master ou école.', tags:['informatique','maths','sciences','réflexion'] },
  { id:'t3', title:'Design / Produit numérique', forWho:'Tu aimes le visuel, l’UX, créer des interfaces utiles.', jobs:['Designer UI/UX', 'Intégrateur', 'Product designer'], why:'Allie créativité et numérique, très complémentaire au dev.', tags:['design','création','web','visuel'] },
  { id:'t4', title:'Commerce / Gestion / Marketing', forWho:'Tu aimes le contact, organiser, convaincre, entreprendre.', jobs:['Chargé marketing', 'Chef de projet', 'Entrepreneur'], why:'Utile pour piloter des projets ou créer ton activité.', tags:['communication','business','organisation'] },
  { id:'t5', title:'BUT Métiers du multimédia (MMI)', forWho:'Tu aimes le web, la com, la créa et la technique à la fois.', jobs:['Intégrateur web', 'Chargé de com digitale', 'UX designer'], why:'Profil polyvalent web, bon débouché.', tags:['web','design','communication','création'] },
  { id:'t6', title:'Santé / Social', forWho:'Tu aimes aider, écouter, prendre soin des autres.', jobs:['Infirmier', 'Assistant social', 'Éducateur'], why:'Métiers utiles, humains, avec de vrais besoins.', tags:['santé','social','aide','humain'] },
];

function recommendTracks(profile: Profile): { track: Track; score: number; reason: string }[] {
  const text = `${profile.interests} ${profile.qualities} ${profile.specialties} ${profile.targetRole} ${profile.skills.join(' ')}`.toLowerCase();
  return TRACKS.map(t => {
    let score = 0;
    const hits: string[] = [];
    t.tags.forEach(tag => { if (text.includes(tag)) { score += 20; hits.push(tag); } });
    if (/dev|code|web|react|javascript|informatique/.test(text) && t.tags.includes('informatique')) score += 10;
    if (/bac|math|nsi/.test(text) && t.tags.includes('informatique')) score += 5;
    const reason = hits.length ? `Correspond à : ${hits.join(', ')}.` : 'Piste à explorer selon tes goûts.';
    return { track: t, score: Math.min(100, score), reason };
  }).sort((a,b)=>b.score-a.score);
}

const DEFAULT_CENTER: GeoPoint = { lat: 48.8566, lng: 2.3522, label: 'Paris' };

export default function Orientation({ profile }: { profile: Profile }) {
  const [form, setForm] = useState({
    diploma: profile.diploma,
    specialties: profile.specialties,
    grades: profile.grades,
    qualities: profile.qualities,
    interests: profile.interests,
    city: profile.city || '',
    goal: profile.targetRole || '',
  });
  const [show, setShow] = useState(true);

  const [center, setCenter] = useState<GeoPoint>(DEFAULT_CENTER);
  const [centerLabel, setCenterLabel] = useState('');
  const [radiusKm, setRadiusKm] = useState(8);
  const [showSchools, setShowSchools] = useState(true);
  const [showUnis, setShowUnis] = useState(true);
  const [places, setPlaces] = useState<Place[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function init() {
      const city = (profile.city || '').trim();
      if (city) {
        const g = await geocodeCity(city);
        if (!cancelled && g) { setCenter(g); setCenterLabel(g.label || city); }
      }
    }
    init();
    return () => { cancelled = true; };
  }, []);

  async function locateMe() {
    if (!navigator.geolocation) { setError("La géolocalisation n'est pas disponible sur cet appareil."); return; }
    setError('');
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      setCenter(p);
      const name = await reverseGeocode(p.lat, p.lng);
      setCenterLabel(name ? `Ma position (${name})` : 'Ma position');
      if (name && !form.city) setForm(f => ({ ...f, city: name }));
    }, () => setError("Impossible d'obtenir ta position. Saisis ta ville."), { enableHighAccuracy: true, timeout: 10000 });
  }

  async function searchCity() {
    const q = form.city.trim();
    if (!q) return;
    setLoading(true); setError('');
    try {
      const g = await geocodeCity(q);
      if (!g) setError("Ville introuvable. Essaie un nom plus précis.");
      else { setCenter(g); setCenterLabel(g.label || q); }
    } catch { setError("Erreur lors de la recherche de la ville."); }
    finally { setLoading(false); }
  }

  async function loadPlaces() {
    const kinds: Array<'ecole'|'universite'> = [];
    if (showSchools) kinds.push('ecole');
    if (showUnis) kinds.push('universite');
    if (kinds.length === 0) { setPlaces([]); return; }
    setLoading(true); setError('');
    try {
      const res = await fetchNearbyPlaces(center, radiusKm * 1000, kinds);
      setPlaces(res);
      setSelectedId(null);
      if (res.length === 0) setError("Aucun établissement trouvé ici. Essaie un rayon plus large ou un autre endroit.");
    } catch { setError("Impossible de charger les établissements (OpenStreetMap). Vérifie ta connexion."); }
    finally { setLoading(false); }
  }

  const recs = useMemo(() => recommendTracks({ ...profile, ...form, targetRole: form.goal } as Profile), [form, profile]);

  const markers: MapMarker[] = places.map(p => ({
    id: p.id, lng: p.lng, lat: p.lat,
    color: p.kind === 'universite' ? '#7C3AED' : '#2ED4B5',
    shape: 'square',
    popup: placePopup(p),
  }));
  const selected = places.find(p => p.id === selectedId) || null;

  const field = (k: keyof typeof form, label: string, ph: string) => (
    <div className="field">
      <label className="nb-label">{label}</label>
      <input className="nb-input" value={form[k]} placeholder={ph} onChange={e=>setForm(f=>({...f,[k]:e.target.value}))} />
    </div>
  );

  return (
    <div className="page-grid">
      <div className="section-head">
        <div>
          <h2 className="section-title">Orientation & écoles</h2>
          <p className="section-sub">Des pistes adaptées à <strong>toi</strong> (goûts, aptitudes, but) — pas seulement aux notes. Et des établissements réels autour de toi.</p>
        </div>
        <div className="head-actions">
          <NavLink to="/etablissements" className="nb-btn"><span className="material-symbols-outlined" style={{fontSize:18}}>account_balance</span>Universités & Lycées</NavLink>
          <NavLink to="/lycee" className="nb-btn"><span className="material-symbols-outlined" style={{fontSize:18}}>school</span>Espace Lycéen</NavLink>
          <button className="nb-btn yellow" onClick={()=>{ setShow(true); document.getElementById('pistes-recommandees')?.scrollIntoView({behavior:'smooth', block:'start'}); }}><span className="material-symbols-outlined" style={{fontSize:18}}>auto_awesome</span>Voir mes recommandations</button>
        </div>
      </div>

      <div className="two-col">
        <Section title="Ton profil d’orientation" icon="person" defaultOpen>
          <p style={{margin:'0 0 16px', color:'#434657', fontSize:14}}>Dis-nous qui tu es, on te propose des directions réalistes.</p>
          {field('diploma','Diplôme / niveau','Ex. Bac général')}
          <div className="field-row">
            {field('specialties','Spécialités / matières fortes','Ex. Maths, NSI')}
            {field('grades','Notes / repères (optionnel)','Ex. Maths 14, NSI 16')}
          </div>
          {field('qualities','Tes qualités & aptitudes','Ex. curieux, logique, créatif')}
          {field('interests','Ce que tu aimes faire','Ex. coder, dessiner, aider les autres')}
          <div className="field-row">
            {field('goal','Métier / domaine visé (si tu as une idée)','Ex. Développeur web')}
            {field('city','Ta ville / zone','Ex. Abidjan, Lyon...')}
          </div>
          <button className="nb-btn primary" onClick={()=>{ setShow(true); document.getElementById('pistes-recommandees')?.scrollIntoView({behavior:'smooth', block:'start'}); }}><span className="material-symbols-outlined" style={{fontSize:18}}>explore</span>Proposer des pistes</button>
        </Section>

        <section className="nb-card" id="pistes-recommandees" style={{padding:20, scrollMarginTop:90}}>
          <h3 style={{margin:'0 0 4px', fontFamily:'"Wix Madefor Display",sans-serif', fontSize:20, fontWeight:700}}>Pistes recommandées pour toi</h3>
          <p style={{margin:'0 0 16px', color:'#434657', fontSize:14}}>Basées sur tes goûts, tes aptitudes et le marché du travail.</p>
          <div style={{display:'flex', flexDirection:'column', gap:12}}>
            {show && recs.map(({track, score, reason}, idx) => (
              <div key={track.id} className="nb-card-sm" style={{padding:16, boxShadow: idx===0 ? '4px 4px 0 #111' : 'none', background: idx===0 ? '#FFFBE6' : '#fff'}}>
                <div style={{display:'flex', justifyContent:'space-between', gap:8, alignItems:'flex-start'}}>
                  <div>
                    {idx===0 && <div className="nb-tag" style={{background:'#B8F230', marginBottom:8}}>Le plus adapté</div>}
                    <div style={{fontWeight:800, fontSize:16, fontFamily:'"Wix Madefor Display",sans-serif'}}>{track.title}</div>
                    <div style={{fontSize:13, color:'#434657', marginTop:4}}>{track.forWho}</div>
                  </div>
                  <div className="nb-tag" style={{background: score>=40 ? '#CFF7EC' : '#F2F0E8'}}>{score}%</div>
                </div>
                <p style={{margin:'10px 0 6px', fontSize:13}}><strong>Pourquoi :</strong> {track.why} <span style={{color:'#434657'}}>{reason}</span></p>
                <div style={{fontSize:13}}><strong>Débouchés :</strong> {track.jobs.join(' · ')}</div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="nb-card" style={{padding:0, overflow:'hidden'}}>
        <div style={{padding:'16px 20px', borderBottom:'2px solid #111', background:'#fff', display:'flex', justifyContent:'space-between', gap:12, flexWrap:'wrap', alignItems:'center'}}>
          <div>
            <h3 style={{margin:0, fontFamily:'"Wix Madefor Display",sans-serif', fontSize:20, fontWeight:700}}>Écoles & universités autour de toi</h3>
            <p style={{margin:'4px 0 0', color:'#434657', fontSize:14}}>Établissements réels (OpenStreetMap) autour de ta ville ou de ta position.</p>
          </div>
          <div style={{display:'flex', gap:8, alignItems:'center'}}>
            <label style={{fontSize:12, fontWeight:700}}>Rayon {radiusKm} km</label>
            <input type="range" min={1} max={25} value={radiusKm} onChange={e=>setRadiusKm(Number(e.target.value))} />
          </div>
        </div>

        <MapView center={[center.lng, center.lat]} zoom={radiusKm <= 3 ? 13.5 : radiusKm <= 8 ? 12 : 11} markers={markers} selectedId={selectedId} onSelect={setSelectedId} radiusKm={radiusKm} height={360} />

        <div style={{padding:16, borderTop:'2px solid #111', background:'#FAF9F5'}}>
          <div style={{display:'flex', gap:8, flexWrap:'wrap', alignItems:'center', marginBottom:10}}>
            <input className="nb-input" style={{flex:'1 1 200px'}} value={form.city} onChange={e=>setForm(f=>({...f, city:e.target.value}))} placeholder="Ta ville (ex. Abidjan, Lyon...)" onKeyDown={e=>{ if(e.key==='Enter'){ e.preventDefault(); searchCity(); } }} />
            <div className="head-actions" style={{width:'auto', flex:'1 1 280px'}}>
              <button type="button" className="nb-btn" onClick={searchCity}>Centrer</button>
              <button type="button" className="nb-btn mint" onClick={locateMe}><span className="material-symbols-outlined" style={{fontSize:18}}>my_location</span>Autour de moi</button>
              <button type="button" className="nb-btn primary" onClick={loadPlaces} disabled={loading}><span className="material-symbols-outlined" style={{fontSize:18}}>search</span>{loading ? 'Chargement...' : 'Afficher'}</button>
            </div>
          </div>
          <div style={{display:'flex', gap:14, flexWrap:'wrap', marginBottom:10, fontSize:13}}>
            <label style={{display:'flex', gap:6, alignItems:'center', fontWeight:600}}><input type="checkbox" checked={showSchools} onChange={e=>setShowSchools(e.target.checked)} /> <span style={{width:10,height:10,borderRadius:2,background:'#2ED4B5',border:'2px solid #111',display:'inline-block'}}></span> Écoles / formation</label>
            <label style={{display:'flex', gap:6, alignItems:'center', fontWeight:600}}><input type="checkbox" checked={showUnis} onChange={e=>setShowUnis(e.target.checked)} /> <span style={{width:10,height:10,borderRadius:2,background:'#7C3AED',border:'2px solid #111',display:'inline-block'}}></span> Universités</label>
          </div>
          {centerLabel && <p style={{fontSize:12, color:'#434657', margin:'0 0 10px'}}>Zone : <strong>{centerLabel}</strong> · {places.length} établissement(s)</p>}
          {error && <p style={{fontSize:13, color:'#BA1A1A', margin:'0 0 10px'}}>{error}</p>}

          <div style={{display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(220px, 1fr))', gap:10}}>
            {places.map(p => (
              <button key={p.id} onClick={()=>setSelectedId(p.id)} className="nb-card-sm" style={{padding:14, textAlign:'left', width:'100%', boxShadow: selectedId===p.id ? '4px 4px 0 #111' : 'none', background: selectedId===p.id ? '#FFFBE6' : '#fff', cursor:'pointer'}}>
                <div style={{display:'flex', justifyContent:'space-between', gap:8, alignItems:'flex-start', flexWrap:'wrap'}}>
                  <div style={{fontWeight:800, fontSize:14, minWidth:0, flex:'1 1 140px'}}>{p.name}</div>
                  <span className="nb-tag" style={{background: p.kind==='universite' ? '#F2E8FF' : '#CFF7EC'}}>{p.kind}</span>
                </div>
                <div style={{fontSize:12, color:'#434657', marginTop:4}}>{p.category}{p.city ? ` · ${p.city}` : ''}{typeof p.distanceKm==='number' ? ` · ${p.distanceKm} km` : ''}</div>
                <div style={{marginTop:8}}>
                  <a href={mapsSearchUrl(p.name, p.city || form.city)} target="_blank" rel="noreferrer" onClick={e=>e.stopPropagation()} style={{fontSize:12, fontWeight:700, textDecoration:'underline'}}>Voir sur la carte</a>
                </div>
              </button>
            ))}
            {places.length === 0 && !loading && (
              <div className="nb-card-sm" style={{padding:18, boxShadow:'none', background:'#fff'}}>
                <div style={{fontWeight:800, marginBottom:6}}>Aucun établissement affiché pour l’instant</div>
                <p style={{margin:0, fontSize:14, color:'#434657', lineHeight:'21px'}}>Choisis ta ville (ou “Autour de moi”), puis clique sur <strong>Afficher les établissements</strong> pour charger les écoles/universités réelles autour de toi.</p>
              </div>
            )}
          </div>

          {selected && (
            <div className="nb-card-sm" style={{padding:14, marginTop:12, background:'#fff', boxShadow:'none'}}>
              <strong>Sélectionné :</strong> {selected.name} — {selected.category}{selected.city ? ` (${selected.city})` : ''}. {selected.website ? <a href={selected.website} target="_blank" rel="noreferrer" style={{textDecoration:'underline'}}>Site web</a> : null}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
