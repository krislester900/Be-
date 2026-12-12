import { useEffect, useMemo, useState } from 'react';
import { NavLink } from 'react-router-dom';
import MapView, { type MapMarker } from '../components/MapView';
import Section from '../components/Section';
import NbSelect from '../components/NbSelect';
import type { Profile, Application } from '../lib/types';
import { uid } from '../lib/storage';
import { fetchNearbyPlaces, geocodeCity, reverseGeocode, placePopup, jobsSearchUrl, type Place, type GeoPoint } from '../lib/geo';
import { api } from '../lib/api';
import {
  CI_DEFAULT_CENTER, CI_QUICK_PLACES, CI_CONTRACTS, CI_WORK_MODES, CI_SECTORS, CI_COMPANIES,
  DEFAULT_JOB_PREFS, computeMatch, computeJobMatch, profileCompleteness, formatFCFA,
  googleMapsUrl, whatsappShareUrl, plainText, type JobMatchPrefs, type MatchBreakdown, type JobOffer,
} from '../lib/ci';

const PREFS_KEY = 'caphorizon_jobs_prefs_v1';
const SAVED_KEY = 'caphorizon_jobs_saved_v1';
const ALERTS_KEY = 'caphorizon_jobs_alerts_v1';
const SAVED_OFFERS_KEY = 'caphorizon_jobs_saved_offers_v1';

type SavedPlace = { id: string; name: string; city?: string; category: string };
type JobAlert = { id: string; keyword: string; city: string; contract: string; freq: string; createdAt: string };

function loadJSON<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
}
function saveJSON(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}
function ciGeocodeQuery(city: string) {
  const c = city.trim();
  return /côte d’ivoire|cote d’ivoire|ivoire/i.test(c) ? c : `${c}, Côte d’Ivoire`;
}
function matchBadgeBg(score: number) {
  if (score >= 70) return '#2ED4B5';
  if (score >= 45) return '#FFD600';
  return '#FFFFFF';
}
function workModeLabel(v: string) {
  return v === 'hybride' ? 'Hybride' : v === 'teletravail' ? 'Télétravail' : 'Sur site';
}

