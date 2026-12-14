import { NavLink } from 'react-router-dom';

// Sites du réseau Kris Ndri Corp déjà en ligne — ajoute les prochains ici.
const CORP_SITES: Array<{ name: string; desc: string; url?: string; internal?: string; badge: string }> = [
  {
    name: 'CapHorizon',
    desc: 'La plateforme actuelle : orientation, offres géolocalisées, budget réel en FCFA, CV et agent IA pour élèves, étudiants et travailleurs.',
    internal: '/',
    badge: 'Vous êtes ici',
  },
  {
    name: 'Be — la première app',
    desc: 'Le prototype initial dont CapHorizon est né : la première expérience « Trouvez votre voie » du groupe, ancêtre de cette plateforme.',
    url: 'https://github.com/krislester900/Be-',
    badge: 'Origine',
  },
  {
    name: 'Reinvent Labs Academy',
    desc: 'Formations en ligne, livres et build sprints pour apprendre et progresser, depuis Abidjan.',
    url: 'https://academy.reinvent-labs.com',
    badge: 'Formation',
  },
];

const FEATURES: Array<{ icon: string; titre: string; desc: string; to: string; cta: string }> = [
  { icon: 'explore', titre: 'Orientation & établissements', desc: 'De la 3ᵉ au supérieur : filières selon séries, penchants et notes, universités et lycées sur la carte avec filtres précis.', to: '/etablissements', cta: 'Explorer' },
  { icon: 'work', titre: 'Jobs Matches CI', desc: 'Offres directes des entreprises (flux Wave + portails officiels) et 36 sources ivoiriennes consultées par le backend, classées selon ton profil.', to: '/emploi', cta: 'Voir les offres' },
  { icon: 'account_balance_wallet', titre: 'Salaire réel en FCFA', desc: 'Transport SOTRA/woro-woro, logement, nourriture, épargne : ton vrai reste à vivre, et la comparaison honnête entre deux offres.', to: '/emploi', cta: 'Calculer' },
  { icon: 'smart_toy', titre: 'Agent IA conseiller', desc: 'Psychologue scolaire et conseiller d’orientation : il répond directement, calcule, compare, vérifie les offres, prépare tes entretiens — et se souvient de vos conversations.', to: '/agent', cta: 'Discuter' },
  { icon: 'description', titre: 'CV professionnel', desc: 'Constructeur avec ta photo, trois modèles élégants et export PDF prêt à envoyer.', to: '/cv', cta: 'Créer mon CV' },
  { icon: 'school', titre: 'Espace Lycéen', desc: 'Notes et moyennes qui se calculent toutes seules, plan après le BAC, portrait de tes penchants : ton parcours, étape par étape.', to: '/lycee', cta: 'Ouvrir mon espace' },
];

