import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import type { Profile } from '../lib/types';
import { useAuth } from '../lib/auth';
import { api } from '../lib/api';
import { defaultState, clearSavedState } from '../lib/storage';
import UserAvatar from './UserAvatar';
import { CORP_SITE_URL } from '../lib/links';

type NavItem =
  | { icon: string; label: string; section: string; to: string; external?: false }
  | { icon: string; label: string; section: string; href: string; external: true };

const nav: NavItem[] = [
  { to: '/', icon: 'dashboard', label: 'Tableau de bord', section: 'Mon espace' },
  { to: '/profil', icon: 'person', label: 'Mon profil', section: 'Mon espace' },
  { to: '/cv', icon: 'description', label: 'Mon CV', section: 'Mon espace' },
  { to: '/suivi', icon: 'track_changes', label: 'Mon suivi', section: 'Mon espace' },
  { to: '/lycee', icon: 'school', label: 'Espace Lycéen', section: 'Mon espace' },
  { to: '/emploi', icon: 'work', label: 'Jobs Matches CI', section: 'Trouver ma voie' },
  { to: '/orientation', icon: 'explore', label: 'Orientation & Écoles', section: 'Trouver ma voie' },
  { to: '/etablissements', icon: 'account_balance', label: 'Universités & Lycées', section: 'Trouver ma voie' },
  { to: '/agent', icon: 'smart_toy', label: 'Agent IA', section: 'Trouver ma voie' },
  { to: '/feedback', icon: 'rate_review', label: 'Feedback', section: 'Trouver ma voie' },
  { href: CORP_SITE_URL, icon: 'public', label: 'Kris Ndri Corp', section: 'Le groupe', external: true },
];

const mobileTabs = [
  { to: '/', icon: 'dashboard', label: 'Accueil' },
  { to: '/emploi', icon: 'work', label: 'Jobs' },
  { to: '/orientation', icon: 'explore', label: 'Orienter' },
  { to: '/agent', icon: 'smart_toy', label: 'Agent' },
  { to: '/profil', icon: 'person', label: 'Profil' },
];

function titleFor(path: string) {
  if (path === '/') return 'Tableau de bord';
  if (path.startsWith('/profil')) return 'Mon profil';
  if (path.startsWith('/cv')) return 'Constructeur de CV';
  if (path.startsWith('/emploi')) return 'Jobs Matches — Côte d’Ivoire';
  if (path.startsWith('/orientation')) return 'Orientation & Écoles';
  if (path.startsWith('/lycee/notes')) return 'Mes notes — Lycéen';
  if (path.startsWith('/lycee/plans')) return 'Mon plan après le BAC';
  if (path.startsWith('/lycee/profil')) return 'Qui es-tu ? Tes penchants';
  if (path.startsWith('/universites')) return 'Recherche Université';
  if (path.startsWith('/lycees')) return 'Recherche Lycée';
  if (path.startsWith('/etablissements')) return 'Universités & Lycées';
  if (path.startsWith('/lycee')) return 'Espace Lycéen';
  if (path.startsWith('/agent')) return 'Agent IA — Conseiller';
  if (path.startsWith('/suivi')) return 'Mon suivi';
  if (path.startsWith('/connexion')) return 'Connexion / Compte';
  if (path.startsWith('/feedback')) return 'Feedback';
  if (path.startsWith('/a-propos')) return 'Kris Ndri Corp';
  return 'CapHorizon';
}

