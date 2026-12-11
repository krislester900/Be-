import { NavLink, Outlet, useLocation } from 'react-router-dom';
import type { Profile } from '../lib/types';

const nav = [
  { to: '/', icon: 'dashboard', label: 'Tableau de bord', section: 'Mon espace' },
  { to: '/profil', icon: 'person', label: 'Mon profil', section: 'Mon espace' },
  { to: '/cv', icon: 'description', label: 'Mon CV', section: 'Mon espace' },
  { to: '/emploi', icon: 'work', label: 'Emploi & Budget', section: 'Trouver ma voie' },
  { to: '/orientation', icon: 'school', label: 'Orientation & Écoles', section: 'Trouver ma voie' },
  { to: '/agent', icon: 'smart_toy', label: 'Agent IA', section: 'Trouver ma voie' },
  { to: '/suivi', icon: 'track_changes', label: 'Mon suivi', section: 'Trouver ma voie' },
];

function titleFor(path: string) {
  if (path === '/') return 'Tableau de bord';
  if (path.startsWith('/profil')) return 'Mon profil';
  if (path.startsWith('/cv')) return 'Constructeur de CV';
  if (path.startsWith('/emploi')) return 'Emploi, Carte & Budget';
  if (path.startsWith('/orientation')) return 'Orientation & Écoles';
  if (path.startsWith('/agent')) return 'Agent IA — Conseiller';
  if (path.startsWith('/suivi')) return 'Mon suivi';
  return 'CapHorizon';
}

export default function Layout({ profile }: { profile: Profile }) {
  const location = useLocation();
  const initials = ((profile.firstName?.[0] || 'C') + (profile.lastName?.[0] || 'H')).toUpperCase();
  const fullName = [profile.firstName, profile.lastName].filter(Boolean).join(' ') || 'Ton profil';
  const subtitle = profile.targetRole || 'Définis ton objectif';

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