export default function Emploi({ profile, applications, onApplicationsChange }: { profile: Profile; applications: Application[]; onApplicationsChange: (a: Application[]) => void }) {
  const [center, setCenter] = useState<GeoPoint>(CI_DEFAULT_CENTER);
  const [centerLabel, setCenterLabel] = useState('Abidjan, Côte d’Ivoire');
  const [queryRole, setQueryRole] = useState(profile.targetRole || '');
  const [cityInput, setCityInput] = useState(profile.city?.trim() || 'Abidjan');
  const [radiusKm, setRadiusKm] = useState(10);
  const [showCompanies, setShowCompanies] = useState(true);
  const [showSchools, setShowSchools] = useState(false);
  const [showUnis, setShowUnis] = useState(false);
  const [places, setPlaces] = useState<Place[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [locStatus, setLocStatus] = useState('');

  // Préférences "Jobs Matches" (contrat, mode, secteur, ville souhaitée)
  const [prefs, setPrefs] = useState<JobMatchPrefs>(() => loadJSON(PREFS_KEY, DEFAULT_JOB_PREFS));
  useEffect(() => { saveJSON(PREFS_KEY, prefs); }, [prefs]);

  // Entreprises sauvegardées + alertes de recherche (sur cet appareil / compte via l'état navigateur)
  const [saved, setSaved] = useState<SavedPlace[]>(() => loadJSON(SAVED_KEY, []));
  useEffect(() => { saveJSON(SAVED_KEY, saved); }, [saved]);
  const [alerts, setAlerts] = useState<JobAlert[]>(() => loadJSON(ALERTS_KEY, []));
  useEffect(() => { saveJSON(ALERTS_KEY, alerts); }, [alerts]);
  const [alertKeyword, setAlertKeyword] = useState(profile.targetRole || '');
  const [alertCity, setAlertCity] = useState(profile.city || 'Abidjan');
  const [alertFreq, setAlertFreq] = useState('Chaque semaine');

  // Offres récupérées directement sur les sites carrières des entreprises
  const [jobs, setJobs] = useState<JobOffer[]>([]);
  const [jobsSources, setJobsSources] = useState<any[]>([]);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [jobsError, setJobsError] = useState('');
  const [jobSources, setJobSources] = useState<any[]>([]);
  useEffect(() => { api.jobSources().then(r => setJobSources(r.sources || [])).catch(() => {}); }, []);
  const [jobCompanyFilter, setJobCompanyFilter] = useState('');
  const [savedOffers, setSavedOffers] = useState<JobOffer[]>(() => loadJSON(SAVED_OFFERS_KEY, []));
  useEffect(() => { saveJSON(SAVED_OFFERS_KEY, savedOffers); }, [savedOffers]);
  const [mobileTab, setMobileTab] = useState<'carte' | 'offres' | 'outils'>('carte');

  // budget calc en FCFA (aucune valeur fictive)
  const [salary, setSalary] = useState(profile.targetSalary || 0);
  const [transport, setTransport] = useState(profile.transportMonthly || 0);
  const [housing, setHousing] = useState(profile.housingMonthly || 0);
  const [food, setFood] = useState(profile.foodMonthly || 0);
  const [other, setOther] = useState(profile.otherMonthly || 0);
  const [savings, setSavings] = useState(profile.savingsGoal || 0);

  // Centrer sur la ville du profil (Côte d'Ivoire), sinon Abidjan.
  useEffect(() => {
    let cancelled = false;
    async function init() {
      const city = profile.city?.trim() || 'Abidjan';
      const g = await geocodeCity(ciGeocodeQuery(city));
      if (!cancelled && g) {
        setCenter(g);
        setCenterLabel(g.label || `${city}, Côte d’Ivoire`);
        refreshSources(g.lat, g.lng);
      }
    }
    init();
    return () => { cancelled = true; };
  }, []); // once

  async function loadJobs(refresh = false) {
    setJobsLoading(true); setJobsError('');
    try {
      const r = refresh ? await api.jobsRefresh() : await api.jobs();
      setJobs(Array.isArray(r?.jobs) ? r.jobs : []);
      setJobsSources(Array.isArray(r?.sources) ? r.sources : []);
    } catch {
      setJobsError("Impossible de récupérer les offres des entreprises pour le moment. Réessaie avec le bouton Actualiser.");
    } finally { setJobsLoading(false); }
  }
  useEffect(() => { loadJobs(false); }, []);

  function scrollToOffers() {
    setMobileTab('offres');
    setTimeout(() => document.getElementById('offres-directes')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40);
  }

  async function refreshSources(lat: number, lng: number) {
    try {
      await api.sources({ lat, lng, country: 'CI' }); // sources CI (contexte) — l'affichage passe par les offres directes des entreprises
    } catch { /* sources non bloquantes */ }
  }

  async function locateMe() {
    if (!navigator.geolocation) { setError("La géolocalisation n'est pas disponible sur cet appareil."); return; }
    setLocStatus('Localisation en cours...');
    setError('');
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      setCenter(p);
      const name = await reverseGeocode(p.lat, p.lng);
      setCenterLabel(name ? `Ma position (${name})` : 'Ma position');
      if (name) setCityInput(name);
      setLocStatus('');
      refreshSources(p.lat, p.lng);
    }, (err) => {
      setLocStatus('');
      setError(err.code === 1 ? "Localisation refusée. Autorise la position ou saisis ta ville ivoirienne." : "Impossible d'obtenir ta position. Saisis ta ville.");
    }, { enableHighAccuracy: true, timeout: 10000 });
  }

  async function searchCity(raw?: string) {
    const q = (raw ?? cityInput).trim();
    if (!q) return;
    setCityInput(q);
    setLoading(true); setError('');
    try {
      const g = await geocodeCity(ciGeocodeQuery(q));
      if (!g) { setError("Ville introuvable. Essaie une ville de Côte d’Ivoire (ex. Cocody, Yopougon, Bouaké)."); }
      else { setCenter(g); setCenterLabel(g.label || `${q}, Côte d’Ivoire`); refreshSources(g.lat, g.lng); }
    } catch { setError("Erreur lors de la recherche de la ville."); }
    finally { setLoading(false); }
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
      if (res.length === 0) setError("Aucune entreprise trouvée dans ce rayon. Élargis le rayon (ex. 10–15 km) ou change de ville (Abidjan, Bouaké, San Pedro…).");
    } catch {
      setError("Impossible de charger les entreprises (source OpenStreetMap). Vérifie ta connexion et réessaie.");
    } finally { setLoading(false); }
  }

  // Classement "matches" : on ne masque rien, on classe par correspondance décroissante.
  const scored = useMemo(() => {
    return places
      .map(p => ({ place: p, match: computeMatch(p, profile, prefs, queryRole) }))
      .sort((a, b) => (b.match.total - a.match.total) || ((a.place.distanceKm ?? 999) - (b.place.distanceKm ?? 999)));
  }, [places, profile, prefs, queryRole]);

  const markers: MapMarker[] = scored.map(({ place: p }) => ({
    id: p.id,
    lng: p.lng, lat: p.lat,
    color: p.kind === 'entreprise' ? '#0047FF' : (p.kind === 'universite' ? '#7C3AED' : '#2ED4B5'),
    shape: p.kind === 'entreprise' ? 'circle' : 'square',
    popup: placePopup(p),
  }));

  const selectedEntry = scored.find(s => s.place.id === selectedId) || null;
  const selected: Place | null = selectedEntry?.place || null;
  const selectedMatch: MatchBreakdown | null = selectedEntry?.match || null;
  const selectedCompany = selected ? companyForPlace(selected) : undefined;
  useEffect(() => { if (selectedId && !scored.some(s => s.place.id === selectedId)) setSelectedId(null); }, [scored, selectedId]);

  const afterTransport = salary - transport;
  const charges = housing + food + other;
  const afterCharges = afterTransport - charges;
  const afterSavings = afterCharges - savings;
  const viable = afterSavings >= 0 && salary > 0;

  const completeness = useMemo(() => profileCompleteness(profile), [profile]);
  const searchCityForLinks = cityInput || profile.city || 'Abidjan';

  const scoredJobs = useMemo(() => {
    const qTokens = (queryRole || profile.targetRole || '').toLowerCase().split(/[^a-z0-9àâäéèêëîïôöùûüç-]+/i).filter(x => x.length >= 2);
    return jobs
      .filter(j => !jobCompanyFilter || j.company.toLowerCase().includes(jobCompanyFilter.toLowerCase()))
      .filter(j => prefs.contract === 'Tous' || !j.contract || j.contract === prefs.contract)
      .filter(j => {
        if (qTokens.length === 0) return true;
        const hay = `${j.title} ${j.company} ${j.location} ${j.description || ''}`.toLowerCase();
        return qTokens.some(tok => hay.includes(tok));
      })
      .map(job => ({ job, match: computeJobMatch(job, profile, prefs, queryRole) }))
      .sort((a, b) => b.match.total - a.match.total);
  }, [jobs, jobCompanyFilter, prefs.contract, queryRole, profile, prefs]);

  function addJobToSuivi(job: JobOffer) {
    if (applications.some(a => a.company === job.company && a.role === job.title)) return;
    onApplicationsChange([{ id: uid('app'), role: job.title, company: job.company, city: job.location || searchCityForLinks, salary: 0, status: 'à postuler', date: new Date().toISOString().slice(0,10), note: `Offre directe (${job.source}) — ${job.url}` }, ...applications]);
  }
  function toggleSavedOffer(job: JobOffer) {
    setSavedOffers(prev => prev.some(o => o.id === job.id) ? prev.filter(o => o.id !== job.id) : [job, ...prev]);
  }
  const isSavedOffer = (id: string) => savedOffers.some(o => o.id === id);
  function companyForPlace(place: Place) {
    const norm = (s: string) => s.toLowerCase();
    return CI_COMPANIES.find(c => norm(place.name).includes(norm(c.name).split(' ')[0]) || norm(c.name).includes(norm(place.name).split(' ')[0]));
  }

  function addToSuivi(place: Place) {
    const role = queryRole.trim() || profile.targetRole || `Candidature - ${place.name}`;
    if (applications.some(a => a.company === place.name && a.role === role)) return;
    onApplicationsChange([{ id: uid('app'), role, company: place.name, city: place.city || cityInput || centerLabel, salary: salary || 0, status: 'à postuler', date: new Date().toISOString().slice(0,10), note: `Match CapHorizon CI (${place.category})` }, ...applications]);
  }

  function toggleSaved(place: Place) {
    setSaved(prev => prev.some(s => s.id === place.id)
      ? prev.filter(s => s.id !== place.id)
      : [{ id: place.id, name: place.name, city: place.city, category: place.category }, ...prev]);
  }
  const isSaved = (id: string) => saved.some(s => s.id === id);

  function createAlert(e: React.FormEvent) {
    e.preventDefault();
    const kw = alertKeyword.trim() || profile.targetRole || 'Emploi';
    setAlerts(prev => [{ id: uid('alert'), keyword: kw, city: alertCity.trim() || 'Abidjan', contract: prefs.contract, freq: alertFreq, createdAt: new Date().toISOString().slice(0,10) }, ...prev]);
  }

  const prefsSummary: string[] = [
    queryRole || profile.targetRole ? `Poste : ${queryRole || profile.targetRole}` : 'Poste : à préciser',
    `Zone : ${searchCityForLinks}`,
    prefs.contract !== 'Tous' ? `Contrat : ${prefs.contract}` : 'Contrat : tous',
    prefs.workMode !== 'Tous' ? `Mode : ${workModeLabel(prefs.workMode)}` : `Mode : ${workModeLabel(profile.workMode)} (profil)`,
    (CI_SECTORS.find(s => s.id === prefs.sectorId)?.label) || 'Secteur : tous',
    profile.targetSalary ? `Salaire visé : ${formatFCFA(profile.targetSalary)}/mois` : 'Salaire visé : à préciser',
  ];

  return (
    <div className="page-grid">
      <div className="section-head">
        <div>
          <div style={{display:'flex', gap:8, flexWrap:'wrap', marginBottom:8}}>
            <span className="nb-tag" style={{background:'#FFD600'}}>Côte d’Ivoire uniquement</span>
            <span className="nb-tag" style={{background:'#fff'}}>FCFA</span>
            <span className="nb-tag" style={{background:'#CFF7EC'}}>Matching profil + préférences</span>
          </div>
          <h2 className="section-title">Jobs Matches — Côte d’Ivoire</h2>
          <p className="section-sub hide-mobile">Moins de bruit, plus de pertinence : on croise ton profil, tes préférences (contrat, secteur, ville, mode de travail, salaire) et les entreprises réelles autour de toi — puis on te montre les meilleurs matches, avec l’explication du score.</p>
        </div>
      </div>

      <div className="mobile-only mob-tabs" role="tablist" aria-label="Sections Emploi mobile">
        <button type="button" className={`nb-btn ${mobileTab === 'carte' ? 'primary' : ''}`} onClick={() => setMobileTab('carte')}>Carte & Matches</button>
        <button type="button" className={`nb-btn ${mobileTab === 'offres' ? 'primary' : ''}`} onClick={() => setMobileTab('offres')}>Offres ({scoredJobs.length})</button>
        <button type="button" className={`nb-btn ${mobileTab === 'outils' ? 'primary' : ''}`} onClick={() => setMobileTab('outils')}>Alertes & Budget</button>
      </div>

      {/* Résumé des préférences + complétude du profil (comme WTTJ, adapté CI) */}
      <section className={`nb-card ${mobileTab !== 'carte' ? 'mobile-section-hidden' : ''}`} style={{padding:20, background:'#FFFBE6'}}>
        <div style={{display:'flex', justifyContent:'space-between', gap:16, flexWrap:'wrap', alignItems:'flex-start'}}>
          <div style={{flex:'1 1 280px', minWidth:0}}>
            <h3 style={{margin:'0 0 8px', fontFamily:'"Wix Madefor Display",sans-serif', fontSize:18, fontWeight:700}}>Tes critères de match</h3>
            <div className="mob-scroll-chips">
              {prefsSummary.map(s => <span key={s} className="nb-chip" style={{background:'#fff'}}>{s}</span>)}
            </div>
          </div>
          <div style={{flex:'1 1 220px', minWidth:0}}>
            <div style={{display:'flex', justifyContent:'space-between', fontSize:13, fontWeight:700, marginBottom:6}}>
              <span>Profil {completeness.score}% complet</span><span>{completeness.score}%</span>
            </div>
            <div className="progress-track"><div className="progress-fill" style={{width: `${completeness.score}%`}} /></div>
            <p style={{fontSize:13, color:'#434657', margin:'8px 0 0', lineHeight:'19px'}}>
              {completeness.missing.length === 0
                ? 'Profil complet : tes matches sont classés au plus juste.'
                : `Meilleurs matches si tu précises : ${completeness.missing.join(', ')}.`}
            </p>
            <NavLink to="/profil" className="nb-btn primary" style={{marginTop:10}}><span className="material-symbols-outlined" style={{fontSize:18}}>person</span>Compléter mon profil</NavLink>
          </div>
        </div>
      </section>

      {/* Préférences fines */}
      <Section title="Affiner mes préférences" icon="tune" className={mobileTab !== 'carte' ? 'mobile-section-hidden' : ''}>
        <p style={{margin:'0 0 16px', color:'#434657', fontSize:14}}>Ces choix servent à classer les entreprises et à construire tes recherches d’offres réelles en Côte d’Ivoire. Modifie-les à tout moment : les matches se recalculent.</p>
        <div className="filter-grid" style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:10}}>
          <div>
            <label className="nb-label">Type de contrat souhaité</label>
            <NbSelect value={prefs.contract} onChange={v=>setPrefs(p=>({...p, contract: v as JobMatchPrefs['contract']}))} ariaLabel="Type de contrat souhaité"
              options={CI_CONTRACTS.map(c => ({ value: c, label: c === 'Tous' ? 'Tous les contrats' : c }))} />
          </div>
          <div>
            <label className="nb-label">Mode de travail</label>
            <NbSelect value={prefs.workMode} onChange={v=>setPrefs(p=>({...p, workMode: v as JobMatchPrefs['workMode']}))} ariaLabel="Mode de travail"
              options={CI_WORK_MODES} />
          </div>
          <div>
            <label className="nb-label">Secteur qui t’intéresse</label>
            <NbSelect value={prefs.sectorId} onChange={v=>setPrefs(p=>({...p, sectorId: v}))} ariaLabel="Secteur qui t’intéresse"
              options={[{ value: '', label: 'Tous les secteurs' }, ...CI_SECTORS.map(s => ({ value: s.id, label: s.label }))]} />
          </div>
          <div>
            <label className="nb-label">Ville / commune souhaitée</label>
            <input className="nb-input" value={prefs.cityWish} onChange={e=>setPrefs(p=>({...p, cityWish: e.target.value}))} placeholder="Ex. Cocody, Yopougon, Bouaké…" />
            <div className="helper">Laisse vide pour utiliser la ville de ton profil.</div>
          </div>
        </div>
      </Section>

      <div className="two-col">
        <section id="carte-entreprises" className={`nb-card ${mobileTab !== 'carte' ? 'mobile-section-hidden' : ''}`} style={{padding:0, overflow:'hidden', scrollMarginTop:90}}>
          <div style={{padding:'14px 16px', borderBottom:'2px solid #111', display:'flex', gap:10, flexWrap:'wrap', alignItems:'center', justifyContent:'space-between', background:'#fff'}}>
            <div>
              <div style={{fontWeight:800, fontFamily:'"Wix Madefor Display",sans-serif'}}>Entreprises réelles autour de toi</div>
              <div style={{fontSize:12, color:'#434657'}}>Entreprises réelles autour de toi, en Côte d’Ivoire</div>
            </div>
            <div style={{display:'flex', gap:8, alignItems:'center'}}>
              <label style={{fontSize:12, fontWeight:700}}>Rayon {radiusKm} km</label>
              <input type="range" min={2} max={15} value={radiusKm} onChange={e=>setRadiusKm(Number(e.target.value))} />
            </div>
          </div>

          <div className="quick-places mob-scroll-chips" style={{padding:'12px 16px', borderBottom:'2px solid #111', background:'#FAF9F5'}}>
            {CI_QUICK_PLACES.map(place => (
              <button key={place} type="button" className="nb-chip" style={{cursor:'pointer'}} onClick={()=>searchCity(place.replace(/\s*\(.*\)/, ''))}>{place}</button>
            ))}
          </div>

          <MapView
            center={[center.lng, center.lat]}
            zoom={radiusKm <= 3 ? 13.5 : radiusKm <= 7 ? 12 : 11}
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
                <input className="nb-input" value={queryRole} onChange={e=>setQueryRole(e.target.value)} placeholder="Ex. comptable, développeur web, commercial…" />
              </div>
              <div>
                <label className="nb-label">Ville / commune</label>
                <div style={{display:'flex', gap:8}}>
                  <input className="nb-input" value={cityInput} onChange={e=>setCityInput(e.target.value)} placeholder="Ex. Cocody, Bouaké, San Pedro…" onKeyDown={e=>{ if(e.key==='Enter'){ e.preventDefault(); searchCity(); } }} />
                  <button type="button" className="nb-btn" style={{padding:'10px 12px'}} onClick={()=>searchCity()}>OK</button>
                </div>
              </div>
            </div>

            <div style={{display:'flex', gap:8, flexWrap:'wrap', alignItems:'center', marginBottom:12}}>
              <button type="button" className="nb-btn mint" onClick={locateMe}><span className="material-symbols-outlined" style={{fontSize:18}}>my_location</span>Autour de moi</button>
              <button type="button" className="nb-btn primary" onClick={loadPlaces} disabled={loading}><span className="material-symbols-outlined" style={{fontSize:18}}>bolt</span>{loading ? 'Recherche des matches…' : 'Afficher mes matches'}</button>
              <button type="button" className="nb-btn" onClick={scrollToOffers}>
                <span className="material-symbols-outlined" style={{fontSize:18}}>work</span>Voir les offres directes ({jobs.length})
              </button>
            </div>

            <div style={{display:'flex', gap:14, flexWrap:'wrap', marginBottom:10, fontSize:13}}>
              <label style={{display:'flex', gap:6, alignItems:'center', fontWeight:600}}><input type="checkbox" checked={showCompanies} onChange={e=>setShowCompanies(e.target.checked)} /> <span style={{width:10,height:10,borderRadius:999,background:'#0047FF',border:'2px solid #111',display:'inline-block'}}></span> Entreprises / bureaux</label>
              <label style={{display:'flex', gap:6, alignItems:'center', fontWeight:600}}><input type="checkbox" checked={showSchools} onChange={e=>setShowSchools(e.target.checked)} /> <span style={{width:10,height:10,borderRadius:2,background:'#2ED4B5',border:'2px solid #111',display:'inline-block'}}></span> Écoles / formation</label>
              <label style={{display:'flex', gap:6, alignItems:'center', fontWeight:600}}><input type="checkbox" checked={showUnis} onChange={e=>setShowUnis(e.target.checked)} /> <span style={{width:10,height:10,borderRadius:2,background:'#7C3AED',border:'2px solid #111',display:'inline-block'}}></span> Universités</label>
            </div>

            {locStatus && <p style={{fontSize:13, color:'#434657', margin:'0 0 8px'}}>{locStatus}</p>}
            {error && <p style={{fontSize:13, color:'#BA1A1A', margin:'0 0 8px'}}>{error}</p>}
            {centerLabel && <p style={{fontSize:12, color:'#434657', margin:'0 0 10px'}}>Zone : <strong>{centerLabel}</strong> · {scored.length} entreprise(s), classées par match</p>}

            <div style={{display:'flex', flexDirection:'column', gap:10, maxHeight: 460, overflow:'auto', paddingRight:4}}>
              {scored.map(({ place: p, match }) => (
                <button key={p.id} onClick={()=>setSelectedId(p.id)} className="nb-card-sm" style={{padding:14, textAlign:'left', boxShadow: selectedId===p.id ? '4px 4px 0 #111' : 'none', background: selectedId===p.id ? '#FFFBE6' : '#fff', cursor:'pointer', width:'100%'}}>
                  <div style={{display:'flex', justifyContent:'space-between', gap:8, alignItems:'flex-start'}}>
                    <div style={{minWidth:0}}>
                      <div style={{fontWeight:800, fontSize:15}}>{p.name} {isSaved(p.id) && <span style={{color:'#0047FF'}}>★</span>}</div>
                      <div style={{fontSize:12, color:'#434657', marginTop:2}}>{p.category}{p.city ? ` · ${p.city}` : ''}{typeof p.distanceKm === 'number' ? ` · ${p.distanceKm} km` : ''}</div>
                    </div>
                    <span className="nb-tag" style={{background: matchBadgeBg(match.total), whiteSpace:'nowrap'}}>{match.total}% match</span>
                  </div>
                  <div className="progress-track" style={{marginTop:10, height:10}}><div className="progress-fill" style={{width: `${match.total}%`, background: matchBadgeBg(match.total)}} /></div>
                  <div style={{display:'flex', gap:6, flexWrap:'wrap', marginTop:8}}>
                    <span className="nb-tag" style={{background: p.kind==='entreprise' ? '#DDE1FF' : p.kind==='universite' ? '#F2E8FF' : '#CFF7EC'}}>{p.kind}</span>
                    {match.sectorLabel && <span className="nb-tag" style={{background:'#fff'}}>{match.sectorLabel}</span>}
                  </div>
                  <ul style={{margin:'8px 0 0', paddingLeft:18, fontSize:12, color:'#333', lineHeight:'18px'}}>
                    {match.reasons.slice(0,2).map((r,i) => <li key={i}>{r}</li>)}
                  </ul>
                  {p.address && <div style={{fontSize:12, color:'#434657', marginTop:6}}>{p.address}</div>}
                </button>
              ))}
              {scored.length === 0 && !loading && (
                <div className="nb-card-sm" style={{padding:18, boxShadow:'none', background:'#fff'}}>
                  <div style={{fontWeight:800, marginBottom:6}}>Lance ton premier matching</div>
                  <p style={{margin:0, fontSize:14, color:'#434657', lineHeight:'21px'}}>
                    1) Choisis ta ville (boutons ci-dessus ou « Autour de moi »). 2) Indique ton poste cible et tes préférences. 3) Clique sur <strong>« Afficher mes matches »</strong> : les entreprises réelles (OpenStreetMap) autour de toi seront classées selon ton profil, avec l’explication du score.
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        <div className="page-grid" style={{gap:16}}>
          {/* Fiche entreprise / lieu sélectionné */}
          <section className={`nb-card ${mobileTab !== 'carte' ? 'mobile-section-hidden' : ''}`} style={{padding:20}}>
            <div className="nb-tag" style={{background:'#FFD600', marginBottom:8}}>Fiche entreprise</div>
            <h3 style={{margin:0, fontFamily:'"Wix Madefor Display",sans-serif', fontSize:20, fontWeight:700}}>{selected ? selected.name : 'Aucune entreprise sélectionnée'}</h3>
            <p style={{margin:'4px 0 0', color:'#434657', fontSize:14}}>
              {selected ? `${selected.category}${selected.city ? ` · ${selected.city}` : ''}${typeof selected.distanceKm==='number' ? ` · à ${selected.distanceKm} km` : ''}` : 'Clique sur une entreprise de la liste ou sur un point de la carte pour voir sa fiche.'}
            </p>
            {selected && selectedMatch && (
              <>
                <div className="nb-card-sm" style={{padding:14, marginTop:14, boxShadow:'none', background:'#FAF9F5'}}>
                  <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8}}>
                    <strong style={{fontSize:14}}>Pourquoi ce match ?</strong>
                    <span className="nb-tag" style={{background: matchBadgeBg(selectedMatch.total)}}>{selectedMatch.total}%</span>
                  </div>
                  {[
                    ['Poste & secteur', selectedMatch.role, 40],
                    ['Proximité', selectedMatch.proximity, 25],
                    ['Zone souhaitée', selectedMatch.zone, 15],
                    ['Joignable (site/tél.)', selectedMatch.contact, 10],
                    ['Type de lieu', selectedMatch.kind, 10],
                  ].map(([label, val, max]) => (
                    <div key={label as string} style={{display:'grid', gridTemplateColumns:'1fr auto', gap:8, fontSize:13, marginBottom:4}}>
                      <span>{label}</span><strong>{val}/{max}</strong>
                    </div>
                  ))}
                  <ul style={{margin:'8px 0 0', paddingLeft:18, fontSize:13, color:'#333', lineHeight:'19px'}}>
                    {selectedMatch.reasons.map((r,i) => <li key={i}>{r}</li>)}
                  </ul>
                  <p style={{fontSize:12, color:'#434657', margin:'8px 0 0'}}>Score calculé depuis ton profil, tes préférences et les infos publiques du lieu. Il ne garantit ni une offre ouverte, ni une réponse.</p>
                </div>
                <div style={{display:'flex', flexDirection:'column', gap:8, marginTop:12, fontSize:14}}>
                  {selected.address && <div><strong>Adresse :</strong> {selected.address}</div>}
                  {selected.phone && <div><strong>Téléphone :</strong> <a href={`tel:${selected.phone.replace(/\s/g,'')}`} style={{textDecoration:'underline'}}>{selected.phone}</a></div>}
                  {selected.website && <div><strong>Site :</strong> <a href={selected.website} target="_blank" rel="noreferrer" style={{textDecoration:'underline', wordBreak:'break-all'}}>{selected.website}</a></div>}
                  {selectedMatch.sectorLabel && <div><strong>Secteur CI détecté :</strong> {selectedMatch.sectorLabel}</div>}
                </div>
              </>
            )}
            <div style={{display:'flex', gap:8, flexWrap:'wrap', marginTop:14, alignItems:'center'}}>
              {selected && selectedCompany?.mode === 'flux' && (
                <button type="button" className="nb-btn primary" onClick={()=>{ setJobCompanyFilter(selectedCompany.name); scrollToOffers(); }}>
                  <span className="material-symbols-outlined" style={{fontSize:18}}>work</span>Offres directes {selectedCompany.name} ({jobs.filter(j => j.company.toLowerCase().includes(selectedCompany.name.toLowerCase())).length})
                </button>
              )}
              {selected && selectedCompany && selectedCompany.mode !== 'flux' && (
                <a className="nb-btn primary" href={selectedCompany.careersUrl} target="_blank" rel="noreferrer"><span className="material-symbols-outlined" style={{fontSize:18}}>work</span>Offres sur le site de {selectedCompany.name}</a>
              )}
              {selected && !selectedCompany && selected.website && (
                <a className="nb-btn primary" href={selected.website} target="_blank" rel="noreferrer"><span className="material-symbols-outlined" style={{fontSize:18}}>work</span>Site de l’entreprise (offres)</a>
              )}
              {selected && !selectedCompany && !selected.website && (
                <a className="nb-btn primary" href={jobsSearchUrl(`${queryRole || profile.targetRole} offres emploi ${selected.name}`, selected.city || searchCityForLinks)} target="_blank" rel="noreferrer"><span className="material-symbols-outlined" style={{fontSize:18}}>work</span>Offres de cette entreprise</a>
              )}
              {selected && <a className="nb-btn" href={googleMapsUrl(selected.name, selected.city || cityInput)} target="_blank" rel="noreferrer" style={{padding:'9px 12px'}} aria-label="Itinéraire"><span className="material-symbols-outlined" style={{fontSize:18}}>directions</span></a>}
              {selected && <button className="nb-btn" style={{padding:'9px 12px'}} onClick={()=>addToSuivi(selected)} aria-label="Ajouter au suivi"><span className="material-symbols-outlined" style={{fontSize:18}}>add</span>Suivi</button>}
              {selected && <button className="nb-btn yellow" style={{padding:'9px 12px'}} onClick={()=>toggleSaved(selected)} aria-label={isSaved(selected.id) ? 'Retirer des sauvegardées' : 'Sauvegarder'}><span className="material-symbols-outlined" style={{fontSize:18}}>{isSaved(selected.id) ? 'star' : 'star_border'}</span>{isSaved(selected.id) ? 'Sauvegardée' : 'Sauver'}</button>}
              {selected && selectedMatch && <a className="nb-btn mint" href={whatsappShareUrl(`CapHorizon Jobs Matches CI — Match ${selectedMatch.total}% : ${selected.name} (${selected.category})${selected.city ? ` à ${selected.city}` : ''}. ${selected.address || ''} Entreprise trouvée près de ${searchCityForLinks}.`)} target="_blank" rel="noreferrer"><span className="material-symbols-outlined" style={{fontSize:18}}>forum</span></a>}
            </div>
          </section>

          {/* Offres DIRECTES des entreprises : récupérées sur leurs sites carrières officiels */}
          <section className={`nb-card ${mobileTab !== 'offres' ? 'mobile-section-hidden' : ''}`} id="offres-directes" style={{padding:20, scrollMarginTop:90}}>
            <div style={{display:'flex', justifyContent:'space-between', gap:10, alignItems:'flex-start', flexWrap:'wrap'}}>
              <div style={{flex:'1 1 240px'}}>
                <h3 style={{margin:'0 0 4px', fontFamily:'"Wix Madefor Display",sans-serif', fontSize:18, fontWeight:700}}>Offres directes des entreprises</h3>
                <p style={{margin:0, color:'#434657', fontSize:14}}>Récupérées sur les <strong>sites carrières officiels</strong> des entreprises ivoiriennes, classées par ton match. « Postuler » t’emmène sur le site de l’entreprise — pas chez un intermédiaire.</p>
              </div>
              <button type="button" className="nb-btn" onClick={()=>loadJobs(true)} disabled={jobsLoading}><span className="material-symbols-outlined" style={{fontSize:18}}>refresh</span>{jobsLoading ? 'Actualisation…' : 'Actualiser'}</button>
            </div>
            {jobsSources.length > 0 && (
              <div style={{display:'flex', gap:8, flexWrap:'wrap', marginTop:12}}>
                {jobsSources.map((s:any) => (
                  <span key={s.source} className="nb-tag" style={{background: s.error ? '#FFE1E1' : '#CFF7EC'}}>{s.company} : {s.error ? 'source indisponible' : `${s.count} offre(s) CI`}</span>
                ))}
                {jobCompanyFilter && <button type="button" className="nb-tag" style={{background:'#FFD600', cursor:'pointer'}} onClick={()=>setJobCompanyFilter('')}>Entreprise : {jobCompanyFilter} ×</button>}
              </div>
            )}
            {jobsError && <p style={{fontSize:13, color:'#BA1A1A', margin:'10px 0 0', fontWeight:600}}>{jobsError}</p>}
            <div style={{display:'flex', flexDirection:'column', gap:10, marginTop:14}}>
              {scoredJobs.map(({ job, match }) => (
                <article key={job.id} className="nb-card-sm" style={{padding:14, boxShadow:'none', background:'#fff'}}>
                  <div style={{display:'flex', justifyContent:'space-between', gap:8, alignItems:'flex-start'}}>
                    <div style={{minWidth:0}}>
                      <div style={{fontWeight:800, fontSize:15}}>{job.title} {isSavedOffer(job.id) && <span style={{color:'#0047FF'}}>★</span>}</div>
                      <div style={{fontSize:12, color:'#434657', marginTop:2}}><strong>{job.company}</strong>{job.location ? ` · ${job.location}` : ''}{job.contract ? ` · ${job.contract}` : ''}</div>
                    </div>
                    <span className="nb-tag" style={{background: matchBadgeBg(match.total), whiteSpace:'nowrap'}}>{match.total}% match</span>
                  </div>
                  <div className="progress-track" style={{marginTop:10, height:10}}><div className="progress-fill" style={{width: `${match.total}%`, background: matchBadgeBg(match.total)}} /></div>
                  <ul style={{margin:'6px 0 0', paddingLeft:18, fontSize:12, color:'#434657', lineHeight:'17px'}}>
                    {match.reasons.slice(0,2).map((r,i) => <li key={i}>{r}</li>)}
                  </ul>
                  {plainText(job.description) && <p className="job-desc" style={{margin:'8px 0 0', fontSize:13, color:'#333', lineHeight:'19px'}}>{plainText(job.description)}</p>}
                  <div style={{fontSize:11, color:'#434657', marginTop:6}}>{plainText(job.source).replace(/\s*\(.*\)\s*$/, '')}{job.postedAt && !Number.isNaN(Date.parse(job.postedAt)) ? ` · maj ${new Date(job.postedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}</div>
                  <div style={{display:'flex', gap:8, flexWrap:'wrap', marginTop:10, alignItems:'center'}}>
                    <a className="nb-btn primary" href={job.url} target="_blank" rel="noreferrer" style={{padding:'9px 16px', flex:'1 1 150px', justifyContent:'center'}}><span className="material-symbols-outlined" style={{fontSize:18}}>send</span>Postuler</a>
                    <button type="button" className="nb-btn" style={{padding:'9px 12px'}} onClick={()=>addJobToSuivi(job)} aria-label="Ajouter au suivi"><span className="material-symbols-outlined" style={{fontSize:18}}>add</span>Suivi</button>
                    <button type="button" className="nb-btn yellow" style={{padding:'9px 12px'}} onClick={()=>toggleSavedOffer(job)} aria-label={isSavedOffer(job.id) ? 'Retirer des sauvegardées' : 'Sauvegarder'}><span className="material-symbols-outlined" style={{fontSize:18}}>{isSavedOffer(job.id) ? 'star' : 'star_border'}</span>{isSavedOffer(job.id) ? 'Sauvegardée' : 'Sauver'}</button>
                    <a className="nb-btn mint" href={whatsappShareUrl(`Offre ${job.company} : ${job.title}${job.location ? ` (${job.location})` : ''} — ${job.url}`)} target="_blank" rel="noreferrer" style={{padding:'9px 12px'}} aria-label="Partager sur WhatsApp"><span className="material-symbols-outlined" style={{fontSize:18}}>forum</span></a>
                  </div>
                </article>
              ))}
              {scoredJobs.length === 0 && !jobsLoading && (
                <div className="nb-card-sm" style={{padding:16, boxShadow:'none', background:'#FAF9F5'}}>
                  <div style={{fontWeight:800, marginBottom:6}}>Aucune offre directe pour ces critères pour le moment</div>
                  <p style={{margin:0, fontSize:14, color:'#434657', lineHeight:'21px'}}>
                    Élargis ta recherche (vide le mot-clé, choisis « Tous les contrats ») ou clique sur Actualiser. En attendant, les entreprises connectées ci-dessous ouvrent leurs offres sur <strong>leur propre site</strong>.
                  </p>
                </div>
              )}
              {jobsLoading && scoredJobs.length === 0 && <p style={{fontSize:14, color:'#434657', margin:0}}>Récupération des offres sur les sites des entreprises…</p>}
            </div>

            <h4 style={{margin:'20px 0 4px', fontFamily:'"Wix Madefor Display",sans-serif', fontSize:16, fontWeight:700}}>Entreprises ivoiriennes connectées</h4>
            <p style={{margin:'0 0 12px', color:'#434657', fontSize:13}}>Leurs offres arrivent ici dès que leur site carrières expose un flux exploitable ; en attendant, accès direct à leur espace recrutement officiel.</p>
            <div style={{display:'flex', flexDirection:'column', gap:8}}>
              {CI_COMPANIES.map(c => (
                <div key={c.name} className="nb-card-sm" style={{padding:12, boxShadow:'none', background:'#FAF9F5', display:'flex', justifyContent:'space-between', gap:10, alignItems:'center', flexWrap:'wrap'}}>
                  <span>
                    <strong style={{fontSize:14}}>{c.name}</strong>{' '}
                    <span className="nb-tag" style={{background: c.mode === 'flux' ? '#CFF7EC' : '#fff'}}>{c.mode === 'flux' ? 'Flux automatisé' : 'Site officiel'}</span>
                    <span style={{display:'block', fontSize:12, color:'#434657', marginTop:2}}>{c.note}</span>
                  </span>
                  {c.mode === 'flux'
                    ? <button type="button" className="nb-btn primary" style={{padding:'8px 12px'}} onClick={()=>{ setJobCompanyFilter(c.name); scrollToOffers(); }}><span className="material-symbols-outlined" style={{fontSize:18}}>work</span>Voir leurs offres ici</button>
                    : <a className="nb-btn" href={c.careersUrl} target="_blank" rel="noreferrer" style={{padding:'8px 12px'}}><span className="material-symbols-outlined" style={{fontSize:18}}>open_in_new</span>Leurs offres sur leur site</a>}
                </div>
              ))}
            </div>
                      <h4 style={{margin:'20px 0 4px', fontFamily:'"Wix Madefor Display",sans-serif', fontSize:16, fontWeight:700}}>Sites connectés pour tes recherches ({jobSources.length})</h4>
            <p style={{margin:'0 0 10px', color:'#434657', fontSize:13}}>Sources consultées par le backend : flux direct quand il existe, sinon portail officiel ou site emploi ivoirien ouvert avec ta recherche pré-remplie (métier + ville ci-dessus).</p>
            <div style={{display:'flex', flexDirection:'column', gap:6, maxHeight:300, overflow:'auto', paddingRight:4}}>
              {jobSources.map((s: any) => {
                const url = String(s.searchUrl || s.url).replace('{q}', encodeURIComponent(queryRole || profile.targetRole || '')).replace('{ville}', encodeURIComponent(searchCityForLinks));
                const modeLabel = s.mode === 'flux' ? 'Flux direct' : s.mode === 'portail' ? 'Portail entreprise' : 'Site emploi';
                return (
                  <a key={s.name} href={url} target="_blank" rel="noreferrer" className="nb-card-sm" style={{padding:'10px 12px', boxShadow:'none', background:'#fff', display:'flex', justifyContent:'space-between', gap:10, alignItems:'center'}}>
                    <span style={{minWidth:0}}>
                      <strong style={{fontSize:13}}>{s.name}</strong>
                      <span style={{display:'block', fontSize:11, color:'#434657'}}>{s.category}{s.note ? ` · ${s.note}` : ''}</span>
                    </span>
                    <span style={{display:'flex', gap:6, alignItems:'center', flexShrink:0}}>
                      <span className="nb-tag" style={{background: s.mode === 'flux' ? '#CFF7EC' : '#fff'}}>{modeLabel}</span>
                      <span className="material-symbols-outlined" style={{fontSize:18}} aria-hidden="true">open_in_new</span>
                    </span>
                  </a>
                );
              })}
              {jobSources.length === 0 && <p style={{fontSize:13, color:'#434657', margin:0}}>Chargement des sources connectées…</p>}
            </div>
</section>

          {/* Entreprises sauvegardées */}
          <Section title="Mes entreprises sauvegardées" icon="star" className={mobileTab !== 'outils' ? 'mobile-section-hidden' : ''} right={saved.length > 0 ? <span className="nb-tag" style={{background:'#FFD600'}}>{saved.length}</span> : undefined}>
            {saved.length === 0 ? (
              <p style={{margin:0, fontSize:14, color:'#434657', lineHeight:'21px'}}>Clique sur « Sauver » sur une fiche entreprise pour la retrouver ici, même après avoir changé de ville dans la recherche.</p>
            ) : (
              <div style={{display:'flex', flexDirection:'column', gap:8}}>
                {saved.map(s => (
                  <div key={s.id} className="nb-card-sm" style={{padding:12, boxShadow:'none', background:'#FAF9F5', display:'flex', justifyContent:'space-between', gap:10, alignItems:'center', flexWrap:'wrap'}}>
                    <span style={{minWidth:0, flex:'1 1 180px'}}>
                      <strong style={{fontSize:14}}>★ {s.name}</strong>
                      <span style={{display:'block', fontSize:12, color:'#434657'}}>{s.category}{s.city ? ` · ${s.city}` : ''}</span>
                    </span>
                    <button type="button" className="nb-btn ghost" style={{color:'#BA1A1A', padding:'6px 8px'}} aria-label={`Retirer ${s.name}`} onClick={()=>setSaved(prev=>prev.filter(x=>x.id!==s.id))}><span className="material-symbols-outlined" style={{fontSize:18}}>delete</span></button>
                  </div>
                ))}
              </div>
            )}
          </Section>

          {/* Alertes de recherche */}
          <Section title="Alertes de recherche (CI)" icon="notifications_active" className={mobileTab !== 'outils' ? 'mobile-section-hidden' : ''}>
            <p style={{margin:'0 0 14px', color:'#434657', fontSize:14}}>Enregistre une recherche-type et relance-la en un clic dans les offres directes des entreprises. (Conservées sur cet appareil pour l’instant.)</p>
            <form onSubmit={createAlert}>
              <div className="field-row">
                <div className="field"><label className="nb-label">Mot-clé / métier</label><input className="nb-input" value={alertKeyword} onChange={e=>setAlertKeyword(e.target.value)} placeholder="Ex. comptable junior" /></div>
                <div className="field"><label className="nb-label">Ville</label><input className="nb-input" value={alertCity} onChange={e=>setAlertCity(e.target.value)} placeholder="Ex. Abidjan" /></div>
              </div>
              <div className="field-row">
                <div className="field"><label className="nb-label">Contrat</label>
                  <NbSelect value={prefs.contract} onChange={v=>setPrefs(p=>({...p, contract: v as JobMatchPrefs['contract']}))} ariaLabel="Contrat de l’alerte"
                    options={CI_CONTRACTS} />
                </div>
                <div className="field"><label className="nb-label">Fréquence souhaitée</label>
                  <NbSelect value={alertFreq} onChange={setAlertFreq} ariaLabel="Fréquence souhaitée"
                    options={['Chaque jour', 'Chaque semaine', 'Quand une offre correspond']} />
                </div>
              </div>
              <button type="submit" className="nb-btn primary"><span className="material-symbols-outlined" style={{fontSize:18}}>notifications_active</span>Créer l’alerte</button>
            </form>
            {alerts.length > 0 && (
              <div style={{display:'flex', flexDirection:'column', gap:8, marginTop:14}}>
                {alerts.map(a => (
                  <div key={a.id} className="nb-card-sm" style={{padding:12, boxShadow:'none', background:'#FAF9F5'}}>
                    <div style={{display:'flex', justifyContent:'space-between', gap:10, alignItems:'flex-start'}}>
                      <div>
                        <strong style={{fontSize:14}}>{a.keyword}</strong>
                        <div style={{fontSize:12, color:'#434657', marginTop:2}}>{a.city} · {a.contract} · {a.freq} · créée le {a.createdAt}</div>
                      </div>
                      <button type="button" className="nb-btn ghost" style={{color:'#BA1A1A', padding:'6px 8px'}} aria-label="Supprimer l’alerte" onClick={()=>setAlerts(prev=>prev.filter(x=>x.id!==a.id))}><span className="material-symbols-outlined" style={{fontSize:18}}>delete</span></button>
                    </div>
                    <div style={{display:'flex', gap:8, flexWrap:'wrap', marginTop:8}}>
                      <button type="button" className="nb-btn" style={{padding:'8px 12px'}} onClick={()=>{ setQueryRole(a.keyword); setCityInput(a.city); setJobCompanyFilter(''); scrollToOffers(); loadJobs(true); }}><span className="material-symbols-outlined" style={{fontSize:18}}>search</span>Relancer dans les offres directes</button>
                      <a className="nb-btn mint" href={whatsappShareUrl(`Alerte emploi CI : ${a.keyword} à ${a.city} (${a.contract}). À vérifier sur les sites d’emploi ivoiriens.`)} target="_blank" rel="noreferrer" style={{padding:'8px 12px'}}><span className="material-symbols-outlined" style={{fontSize:18}}>forum</span>Partager</a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Section>

          {/* Budget réel en FCFA */}
          <Section title="Conseiller « salaire réel » — FCFA" icon="account_balance_wallet" className={mobileTab !== 'outils' ? 'mobile-section-hidden' : ''}>
            <p style={{margin:'0 0 16px', color:'#434657', fontSize:14}}>Estime ce qu’il te reste vraiment en Côte d’Ivoire (transport SOTRA / woro-woro / taxi, logement, nourriture) et si une offre tient ton objectif d’épargne.</p>
            <div className="field-row">
              <div className="field"><label className="nb-label">Salaire net (FCFA/mois)</label><input className="nb-input" type="number" value={salary} onChange={e=>setSalary(Number(e.target.value))} /></div>
              <div className="field"><label className="nb-label">Transport (FCFA/mois)</label><input className="nb-input" type="number" value={transport} onChange={e=>setTransport(Number(e.target.value))} /><div className="helper">SOTRA, woro-woro, taxi, carburant…</div></div>
            </div>
            <div className="field-row">
              <div className="field"><label className="nb-label">Logement (FCFA/mois)</label><input className="nb-input" type="number" value={housing} onChange={e=>setHousing(Number(e.target.value))} /><div className="helper">0 si hébergé en famille.</div></div>
              <div className="field"><label className="nb-label">Nourriture (FCFA/mois)</label><input className="nb-input" type="number" value={food} onChange={e=>setFood(Number(e.target.value))} /></div>
            </div>
            <div className="field-row">
              <div className="field"><label className="nb-label">Autres charges (FCFA/mois)</label><input className="nb-input" type="number" value={other} onChange={e=>setOther(Number(e.target.value))} /></div>
              <div className="field"><label className="nb-label">Objectif épargne (FCFA/mois)</label><input className="nb-input" type="number" value={savings} onChange={e=>setSavings(Number(e.target.value))} /></div>
            </div>

            <div className="nb-card-sm" style={{padding:16, boxShadow:'none', background:'#FAF9F5'}}>
              <div style={{display:'grid', gridTemplateColumns:'1fr auto', gap:8, fontSize:14}}>
                <span>Salaire net</span><strong>{formatFCFA(salary)}</strong>
                <span>− Transport</span><strong>- {formatFCFA(transport)}</strong>
                <span style={{borderTop:'1px solid #D9D7CF', paddingTop:8}}>Reste après transport</span><strong style={{borderTop:'1px solid #D9D7CF', paddingTop:8}}>{formatFCFA(afterTransport)}</strong>
                <span>− Charges (logement + nourriture + autres)</span><strong>- {formatFCFA(charges)}</strong>
                <span style={{borderTop:'1px solid #D9D7CF', paddingTop:8}}>Reste après charges</span><strong style={{borderTop:'1px solid #D9D7CF', paddingTop:8, color: afterCharges >= 0 ? '#116B54' : '#BA1A1A'}}>{formatFCFA(afterCharges)}</strong>
                <span>− Objectif épargne</span><strong>- {formatFCFA(savings)}</strong>
                <span style={{borderTop:'2px solid #111', paddingTop:8, fontWeight:800}}>Reste pour vivre</span><strong style={{borderTop:'2px solid #111', paddingTop:8, fontSize:18, color: afterSavings >= 0 ? '#116B54' : '#BA1A1A'}}>{formatFCFA(afterSavings)}</strong>
              </div>
            </div>

            <div className="nb-card-sm" style={{padding:14, marginTop:14, background: viable ? '#F2FFF8' : '#FFF6F6', borderColor:'#111', boxShadow:'none'}}>
              <div style={{fontWeight:800, marginBottom:4}}>{salary === 0 ? 'Renseigne ton salaire pour tester une offre' : viable ? 'Offre tenable avec ton objectif' : 'Offre trop juste pour ton objectif'}</div>
              <div style={{fontSize:13, color:'#333', lineHeight:'20px'}}>
                {salary === 0
                  ? 'Indique un salaire net en FCFA pour voir le reste à vivre réel à Abidjan ou dans ta ville.'
                  : viable
                    ? `Tu peux épargner ${formatFCFA(savings)}/mois et il te reste ${formatFCFA(afterSavings)} pour vivre.`
                    : `Il te manque ${formatFCFA(Math.abs(afterSavings))}/mois pour atteindre ton objectif d’épargne. Pistes : réduire le transport (poste plus proche de ta commune, hybride), négocier le salaire, ou viser ${formatFCFA(salary + Math.abs(afterSavings))} net pour tenir ton plan.`}
              </div>
            </div>
          </Section>
        </div>
      </div>

      <div className={mobileTab !== 'carte' ? 'mobile-section-hidden' : ''}>
        <section className="nb-card" style={{ padding: 20 }}>
          <h3 style={{ margin: '0 0 4px', fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 20, fontWeight: 700 }}>Universités & Lycées — Côte d’Ivoire</h3>
          <p style={{ margin: '0 0 14px', color: '#434657', fontSize: 14 }}>Pages dédiées avec leur propre carte : après le BAC (universités et grandes écoles filtrées par série, ville et notes), ou après la 3ᵉ (lycées autour de chez toi).</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <NavLink to="/universites" className="nb-btn primary" style={{ padding: '9px 12px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>account_balance</span>Rechercher une université</NavLink>
            <NavLink to="/lycees" className="nb-btn yellow" style={{ padding: '9px 12px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>school</span>Rechercher un lycée</NavLink>
          </div>
        </section>
      </div>
    </div>
  );
}
