import { Link } from 'react-router-dom';
import type { AppState } from '../lib/storage';

function pct(goals: AppState['goals']) {
  if (!goals.length) return 0;
  const done = goals.filter(g => g.status === 'done').length;
  return Math.round((done / goals.length) * 100);
}

export default function Dashboard({ state }: { state: AppState }) {
  const { profile, goals, applications } = state;
  const name = profile.firstName || 'toi';
  const progress = pct(goals);
  const nextGoals = goals.filter(g => g.status !== 'done').slice(0, 3);
  const recentApps = applications.slice(0, 3);
  const budgetReste = profile.targetSalary - profile.transportMonthly - profile.housingMonthly - profile.foodMonthly - profile.otherMonthly;
  const budgetOk = budgetReste >= profile.savingsGoal;

  return (
    <div className="page-grid">
      <section className="nb-card" style={{padding:20, background:'linear-gradient(135deg,#FFFFFF 0%,#FFFBE6 100%)'}}>
        <div style={{display:'flex', justifyContent:'space-between', gap:16, flexWrap:'wrap', alignItems:'flex-start'}}>
          <div style={{flex:'1 1 320px', minWidth:0}}>
            <div className="nb-tag" style={{background:'#FFD600', marginBottom:10}}>Ton espace</div>
            <h2 className="dash-hero-title">
              Salut {name}, on trace ton cap. 
            </h2>
            <p style={{margin:0, color:'#434657', maxWidth:680, fontSize:15, lineHeight:'22px'}}>
              CapHorizon t’aide à trouver un emploi adapté, choisir une orientation qui te ressemble, et construire un plan concret — budget compris.
            </p>
            <div className="head-actions" style={{marginTop:16}}>
              <Link to="/profil" className="nb-btn primary"><span className="material-symbols-outlined" style={{fontSize:18}}>person</span>Compléter mon profil</Link>
              <Link to="/cv" className="nb-btn yellow"><span className="material-symbols-outlined" style={{fontSize:18}}>description</span>Créer mon CV</Link>
              <Link to="/agent" className="nb-btn"><span className="material-symbols-outlined" style={{fontSize:18}}>smart_toy</span>Parler à l’agent</Link>
            </div>
          </div>
          <div className="nb-card-sm dash-hero-goal">
            <div style={{fontSize:12, fontWeight:700, color:'#434657', fontFamily:'"Source Code Pro",monospace', textTransform:'uppercase'}}>Objectif principal</div>
            <div style={{fontWeight:800, fontSize:18, marginTop:8, fontFamily:'"Wix Madefor Display",sans-serif'}}>{profile.targetRole || 'Définir un objectif'}</div>
            <div style={{fontSize:13, color:'#434657', marginTop:6}}><span className="material-symbols-outlined" style={{fontSize:14, verticalAlign:'-2px'}}>location_on</span> {profile.city || 'Ville à préciser'} · {profile.targetSalary ? `${profile.targetSalary.toLocaleString('fr-FR')} FCFA/mois visé` : 'Salaire à préciser'}</div>
          </div>
        </div>
      </section>

      <div className="stat-row">
        <div className="nb-card stat-card">
          <div className="stat-label">Progression</div>
          <div className="stat-value">{progress}%</div>
          <div className="progress-track" style={{marginTop:10}}><div className="progress-fill" style={{width:`${progress}%`}}></div></div>
          <div className="stat-note">{goals.filter(g=>g.status==='done').length}/{goals.length} objectifs atteints</div>
        </div>
        <div className="nb-card stat-card" style={{background:'#F3FFFA'}}>
          <div className="stat-label">Candidatures</div>
          <div className="stat-value">{applications.length}</div>
          <div className="stat-note">{applications.filter(a=>a.status==='entretien').length} en entretien · {applications.filter(a=>a.status==='à postuler').length} à postuler</div>
        </div>
        <div className="nb-card stat-card" style={{background:'#FFFDF0'}}>
          <div className="stat-label">Salaire visé</div>
          <div className="stat-value">{profile.targetSalary ? `${profile.targetSalary.toLocaleString('fr-FR')} FCFA` : '—'}</div>
          <div className="stat-note">{profile.targetSalary ? `net / mois · ${profile.workMode}` : 'à définir dans ton profil'}</div>
        </div>
        <div className="nb-card stat-card" style={{background: (profile.targetSalary ? (budgetOk ? '#F2FFF8' : '#FFF6F6') : '#fff')}}>
          <div className="stat-label">Reste après charges</div>
          <div className="stat-value" style={{color: !profile.targetSalary ? '#111' : (budgetOk ? '#116B54' : '#BA1A1A')}}>{profile.targetSalary ? `${budgetReste.toLocaleString('fr-FR')} FCFA` : '—'}</div>
          <div className="stat-note">{profile.targetSalary ? (budgetOk ? `Épargne possible (objectif ${profile.savingsGoal.toLocaleString('fr-FR')} FCFA)` : `Sous l’objectif d’épargne (${profile.savingsGoal.toLocaleString('fr-FR')} FCFA)`) : 'Renseigne ton salaire et tes charges'}</div>
        </div>
      </div>

      <div className="two-col">
        <section className="nb-card" style={{padding:20}}>
          <div style={{display:'flex', justifyContent:'space-between', alignItems:'flex-start', gap:10, marginBottom:14}}>
            <div style={{minWidth:0}}>
              <h3 style={{margin:0, fontFamily:'"Wix Madefor Display",sans-serif', fontSize:20, fontWeight:700}}>Prochaines étapes</h3>
              <p className="section-sub" style={{marginTop:4}}>Ce qui te rapproche de ton objectif.</p>
            </div>
            <Link to="/suivi" className="nb-btn ghost" style={{flexShrink:0, whiteSpace:'nowrap'}}>Voir tout <span className="material-symbols-outlined" style={{fontSize:18}}>arrow_forward</span></Link>
          </div>
          <div style={{display:'flex', flexDirection:'column', gap:10}}>
            {nextGoals.map(g => (
              <div key={g.id} className="nb-card-sm" style={{padding:14, display:'flex', alignItems:'center', justifyContent:'space-between', gap:10, flexWrap:'wrap', boxShadow:'none'}}>
                <div style={{display:'flex', alignItems:'center', gap:10, flex:'1 1 180px', minWidth:0}}>
                  <span className="material-symbols-outlined" style={{color: g.status==='doing' ? '#0047FF' : '#434657', flexShrink:0}}>{g.status==='doing' ? 'pending' : 'radio_button_unchecked'}</span>
                  <div style={{minWidth:0}}>
                    <div style={{fontWeight:700, fontSize:14}}>{g.title}</div>
                    <div style={{fontSize:12, color:'#434657', marginTop:2}}>{g.category} · échéance {g.due || '—'}</div>
                  </div>
                </div>
                <span className="nb-tag" style={{background: g.status==='doing' ? '#DDE1FF' : '#F2F0E8'}}>{g.status === 'doing' ? 'en cours' : 'à faire'}</span>
              </div>
            ))}
            {nextGoals.length === 0 && <p style={{color:'#434657'}}>Aucun objectif en cours. <Link to="/suivi" style={{textDecoration:'underline'}}>Ajoute-en un</Link>.</p>}
          </div>
        </section>

        <section className="nb-card" style={{padding:20}}>
          <div style={{display:'flex', justifyContent:'space-between', alignItems:'flex-start', gap:10, marginBottom:14}}>
            <div style={{minWidth:0}}>
              <h3 style={{margin:0, fontFamily:'"Wix Madefor Display",sans-serif', fontSize:20, fontWeight:700}}>Candidatures récentes</h3>
              <p className="section-sub" style={{marginTop:4}}>Où tu en es.</p>
            </div>
            <Link to="/suivi" className="nb-btn ghost" style={{flexShrink:0, whiteSpace:'nowrap'}}>Gérer</Link>
          </div>
          <div style={{display:'flex', flexDirection:'column', gap:10}}>
            {recentApps.map(a => (
              <div key={a.id} className="nb-card-sm" style={{padding:14, boxShadow:'none'}}>
                <div style={{display:'flex', justifyContent:'space-between', gap:8, alignItems:'flex-start', flexWrap:'wrap'}}>
                  <div style={{minWidth:0, flex:'1 1 160px'}}>
                    <div style={{fontWeight:700, fontSize:14}}>{a.role}</div>
                    <div style={{fontSize:12, color:'#434657', marginTop:2}}>{a.company} · {a.city}</div>
                  </div>
                  <span className="nb-tag" style={{background: a.status==='entretien' ? '#CFF7EC' : a.status==='offre' ? '#E6F9C8' : '#F2F0E8'}}>{a.status}</span>
                </div>
              </div>
            ))}
            {recentApps.length === 0 && <p style={{color:'#434657'}}>Aucune candidature pour l’instant. <Link to="/emploi" style={{textDecoration:'underline'}}>Explorer les offres</Link>.</p>}
          </div>
        </section>
      </div>

      <section className="nb-card" style={{padding:20}}>
        <div className="section-head">
          <div>
            <h3 style={{margin:0, fontFamily:'"Wix Madefor Display",sans-serif', fontSize:20, fontWeight:700}}>Par où commencer ?</h3>
            <p className="section-sub">Les fondations de ton parcours.</p>
          </div>
        </div>
        <div className="three-col">
          <Link to="/profil" className="nb-card-sm" style={{padding:18, display:'block', boxShadow:'none'}}>
            <div className="nb-tag" style={{background:'#DDE1FF', marginBottom:10}}>1. Profil</div>
            <div style={{fontWeight:800, fontSize:16, marginBottom:6}}>Renseigne ton profil</div>
            <div style={{fontSize:13, color:'#434657'}}>Diplôme, compétences, objectifs, ville et salaire visé pour personnaliser les conseils.</div>
          </Link>
          <Link to="/cv" className="nb-card-sm" style={{padding:18, display:'block', boxShadow:'none'}}>
            <div className="nb-tag" style={{background:'#FFD600', marginBottom:10}}>2. CV</div>
            <div style={{fontWeight:800, fontSize:16, marginBottom:6}}>Construis ton CV</div>
            <div style={{fontSize:13, color:'#434657'}}>Un modèle prêt à l’emploi, rempli avec ton profil, exportable en PDF.</div>
          </Link>
          <Link to="/emploi" className="nb-card-sm" style={{padding:18, display:'block', boxShadow:'none'}}>
            <div className="nb-tag" style={{background:'#CFF7EC', marginBottom:10}}>3. Opportunités</div>
            <div style={{fontWeight:800, fontSize:16, marginBottom:6}}>Trouve un emploi adapté</div>
            <div style={{fontSize:13, color:'#434657'}}>Offres proches, budget réel (transport, charges, épargne) et plan d’action.</div>
          </Link>
        </div>
      </section>
    </div>
  );
}