export default function AboutPage() {
  return (
    <div className="page-grid" style={{ maxWidth: 1100 }}>
      {/* Hero de marque */}
      <section className="nb-card auth-brand about-hero" aria-label="Présentation CapHorizon">
        <span className="about-sticker" aria-hidden="true">100 %<br />gratuit</span>
        <div className="brand" style={{ padding: 0, borderBottom: 'none' }}>
          <img src="/logo.jpg" alt="Logo CapHorizon" className="brand-logo" />
          <div>
            <div className="brand-name">CapHorizon</div>
            <div className="brand-tag">Ton cap, ton avenir.</div>
          </div>
          <span className="nb-tag" style={{ background: '#fff', marginLeft: 'auto' }}>Kris Ndri Corp</span>
        </div>
        <h2 className="auth-headline">Trouve ta voie,<br /><span className="hl">étape par étape.</span></h2>
        <p className="auth-sub">
          CapHorizon accompagne les <strong>élèves</strong>, <strong>étudiants</strong> et <strong>travailleurs</strong> de Côte d’Ivoire
          dans leur orientation, leur recherche d’emploi et leur budget réel — avec un agent IA
          qui connaît ton profil, tes notes et tes projets, et qui calcule juste en francs CFA.
        </p>
        <div className="about-stats">
          {[
            { n: '50', l: 'sources d’emploi' },
            { n: '3', l: 'publics accompagnés' },
            { n: '2', l: 'cartes interactives' },
            { n: '0 FCFA', l: 'pour toi, toujours' },
          ].map(s => (
            <div key={s.l} className="about-stat">
              <b>{s.n}</b>
              <span>{s.l}</span>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 18 }}>
          <NavLink to="/connexion" className="nb-btn primary" style={{ padding: '10px 16px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>arrow_forward</span>Commencer gratuitement</NavLink>
          <NavLink to="/agent" className="nb-btn" style={{ padding: '10px 16px', background: '#fff' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>smart_toy</span>Parler à l’agent</NavLink>
        </div>
      </section>

      {/* Bandeau défilant */}
      <div className="marquee-band" aria-hidden="true">
        <div className="marquee-track">
          {[0, 1].map(k => (
            <span className="marquee-group" key={k}>
              {['Orientation', 'Offres vérifiées', 'Budget FCFA', 'CV & lettres', 'Agent IA', 'Universités', 'Lycées', '50 sources'].map(l => (
                <span className="marquee-item" key={l}>{l} <i>★</i></span>
              ))}
            </span>
          ))}
        </div>
      </div>

      {/* Les trois publics */}
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        {[
          { icon: 'school', couleur: '#CFF7EC', titre: 'Lycéens', desc: 'Après la 3ᵉ puis le BAC : choix de série, lycées autour de chez toi, notes suivies, plan de révision et vœux post-BAC.', to: '/lycee', cta: 'Mon Espace Lycéen' },
          { icon: 'account_balance', couleur: '#DDE1FF', titre: 'Étudiants', desc: 'Universités et grandes écoles classées selon tes notes et penchants, suivi de semestre, stages et préparation à l’insertion.', to: '/universites', cta: 'Trouver mon université' },
          { icon: 'work', couleur: '#FFE9F3', titre: 'Travailleurs & chercheurs d’emploi', desc: 'Offres directes des entreprises, salaire réel en FCFA, CV, lettres, entretiens simulés et plan d’évolution.', to: '/emploi', cta: 'Voir les offres' },
        ].map(c => (
          <section key={c.titre} className="nb-card" style={{ padding: 20, flex: '1 1 250px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <span className="material-symbols-outlined" style={{ fontSize: 30, width: 50, height: 50, borderRadius: 12, border: '2px solid #111', background: c.couleur, display: 'flex', alignItems: 'center', justifyContent: 'center' }} aria-hidden="true">{c.icon}</span>
            <h3 style={{ margin: 0, fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 19, fontWeight: 700 }}>{c.titre}</h3>
            <p style={{ margin: 0, color: '#434657', fontSize: 14, lineHeight: '21px', flex: 1 }}>{c.desc}</p>
            <NavLink to={c.to} className="nb-btn" style={{ justifyContent: 'center', padding: '9px 12px' }}>{c.cta}<span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">arrow_forward</span></NavLink>
          </section>
        ))}
      </div>

      {/* Fonctionnalités */}
      <section className="nb-card" style={{ padding: 20 }}>
        <h3 style={{ margin: '0 0 4px', fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 20, fontWeight: 700 }}>Ce que CapHorizon fait pour toi</h3>
        <p style={{ margin: '0 0 16px', color: '#434657', fontSize: 14 }}>Gratuit pour les utilisateurs, pensé pour la réalité ivoirienne (FCFA, communes d’Abidjan et grandes villes, transport SOTRA/woro-woro…).</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14 }}>
          {FEATURES.map(f => (
            <article key={f.titre} className="nb-card-sm" style={{ padding: 16, boxShadow: 'none', background: '#fff', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span className="material-symbols-outlined" style={{ fontSize: 26, color: '#0047FF' }} aria-hidden="true">{f.icon}</span>
              <strong style={{ fontSize: 15 }}>{f.titre}</strong>
              <p style={{ margin: 0, fontSize: 13, color: '#434657', lineHeight: '19px', flex: 1 }}>{f.desc}</p>
              <NavLink to={f.to} style={{ fontSize: 13, fontWeight: 700, color: '#0047FF', textDecoration: 'underline' }}>{f.cta} →</NavLink>
            </article>
          ))}
        </div>
      </section>

      {/* Le réseau Kris Ndri Corp */}
      <section className="nb-card" style={{ padding: 20, background: '#111111', color: '#fff' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <div>
            <div className="nb-tag" style={{ background: '#FFD600', marginBottom: 10 }}>Kris Ndri Corp</div>
            <h3 style={{ margin: 0, fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 22, fontWeight: 800, color: '#fff' }}>Un réseau de sites, une même ambition</h3>
            <p style={{ margin: '6px 0 0', color: '#DDE1FF', fontSize: 14, lineHeight: '21px', maxWidth: 620 }}>
              CapHorizon est né de <strong>Be</strong>, la première application du groupe. Aujourd’hui, Kris Ndri Corp réunit des sites en ligne qui se complètent : apprendre, s’orienter, travailler et évoluer.
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 16 }}>
          {CORP_SITES.map(s => {
            const inner = (
              <>
                <span style={{ minWidth: 0, flex: 1 }}>
                  <strong style={{ fontSize: 15, color: '#fff' }}>{s.name}</strong>
                  <span style={{ display: 'block', fontSize: 12, color: '#C9CDDD', marginTop: 2, lineHeight: '18px' }}>{s.desc}</span>
                </span>
                <span style={{ display: 'flex', gap: 6, alignItems: 'center', flexShrink: 0 }}>
                  <span className="nb-tag" style={{ background: '#FFD600' }}>{s.badge}</span>
                  <span className="material-symbols-outlined" style={{ fontSize: 18, color: '#fff' }} aria-hidden="true">{s.internal ? 'arrow_forward' : 'open_in_new'}</span>
                </span>
              </>
            );
            const styleRow: React.CSSProperties = { padding: '14px 16px', boxShadow: 'none', background: '#1B1D26', borderColor: '#FFD600', display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', textAlign: 'left', width: '100%' };
            return s.internal ? (
              <NavLink key={s.name} to={s.internal} className="nb-card-sm" style={styleRow}>{inner}</NavLink>
            ) : (
              <a key={s.name} href={s.url} target="_blank" rel="noreferrer" className="nb-card-sm" style={styleRow}>{inner}</a>
            );
          })}
        </div>
        <p style={{ fontSize: 12, color: '#C9CDDD', margin: '12px 0 0' }}>D’autres sites du groupe seront ajoutés ici au fur et à mesure de leur mise en ligne.</p>
      </section>

      {/* Gratuit & privé */}
      <section className="nb-card" style={{ padding: 20, background: '#F2FFF8' }}>
        <h3 style={{ margin: '0 0 10px', fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 20, fontWeight: 700 }}>Gratuit pour toi, privé par design</h3>
        <ul style={{ margin: 0, paddingLeft: 20, fontSize: 14, lineHeight: '23px', color: '#222' }}>
          <li><strong>100 % gratuit</strong> pour les élèves, étudiants et chercheurs d’emploi.</li>
          <li><strong>Tes données t’appartiennent</strong> : notes, salaire, charges et conversations restent liés à ton compte ; les statistiques publiques sont agrégées et anonymisées.</li>
          <li><strong>Sans compte</strong>, l’app fonctionne quand même : tout reste alors sur ton appareil.</li>
          <li><strong>Sauvegarde</strong> : conversations, notes et plan sont conservés sur ton appareil et synchronisés sur ton compte, exportables à tout moment.</li>
        </ul>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
          <NavLink to="/connexion" className="nb-btn primary" style={{ padding: '9px 14px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>arrow_forward</span>Créer mon compte gratuit</NavLink>
          <NavLink to="/feedback" className="nb-btn" style={{ padding: '9px 14px' }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>rate_review</span>Nous faire un retour</NavLink>
        </div>
      </section>

      <footer style={{ textAlign: 'center', color: '#434657', fontSize: 12, padding: '4px 0 8px' }}>
        CapHorizon — Kris Ndri Corp · Fait en Côte d’Ivoire · Orientation, emploi &amp; budget réel
      </footer>
    </div>
  );
}