export default function Layout({ profile }: { profile: Profile }) {
  const location = useLocation();
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const fullName = [profile.firstName, profile.lastName].filter(Boolean).join(' ') || user?.name || 'Ton profil';
  const subtitle = profile.targetRole || (user ? user.email : 'Définis ton objectif');

  useEffect(() => { setMenuOpen(false); }, [location.pathname]);
  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [menuOpen]);

  async function resetAll() {
    if (!window.confirm('Tout effacer ? Profil, objectifs, candidatures et CV reviendront à zéro. Cette action est définitive.')) return;
    try { if (user) await api.putState(defaultState); } catch {}
    clearSavedState();
    window.location.href = '/';
  }

  function renderNav(onNavigate?: () => void) {
    return (
      <nav className="side-nav" aria-label="Navigation principale">
        {['Mon espace', 'Trouver ma voie', 'Le groupe'].map((section) => (
          <div key={section} className="nav-group">
            <div className="side-section">{section}</div>
            {nav.filter(i => i.section === section).map((item) => (
              item.external ? (
                <a key={item.href} href={item.href} target="_blank" rel="noreferrer" onClick={onNavigate} className="nav-item">
                  <span className="material-symbols-outlined" aria-hidden="true">{item.icon}</span>
                  <span>{item.label}</span>
                  <span className="nav-ext" aria-hidden="true">↗</span>
                </a>
              ) : (
                <NavLink key={item.to} to={item.to} end={item.to === '/'} onClick={onNavigate} className={({isActive}) => `nav-item ${isActive ? 'active' : ''}`}>
                  <span className="material-symbols-outlined" aria-hidden="true">{item.icon}</span>
                  <span>{item.label}</span>
                </NavLink>
              )
            ))}
          </div>
        ))}
      </nav>
    );
  }

  function renderAccount() {
    return (
      <div className="side-footer">
        <div className="user-card">
          <UserAvatar profile={profile} user={user} size={38} />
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
          <button className="nav-item" onClick={() => { setMenuOpen(false); logout(); }} style={{marginTop:6, justifyContent:'center', background:'#FFF6F6', color:'#BA1A1A'}}>
            <span className="material-symbols-outlined" aria-hidden="true">logout</span>
            <span>Se déconnecter</span>
          </button>
        )}
        <button className="nav-item" onClick={() => { setMenuOpen(false); resetAll(); }} style={{marginTop:6, justifyContent:'center'}}>
          <span className="material-symbols-outlined" aria-hidden="true">restart_alt</span>
          <span>Tout effacer</span>
        </button>
      </div>
    );
  }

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
        {renderNav()}
        {renderAccount()}
      </aside>

      {menuOpen && (
        <div className="mobile-drawer" id="mobile-menu" role="dialog" aria-modal="true" aria-label="Menu CapHorizon">
          <button className="mobile-drawer-backdrop" aria-label="Fermer le menu" onClick={() => setMenuOpen(false)} />
          <div className="mobile-drawer-panel">
            <div className="mobile-drawer-head">
              <div style={{display:'flex', alignItems:'center', gap:10, minWidth:0}}>
                <img src="/logo.jpg" alt="Logo CapHorizon" className="brand-logo" style={{width:40, height:40, boxShadow:'none'}} />
                <div style={{minWidth:0}}>
                  <div className="brand-name" style={{fontSize:20}}>CapHorizon</div>
                  <div className="brand-tag">Ton cap, ton avenir.</div>
                </div>
              </div>
              <button className="icon-btn" onClick={() => setMenuOpen(false)} aria-label="Fermer le menu" style={{boxShadow:'none', width:40, height:40}}>
                <span className="material-symbols-outlined" aria-hidden="true">close</span>
              </button>
            </div>
            {renderNav(() => setMenuOpen(false))}
            {renderAccount()}
          </div>
        </div>
      )}

      <div className="main-wrap">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-btn menu-btn" onClick={() => setMenuOpen(true)} aria-label="Ouvrir le menu" aria-expanded={menuOpen} aria-controls="mobile-menu">
              <span className="material-symbols-outlined" aria-hidden="true">menu</span>
            </button>
            <div className="mobile-brand-inline">
              <img src="/logo.jpg" alt="" className="mobile-brand-logo" />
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
            <NavLink to="/connexion" aria-label="Mon compte" title="Mon compte" style={{display:'inline-flex', borderRadius:'50%', boxShadow:'3px 3px 0 0 #111'}}><UserAvatar profile={profile} user={user} size={40} /></NavLink>
          </div>
        </header>

        <main className="content">
          <Outlet />
        </main>
      </div>

      <nav className="bottom-nav" aria-label="Navigation rapide">
        {mobileTabs.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({isActive}) => (isActive ? 'active' : '')}>
            <span className="material-symbols-outlined" aria-hidden="true">{item.icon}</span>
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
