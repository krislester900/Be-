import { useEffect, useMemo, useState } from 'react';
import MapView, { type MapMarker } from '../components/MapView';
import type { Profile, Application } from '../lib/types';
import { uid } from '../lib/storage';
import { fetchNearbyPlaces, geocodeCity, reverseGeocode, placePopup, mapsSearchUrl, jobsSearchUrl, type Place, type GeoPoint } from '../lib/geo';
import { api } from '../lib/api';

const DEFAULT_CENTER: GeoPoint = { lat: 48.8566, lng: 2.3522, label: 'Paris' }; // fallback only if no city & no geoloc

export default function Emploi({ profile, applications, onApplicationsChange }: { profile: Profile; applications: Application[]; onApplicationsChange: (a: Application[]) => void }) {
  const [center, setCenter] = useState<GeoPoint>(DEFAULT_CENTER);
  const [centerLabel, setCenterLabel] = useState('');
  const [queryRole, setQueryRole] = useState(profile.targetRole || '');
  const [cityInput, setCityInput] = useState(profile.city || '');
  const [radiusKm, setRadiusKm] = useState(5);
  const [showCompanies, setShowCompanies] = useState(true);
  const [showSchools, setShowSchools] = useState(false);
  const [showUnis, setShowUnis] = useState(false);
  const [places, setPlaces] = useState<Place[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [locStatus, setLocStatus] = useState('');
  const [sources, setSources] = useState<any>(null);

  // budget calc (no mock values)
  const [salary, setSalary] = useState(profile.targetSalary || 0);
  const [transport, setTransport] = useState(profile.transportMonthly || 0);
  const [housing, setHousing] = useState(profile.housingMonthly || 0);
  const [food, setFood] = useState(profile.foodMonthly || 0);
  const [other, setOther] = useState(profile.otherMonthly || 0);
  const [savings, setSavings] = useState(profile.savingsGoal || 0);

  // center on profile city at first load
  useEffect(() => {
    let cancelled = false;
    async function init() {
      if (profile.city && profile.city.trim()) {
        const g = await geocodeCity(profile.city);
        if (!cancelled && g) { setCenter(g); setCenterLabel(g.label || profile.city); }
      }
    }
    init();
    return () => { cancelled = true; };
  }, []); // once

  async function locateMe() {
    if (!navigator.geolocation) { setError("La géolocalisation n'est pas disponible sur cet appareil."); return; }
    setLocStatus('Localisation en cours...');
    setError('');
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      setCenter(p);
      const name = await reverseGeocode(p.lat, p.lng);
      setCenterLabel(name ? `Ma position (${name})` : 'Ma position');
      if (name && !cityInput) setCityInput(name);
      setLocStatus('');
      refreshSources(p.lat, p.lng);
    }, (err) => {
      setLocStatus('');
      setError(err.code === 1 ? "Localisation refusée. Autorise la position ou saisis ta ville." : "Impossible d'obtenir ta position. Saisis ta ville.");
    }, { enableHighAccuracy: true, timeout: 10000 });
  }

  async function searchCity() {
    const q = cityInput.trim();
    if (!q) return;
    setLoading(true); setError('');
    try {
      const g = await geocodeCity(q);
      if (!g) { setError("Ville introuvable. Essaie avec un nom plus précis (ex. \"Lyon, France\")."); }
      else { setCenter(g); setCenterLabel(g.label || q); refreshSources(g.lat, g.lng); }
    } catch { setError("Erreur lors de la recherche de la ville."); }
    finally { setLoading(false); }
  }

  async function refreshSources(lat: number, lng: number) {
    try {
      const r = await api.sources({ lat, lng });
      setSources(r);
      if (r?.location?.city && !cityInput) setCityInput(r.location.city);
    } catch { /* sources non bloquantes */ }
  }

  async function loadPlaces() {
    const kinds: Array<'entreprise'|'ecole'|'universite'> = [];
    if (showCompanies) kinds.push('entreprise');
    if (showSchools) kinds.push('ecole');
    if (showUnis) kinds.push('universite');
    if (kinds.length === 0) { setPlaces([]); return; }
    setLoading(true); setError('');
    try {
      const [res] = await Promise.all([
        fetchNearbyPlaces(center, radiusKm * 1000, kinds),
        refreshSources(center.lat, center.lng),
      ]);
      setPlaces(res);
      setSelectedId(null);
      if (res.length === 0) setError("Aucun lieu trouvé dans cette zone. Essaie un rayon plus large ou un autre endroit.");
    } catch (e: any) {
      setError("Impossible de charger les lieux (source OpenStreetMap). Vérifie ta connexion et réessaie.");
    } finally { setLoading(false); }
  }

  const filtered = useMemo(() => {
    const q = queryRole.toLowerCase().trim();
    // "role" filter: for companies we just keep all (role is used for job search links), not to hide.
    // but if user typed something, prefer names/categories matching.
    if (!q) return places;
    return places.filter(p => {
      const hay = `${p.name} ${p.category} ${p.city||''}`.toLowerCase();
      return hay.includes(q) || p.kind !== 'entreprise'; // keep schools/unis visible
    });
  }, [places, queryRole]);

  const markers: MapMarker[] = filtered.map(p => ({
    id: p.id,
    lng: p.lng, lat: p.lat,
    color: p.kind === 'entreprise' ? '#0047FF' : (p.kind === 'universite' ? '#7C3AED' : '#2ED4B5'),
    shape: p.kind === 'entreprise' ? 'circle' : 'square',
    popup: placePopup(p),
  }));

  const selected = filtered.find(p => p.id === selectedId) || null;
  useEffect(() => { if (selectedId && !filtered.some(p => p.id === selectedId)) setSelectedId(null); }, [filtered, selectedId]);

  const afterTransport = salary - transport;
  const charges = housing + food + other;
  const afterCharges = afterTransport - charges;
  const afterSavings = afterCharges - savings;
  const viable = afterCharges >= savings;

  function addToSuivi(place: Place) {
    const role = queryRole.trim() || `Candidature - ${place.name}`;
    if (applications.some(a => a.company === place.name && a.role === role)) return;
    onApplicationsChange([{ id: uid('app'), role, company: place.name, city: place.city || cityInput || centerLabel, salary: salary || 0, status: 'à postuler', date: new Date().toISOString().slice(0,10), note: `Trouvée sur la carte (${place.category})` }, ...applications]);
  }

  return (
    <div className="page-grid">
      <div className="section-head">
        <div>
          <h2 className="section-title">Emploi & budget réel</h2>
          <p className="section-sub">Trouve des entreprises réelles autour de toi sur la carte, vérifie le salaire réel, et prépare tes candidatures.</p>
        </div>
      </div>

      <div className="two-col">
        <section className="nb-card" style={{padding:0, overflow:'hidden'}}>
          <div style={{padding:'14px 16px', borderBottom:'2px solid #111', display:'flex', gap:10, flexWrap:'wrap', alignItems:'center', justifyContent:'space-between', background:'#fff'}}>
            <div>
              <div style={{fontWeight:800, fontFamily:'"Wix Madefor Display",sans-serif'}}>Carte — entreprises & écoles autour de toi</div>
              <div style={{fontSize:12, color:'#434657'}}>Données réelles OpenStreetMap · carte OpenFreeMap (MapLibre GL JS, gratuit)</div>
            </div>
            <div style={{display:'flex', gap:8, alignItems:'center'}}>
              <label style={{fontSize:12, fontWeight:700}}>Rayon {radiusKm} km</label>
              <input type="range" min={1} max={20} value={radiusKm} onChange={e=>setRadiusKm(Number(e.target.value))} />
            </div>
          </div>

          <MapView
            center={[center.lng, center.lat]}
            zoom={radiusKm <= 2 ? 14 : radiusKm <= 5 ? 12.5 : 11.5}
            markers={markers}
            selectedId={selectedId}
            onSelect={(id) => setSelectedId(id)}
            radiusKm={radiusKm}
            height={360}
          />

          <div style={{padding:16, borderTop:'2px solid #111', background:'#FAF9F5'}}>
            <div className="filter-grid" style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:10, marginBottom:10}}>
              <div>
                <label className="nb-label">Métier / poste recherché</label>
                <input className="nb-input" value={queryRole} onChange={e=>setQueryRole(e.target.value)} placeholder="Ex. développeur web, comptable..." />
              </div>
              <div>
                <label className="nb-label">Ville / zone</label>
                <div style={{display:'flex', gap:8}}>
                  <input className="nb-input" value={cityInput} onChange={e=>setCityInput(e.target.value)} placeholder="Ex. Abidjan, Lyon..." onKeyDown={e=>{ if(e.key==='Enter'){ e.preventDefault(); searchCity(); } }} />
                  <button type="button" className="nb-btn" style={{padding:'10px 12px'}} onClick={searchCity} title="Centrer sur la ville">OK</button>
                </div>
              </div>
            </div>

            <div style={{display:'flex', gap:8, flexWrap:'wrap', alignItems:'center', marginBottom:12}}>
              <button type="button" className="nb-btn mint" onClick={locateMe}><span className="material-symbols-outlined" style={{fontSize:18}}>my_location</span>Autour de moi</button>
              <button type="button" className="nb-btn primary" onClick={loadPlaces} disabled={loading}><span className="material-symbols-outlined" style={{fontSize:18}}>search</span>{loading ? 'Chargement...' : 'Afficher sur la carte'}</button>
              <a className="nb-btn" href={jobsSearchUrl(queryRole, cityInput || centerLabel || profile.city)} target="_blank" rel="noreferrer">
                <span className="material-symbols-outlined" style={{fontSize:18}}>work</span>Rechercher des offres
              </a>
            </div>

            <div style={{display:'flex', gap:14, flexWrap:'wrap', marginBottom:10, fontSize:13}}>
              <label style={{display:'flex', gap:6, alignItems:'center', fontWeight:600}}><input type="checkbox" checked={showCompanies} onChange={e=>setShowCompanies(e.target.checked)} /> <span style={{width:10,height:10,borderRadius:999,background:'#0047FF',border:'2px solid #111',display:'inline-block'}}></span> Entreprises / bureaux</label>
              <label style={{display:'flex', gap:6, alignItems:'center', fontWeight:600}}><input type="checkbox" checked={showSchools} onChange={e=>setShowSchools(e.target.checked)} /> <span style={{width:10,height:10,borderRadius:2,background:'#2ED4B5',border:'2px solid #111',display:'inline-block'}}></span> Écoles / formation</label>
              <label style={{display:'flex', gap:6, alignItems:'center', fontWeight:600}}><input type="checkbox" checked={showUnis} onChange={e=>setShowUnis(e.target.checked)} /> <span style={{width:10,height:10,borderRadius:2,background:'#7C3AED',border:'2px solid #111',display:'inline-block'}}></span> Universités</label>
            </div>

            {locStatus && <p style={{fontSize:13, color:'#434657', margin:'0 0 8px'}}>{locStatus}</p>}
            {error && <p style={{fontSize:13, color:'#BA1A1A', margin:'0 0 8px'}}>{error}</p>}
            {centerLabel && <p style={{fontSize:12, color:'#434657', margin:'0 0 10px'}}>Zone : <strong>{centerLabel}</strong> · {filtered.length} lieu(x) affiché(s)</p>}

            <div style={{display:'flex', flexDirection:'column', gap:10, maxHeight: 320, overflow:'auto', paddingRight:4}}>
              {filtered.map(p => (
                <button key={p.id} onClick={()=>setSelectedId(p.id)} className="nb-card-sm" style={{padding:14, textAlign:'left', boxShadow: selectedId===p.id ? '4px 4px 0 #111' : 'none', background: selectedId===p.id ? '#FFFBE6' : '#fff', cursor:'pointer'}}>
                  <div style={{display:'flex', justifyContent:'space-between', gap:8, alignItems:'flex-start'}}>
                    <div>
                      <div style={{fontWeight:800, fontSize:14}}>{p.name}</div>
                      <div style={{fontSize:12, color:'#434657', marginTop:2}}>{p.category}{p.city ? ` · ${p.city}` : ''}{typeof p.distanceKm === 'number' ? ` · ${p.distanceKm} km` : ''}</div>
                    </div>
                    <span className="nb-tag" style={{background: p.kind==='entreprise' ? '#DDE1FF' : p.kind==='universite' ? '#F2E8FF' : '#CFF7EC'}}>{p.kind}</span>
                  </div>
                  {p.address && <div style={{fontSize:12, color:'#434657', marginTop:6}}>{p.address}</div>}
                </button>
              ))}
              {filtered.length === 0 && !loading && (
                <div className="nb-card-sm" style={{padding:18, boxShadow:'none', background:'#fff'}}>
                  <div style={{fontWeight:800, marginBottom:6}}>Aucun lieu affiché pour l’instant</div>
                  <p style={{margin:0, fontSize:14, color:'#434657', lineHeight:'21px'}}>
                    1) Choisis ta ville ou clique sur <strong>Autour de moi</strong>. 2) Sélectionne ce que tu cherches (entreprises, écoles, universités). 3) Clique sur <strong>Afficher sur la carte</strong> pour charger les lieux réels autour de toi.
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        <div className="page-grid" style={{gap:16}}>
          <section className="nb-card" style={{padding:20}}>
            <div style={{display:'flex', justifyContent:'space-between', gap:10, alignItems:'flex-start', marginBottom:12}}>
              <div>
                <div className="nb-tag" style={{background:'#FFD600', marginBottom:8}}>Lieu sélectionné</div>
                <h3 style={{margin:0, fontFamily:'"Wix Madefor Display",sans-serif', fontSize:20, fontWeight:700}}>{selected ? selected.name : 'Aucun lieu sélectionné'}</h3>
                <p style={{margin:'4px 0 0', color:'#434657', fontSize:14}}>
                  {selected ? `${selected.category}${selected.city ? ` · ${selected.city}` : ''}${typeof selected.distanceKm==='number' ? ` · ${selected.distanceKm} km` : ''}` : 'Clique sur un point de la carte ou sur un élément de la liste.'}
                </p>
              </div>
            </div>
            {selected && (
              <div style={{display:'flex', flexDirection:'column', gap:8, marginBottom:12, fontSize:14}}>
                {selected.address && <div><strong>Adresse :</strong> {selected.address}</div>}
                {selected.phone && <div><strong>Téléphone :</strong> {selected.phone}</div>}
                {selected.website && <div><strong>Site :</strong> <a href={selected.website} target="_blank" rel="noreferrer" style={{textDecoration:'underline'}}>{selected.website}</a></div>}
              </div>
            )}
            <div style={{display:'flex', gap:8, flexWrap:'wrap'}}>
              {selected && <a className="nb-btn primary" href={jobsSearchUrl(queryRole || profile.targetRole, selected.city || cityInput || profile.city)} target="_blank" rel="noreferrer"><span className="material-symbols-outlined" style={{fontSize:18}}>work</span>Voir les offres (ce secteur)</a>}
              {selected && <a className="nb-btn" href={mapsSearchUrl(selected.name, selected.city || cityInput)} target="_blank" rel="noreferrer"><span className="material-symbols-outlined" style={{fontSize:18}}>map</span>Voir sur la carte</a>}
              {selected && <button className="nb-btn" onClick={()=>addToSuivi(selected)}><span className="material-symbols-outlined" style={{fontSize:18}}>add</span>Ajouter au suivi</button>}
            </div>
            <p style={{fontSize:12, color:'#434657', marginTop:10, marginBottom:0}}>
              Les lieux (entreprises/écoles/universités) viennent d’OpenStreetMap en temps réel autour de ta position. Les sources d’offres ci-dessous s’adaptent automatiquement à ton pays/zone.
            </p>
            {sources?.sources && (
              <div className="nb-card-sm" style={{padding:12, marginTop:12, boxShadow:'none', background:'#FAF9F5'}}>
                <div style={{fontWeight:800, fontSize:13, marginBottom:8}}>
                  Sources suggérées pour ta zone {sources.location?.countryCode && sources.location.countryCode !== 'GLOBAL' ? `(${sources.location.countryCode})` : '(globales)'}
                </div>
                <div style={{display:'flex', flexDirection:'column', gap:6}}>
                  {(sources.sources.jobs || []).slice(0,3).map((s:any) => (
                    <a key={s.url} href={s.url} target="_blank" rel="noreferrer" style={{fontSize:13, textDecoration:'underline', color:'#0047FF'}}>{s.name} — offres d’emploi</a>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="nb-card" style={{padding:20}}>
            <h3 style={{margin:'0 0 4px', fontFamily:'"Wix Madefor Display",sans-serif', fontSize:20, fontWeight:700}}>Conseiller « salaire réel »</h3>
            <p style={{margin:'0 0 16px', color:'#434657', fontSize:14}}>Estime ce qu’il te reste vraiment, et si une offre tient ton objectif d’épargne.</p>
            <div className="field-row">
              <div className="field"><label className="nb-label">Salaire net (€/mois)</label><input className="nb-input" type="number" value={salary} onChange={e=>setSalary(Number(e.target.value))} /></div>
              <div className="field"><label className="nb-label">Transport (€/mois)</label><input className="nb-input" type="number" value={transport} onChange={e=>setTransport(Number(e.target.value))} /></div>
            </div>
            <div className="field-row">
              <div className="field"><label className="nb-label">Logement (€/mois)</label><input className="nb-input" type="number" value={housing} onChange={e=>setHousing(Number(e.target.value))} /><div className="helper">0 si hébergé en famille.</div></div>
              <div className="field"><label className="nb-label">Nourriture (€/mois)</label><input className="nb-input" type="number" value={food} onChange={e=>setFood(Number(e.target.value))} /></div>
            </div>
            <div className="field-row">
              <div className="field"><label className="nb-label">Autres charges (€/mois)</label><input className="nb-input" type="number" value={other} onChange={e=>setOther(Number(e.target.value))} /></div>
              <div className="field"><label className="nb-label">Objectif épargne (€/mois)</label><input className="nb-input" type="number" value={savings} onChange={e=>setSavings(Number(e.target.value))} /></div>
            </div>

            <div className="nb-card-sm" style={{padding:16, boxShadow:'none', background:'#FAF9F5'}}>
              <div style={{display:'grid', gridTemplateColumns:'1fr auto', gap:8, fontSize:14}}>
                <span>Salaire net</span><strong>{salary} €</strong>
                <span>− Transport</span><strong>- {transport} €</strong>
                <span style={{borderTop:'1px solid #D9D7CF', paddingTop:8}}>Reste après transport</span><strong style={{borderTop:'1px solid #D9D7CF', paddingTop:8}}>{afterTransport} €</strong>
                <span>− Charges (logement + nourriture + autres)</span><strong>- {charges} €</strong>
                <span style={{borderTop:'1px solid #D9D7CF', paddingTop:8}}>Reste après charges</span><strong style={{borderTop:'1px solid #D9D7CF', paddingTop:8, color: afterCharges >= 0 ? '#116B54' : '#BA1A1A'}}>{afterCharges} €</strong>
                <span>− Objectif épargne</span><strong>- {savings} €</strong>
                <span style={{borderTop:'2px solid #111', paddingTop:8, fontWeight:800}}>Reste pour vivre</span><strong style={{borderTop:'2px solid #111', paddingTop:8, fontSize:18, color: afterSavings >= 0 ? '#116B54' : '#BA1A1A'}}>{afterSavings} €</strong>
              </div>
            </div>

            <div className="nb-card-sm" style={{padding:14, marginTop:14, background: viable ? '#F2FFF8' : '#FFF6F6', borderColor:'#111', boxShadow:'none'}}>
              <div style={{fontWeight:800, marginBottom:4}}>{viable ? '✅ Offre tenable avec ton objectif' : '⚠️ Offre trop juste pour ton objectif'}</div>
              <div style={{fontSize:13, color:'#333', lineHeight:'20px'}}>
                {viable
                  ? `Tu peux épargner ${savings} €/mois et il te reste ${afterSavings} € pour vivre.`
                  : `Il te manque ${Math.abs(afterSavings)} €/mois pour atteindre ton objectif d’épargne. Pistes : réduire le transport (plus proche/télétravail), négocier le salaire, ou viser un poste à ${salary + Math.abs(afterSavings)} € net pour tenir ton plan.`}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
