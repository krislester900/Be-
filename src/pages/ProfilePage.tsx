import { useState } from 'react';
import type { Profile } from '../lib/types';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { defaultState, clearSavedState } from '../lib/storage';

export default function ProfilePage({ profile, onChange }: { profile: Profile; onChange: (p: Profile) => void }) {
  const { user } = useAuth();
  const [form, setForm] = useState<Profile>(profile);
  const [saved, setSaved] = useState(false);
  const [linking, setLinking] = useState<string|null>(null);
  const [skillInput, setSkillInput] = useState('');

  function set<K extends keyof Profile>(key: K, value: Profile[K]) {
    setSaved(false);
    setForm(f => ({ ...f, [key]: value }));
  }
  function save(e: React.FormEvent) {
    e.preventDefault();
    onChange(form);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }
  function addSkill() {
    const v = skillInput.trim();
    if (!v || form.skills.includes(v)) { setSkillInput(''); return; }
    set('skills', [...form.skills, v]);
    setSkillInput('');
  }
  function removeSkill(s: string) { set('skills', form.skills.filter(x => x !== s)); }

  async function handleLink(provider: 'google'|'linkedin') {
    setLinking(provider);
    try {
      const { url } = await api.oauthLink(provider);
      window.location.href = url;
    } catch {
      setLinking(null);
    }
  }

  function renderProviderBtn(provider: 'google'|'linkedin', label: string, iconUrl: string) {
    const isLinked = user?.provider === provider;
    const linkingNow = linking === provider;
    return (
      <button
        type="button"
        className={'nb-btn ' + (isLinked ? 'primary' : '')}
        style={{display:'flex', alignItems:'center', gap:8, minWidth:160}}
        onClick={() => handleLink(provider)}
        disabled={linkingNow}
      >
        <img src={iconUrl} alt="" width="20" height="20" style={{borderRadius:4}} onError={(e)=>{e.currentTarget.style.display='none'}} />
        {linkingNow ? 'Connexion...' : isLinked ? (label + ' connecté ✓') : ('Connecter ' + label)}
      </button>
    );
  }

  return (
    <div className="page-grid" style={{maxWidth: 1100}}>
      <div className="section-head">
        <div>
          <h2 className="section-title">Mon profil</h2>
          <p className="section-sub">Ces informations personnalisent tes offres, ton orientation, ton CV et les conseils de l’agent.{user ? ' Connecté : elles sont aussi synchronisées sur ton compte.' : ' Sans compte : elles restent sur ton appareil.'}</p>
        </div>
        {saved && <span className="nb-tag" style={{background:'#CFF7EC'}}>Profil enregistré</span>}
      </div>

      <form onSubmit={save} className="page-grid">
        <section className="nb-card" style={{padding:20}}>
          <h3 style={{margin:'0 0 4px', fontFamily:'"Wix Madefor Display",sans-serif', fontSize:20, fontWeight:700}}>Identité & contact</h3>
          <p style={{margin:'0 0 16px', color:'#434657', fontSize:14}}>Pour ton CV et le suivi de tes candidatures.</p>
          <div className="field-row">
            <div className="field"><label className="nb-label">Prénom</label><input className="nb-input" value={form.firstName} onChange={e=>set('firstName', e.target.value)} placeholder="Ex. Marie" /></div>
            <div className="field"><label className="nb-label">Nom</label><input className="nb-input" value={form.lastName} onChange={e=>set('lastName', e.target.value)} placeholder="Ex. Diallo" /></div>
          </div>
          <div className="field-row">
            <div className="field"><label className="nb-label">Email</label><input className="nb-input" type="email" value={form.email} onChange={e=>set('email', e.target.value)} placeholder="prenom@email.com" /></div>
            <div className="field"><label className="nb-label">Téléphone</label><input className="nb-input" value={form.phone} onChange={e=>set('phone', e.target.value)} placeholder="06 00 00 00 00" /></div>
          </div>
          <div className="field-row">
            <div className="field"><label className="nb-label">Ville / zone</label><input className="nb-input" value={form.city} onChange={e=>set('city', e.target.value)} placeholder="Ex. Lyon" /></div>
            <div className="field"><label className="nb-label">Titre / accroche</label><input className="nb-input" value={form.headline} onChange={e=>set('headline', e.target.value)} placeholder="Ex. Développeur web junior" /></div>
          </div>
          <div className="field" style={{marginBottom:0}}><label className="nb-label">À propos de toi</label><textarea className="nb-input" rows={3} value={form.about} onChange={e=>set('about', e.target.value)} placeholder="Quelques lignes sur ta motivation, ce que tu cherches..." /></div>
        </section>

        <section className="nb-card" style={{padding:20}}>
          <h3 style={{margin:'0 0 4px', fontFamily:'"Wix Madefor Display",sans-serif', fontSize:20, fontWeight:700}}>Objectif professionnel</h3>
          <p style={{margin:'0 0 16px', color:'#434657', fontSize:14}}>Ce que tu cherches maintenant (emploi, alternance, stage...).</p>
          <div className="field-row">
            <div className="field"><label className="nb-label">Métier / poste recherché</label><input className="nb-input" value={form.targetRole} onChange={e=>set('targetRole', e.target.value)} placeholder="Ex. Développeur web junior" /></div>
            <div className="field"><label className="nb-label">Salaire net visé (FCFA/mois)</label><input className="nb-input" type="number" min={0} value={form.targetSalary} onChange={e=>set('targetSalary', Number(e.target.value))} /></div>
          </div>
          <div className="field-row">
            <div className="field">
              <label className="nb-label">Mode de travail</label>
              <select className="nb-input" value={form.workMode} onChange={e=>set('workMode', e.target.value as Profile['workMode'])}>
                <option value="presentiel">Présentiel</option>
                <option value="hybride">Hybride</option>
                <option value="teletravail">Télétravail</option>
              </select>
            </div>
            <div className="field"><label className="nb-label">Disponibilité</label><input className="nb-input" value={form.availability} onChange={e=>set('availability', e.target.value)} placeholder="Ex. Dès septembre 2026" /></div>
          </div>
        </section>

        <section className="nb-card" style={{padding:20}}>
          <h3 style={{margin:'0 0 4px', fontFamily:'"Wix Madefor Display",sans-serif', fontSize:20, fontWeight:700}}>Scolarité & orientation</h3>
          <p style={{margin:'0 0 16px', color:'#434657', fontSize:14}}>Pour te proposer des filières et écoles qui te correspondent (pas seulement tes notes).</p>
          <div className="field-row">
            <div className="field"><label className="nb-label">Diplôme / niveau</label><input className="nb-input" value={form.diploma} onChange={e=>set('diploma', e.target.value)} placeholder="Ex. Bac général" /></div>
            <div className="field"><label className="nb-label">Année du bac (ou prévue)</label><input className="nb-input" value={form.bacYear} onChange={e=>set('bacYear', e.target.value)} placeholder="Ex. 2025" /></div>
          </div>
          <div className="field-row">
            <div className="field"><label className="nb-label">Spécialités / matières fortes</label><input className="nb-input" value={form.specialties} onChange={e=>set('specialties', e.target.value)} placeholder="Ex. Maths, NSI" /></div>
            <div className="field"><label className="nb-label">Notes / repères (optionnel)</label><input className="nb-input" value={form.grades} onChange={e=>set('grades', e.target.value)} placeholder="Ex. Maths 14, NSI 16" /></div>
          </div>
          <div className="field-row">
            <div className="field"><label className="nb-label">Qualités & aptitudes</label><input className="nb-input" value={form.qualities} onChange={e=>set('qualities', e.target.value)} placeholder="Ex. Curieux, rigoureux, créatif" /></div>
            <div className="field"><label className="nb-label">Ce que tu aimes faire</label><input className="nb-input" value={form.interests} onChange={e=>set('interests', e.target.value)} placeholder="Ex. coder, dessiner, aider les autres" /></div>
          </div>
        </section>

        <section className="nb-card" style={{padding:20}}>
          <h3 style={{margin:'0 0 4px', fontFamily:'"Wix Madefor Display",sans-serif', fontSize:20, fontWeight:700}}>Compétences</h3>
          <p style={{margin:'0 0 16px', color:'#434657', fontSize:14}}>Elles servent au matching des offres et à ton CV.</p>
          <div style={{display:'flex', gap:8, marginBottom:12, flexWrap:'wrap'}}>
            {form.skills.map(s => (
              <span key={s} className="nb-chip">
                {s}
                <button type="button" onClick={()=>removeSkill(s)} aria-label={`Retirer ${s}`} style={{border:'none', background:'transparent', padding:0, lineHeight:1, display:'flex'}}>
                  <span className="material-symbols-outlined" style={{fontSize:16}}>close</span>
                </button>
              </span>
            ))}
            {form.skills.length === 0 && <span style={{color:'#434657', fontSize:14}}>Aucune compétence pour l’instant.</span>}
          </div>
          <div style={{display:'flex', gap:8}}>
            <input className="nb-input" value={skillInput} onChange={e=>setSkillInput(e.target.value)} placeholder="Ajouter une compétence (ex. React)" onKeyDown={e=>{ if(e.key==='Enter'){ e.preventDefault(); addSkill(); } }} />
            <button type="button" className="nb-btn" onClick={addSkill}>Ajouter</button>
          </div>
          <div className="field" style={{marginTop:16, marginBottom:0}}>
            <label className="nb-label">Langues</label>
            <input className="nb-input" value={form.languages.join(', ')} onChange={e=>set('languages', e.target.value.split(',').map(s=>s.trim()).filter(Boolean))} placeholder="Ex. Français (natif), Anglais (B1)" />
            <div className="helper">Sépare les langues par une virgule.</div>
          </div>
        </section>

        <section className="nb-card" style={{padding:20}}>
          <h3 style={{margin:'0 0 4px', fontFamily:'"Wix Madefor Display",sans-serif', fontSize:20, fontWeight:700}}>Budget (pour le conseiller salaire réel)</h3>
          <p style={{margin:'0 0 16px', color:'#434657', fontSize:14}}>Optionnel mais utile : l’agent calcule ton reste à vivre et ton épargne possible. Données privées, stockées sur ton appareil.</p>
          <div className="field-row">
            <div className="field"><label className="nb-label">Transport / mois (FCFA)</label><input className="nb-input" type="number" min={0} value={form.transportMonthly} onChange={e=>set('transportMonthly', Number(e.target.value))} /></div>
            <div className="field"><label className="nb-label">Logement / mois (FCFA)</label><input className="nb-input" type="number" min={0} value={form.housingMonthly} onChange={e=>set('housingMonthly', Number(e.target.value))} /><div className="helper">0 si tu es hébergé en famille.</div></div>
          </div>
          <div className="field-row">
            <div className="field"><label className="nb-label">Nourriture / mois (FCFA)</label><input className="nb-input" type="number" min={0} value={form.foodMonthly} onChange={e=>set('foodMonthly', Number(e.target.value))} /></div>
            <div className="field"><label className="nb-label">Autres charges / mois (FCFA)</label><input className="nb-input" type="number" min={0} value={form.otherMonthly} onChange={e=>set('otherMonthly', Number(e.target.value))} /></div>
          </div>
          <div className="field-row">
            <div className="field"><label className="nb-label">Personnes à charge</label><input className="nb-input" type="number" min={0} value={form.dependents} onChange={e=>set('dependents', Number(e.target.value))} /></div>
            <div className="field"><label className="nb-label">Objectif d’épargne / mois (FCFA)</label><input className="nb-input" type="number" min={0} value={form.savingsGoal} onChange={e=>set('savingsGoal', Number(e.target.value))} /></div>
          </div>
          <div className="nb-card-sm" style={{padding:14, background:'#FAF9F5', boxShadow:'none'}}>
            <span style={{fontWeight:700}}>Aperçu :</span> avec un salaire de <strong>{form.targetSalary.toLocaleString('fr-FR')} FCFA</strong>, reste après transport <strong>{(form.targetSalary - form.transportMonthly).toLocaleString('fr-FR')} FCFA</strong>, reste après charges <strong>{(form.targetSalary - form.transportMonthly - form.housingMonthly - form.foodMonthly - form.otherMonthly).toLocaleString('fr-FR')} FCFA</strong>.
          </div>
        </section>

        <div style={{display:'flex', gap:10, alignItems:'center', flexWrap:'wrap'}}>
          <button type="submit" className="nb-btn primary"><span className="material-symbols-outlined" style={{fontSize:18}}>save</span>Enregistrer le profil</button>
          {saved && <span style={{color:'#116B54', fontWeight:700, fontSize:14}}>Enregistré.</span>}
        </div>

        {/* Connected Accounts */}
        <section className="nb-card" style={{padding:20, marginTop:16}}>
          <h3 style={{margin:'0 0 4px', fontFamily:'"Wix Madefor Display",sans-serif', fontSize:20, fontWeight:700}}>Réinitialiser</h3>
          <p style={{margin:'0 0 12px', color:'#434657', fontSize:14}}>Repartir de zéro : profil, objectifs, candidatures et CV vidés{user ? ' (sur ton compte et cet appareil)' : ' (sur cet appareil)'}.</p>
          <button type="button" className="nb-btn" style={{color:'#BA1A1A'}} onClick={async () => {
            if (!window.confirm('Tout effacer ? Cette action est définitive.')) return;
            try { if (user) await api.putState(defaultState); } catch {}
            clearSavedState();
            window.location.href = '/';
          }}><span className="material-symbols-outlined" style={{fontSize:18}}>restart_alt</span>Tout effacer</button>
        </section>

        <section className="nb-card" style={{padding:20, marginTop:16}}>
          <h3 style={{margin:'0 0 4px', fontFamily:'"Wix Madefor Display",sans-serif', fontSize:20, fontWeight:700}}>Comptes liés</h3>
          <p style={{margin:'0 0 16px', color:'#434657', fontSize:14}}>Connecte Google ou LinkedIn pour te connecter plus vite et (bientôt) importer ton profil / offres.</p>
          <div style={{display:'flex', gap:12, flexWrap:'wrap'}}>
            {renderProviderBtn('google', 'Google', 'https://www.gstatic.com/images/branding/product/1x/googleg_48dp.png')}
            {renderProviderBtn('linkedin', 'LinkedIn', 'https://content.linkedin.com/content/dam/me/business/en-us/amp/brand-site/v2/bg/LI-Bug.svg.original.svg')}
          </div>
          {user?.provider && user.provider !== 'email' && (
            <p style={{fontSize:12, color:'#434657', marginTop:10}}>
              Connecté via <strong>{user.provider}</strong> {user.name && `(${user.name})`} {user.email && `· ${user.email}`}
            </p>
          )}
        </section>
      </form>
    </div>
  );
}


