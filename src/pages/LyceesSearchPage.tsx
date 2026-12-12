import { NavLink } from 'react-router-dom';
import type { Profile } from '../lib/types';
import SchoolsSection from '../components/SchoolsSection';

/** Page indépendante « Recherche Lycée » — liée à /universites et à /etablissements. */
export default function LyceesSearchPage({ profile }: { profile: Profile }) {
  return (
    <div className="page-grid">
      <div>
        <NavLink to="/etablissements" className="nb-btn ghost" style={{ padding: '6px 4px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">arrow_back</span>Universités & Lycées</NavLink>
        <h2 className="section-title" style={{ marginTop: 4 }}>Recherche Lycée</h2>
        <p className="section-sub">Après la 3ᵉ : trouve de vrais lycées autour de chez toi sur la carte, puis inscris-toi directement auprès de l’établissement choisi.</p>
        <div style={{ marginTop: 10 }}>
          <NavLink to="/universites" className="nb-btn" style={{ padding: '8px 12px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>account_balance</span>Tu prépares le BAC ? Voir les universités</NavLink>
        </div>
      </div>
      <SchoolsSection profile={profile} fixedMode="lycee" withMap />
    </div>
  );
}
