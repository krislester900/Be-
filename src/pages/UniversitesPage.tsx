import { NavLink } from 'react-router-dom';
import type { Profile } from '../lib/types';
import SchoolsSection from '../components/SchoolsSection';

/** Page indépendante « Recherche Université » — liée à /lycees et à /etablissements. */
export default function UniversitesPage({ profile }: { profile: Profile }) {
  return (
    <div className="page-grid">
      <div>
        <NavLink to="/etablissements" className="nb-btn ghost" style={{ padding: '6px 4px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">arrow_back</span>Universités & Lycées</NavLink>
        <h2 className="section-title" style={{ marginTop: 4 }}>Recherche Université</h2>
        <p className="section-sub">Après le BAC : filtre par type, ville et série — les établissements sont classés selon ton profil (notes, matière forte).</p>
        <div style={{ marginTop: 10 }}>
          <NavLink to="/lycees" className="nb-btn" style={{ padding: '8px 12px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>school</span>Tu cherches plutôt un lycée (après la 3ᵉ) ?</NavLink>
        </div>
      </div>
      <SchoolsSection profile={profile} fixedMode="sup" withMap />
    </div>
  );
}
