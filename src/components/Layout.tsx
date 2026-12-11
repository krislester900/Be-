import { NavLink, Outlet, useLocation } from 'react-router-dom';
import type { Profile } from '../lib/types';
import { useAuth } from '../lib/auth';
import { api } from '../lib/api';
import { defaultState, clearSavedState } from '../lib/storage';

const nav = [
  { to: '/', icon: 'dashboard', label: 'Tableau de bord', section: 'Mon espace' },
  { to: '/profil', icon: 'person', label: 'Mon profil', section: 'Mon espace' },
  { to: '/cv', icon: 'description', label: 'Mon CV', section: 'Mon espace' },
  { to: '/suivi', icon: 'track_changes', label: 'Mon suivi', section: 'Mon espace' },
  { to: '/connexion', icon: 'account_circle', label: 'Mon compte', section: 'Mon espace' },
  { to: '/emploi', icon: 'work', label: 'Emploi & Budget', section: 'Trouver ma voie' },
  { to: '/orientation', icon: 'explore', label: 'Orientation & Écoles', section: 'Trouver ma voie' },
  { to: '/agent', icon: 'smart_toy', label: 'Agent IA', section: 'Trouver ma voie' },
  { to: '/feedback', icon: 'rate_review', label: 'Feedback', section: 'Trouver ma voie' },
];

function titleFor(path: string) {
  if (path === '/') return 'Tableau de bord';
  if (path.startsWith('/profil')) return 'Mon profil';
  if (path.startsWith('/cv')) return 'Constructeur de CV';
  if (path.startsWith('/emploi')) return 'Emploi, Carte & Budget';
  if (path.startsWith('/orientation')) return 'Orientation & Écoles';
  if (path.startsWith('/agent')) return 'Agent IA — Conseiller';
  if (path.startsWith('/suivi')) return 'Mon suivi';
  if (path.startsWith('/connexion')) return 'Connexion / Compte';
  if (path.startsWith('/feedback')) return 'Feedback';
  return 'CapHorizon';
}

export default function Layout({ profile }: { profile: Profile }) {
  const location = useLocation();
  const { user, logout } = useAuth();
  const initials = ((profile.firstName?.[0] || user?.name?.[0] || 'C') + (profile.lastName?.[0] || user?.name?.split(' ')?.[1]?.[0] || 'H')).toUpperCase();
  const fullName = [profile.firstName, profile.lastName].filter(Boolean).join(' ') || user?.name || 'Ton profil';
  const subtitle = profile.targetRole || (user ? user.email : 'Définis ton objectif');

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand brand-block">
          <img src="/logo.jpg" alt="Logo CapHorizon" className="brand-logo" />
          <div className="brand-text">
            <div className="brand-name">CapHorizon</div>
            <div className="brand-tag">Ton cap, ton avenir.</div>
          </div>
        </div>

        <nav className="side-nav" aria-label="Navigation principale">
          {['Mon espace', 'Trouver ma voie'].map((section) => (
            <div key={section} className="nav-group">
              <div className="side-section">{section}</div>
              {nav.filter(i => i.section === section).map((item) => (
                <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({isActive}) => `nav-item ${isActive ? 'active' : ''}`}>
                  <span className="material-symbols-outlined" aria-hidden="true">{item.icon}</span>
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="side-footer">
          <div className="user-card">
            <div className="avatar">{initials}</div>
            <div style={{minWidth:0}}>
              <div className="user-name" style={{whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{fullName}</div>
              <div className="user-sub" style={{whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{subtitle}</div>
            </div>
          </div>
          <NavLink to="/connexion" className="nav-item" style={{marginTop:10, justifyContent:'center'}}>
            <span className="material-symbols-outlined" aria-hidden="true">{user ? 'account_circle' : 'login'}</span>
            <span>{user ? 'Mon compte' : 'Se connecter'}</span>
          </NavLink>
          {user && (
            <button className="nav-item" onClick={() => { logout(); }} style={{marginTop:6, justifyContent:'center', background:'#FFF6F6', color:'#BA1A1A'}}>
              <span className="material-symbols-outlined" aria-hidden="true">logout</span>
              <span>Se déconnecter</span>
            </button>
          )}
          <button className="nav-item" onClick={async () => {
            if (!window.confirm('Tout effacer ? Profil, objectifs, candidatures et CV reviendront à zéro. Cette action est définitive.')) return;
            try { if (user) await api.putState(defaultState); } catch {}
            clearSavedState();
            window.location.href = '/';
          }} style={{marginTop:6, justifyContent:'center'}}>
            <span className="material-symbols-outlined" aria-hidden="true">restart_alt</span>
            <span>Tout effacer</span>
          </button>
        </div>
      </aside>

      <div className="main-wrap">
        <header className="topbar">
          <div className="topbar-left">
            <div className="mobile-brand-inline">
              <img src="/logo.jpg" alt="" className="mobile-brand-logo" />
              <span className="mobile-brand-name">CapHorizon</span>
            </div>
            <h1 className="page-title">{titleFor(location.pathname)}</h1>
            <span className="status-pill hide-mobile">
              <span className="status-dot"></span>
              Conseiller prêt
            </span>
          </div>
          <div className="topbar-right">
            <NavLink to="/agent" className="nb-btn primary hide-mobile" style={{padding:'8px 14px'}}>
              <span className="material-symbols-outlined" style={{fontSize:18}} aria-hidden="true">smart_toy</span>
              Parler à l’agent
            </NavLink>
            <NavLink to="/agent" className="icon-btn mobile-agent-btn" aria-label="Ouvrir l'agent IA" title="Agent IA">
              <span className="material-symbols-outlined" aria-hidden="true">smart_toy</span>
            </NavLink>
          </div>
        </header>

        <div className="mobile-bar" aria-label="Navigation mobile">
          {nav.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({isActive}) => `nav-item ${isActive ? 'active' : ''}`}>
              <span className="material-symbols-outlined" aria-hidden="true">{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </div>

        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
