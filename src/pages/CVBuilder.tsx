import { useState } from 'react';
import type { Profile, Experience, Education, CVStyle } from '../lib/types';
import { uid } from '../lib/storage';
import NbSelect from '../components/NbSelect';

function emptyExp(): Experience { return { id: uid('exp'), title: '', company: '', location: '', start: '', end: '', current: false, description: '' }; }
function emptyEdu(): Education { return { id: uid('edu'), degree: '', school: '', location: '', start: '', end: '', description: '' }; }

export default function CVBuilder({ profile, cvStyle, onProfileChange, onStyleChange }: {
  profile: Profile; cvStyle: CVStyle;
  onProfileChange: (p: Profile) => void; onStyleChange: (s: CVStyle) => void;
}) {
  const [form, setForm] = useState<Profile>(profile);
  const [style, setStyle] = useState<CVStyle>(cvStyle);
  const [saved, setSaved] = useState(false);
  const [mobileView, setMobileView] = useState<'edit' | 'preview'>('edit');

  function set<K extends keyof Profile>(key: K, value: Profile[K]) { setSaved(false); setForm(f => ({ ...f, [key]: value })); }
  function save() { onProfileChange(form); onStyleChange(style); setSaved(true); setTimeout(()=>setSaved(false), 2500); }

  function updateExp(id: string, patch: Partial<Experience>) { set('experiences', form.experiences.map(e => e.id===id ? {...e, ...patch} : e)); }
  function updateEdu(id: string, patch: Partial<Education>) { set('education', form.education.map(e => e.id===id ? {...e, ...patch} : e)); }

  const fullName = [form.firstName, form.lastName].filter(Boolean).join(' ') || 'Ton Nom';
  const contact = [form.email, form.phone, form.city].filter(Boolean).join(' · ');

  const accent = style.accent || '#0047FF';
  const template = style.template;

  return (
    <div className="page-grid">
      <div className="section-head">
        <div>
          <h2 className="section-title">Constructeur de CV</h2>
          <p className="section-sub">Remplis tes infos, choisis un modèle, puis exporte en PDF. Le CV se base sur ton profil.</p>
        </div>
        <div className="head-actions">
          {saved && <span className="nb-tag" style={{background:'#CFF7EC', alignSelf:'center'}}>Enregistré</span>}
          <button className="nb-btn" onClick={save}><span className="material-symbols-outlined" style={{fontSize:18}}>save</span>Enregistrer</button>
          <button className="nb-btn primary" onClick={() => { save(); setTimeout(() => window.print(), 150); }}>
            <span className="material-symbols-outlined" style={{fontSize:18}}>download</span>Exporter en PDF
          </button>
        </div>
      </div>

      <div className="mobile-only mob-tabs" role="tablist" aria-label="Mode CV mobile">
        <button type="button" className={`nb-btn ${mobileView === 'edit' ? 'primary' : ''}`} onClick={() => setMobileView('edit')}>
          <span className="material-symbols-outlined" style={{fontSize:18}}>edit</span>Éditer
        </button>
        <button type="button" className={`nb-btn ${mobileView === 'preview' ? 'primary' : ''}`} onClick={() => setMobileView('preview')}>
          <span className="material-symbols-outlined" style={{fontSize:18}}>visibility</span>Aperçu A4
        </button>
      </div>

      <div className="cv-builder-grid" style={{display:'grid', gridTemplateColumns:'minmax(0, 520px) minmax(0, 1fr)', gap:24, alignItems:'start'}}>
        <div className={`page-grid ${mobileView !== 'edit' ? 'cv-mobile-hidden' : ''}`} style={{gap:16}}>
          <section className="nb-card" style={{padding:20}}>
            <h3 style={{margin:'0 0 12px', fontFamily:'"Wix Madefor Display",sans-serif', fontSize:18, fontWeight:700}}>Modèle & style</h3>
            <div className="field-row">
              <div className="field" style={{marginBottom:0}}>
                <label className="nb-label">Modèle</label>
                <NbSelect value={style.template} onChange={v=>{ setSaved(false); setStyle(s=>({...s, template: v as CVStyle['template']})); }} ariaLabel="Modèle de CV"
                  options={[{ value: 'moderne', label: 'Moderne (recommandé)' }, { value: 'classique', label: 'Classique' }, { value: 'compact', label: 'Compact' }]} />
              </div>
              <div className="field" style={{marginBottom:0}}>
                <label className="nb-label">Couleur d’accent</label>
                <div style={{display:'flex', gap:8, alignItems:'center'}}>
                  <input type="color" value={style.accent} onChange={e=>{ setSaved(false); setStyle(s=>({...s, accent: e.target.value})); }} style={{width:48, height:42, border:'2px solid #111', borderRadius:8, padding:2, background:'#fff'}} />
                  <span style={{fontSize:13, color:'#434657'}}>{style.accent}</span>
                </div>
              </div>
            </div>
          </section>

          <section className="nb-card" style={{padding:20}}>
            <h3 style={{margin:'0 0 12px', fontFamily:'"Wix Madefor Display",sans-serif', fontSize:18, fontWeight:700}}>En-tête</h3>
            <div className="field-row">
              <div className="field"><label className="nb-label">Prénom</label><input className="nb-input" value={form.firstName} onChange={e=>set('firstName', e.target.value)} /></div>
              <div className="field"><label className="nb-label">Nom</label><input className="nb-input" value={form.lastName} onChange={e=>set('lastName', e.target.value)} /></div>
            </div>
            <div className="field"><label className="nb-label">Titre / accroche</label><input className="nb-input" value={form.headline} onChange={e=>set('headline', e.target.value)} placeholder="Ex. Développeur web junior" /></div>
            <div className="field-row">
              <div className="field"><label className="nb-label">Email</label><input className="nb-input" value={form.email} onChange={e=>set('email', e.target.value)} /></div>
              <div className="field"><label className="nb-label">Téléphone</label><input className="nb-input" value={form.phone} onChange={e=>set('phone', e.target.value)} /></div>
            </div>
            <div className="field" style={{marginBottom:0}}><label className="nb-label">Ville</label><input className="nb-input" value={form.city} onChange={e=>set('city', e.target.value)} /></div>
          </section>

          <section className="nb-card" style={{padding:20}}>
            <h3 style={{margin:'0 0 12px', fontFamily:'"Wix Madefor Display",sans-serif', fontSize:18, fontWeight:700}}>Profil / résumé</h3>
            <textarea className="nb-input" rows={4} value={form.about} onChange={e=>set('about', e.target.value)} placeholder="Quelques lignes sur toi, ta motivation et ce que tu apportes." />
          </section>

          <section className="nb-card" style={{padding:20}}>
            <div style={{display:'flex', justifyContent:'space-between', gap:10, alignItems:'center', marginBottom:12}}>
              <h3 style={{margin:0, fontFamily:'"Wix Madefor Display",sans-serif', fontSize:18, fontWeight:700}}>Expériences</h3>
              <button type="button" className="nb-btn" style={{padding:'8px 12px'}} onClick={()=>set('experiences', [...form.experiences, emptyExp()])}>+ Ajouter</button>
            </div>
            <div style={{display:'flex', flexDirection:'column', gap:12}}>
              {form.experiences.map((ex, i) => (
                <div key={ex.id} className="nb-card-sm" style={{padding:14, boxShadow:'none', background:'#FAF9F5'}}>
                  <div style={{display:'flex', justifyContent:'space-between', marginBottom:10}}>
                    <span style={{fontWeight:700, fontSize:13}}>Expérience {i+1}</span>
                    <button type="button" className="nb-btn ghost" style={{padding:'4px 8px', color:'#BA1A1A'}} onClick={()=>set('experiences', form.experiences.filter(x=>x.id!==ex.id))}>Supprimer</button>
                  </div>
                  <div className="field-row">
                    <div className="field"><label className="nb-label">Poste</label><input className="nb-input" value={ex.title} onChange={e=>updateExp(ex.id,{title:e.target.value})} /></div>
                    <div className="field"><label className="nb-label">Entreprise</label><input className="nb-input" value={ex.company} onChange={e=>updateExp(ex.id,{company:e.target.value})} /></div>
                  </div>
                  <div className="field-row">
                    <div className="field"><label className="nb-label">Lieu</label><input className="nb-input" value={ex.location} onChange={e=>updateExp(ex.id,{location:e.target.value})} /></div>
                    <div className="field"><label className="nb-label">Période</label><div style={{display:'flex', gap:8}}><input className="nb-input" placeholder="Début" value={ex.start} onChange={e=>updateExp(ex.id,{start:e.target.value})} /><input className="nb-input" placeholder="Fin" value={ex.current ? 'Aujourd’hui' : ex.end} onChange={e=>updateExp(ex.id,{end:e.target.value})} disabled={ex.current} /></div></div>
                  </div>
                  <label style={{display:'flex', alignItems:'center', gap:8, fontSize:13, marginBottom:10}}><input type="checkbox" checked={ex.current} onChange={e=>updateExp(ex.id,{current:e.target.checked})} /> Poste actuel</label>
                  <div className="field" style={{marginBottom:0}}><label className="nb-label">Description</label><textarea className="nb-input" rows={2} value={ex.description} onChange={e=>updateExp(ex.id,{description:e.target.value})} placeholder="Missions, résultats..." /></div>
                </div>
              ))}
              {form.experiences.length === 0 && <p style={{color:'#434657', fontSize:14, margin:0}}>Aucune expérience. Ajoute un stage, un projet ou un job.</p>}
            </div>
          </section>

          <section className="nb-card" style={{padding:20}}>
            <div style={{display:'flex', justifyContent:'space-between', gap:10, alignItems:'center', marginBottom:12}}>
              <h3 style={{margin:0, fontFamily:'"Wix Madefor Display",sans-serif', fontSize:18, fontWeight:700}}>Formation</h3>
              <button type="button" className="nb-btn" style={{padding:'8px 12px'}} onClick={()=>set('education', [...form.education, emptyEdu()])}>+ Ajouter</button>
            </div>
            <div style={{display:'flex', flexDirection:'column', gap:12}}>
              {form.education.map((ed, i) => (
                <div key={ed.id} className="nb-card-sm" style={{padding:14, boxShadow:'none', background:'#FAF9F5'}}>
                  <div style={{display:'flex', justifyContent:'space-between', marginBottom:10}}>
                    <span style={{fontWeight:700, fontSize:13}}>Formation {i+1}</span>
                    <button type="button" className="nb-btn ghost" style={{padding:'4px 8px', color:'#BA1A1A'}} onClick={()=>set('education', form.education.filter(x=>x.id!==ed.id))}>Supprimer</button>
                  </div>
                  <div className="field-row">
                    <div className="field"><label className="nb-label">Diplôme / intitulé</label><input className="nb-input" value={ed.degree} onChange={e=>updateEdu(ed.id,{degree:e.target.value})} /></div>
                    <div className="field"><label className="nb-label">École / établissement</label><input className="nb-input" value={ed.school} onChange={e=>updateEdu(ed.id,{school:e.target.value})} /></div>
                  </div>
                  <div className="field-row">
                    <div className="field"><label className="nb-label">Lieu</label><input className="nb-input" value={ed.location} onChange={e=>updateEdu(ed.id,{location:e.target.value})} /></div>
                    <div className="field"><label className="nb-label">Période</label><div style={{display:'flex', gap:8}}><input className="nb-input" placeholder="Début" value={ed.start} onChange={e=>updateEdu(ed.id,{start:e.target.value})} /><input className="nb-input" placeholder="Fin" value={ed.end} onChange={e=>updateEdu(ed.id,{end:e.target.value})} /></div></div>
                  </div>
                  <div className="field" style={{marginBottom:0}}><label className="nb-label">Description (optionnel)</label><input className="nb-input" value={ed.description} onChange={e=>updateEdu(ed.id,{description:e.target.value})} placeholder="Spécialité, mention, projet..." /></div>
                </div>
              ))}
            </div>
          </section>

          <section className="nb-card" style={{padding:20}}>
            <h3 style={{margin:'0 0 12px', fontFamily:'"Wix Madefor Display",sans-serif', fontSize:18, fontWeight:700}}>Compétences & langues</h3>
            <div className="field"><label className="nb-label">Compétences (séparées par des virgules)</label><input className="nb-input" value={form.skills.join(', ')} onChange={e=>set('skills', e.target.value.split(',').map(s=>s.trim()).filter(Boolean))} /></div>
            <div className="field" style={{marginBottom:0}}><label className="nb-label">Langues (séparées par des virgules)</label><input className="nb-input" value={form.languages.join(', ')} onChange={e=>set('languages', e.target.value.split(',').map(s=>s.trim()).filter(Boolean))} /></div>
          </section>
        </div>

        <div className={`cv-preview-wrap ${mobileView !== 'preview' ? 'cv-mobile-hidden' : ''}`} style={{position:'sticky', top:88}}>
          <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:10}}>
            <span style={{fontFamily:'"Source Code Pro",monospace', fontSize:11, fontWeight:600, color:'#434657', textTransform:'uppercase', letterSpacing:0.5}}>Aperçu en direct</span>
            <span className="nb-tag" style={{background:'#fff'}}>A4</span>
          </div>
          <div className="cv-paper nb-card" id="cv-preview" style={{background:'#fff', padding:0, overflow:'hidden'}}>
            {/* Header */}
            <div className="cv-head-card" style={{padding:'28px 28px 20px', borderBottom: template==='moderne' ? `0` : '2px solid #111', background: template==='moderne' ? accent : '#fff', color: template==='moderne' ? '#fff' : '#111', display:'flex', gap:16, alignItems:'center'}}>
              {form.avatarUrl && <img src={form.avatarUrl} alt="" style={{width:76, height:76, borderRadius:'50%', objectFit:'cover', border:'2px solid #111', flexShrink:0, background:'#fff'}} />}
              <div style={{minWidth:0}}>
              <div className="cv-head-name">{fullName}</div>
              <div style={{fontSize:14, fontWeight:600, marginTop:6, opacity: template==='moderne'?0.95:0.8}}>{form.headline || 'Titre du poste recherché'}</div>
              <div style={{fontSize:12, marginTop:10, opacity: template==='moderne'?0.92:0.75}}>{contact || 'email · téléphone · ville'}</div>
              </div>
            </div>

            <div className="cv-body" style={{padding:28, display:'grid', gridTemplateColumns: template==='compact' ? '1fr' : '1.7fr 1fr', gap:24}}>
              <div>
                {form.about && (
                  <section style={{marginBottom:20}}>
                    <h4 style={{margin:'0 0 8px', fontSize:12, fontWeight:800, textTransform:'uppercase', letterSpacing:0.8, color: accent, fontFamily:'"Source Code Pro",monospace'}}>Profil</h4>
                    <p style={{margin:0, fontSize:13, lineHeight:'20px', color:'#333'}}>{form.about}</p>
                  </section>
                )}
                <section style={{marginBottom:20}}>
                  <h4 style={{margin:'0 0 10px', fontSize:12, fontWeight:800, textTransform:'uppercase', letterSpacing:0.8, color: accent, fontFamily:'"Source Code Pro",monospace'}}>Expériences</h4>
                  {form.experiences.length === 0 && <p style={{margin:0, fontSize:13, color:'#777'}}>Ajoute une expérience.</p>}
                  {form.experiences.map(ex => (
                    <div key={ex.id} style={{marginBottom:14}}>
                      <div style={{display:'flex', justifyContent:'space-between', gap:8, alignItems:'baseline'}}>
                        <div style={{fontWeight:700, fontSize:14}}>{ex.title || 'Poste'}</div>
                        <div style={{fontSize:11, color:'#666', whiteSpace:'nowrap'}}>{ex.start}{(ex.start||ex.end||ex.current) ? ' – ' : ''}{ex.current ? "Aujourd'hui" : ex.end}</div>
                      </div>
                      <div style={{fontSize:12, color:'#444', marginTop:2}}>{[ex.company, ex.location].filter(Boolean).join(' · ') || 'Entreprise · Lieu'}</div>
                      {ex.description && <p style={{margin:'6px 0 0', fontSize:12, lineHeight:'18px', color:'#444'}}>{ex.description}</p>}
                    </div>
                  ))}
                </section>
                <section>
                  <h4 style={{margin:'0 0 10px', fontSize:12, fontWeight:800, textTransform:'uppercase', letterSpacing:0.8, color: accent, fontFamily:'"Source Code Pro",monospace'}}>Formation</h4>
                  {form.education.map(ed => (
                    <div key={ed.id} style={{marginBottom:12}}>
                      <div style={{display:'flex', justifyContent:'space-between', gap:8, alignItems:'baseline'}}>
                        <div style={{fontWeight:700, fontSize:14}}>{ed.degree || 'Diplôme'}</div>
                        <div style={{fontSize:11, color:'#666', whiteSpace:'nowrap'}}>{ed.start}{(ed.start||ed.end)?' – ':''}{ed.end}</div>
                      </div>
                      <div style={{fontSize:12, color:'#444', marginTop:2}}>{[ed.school, ed.location].filter(Boolean).join(' · ') || 'Établissement'}</div>
                      {ed.description && <p style={{margin:'4px 0 0', fontSize:12, color:'#444'}}>{ed.description}</p>}
                    </div>
                  ))}
                </section>
              </div>

              <div>
                <section style={{marginBottom:20}}>
                  <h4 style={{margin:'0 0 10px', fontSize:12, fontWeight:800, textTransform:'uppercase', letterSpacing:0.8, color: accent, fontFamily:'"Source Code Pro",monospace'}}>Compétences</h4>
                  <div style={{display:'flex', flexWrap:'wrap', gap:6}}>
                    {form.skills.filter(Boolean).map(s => (
                      <span key={s} style={{fontSize:11, fontWeight:600, padding:'4px 8px', border:'1.5px solid #111', borderRadius:4, background:'#FAF9F5'}}>{s}</span>
                    ))}
                    {form.skills.length===0 && <span style={{fontSize:13, color:'#777'}}>—</span>}
                  </div>
                </section>
                <section style={{marginBottom:20}}>
                  <h4 style={{margin:'0 0 10px', fontSize:12, fontWeight:800, textTransform:'uppercase', letterSpacing:0.8, color: accent, fontFamily:'"Source Code Pro",monospace'}}>Langues</h4>
                  <ul style={{margin:0, paddingLeft:16, fontSize:13, color:'#333'}}>
                    {form.languages.filter(Boolean).map(l => <li key={l} style={{marginBottom:4}}>{l}</li>)}
                    {form.languages.length===0 && <li style={{color:'#777'}}>—</li>}
                  </ul>
                </section>
                <section>
                  <h4 style={{margin:'0 0 10px', fontSize:12, fontWeight:800, textTransform:'uppercase', letterSpacing:0.8, color: accent, fontFamily:'"Source Code Pro",monospace'}}>Atouts</h4>
                  <p style={{margin:0, fontSize:13, color:'#333', lineHeight:'20px'}}>{form.qualities || '—'}</p>
                  <p style={{margin:'8px 0 0', fontSize:12, color:'#555', lineHeight:'18px'}}><strong>Intérêts :</strong> {form.interests || '—'}</p>
                </section>
              </div>
            </div>
          </div>
          <p style={{fontSize:12, color:'#434657', marginTop:10}}>Astuce : clique sur « Exporter en PDF », puis choisis « Enregistrer en PDF ».</p>
        </div>
      </div>

      <style>{`
        @media (max-width: 1100px) { .cv-builder-grid { grid-template-columns: 1fr !important; } .cv-preview-wrap { position: static !important; } }
        @media print {
          body * { visibility: hidden !important; }
          #cv-preview, #cv-preview * { visibility: visible !important; }
          #cv-preview { position: fixed; left: 0; top: 0; width: 100%; border: none !important; box-shadow: none !important; border-radius: 0 !important; }
        }
      `}</style>
    </div>
  );
}
