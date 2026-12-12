import { useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import type { Profile } from '../lib/types';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import NbSelect from '../components/NbSelect';
import UserAvatar from '../components/UserAvatar';
import { fileToAvatarDataUrl } from '../lib/photo';
import { defaultState, clearSavedState, type AppState } from '../lib/storage';

const AVATAR_COLORS: Array<{ hex: string; nom: string }> = [
  { hex: '#0047FF', nom: 'Bleu' }, { hex: '#111111', nom: 'Noir' }, { hex: '#FF5A5F', nom: 'Corail' },
  { hex: '#7C3AED', nom: 'Violet' }, { hex: '#116B54', nom: 'Vert' }, { hex: '#B7791F', nom: 'Doré' },
];
type Tab = 'profil' | 'budget' | 'comptes';

export default function ProfilePage({ profile, onChange, fullState, onStateChange }: { profile: Profile; onChange: (p: Profile) => void; fullState?: AppState | null; onStateChange?: (s: AppState) => void }) {
  const { user } = useAuth();
  const [form, setForm] = useState<Profile>(profile);
  const [saved, setSaved] = useState(false);
  const [linking, setLinking] = useState<string | null>(null);
  const [skillInput, setSkillInput] = useState('');
  const [tab, setTab] = useState<Tab>('profil');
  const [photoError, setPhotoError] = useState('');
  const [backupMsg, setBackupMsg] = useState('');
  const fullFileRef = useRef<HTMLInputElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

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

  function pickAvatarColor(hex: string) {
    set('avatarColor', hex);
    // Application immédiate partout (menu, en-tête, CV) sans attendre « Enregistrer ».
    onChange({ ...profile, avatarColor: hex });
  }

  async function handlePhoto(file: File | null) {
    if (!file) return;
    setPhotoError('');
    if (!file.type.startsWith('image/')) { setPhotoError('Choisis une image (photo JPG ou PNG).'); return; }
    try {
      const dataUrl = await fileToAvatarDataUrl(file, 320);
      set('avatarUrl', dataUrl);
    } catch {
      setPhotoError('Impossible de lire cette image. Essaie une autre photo.');
    }
  }

  function downloadFullBackup() {
    if (!fullState) return;
    const blob = new Blob([JSON.stringify({ app: 'CapHorizon', type: 'full-backup', exportedAt: new Date().toISOString(), state: fullState }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `caphorizon-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 600);
    setBackupMsg('Sauvegarde complète téléchargée (profil, notes, plan, conversations…).');
  }
  async function importFullBackup(file: File | null) {
    if (!file || !onStateChange) return;
    try {
      const parsed = JSON.parse(await file.text());
      const data = parsed?.state && typeof parsed.state === 'object' ? parsed.state : parsed;
      if (!data || typeof data.profile !== 'object') throw new Error('format');
      if (!window.confirm('Importer cette sauvegarde complète ? Elle remplacera ton profil, tes notes, ton plan, tes candidatures et tes conversations actuels.')) return;
      const merged: AppState = {
        ...defaultState,
        ...data,
        profile: { ...defaultState.profile, ...(data.profile || {}) },
        goals: Array.isArray(data.goals) ? data.goals : [],
        applications: Array.isArray(data.applications) ? data.applications : [],
        cvStyle: { ...defaultState.cvStyle, ...(data.cvStyle || {}) },
        lycee: { ...defaultState.lycee, ...(data.lycee || {}), psycho: { ...defaultState.lycee.psycho, ...(data.lycee?.psycho || {}) } },
        conversations: Array.isArray(data.conversations) ? data.conversations.slice(0, 30) : [],
        activeConversationId: typeof data.activeConversationId === 'string' ? data.activeConversationId : null,
      };
      onStateChange(merged);
      setForm(merged.profile);
      setBackupMsg('Sauvegarde complète importée et synchronisée sur ton compte.');
    } catch {
      setBackupMsg('Fichier invalide : choisis une sauvegarde CapHorizon téléchargée depuis cette page.');
    }
  }

  const [linkError, setLinkError] = useState('');
  async function handleLink(provider: 'google' | 'linkedin') {
    setLinking(provider);
    setLinkError('');
    try {
      const { url } = await api.oauthLink(provider);
      if (!url) throw new Error('BACKEND_UNREACHABLE');
      window.location.href = url;
    } catch (e: any) {
      setLinking(null);
      setLinkError(e?.message === 'BACKEND_UNREACHABLE'
        ? 'Connexion indisponible depuis cette adresse : le serveur n’est pas joignable ici. Ouvre l’app via http://127.0.0.1:4174.'
        : 'Impossible de démarrer la liaison du compte. Réessaie depuis le serveur local.');
    }
  }

  function renderProviderBtn(provider: 'google' | 'linkedin', label: string, iconUrl: string) {
    const isLinked = user?.provider === provider;
    const linkingNow = linking === provider;
    return (
      <button
        type="button"
        className={'nb-btn ' + (isLinked ? 'primary' : '')}
        style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 160 }}
        onClick={() => handleLink(provider)}
        disabled={linkingNow}
      >
        <img src={iconUrl} alt="" width="20" height="20" style={{ borderRadius: 4 }} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
        {linkingNow ? 'Connexion...' : isLinked ? (label + ' connecté ✓') : ('Connecter ' + label)}
      </button>
    );
  }

  const checks: Array<[boolean, string]> = [
    [Boolean(form.avatarUrl), 'photo'],
    [Boolean(form.firstName?.trim()), 'prénom'],
    [Boolean(form.lastName?.trim()), 'nom'],
    [Boolean(form.email?.trim()), 'email'],
    [Boolean(form.phone?.trim()), 'téléphone'],
    [Boolean(form.city?.trim()), 'ville'],
    [Boolean(form.targetRole?.trim()), 'poste recherché'],
    [(form.skills || []).length >= 3, '3 compétences'],
    [Boolean(form.targetSalary > 0), 'salaire visé'],
  ];
  const completeness = Math.round((checks.filter(c => c[0]).length / checks.length) * 100);
  const missing = checks.filter(c => !c[0]).map(c => c[1]);
  const fullName = [form.firstName, form.lastName].filter(Boolean).join(' ') || 'Ton nom';

  const tabBtn = (key: Tab, label: string, icon: string) => (
    <button type="button" onClick={() => setTab(key)} className={`nb-btn ${tab === key ? 'primary' : ''}`} style={{ flex: '1 1 140px', justifyContent: 'center', padding: '10px 12px' }} aria-pressed={tab === key}>
      <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">{icon}</span>{label}
    </button>
  );

  return (
    <div className="page-grid" style={{ maxWidth: 1100 }}>
      <div className="section-head">
        <div>
          <h2 className="section-title">Mon profil</h2>
          <p className="section-sub">Il personnalise tes offres, ton orientation, ton CV et les conseils de l’agent.{user ? ' Connecté : données synchronisées sur ton compte.' : ' Sans compte : données gardées sur ton appareil.'}</p>
        </div>
        {saved && <span className="nb-tag" style={{ background: '#CFF7EC' }}>Profil enregistré</span>}
      </div>

      {/* Photo + personnalisation + complétude */}
      <section className="nb-card" style={{ padding: 20 }}>
        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center', flex: '1 1 260px', flexWrap: 'wrap' }}>
            <UserAvatar profile={form} user={user} size={72} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="nb-btn primary" style={{ padding: '8px 12px' }} onClick={() => fileRef.current?.click()}>
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }}>photo_camera</span>{form.avatarUrl ? 'Changer' : 'Ajouter une photo'}
                </button>
                {form.avatarUrl && (
                  <button type="button" className="nb-btn" style={{ padding: '8px 12px', color: '#BA1A1A' }} onClick={() => set('avatarUrl', '')}>
                    <span className="material-symbols-outlined" style={{ fontSize: 18 }}>delete</span>Retirer
                  </button>
                )}
              </div>
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={e => { handlePhoto(e.target.files?.[0] || null); e.target.value = ''; }} aria-label="Choisir une photo de profil" />
              {photoError && <p style={{ color: '#BA1A1A', fontSize: 13, fontWeight: 600, margin: 0 }}>{photoError}</p>}
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#434657' }}>Couleur :</span>
                {AVATAR_COLORS.map(c => {
                  const sel = form.avatarColor === c.hex;
                  return (
                    <button key={c.hex} type="button" aria-label={`Couleur ${c.nom}`} aria-pressed={sel} onClick={() => pickAvatarColor(c.hex)}
                      style={{ width: 30, height: 30, borderRadius: '50%', border: '2px solid #111', background: c.hex, cursor: 'pointer', boxShadow: sel ? '0 0 0 2px #fff, 0 0 0 4px #111' : '2px 2px 0 #111', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
                      {sel && <span className="material-symbols-outlined" style={{ fontSize: 16 }} aria-hidden="true">check</span>}
                    </button>
                  );
                })}
                <span style={{ fontSize: 12, color: '#434657' }}><strong>{AVATAR_COLORS.find(c => c.hex === form.avatarColor)?.nom || 'Bleu'}</strong> · appliquée aussitôt</span>
              </div>
            </div>
          </div>
          <div style={{ flex: '2 1 280px', minWidth: 0 }}>
            <div style={{ fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 22, fontWeight: 800, lineHeight: 1.15 }}>{fullName}</div>
            <div style={{ color: '#434657', fontSize: 14, marginTop: 4 }}>{form.headline || form.targetRole || 'Ajoute ton titre / accroche dans l’onglet Profil'}</div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700, marginTop: 16, marginBottom: 6 }}>
              <span>Profil complété à {completeness}%</span><span>{completeness}%</span>
            </div>
            <div className="progress-track"><div className="progress-fill" style={{ width: `${completeness}%` }} /></div>
            <p style={{ fontSize: 13, color: '#434657', margin: '8px 0 0', lineHeight: '19px' }}>
              {missing.length === 0 ? 'Profil complet : tes matches et ton CV seront au top.' : `Pour aller plus loin, ajoute : ${missing.join(', ')}.`}
            </p>
            <div className="head-actions" style={{ marginTop: 12 }}>
              <NavLink to="/cv" className="nb-btn" style={{ padding: '8px 12px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>description</span>Mon CV</NavLink>
              <NavLink to="/lycee" className="nb-btn" style={{ padding: '8px 12px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>school</span>Espace Lycéen</NavLink>
              <NavLink to="/emploi" className="nb-btn yellow" style={{ padding: '8px 12px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>work</span>Jobs Matches</NavLink>
            </div>
            <p style={{ fontSize: 12, color: '#434657', margin: '10px 0 0' }}>Ta photo est recadrée et compressée automatiquement sur ton appareil avant d’être enregistrée (avec ton profil, quand tu enregistres).</p>
          </div>
        </div>
      </section>

      {/* Onglets parallèles : l'essentiel, sans noyer */}
      <div className="mob-tabs" role="tablist" aria-label="Sections du profil">
        {tabBtn('profil', 'Profil', 'person')}
        {tabBtn('budget', 'Budget', 'account_balance_wallet')}
        {tabBtn('comptes', 'Comptes', 'link')}
      </div>

      <form onSubmit={save} className="page-grid">
        {tab === 'profil' && (
          <>
            <section className="nb-card" style={{ padding: 20 }}>
              <h3 style={{ margin: '0 0 4px', fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 20, fontWeight: 700 }}>Identité & contact</h3>
              <p style={{ margin: '0 0 16px', color: '#434657', fontSize: 14 }}>Pour ton CV et le suivi de tes candidatures.</p>
              <div className="field-row">
                <div className="field"><label className="nb-label">Prénom</label><input className="nb-input" value={form.firstName} onChange={e => set('firstName', e.target.value)} placeholder="Ex. Marie" /></div>
                <div className="field"><label className="nb-label">Nom</label><input className="nb-input" value={form.lastName} onChange={e => set('lastName', e.target.value)} placeholder="Ex. Diallo" /></div>
              </div>
              <div className="field-row">
                <div className="field"><label className="nb-label">Email</label><input className="nb-input" type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="prenom@email.com" /></div>
                <div className="field"><label className="nb-label">Téléphone</label><input className="nb-input" value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="+225 07 00 00 00 00" /></div>
              </div>
              <div className="field-row">
                <div className="field"><label className="nb-label">Ville / commune</label><input className="nb-input" value={form.city} onChange={e => set('city', e.target.value)} placeholder="Ex. Abidjan (Cocody)" /></div>
                <div className="field"><label className="nb-label">Titre / accroche</label><input className="nb-input" value={form.headline} onChange={e => set('headline', e.target.value)} placeholder="Ex. Développeur web junior" /></div>
              </div>
              <div className="field" style={{ marginBottom: 0 }}><label className="nb-label">À propos de toi</label><textarea className="nb-input" rows={3} value={form.about} onChange={e => set('about', e.target.value)} placeholder="Quelques lignes sur ta motivation, ce que tu cherches..." /></div>
            </section>

            <section className="nb-card" style={{ padding: 20 }}>
              <h3 style={{ margin: '0 0 4px', fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 20, fontWeight: 700 }}>Objectif professionnel</h3>
              <p style={{ margin: '0 0 16px', color: '#434657', fontSize: 14 }}>Ce que tu cherches maintenant (emploi, alternance, stage...).</p>
              <div className="field-row">
                <div className="field"><label className="nb-label">Métier / poste recherché</label><input className="nb-input" value={form.targetRole} onChange={e => set('targetRole', e.target.value)} placeholder="Ex. Développeur web junior" /></div>
                <div className="field"><label className="nb-label">Salaire net visé (FCFA/mois)</label><input className="nb-input" type="number" min={0} value={form.targetSalary} onChange={e => set('targetSalary', Number(e.target.value))} /></div>
              </div>
              <div className="field-row">
                <div className="field">
                  <label className="nb-label">Mode de travail</label>
                  <NbSelect value={form.workMode} onChange={v => set('workMode', v as Profile['workMode'])} ariaLabel="Mode de travail"
                    options={[{ value: 'presentiel', label: 'Présentiel' }, { value: 'hybride', label: 'Hybride' }, { value: 'teletravail', label: 'Télétravail' }]} />
                </div>
                <div className="field"><label className="nb-label">Disponibilité</label><input className="nb-input" value={form.availability} onChange={e => set('availability', e.target.value)} placeholder="Ex. Dès septembre 2026" /></div>
              </div>
            </section>

            <section className="nb-card" style={{ padding: 20 }}>
              <h3 style={{ margin: '0 0 4px', fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 20, fontWeight: 700 }}>Scolarité & orientation</h3>
              <p style={{ margin: '0 0 16px', color: '#434657', fontSize: 14 }}>Pour te proposer des filières et écoles qui te correspondent (pas seulement tes notes). Tu as aussi l’<NavLink to="/lycee/profil" style={{ textDecoration: 'underline', fontWeight: 700 }}>Espace Lycéen</NavLink> pour tes penchants.</p>
              <div className="field-row">
                <div className="field"><label className="nb-label">Diplôme / niveau</label><input className="nb-input" value={form.diploma} onChange={e => set('diploma', e.target.value)} placeholder="Ex. Terminale D" /></div>
                <div className="field"><label className="nb-label">Année du bac (ou prévue)</label><input className="nb-input" value={form.bacYear} onChange={e => set('bacYear', e.target.value)} placeholder="Ex. 2027" /></div>
              </div>
              <div className="field-row">
                <div className="field"><label className="nb-label">Spécialités / matières fortes</label><input className="nb-input" value={form.specialties} onChange={e => set('specialties', e.target.value)} placeholder="Ex. Maths, SVT" /></div>
                <div className="field"><label className="nb-label">Notes / repères (optionnel)</label><input className="nb-input" value={form.grades} onChange={e => set('grades', e.target.value)} placeholder="Ex. Maths 14, SVT 16" /></div>
              </div>
              <div className="field-row">
                <div className="field"><label className="nb-label">Qualités & aptitudes</label><input className="nb-input" value={form.qualities} onChange={e => set('qualities', e.target.value)} placeholder="Ex. Curieux, rigoureux, créatif" /></div>
                <div className="field"><label className="nb-label">Ce que tu aimes faire</label><input className="nb-input" value={form.interests} onChange={e => set('interests', e.target.value)} placeholder="Ex. coder, dessiner, aider les autres" /></div>
              </div>
            </section>

            <section className="nb-card" style={{ padding: 20 }}>
              <h3 style={{ margin: '0 0 4px', fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 20, fontWeight: 700 }}>Compétences</h3>
              <p style={{ margin: '0 0 16px', color: '#434657', fontSize: 14 }}>Elles servent au matching des offres et à ton CV.</p>
              <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
                {form.skills.map(s => (
                  <span key={s} className="nb-chip">
                    {s}
                    <button type="button" onClick={() => removeSkill(s)} aria-label={`Retirer ${s}`} style={{ border: 'none', background: 'transparent', padding: 0, lineHeight: 1, display: 'flex' }}>
                      <span className="material-symbols-outlined" style={{ fontSize: 16 }}>close</span>
                    </button>
                  </span>
                ))}
                {form.skills.length === 0 && <span style={{ color: '#434657', fontSize: 14 }}>Aucune compétence pour l’instant.</span>}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input className="nb-input" style={{ flex: '1 1 200px' }} value={skillInput} onChange={e => setSkillInput(e.target.value)} placeholder="Ajouter une compétence (ex. React)" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addSkill(); } }} />
                <button type="button" className="nb-btn" onClick={addSkill}>Ajouter</button>
              </div>
              <div className="field" style={{ marginTop: 16, marginBottom: 0 }}>
                <label className="nb-label">Langues</label>
                <input className="nb-input" value={form.languages.join(', ')} onChange={e => set('languages', e.target.value.split(',').map(s => s.trim()).filter(Boolean))} placeholder="Ex. Français (natif), Anglais (B1)" />
                <div className="helper">Sépare les langues par une virgule.</div>
              </div>
            </section>
          </>
        )}

        {tab === 'budget' && (
          <section className="nb-card" style={{ padding: 20 }}>
            <h3 style={{ margin: '0 0 4px', fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 20, fontWeight: 700 }}>Budget (conseiller « salaire réel »)</h3>
            <p style={{ margin: '0 0 16px', color: '#434657', fontSize: 14 }}>Optionnel mais utile : l’agent calcule ton reste à vivre et ton épargne possible, en FCFA. Données privées.</p>
            <div className="field-row">
              <div className="field"><label className="nb-label">Transport / mois (FCFA)</label><input className="nb-input" type="number" min={0} value={form.transportMonthly} onChange={e => set('transportMonthly', Number(e.target.value))} /><div className="helper">SOTRA, woro-woro, taxi, carburant…</div></div>
              <div className="field"><label className="nb-label">Logement / mois (FCFA)</label><input className="nb-input" type="number" min={0} value={form.housingMonthly} onChange={e => set('housingMonthly', Number(e.target.value))} /><div className="helper">0 si tu es hébergé en famille.</div></div>
            </div>
            <div className="field-row">
              <div className="field"><label className="nb-label">Nourriture / mois (FCFA)</label><input className="nb-input" type="number" min={0} value={form.foodMonthly} onChange={e => set('foodMonthly', Number(e.target.value))} /></div>
              <div className="field"><label className="nb-label">Autres charges / mois (FCFA)</label><input className="nb-input" type="number" min={0} value={form.otherMonthly} onChange={e => set('otherMonthly', Number(e.target.value))} /></div>
            </div>
            <div className="field-row">
              <div className="field"><label className="nb-label">Personnes à charge</label><input className="nb-input" type="number" min={0} value={form.dependents} onChange={e => set('dependents', Number(e.target.value))} /></div>
              <div className="field"><label className="nb-label">Objectif d’épargne / mois (FCFA)</label><input className="nb-input" type="number" min={0} value={form.savingsGoal} onChange={e => set('savingsGoal', Number(e.target.value))} /></div>
            </div>
            <div className="nb-card-sm" style={{ padding: 14, background: '#FAF9F5', boxShadow: 'none' }}>
              <span style={{ fontWeight: 700 }}>Aperçu :</span> avec un salaire de <strong>{form.targetSalary.toLocaleString('fr-FR')} FCFA</strong>, reste après transport <strong>{(form.targetSalary - form.transportMonthly).toLocaleString('fr-FR')} FCFA</strong>, reste après charges <strong>{(form.targetSalary - form.transportMonthly - form.housingMonthly - form.foodMonthly - form.otherMonthly).toLocaleString('fr-FR')} FCFA</strong>.
            </div>
          </section>
        )}

        {tab === 'comptes' && (
          <>
            <section className="nb-card" style={{ padding: 20 }}>
              <h3 style={{ margin: '0 0 4px', fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 20, fontWeight: 700 }}>Comptes liés</h3>
              <p style={{ margin: '0 0 16px', color: '#434657', fontSize: 14 }}>Connecte Google ou LinkedIn pour te connecter plus vite.</p>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                {renderProviderBtn('google', 'Google', 'https://www.gstatic.com/images/branding/product/1x/googleg_48dp.png')}
                {renderProviderBtn('linkedin', 'LinkedIn', 'https://content.linkedin.com/content/dam/me/business/en-us/amp/brand-site/v2/bg/LI-Bug.svg.original.svg')}
              </div>
              {linkError && <p style={{fontSize:13, color:'#BA1A1A', fontWeight:600, marginTop:10}}>{linkError}</p>}
            {user?.provider && user.provider !== 'email' && (
                <p style={{ fontSize: 12, color: '#434657', marginTop: 10 }}>
                  Connecté via <strong>{user.provider}</strong> {user.name && `(${user.name})`} {user.email && `· ${user.email}`}
                </p>
              )}
              {!user && <p style={{ fontSize: 13, color: '#434657', margin: '12px 0 0' }}>Pas encore de compte ? <NavLink to="/connexion" style={{ textDecoration: 'underline', fontWeight: 700 }}>Créer un compte gratuit</NavLink> pour synchroniser ton profil et ta photo.</p>}
            </section>

            {fullState && onStateChange && (
              <section className="nb-card" style={{ padding: 20, background: '#F2FFF8' }}>
                <h3 style={{ margin: '0 0 4px', fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 20, fontWeight: 700 }}>Sauvegarde complète</h3>
                <p style={{ margin: '0 0 12px', color: '#434657', fontSize: 14 }}>Télécharge tout (profil, photo, budget, notes et plan lycée, objectifs, candidatures, conversations IA) dans un fichier, et réimporte-le ici quand tu veux — sur cet appareil ou un autre.</p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <button type="button" className="nb-btn primary" style={{ padding: '9px 12px' }} onClick={downloadFullBackup}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>download</span>Télécharger ma sauvegarde</button>
                  <button type="button" className="nb-btn yellow" style={{ padding: '9px 12px' }} onClick={() => fullFileRef.current?.click()}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>upload</span>Importer une sauvegarde</button>
                  <input ref={fullFileRef} type="file" accept=".json,application/json" hidden onChange={e => { importFullBackup(e.target.files?.[0] || null); e.target.value = ''; }} aria-label="Importer une sauvegarde complète" />
                </div>
                {backupMsg && <p style={{ fontSize: 13, color: '#116B54', fontWeight: 700, margin: '10px 0 0' }}>{backupMsg}</p>}
              </section>
            )}

            <section className="nb-card" style={{ padding: 20 }}>
              <h3 style={{ margin: '0 0 4px', fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 20, fontWeight: 700 }}>Réinitialiser</h3>
              <p style={{ margin: '0 0 12px', color: '#434657', fontSize: 14 }}>Repartir de zéro : profil (photo comprise), objectifs, candidatures et CV vidés{user ? ' (sur ton compte et cet appareil)' : ' (sur cet appareil)'}.</p>
              <button type="button" className="nb-btn" style={{ color: '#BA1A1A' }} onClick={async () => {
                if (!window.confirm('Tout effacer ? Cette action est définitive.')) return;
                try { if (user) await api.putState(defaultState); } catch {}
                clearSavedState();
                window.location.href = '/';
              }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>restart_alt</span>Tout effacer</button>
            </section>
          </>
        )}

        {tab !== 'comptes' && (
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="submit" className="nb-btn primary"><span className="material-symbols-outlined" style={{ fontSize: 18 }}>save</span>Enregistrer le profil</button>
            {saved && <span style={{ color: '#116B54', fontWeight: 700, fontSize: 14 }}>Enregistré.</span>}
            <span style={{ fontSize: 12, color: '#434657' }}>{form.avatarUrl ? 'Photo incluse à l’enregistrement.' : ''}</span>
          </div>
        )}
      </form>
    </div>
  );
}
