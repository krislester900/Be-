import { useState } from 'react';
import type { Goal, Application } from '../lib/types';
import { uid } from '../lib/storage';

const statusLabel: Record<Goal['status'], string> = { todo: 'À faire', doing: 'En cours', done: 'Terminé' };
const statusColor: Record<Goal['status'], string> = { todo: '#F2F0E8', doing: '#DDE1FF', done: '#CFF7EC' };
const appColor: Record<Application['status'], string> = { 'à postuler': '#F2F0E8', 'envoyée': '#DDE1FF', 'entretien': '#FFF3BF', 'offre': '#CFF7EC', 'refus': '#FFDAD8' };

export default function Suivi({ goals, applications, onGoalsChange, onApplicationsChange }: {
  goals: Goal[]; applications: Application[];
  onGoalsChange: (g: Goal[]) => void; onApplicationsChange: (a: Application[]) => void;
}) {
  const [tab, setTab] = useState<'objectifs'|'candidatures'>('objectifs');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<Goal['category']>('emploi');
  const [due, setDue] = useState('');

  function addGoal(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    onGoalsChange([{ id: uid('goal'), title: title.trim(), category, status: 'todo', due }, ...goals]);
    setTitle(''); setDue('');
  }
  function toggleGoal(id: string) {
    onGoalsChange(goals.map(g => g.id === id ? { ...g, status: g.status === 'done' ? 'todo' : g.status === 'todo' ? 'doing' : 'done' } : g));
  }
  function removeGoal(id: string) { onGoalsChange(goals.filter(g => g.id !== id)); }

  function updateApp(id: string, patch: Partial<Application>) { onApplicationsChange(applications.map(a => a.id===id ? {...a, ...patch} : a)); }
  function removeApp(id: string) { onApplicationsChange(applications.filter(a => a.id !== id)); }
  function addApp() {
    onApplicationsChange([{ id: uid('app'), role: 'Nouveau poste', company: '', city: '', salary: 0, status: 'à postuler', date: new Date().toISOString().slice(0,10), note: '' }, ...applications]);
  }

  const done = goals.filter(g=>g.status==='done').length;
  const pct = goals.length ? Math.round((done/goals.length)*100) : 0;

  return (
    <div className="page-grid">
      <div className="section-head">
        <div>
          <h2 className="section-title">Mon suivi</h2>
          <p className="section-sub">Tes objectifs, tes étapes et tes candidatures — au même endroit.</p>
        </div>
      </div>

      <div className="stat-row" style={{gridTemplateColumns:'repeat(3, minmax(0,1fr))'}}>
        <div className="nb-card stat-card">
          <div className="stat-label">Progression globale</div>
          <div className="stat-value">{pct}%</div>
          <div className="progress-track" style={{marginTop:10}}><div className="progress-fill" style={{width:`${pct}%`}} /></div>
          <div className="stat-note">{done}/{goals.length} objectifs terminés</div>
        </div>
        <div className="nb-card stat-card">
          <div className="stat-label">Objectifs en cours</div>
          <div className="stat-value">{goals.filter(g=>g.status==='doing').length}</div>
          <div className="stat-note">{goals.filter(g=>g.status==='todo').length} à faire</div>
        </div>
        <div className="nb-card stat-card">
          <div className="stat-label">Candidatures</div>
          <div className="stat-value">{applications.length}</div>
          <div className="stat-note">{applications.filter(a=>a.status==='entretien').length} entretien(s) · {applications.filter(a=>a.status==='offre').length} offre(s)</div>
        </div>
      </div>

      <div style={{display:'flex', gap:8, flexWrap:'wrap'}}>
        <button className={`nb-btn ${tab==='objectifs'?'primary':''}`} onClick={()=>setTab('objectifs')}>Objectifs</button>
        <button className={`nb-btn ${tab==='candidatures'?'primary':''}`} onClick={()=>setTab('candidatures')}>Candidatures</button>
      </div>

      {tab === 'objectifs' && (
        <div className="two-col">
          <section className="nb-card" style={{padding:20}}>
            <h3 style={{margin:'0 0 12px', fontFamily:'"Wix Madefor Display",sans-serif', fontSize:20, fontWeight:700}}>Mes objectifs</h3>
            <div style={{display:'flex', flexDirection:'column', gap:10}}>
              {goals.map(g => (
                <div key={g.id} className="nb-card-sm" style={{padding:14, boxShadow:'none', display:'flex', gap:12, alignItems:'flex-start', justifyContent:'space-between'}}>
                  <div style={{display:'flex', gap:12, alignItems:'flex-start'}}>
                    <button onClick={()=>toggleGoal(g.id)} className="icon-btn" style={{width:36, height:36, boxShadow:'none', flexShrink:0}} aria-label="Changer le statut">
                      <span className="material-symbols-outlined" style={{fontSize:20}}>{g.status==='done' ? 'check_circle' : g.status==='doing' ? 'pending' : 'radio_button_unchecked'}</span>
                    </button>
                    <div>
                      <div style={{fontWeight:700, fontSize:14, textDecoration: g.status==='done' ? 'line-through' : 'none', color: g.status==='done' ? '#666' : '#111'}}>{g.title}</div>
                      <div style={{fontSize:12, color:'#434657', marginTop:4}}>{g.category} · échéance {g.due || '—'}</div>
                    </div>
                  </div>
                  <div style={{display:'flex', gap:8, alignItems:'center'}}>
                    <span className="nb-tag" style={{background: statusColor[g.status]}}>{statusLabel[g.status]}</span>
                    <button className="nb-btn ghost" style={{padding:'4px 8px', color:'#BA1A1A'}} onClick={()=>removeGoal(g.id)} aria-label="Supprimer"><span className="material-symbols-outlined" style={{fontSize:18}}>delete</span></button>
                  </div>
                </div>
              ))}
              {goals.length === 0 && <p style={{color:'#434657'}}>Aucun objectif. Ajoute ton premier pas à droite.</p>}
            </div>
          </section>

          <section className="nb-card" style={{padding:20}}>
            <h3 style={{margin:'0 0 12px', fontFamily:'"Wix Madefor Display",sans-serif', fontSize:20, fontWeight:700}}>Ajouter un objectif</h3>
            <form onSubmit={addGoal}>
              <div className="field"><label className="nb-label">Intitulé</label><input className="nb-input" value={title} onChange={e=>setTitle(e.target.value)} placeholder="Ex. Postuler à 5 offres cette semaine" /></div>
              <div className="field-row">
                <div className="field">
                  <label className="nb-label">Catégorie</label>
                  <select className="nb-input" value={category} onChange={e=>setCategory(e.target.value as Goal['category'])}>
                    <option value="emploi">Emploi</option>
                    <option value="orientation">Orientation</option>
                    <option value="competences">Compétences</option>
                    <option value="budget">Budget</option>
                  </select>
                </div>
                <div className="field"><label className="nb-label">Échéance</label><input className="nb-input" type="date" value={due} onChange={e=>setDue(e.target.value)} /></div>
              </div>
              <button type="submit" className="nb-btn primary"><span className="material-symbols-outlined" style={{fontSize:18}}>add</span>Ajouter l’objectif</button>
            </form>
            <div className="nb-card-sm" style={{padding:14, marginTop:16, background:'#FAF9F5', boxShadow:'none'}}>
              <div style={{fontWeight:700, marginBottom:6}}>Astuce</div>
              <div style={{fontSize:13, color:'#434657'}}>Clique sur le rond d’un objectif pour changer son statut (à faire → en cours → terminé).</div>
            </div>
          </section>
        </div>
      )}

      {tab === 'candidatures' && (
        <section className="nb-card" style={{padding:20}}>
          <div style={{display:'flex', justifyContent:'space-between', gap:10, alignItems:'center', marginBottom:14, flexWrap:'wrap'}}>
            <h3 style={{margin:0, fontFamily:'"Wix Madefor Display",sans-serif', fontSize:20, fontWeight:700}}>Mes candidatures</h3>
            <button className="nb-btn" onClick={addApp}><span className="material-symbols-outlined" style={{fontSize:18}}>add</span>Ajouter</button>
          </div>
          <div style={{display:'flex', flexDirection:'column', gap:12}}>
            {applications.map(a => (
              <div key={a.id} className="nb-card-sm" style={{padding:14, boxShadow:'none'}}>
                <div className="field-row" style={{marginBottom:8}}>
                  <div className="field" style={{marginBottom:0}}><label className="nb-label">Poste</label><input className="nb-input" value={a.role} onChange={e=>updateApp(a.id,{role:e.target.value})} /></div>
                  <div className="field" style={{marginBottom:0}}><label className="nb-label">Entreprise</label><input className="nb-input" value={a.company} onChange={e=>updateApp(a.id,{company:e.target.value})} /></div>
                </div>
                <div className="field-row" style={{marginBottom:8}}>
                  <div className="field" style={{marginBottom:0}}><label className="nb-label">Ville</label><input className="nb-input" value={a.city} onChange={e=>updateApp(a.id,{city:e.target.value})} /></div>
                  <div className="field" style={{marginBottom:0}}><label className="nb-label">Salaire (FCFA/mois)</label><input className="nb-input" type="number" value={a.salary} onChange={e=>updateApp(a.id,{salary:Number(e.target.value)})} /></div>
                </div>
                <div className="field-row" style={{marginBottom:8}}>
                  <div className="field" style={{marginBottom:0}}>
                    <label className="nb-label">Statut</label>
                    <select className="nb-input" value={a.status} onChange={e=>updateApp(a.id,{status:e.target.value as Application['status']})}>
                      <option value="à postuler">À postuler</option>
                      <option value="envoyée">Envoyée</option>
                      <option value="entretien">Entretien</option>
                      <option value="offre">Offre</option>
                      <option value="refus">Refus</option>
                    </select>
                  </div>
                  <div className="field" style={{marginBottom:0}}><label className="nb-label">Date</label><input className="nb-input" type="date" value={a.date} onChange={e=>updateApp(a.id,{date:e.target.value})} /></div>
                </div>
                <div className="field" style={{marginBottom:0}}><label className="nb-label">Note</label><input className="nb-input" value={a.note} onChange={e=>updateApp(a.id,{note:e.target.value})} placeholder="Prochaine étape..." /></div>
                <div style={{display:'flex', justifyContent:'space-between', marginTop:10, alignItems:'center'}}>
                  <span className="nb-tag" style={{background: appColor[a.status]}}>{a.status}</span>
                  <button className="nb-btn ghost" style={{padding:'6px 8px', color:'#BA1A1A'}} onClick={()=>removeApp(a.id)}><span className="material-symbols-outlined" style={{fontSize:18}}>delete</span>Supprimer</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
