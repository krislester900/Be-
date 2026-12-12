import { NavLink } from 'react-router-dom';
import type { Profile } from '../lib/types';
import { loadLycee } from '../lib/lycee';

/**
 * Page unique « Universités & Lycées » : deux portes indépendantes mais liées —
 * chacune s'ouvre en page dédiée (/universites, /lycees) avec sa propre carte.
 */
export default function EtablissementsPage({ profile }: { profile: Profile }) {
  const lycee = (() => { try { return loadLycee(); } catch { return undefined; } })();
  const contexte = [lycee?.classe, lycee?.serie ? `série ${lycee.serie}` : '', profile.diploma, lycee?.ville || profile.city].filter(Boolean).join(' · ');

  const cards = [
    {
      to: '/universites', icon: 'account_balance', couleur: '#DDE1FF',
      titre: 'Universités & Grandes écoles',
      desc: 'Après le BAC : les universités publiques et grandes écoles de Côte d’Ivoire, filtrées par type, ville et série, classées selon tes notes et ta matière forte — avec la carte.',
      cta: 'Rechercher une université',
    },
    {
      to: '/lycees', icon: 'school', couleur: '#CFF7EC',
      titre: 'Lycées (après la 3ᵉ)',
      desc: 'Tu sors du collège ? Trouve de vrais lycées autour de chez toi sur la carte, choisis ton orientation (générale, technologique, professionnelle) et prépare ton inscription.',
      cta: 'Rechercher un lycée',
    },
  ];

  return (
    <div className="page-grid">
      <div className="section-head">
        <div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
            <span className="nb-tag" style={{ background: '#FFD600' }}>Établissements — Côte d’Ivoire</span>
            {contexte && <span className="nb-tag" style={{ background: '#fff' }}>{contexte}</span>}
          </div>
          <h2 className="section-title">Universités & Lycées</h2>
          <p className="section-sub">Deux portes, deux parcours : choisis celle qui correspond à ton étape — chacune s’ouvre en page dédiée, avec sa carte et ses filtres.</p>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        {cards.map(c => (
          <section key={c.to} className="nb-card" style={{ padding: 20, flex: '1 1 280px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <span className="material-symbols-outlined" style={{ fontSize: 34, width: 56, height: 56, borderRadius: 12, border: '2px solid #111', background: c.couleur, display: 'flex', alignItems: 'center', justifyContent: 'center' }} aria-hidden="true">{c.icon}</span>
            <h3 style={{ margin: 0, fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 20, fontWeight: 700 }}>{c.titre}</h3>
            <p style={{ margin: 0, color: '#434657', fontSize: 14, lineHeight: '21px', flex: 1 }}>{c.desc}</p>
            <NavLink to={c.to} className="nb-btn primary" style={{ justifyContent: 'center' }}>{c.cta}<span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">arrow_forward</span></NavLink>
          </section>
        ))}
      </div>

      <section className="nb-card" style={{ padding: 20, background: '#FFFBE6' }}>
        <h3 style={{ margin: '0 0 4px', fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 17, fontWeight: 700 }}>Pas sûr(e) de ton choix ?</h3>
        <p style={{ margin: '0 0 12px', color: '#434657', fontSize: 14 }}>Dis-le à l’agent avec ta classe, ta série, tes matières fortes et tes notes : il te proposera plusieurs établissements adaptés, avec les raisons et les conditions pour t’inscrire.</p>
        <NavLink to="/agent" className="nb-btn yellow" style={{ padding: '9px 12px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>smart_toy</span>Demander à l’agent</NavLink>
      </section>
    </div>
  );
}
