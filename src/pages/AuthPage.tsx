import { useEffect, useState } from 'react';
import { NavLink, useNavigate, useSearchParams } from 'react-router-dom';
import { defaultState, clearSavedState } from '../lib/storage';
import { useAuth } from '../lib/auth';
import { api } from '../lib/api';
import UserAvatar from '../components/UserAvatar';
import type { Profile } from '../lib/types';

function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
  );
}

export default function AuthPage({ profile }: { profile?: Profile }) {
  const { user, login, register, logout } = useAuth();
  const nav = useNavigate();
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState<'login'|'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    const e = searchParams.get('error');
    if (e === 'google_failed') setErr('Connexion Google échouée. Réessaie, ou vérifie la configuration OAuth côté serveur.');
    if (e === 'linkedin_failed') setErr('Connexion LinkedIn échouée. Réessaie, ou vérifie la configuration OAuth côté serveur.');
    if (e === 'link_failed') setErr('Liaison du compte échouée. Réessaie depuis Mon profil.');
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(''); setLoading(true);
    try {
      if (mode === 'login') await login(email, password);
      else await register(name, email, password);
      nav('/profil');
    } catch (e: any) {
      setErr(e?.message || 'Erreur');
    } finally { setLoading(false); }
  }

  async function startOAuth(provider: 'google'|'linkedin') {
    setLoading(true); setErr('');
    const label = provider === 'google' ? 'Google' : 'LinkedIn';
    try {
      const { url } = await api.oauthStart(provider);
      if (!url) throw new Error('BACKEND_UNREACHABLE');
      window.location.href = url;
    } catch (e: any) {
      setErr(e?.message === 'BACKEND_UNREACHABLE'
        ? `Connexion ${label} indisponible depuis cette adresse : le serveur de connexion n’est pas joignable ici. Ouvre l’app via le serveur local (http://127.0.0.1:4174) — sur le déploiement public, le backend doit encore être mis en ligne (VITE_API_BASE).`
        : (e?.message || 'Erreur OAuth'));
      setLoading(false);
    }
  }

  const brandPanel = (
    <section className="nb-card auth-brand" aria-label="Présentation CapHorizon">
      <div className="brand" style={{ padding: 0, borderBottom: 'none' }}>
        <img src="/logo.jpg" alt="Logo CapHorizon" className="brand-logo" />
        <div>
          <div className="brand-name">CapHorizon</div>
          <div className="brand-tag">Ton cap, ton avenir.</div>
        </div>
      </div>
      <h2 className="auth-headline">Ton avenir,<br />au même endroit.</h2>
      <p className="auth-sub">Orientation par passions, offres d’emploi géolocalisées en Côte d’Ivoire, calcul du reste à vivre net et agent IA personnel.</p>
      <div className="auth-steps">
        <div style={{ fontSize: 12, fontWeight: 800, color: '#434657' }}>Première visite</div>
        <div style={{ fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 20, fontWeight: 800, margin: '2px 0 8px' }}>On commence ?</div>
        <ol style={{ margin: 0, paddingLeft: 20, fontSize: 14, lineHeight: '22px' }}>
          <li>Tu continues avec Google</li>
          <li>Ton espace se crée tout seul</li>
          <li>Tu lances ton parcours (orientation, offres, CV)</li>
        </ol>
        <button type="button" className="nb-btn" style={{ width: '100%', justifyContent: 'center', marginTop: 14, background: '#fff' }} onClick={() => startOAuth('google')} disabled={loading}>
          <GoogleIcon /> Continuer avec Google
        </button>
        <p style={{ fontSize: 12, color: '#434657', margin: '8px 0 0', lineHeight: '17px' }}>En continuant, tu acceptes nos conditions d’utilisation. Nous ne publions rien sur ton compte Google.</p>
        {err && <div style={{ color: '#BA1A1A', fontSize: 13, fontWeight: 700, marginTop: 8 }}>{err}</div>}
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
        <span className="nb-tag" style={{ background: '#fff' }}>Sans mot de passe</span>
        <span className="nb-tag" style={{ background: '#fff' }}>100 % gratuit</span>
        <NavLink to="/a-propos" className="nb-tag" style={{ background: '#fff', textDecoration: 'underline' }}>À propos</NavLink>
      </div>
    </section>
  );

  if (user) {
    return (
      <div className="page-grid" style={{ maxWidth: 1100 }}>
        <div className="auth-split">
          <section className="nb-card auth-brand" aria-label="Ton espace CapHorizon">
            <div className="brand" style={{ padding: 0, borderBottom: 'none' }}>
              <img src="/logo.jpg" alt="Logo CapHorizon" className="brand-logo" />
              <div>
                <div className="brand-name">CapHorizon</div>
                <div className="brand-tag">Ton cap, ton avenir.</div>
              </div>
            </div>
            <h2 className="auth-headline">Te revoilà !</h2>
            <p className="auth-sub">Ton profil, tes notes, ton plan et tes conversations sont synchronisés sur ton compte — retrouve-les sur tous tes appareils.</p>
            <div className="auth-steps">
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <span className="material-symbols-outlined" style={{ color: '#116B54' }} aria-hidden="true">cloud_done</span>
                <strong>Données synchronisées</strong>
              </div>
              <p style={{ margin: '6px 0 0', fontSize: 13, color: '#434657', lineHeight: '19px' }}>Tes infos sont enregistrées dans la base du serveur et liées à ton compte {user.email}.</p>
            </div>
          </section>

          <section className="nb-card" style={{ padding: 24 }}>
            <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 16 }}>
              <UserAvatar profile={profile} user={user} size={52} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 800, fontSize: 18, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.name || 'Utilisateur'}</div>
                <div style={{ color: '#434657', fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.email}</div>
              </div>
            </div>
            <div className="nb-card-sm" style={{ padding: 14, boxShadow: 'none', background: '#F2FFF8', marginBottom: 16 }}>
              <strong>Conversations et données sauvegardées.</strong> <span style={{ color: '#333' }}>Discussions avec l’agent, notes, plan et candidatures sont conservées sur ton compte — exportables à tout moment depuis l’agent (Paramètres) ou ton profil (Sauvegarde complète).</span>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button className="nb-btn primary" onClick={() => nav('/profil')}>Aller à mon profil</button>
              <button className="nb-btn" onClick={() => { logout(); }}>Se déconnecter</button>
              <button className="nb-btn" style={{ color: '#BA1A1A' }} onClick={async () => {
                if (!window.confirm('Tout effacer ? Profil, objectifs, candidatures et CV reviendront à zéro.')) return;
                try { await api.putState(defaultState); } catch {}
                clearSavedState();
                window.location.href = '/';
              }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>restart_alt</span>Tout effacer</button>
            </div>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="page-grid" style={{ maxWidth: 1100 }}>
      <div className="auth-split">
        {brandPanel}

        <section className="nb-card" style={{ padding: 24 }}>
          <h2 className="section-title" style={{ fontSize: 24 }}>{mode === 'login' ? 'Connexion' : 'Créer un compte'}</h2>
          <p className="section-sub">Connecte-toi pour sauvegarder ton profil, ton CV, tes objectifs et tes candidatures. Données stockées sur le serveur (base auto-hébergée).</p>
          <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 16 }}>
            {mode === 'register' && (
              <div className="field">
                <label className="nb-label">Prénom / nom</label>
                <input className="nb-input" value={name} onChange={e=>setName(e.target.value)} placeholder="Ex. Marie" />
              </div>
            )}
            <div className="field">
              <label className="nb-label">Email</label>
              <input className="nb-input" type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="toi@email.com" required />
            </div>
            <div className="field">
              <label className="nb-label">Mot de passe</label>
              <input className="nb-input" type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="6 caractères minimum" required minLength={6} />
            </div>
            {err && <div style={{color:'#BA1A1A', fontSize:14, fontWeight:600}}>{err}</div>}
            <div style={{display:'flex', gap:10, alignItems:'center', flexWrap:'wrap'}}>
              <button className="nb-btn primary" type="submit" disabled={loading}>
                {loading ? '...' : (mode === 'login' ? 'Se connecter' : 'Créer mon compte')}
              </button>
              <span style={{fontSize:12, color:'#434657'}}>Gratuit. Tes données restent privées.</span>
            </div>
            <p style={{fontSize:13, color:'#434657', margin:'2px 0 0'}}>
              {mode === 'login' ? 'Pas encore de compte ?' : 'Déjà un compte ?'}{' '}
              <button type="button" className="nb-btn ghost" style={{padding:0, minHeight:0, boxShadow:'none', color:'#0047FF', textDecoration:'underline', fontWeight:700}} onClick={()=>{ setErr(''); setMode(mode === 'login' ? 'register' : 'login'); }}>
                {mode === 'login' ? 'Créer un compte' : 'Se connecter'}
              </button>
            </p>
          </form>

          <div style={{marginTop:16, paddingTop:16, borderTop:'1px solid #E8E6DF'}}>
            <p style={{fontSize:12, color:'#434657', textAlign:'center', margin:'0 0 12px'}}>Ou continuer avec</p>
            <div style={{display:'flex', gap:10, justifyContent:'center', flexWrap:'wrap'}}>
              <button type="button" className="nb-btn" style={{display:'flex', alignItems:'center', gap:8, minWidth:160}} onClick={()=>startOAuth('linkedin')} disabled={loading}>
                <svg width="20" height="20" viewBox="0 0 24 24"><path fill="#0A66C2" d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>
                LinkedIn
              </button>
            </div>
          </div>

          <div className="nb-card-sm" style={{padding:14, boxShadow:'none', background:'#FAF9F5', marginTop:16}}>
            <div style={{fontWeight:800, marginBottom:6}}>Comment tes données sont stockées</div>
            <ul style={{margin:0, paddingLeft:18, color:'#434657', fontSize:13, lineHeight:'20px'}}>
              <li><strong>Compte & connexion :</strong> email + mot de passe (mot de passe hashé, jamais stocké en clair), ou Google/LinkedIn.</li>
              <li><strong>Données :</strong> profil, objectifs, candidatures, CV, notes, plan et conversations — dans une base SQLite auto-hébergée sur le serveur.</li>
              <li><strong>Confidentialité :</strong> chaque utilisateur n'accède qu'à ses propres données. Le salaire/charges et les notes sont privés ; l’administrateur ne voit que des statistiques agrégées.</li>
              <li><strong>Sans compte :</strong> l'app fonctionne quand même (données gardées sur ton appareil).</li>
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
