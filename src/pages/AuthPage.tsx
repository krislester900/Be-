import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';

export default function AuthPage() {
  const { user, login, register, logout } = useAuth();
  const nav = useNavigate();
  const [mode, setMode] = useState<'login'|'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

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

  if (user) {
    return (
      <div className="page-grid" style={{maxWidth:720}}>
        <div className="section-head">
          <div>
            <h2 className="section-title">Mon compte</h2>
            <p className="section-sub">Tu es connecté. Tes données (profil, objectifs, candidatures, CV) sont synchronisées sur ce serveur.</p>
          </div>
        </div>
        <section className="nb-card" style={{padding:24}}>
          <div style={{display:'flex', gap:14, alignItems:'center', marginBottom:16}}>
            <div style={{width:52,height:52,borderRadius:12,background:'#0047FF',color:'#fff',display:'flex',alignItems:'center',justifyContent:'center',border:'2px solid #111',fontWeight:800,fontSize:20}}>
              {(user.name || user.email || '?').slice(0,1).toUpperCase()}
            </div>
            <div>
              <div style={{fontWeight:800, fontSize:18}}>{user.name || 'Utilisateur'}</div>
              <div style={{color:'#434657', fontSize:14}}>{user.email}</div>
            </div>
          </div>
          <div className="nb-card-sm" style={{padding:14, boxShadow:'none', background:'#F2FFF8', marginBottom:16}}>
            <strong>✅ Données synchronisées.</strong> <span style={{color:'#333'}}>Tes infos sont enregistrées dans la base locale du serveur (auto-hébergé) et liées à ton compte.</span>
          </div>
          <div style={{display:'flex', gap:10, flexWrap:'wrap'}}>
            <button className="nb-btn" onClick={()=>{ logout(); }}>Se déconnecter</button>
            <button className="nb-btn primary" onClick={()=>nav('/profil')}>Aller à mon profil</button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="page-grid" style={{maxWidth:720}}>
      <div className="section-head">
        <div>
          <h2 className="section-title">{mode === 'login' ? 'Connexion' : 'Créer un compte'}</h2>
          <p className="section-sub">Connecte-toi pour sauvegarder ton profil, ton CV, tes objectifs et tes candidatures. Données stockées sur le serveur (base auto-hébergée).</p>
        </div>
      </div>

      <section className="nb-card" style={{padding:24}}>
        <div style={{display:'flex', gap:8, marginBottom:18}}>
          <button className={`nb-btn ${mode==='login'?'primary':''}`} onClick={()=>setMode('login')} type="button">Se connecter</button>
          <button className={`nb-btn ${mode==='register'?'primary':''}`} onClick={()=>setMode('register')} type="button">Créer un compte</button>
        </div>

        <form onSubmit={submit} style={{display:'flex', flexDirection:'column', gap:12}}>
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
        </form>
      </section>

      <section className="nb-card-sm" style={{padding:16, boxShadow:'none', background:'#FAF9F5'}}>
        <div style={{fontWeight:800, marginBottom:6}}>Comment tes données sont stockées</div>
        <ul style={{margin:0, paddingLeft:18, color:'#434657', fontSize:14, lineHeight:'22px'}}>
          <li><strong>Compte & connexion :</strong> email + mot de passe (mot de passe hashé, jamais stocké en clair).</li>
          <li><strong>Données :</strong> profil, objectifs, candidatures, CV — dans une base SQLite auto-hébergée sur le serveur.</li>
          <li><strong>Confidentialité :</strong> chaque utilisateur n'accède qu'à ses propres données. Le salaire/charges sont privés.</li>
          <li><strong>Sans compte :</strong> l'app fonctionne quand même (données gardées sur ton appareil).</li>
        </ul>
      </section>
    </div>
  );
}
