import { useEffect, useRef, useState } from 'react';

// Écran de chargement & transition — repris du code Stitch fourni
// (« Écran de Chargement & Transition ») : séquence de chargement avec
// pourcentage, balayage diagonal cobalt/jaune, puis révélation du logo.
// Adaptations : marque CapHorizon (au lieu de « Be »), logo local /logo.jpg,
// boutons React (Rejouer / Entrer) au lieu des liens de la maquette.
export default function LoadingPage({ onFinish }: { onFinish?: () => void }) {
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<'loading' | 'wipe' | 'revealed'>('loading');
  const timersRef = useRef<number[]>([]);
  const finishedRef = useRef(false);

  function clearTimers() {
    timersRef.current.forEach(t => window.clearTimeout(t));
    timersRef.current = [];
  }

  function finish() {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onFinish?.();
  }

  function start() {
    clearTimers();
    finishedRef.current = false;
    setProgress(0);
    setPhase('loading');
    const iv = window.setInterval(() => {
      setProgress(prev => {
        const next = Math.min(100, prev + 4);
        if (next >= 100) {
          window.clearInterval(iv);
          // Petite pause sur « Lancement ! », balayage, puis on s'attarde
          // sur la révélation du nom avant d'entrer dans l'app.
          timersRef.current.push(window.setTimeout(() => {
            setPhase('wipe');
            timersRef.current.push(window.setTimeout(() => setPhase('revealed'), 420));
            timersRef.current.push(window.setTimeout(finish, 2500));
          }, 300));
        }
        return next;
      });
    }, 40);
    timersRef.current.push(iv);
  }

  useEffect(() => {
    start();
    return () => { clearTimers(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const status =
    phase === 'revealed' ? 'Système prêt — Transition terminée'
    : progress >= 100 ? 'Lancement !'
    : progress >= 70 ? "Initialisation de l'agent IA CapHorizon..."
    : progress >= 35 ? 'Calibrage transport & épargne...'
    : "Connexion au scanner d'offres...";

  return (
    <div className="splash2" role="status" aria-label="Chargement de l'application">
      {phase !== 'loading' && (
        <div className="splash-shutter" aria-hidden="true">
          <div className="splash-blade cobalt anim-shutter-1" />
          <div className="splash-blade yellow anim-shutter-2" />
        </div>
      )}

      <header className="splash-top">
        <div className="splash-top-left">
          <span className="splash-dot" aria-hidden="true" />
          <span className="splash-top-label">Séquence d’ouverture • Mode Cinématique</span>
        </div>
        <div className="splash-top-right">
          <button type="button" className="splash-btn yellow" onClick={start}>
            <span className="material-symbols-outlined" style={{ fontSize: 20 }} aria-hidden="true">replay</span>
            <span>Rejouer l’animation</span>
          </button>
          <button type="button" className="splash-btn cobalt" onClick={finish}>
            <span>Entrer dans CapHorizon</span>
            <span className="material-symbols-outlined" style={{ fontSize: 20 }} aria-hidden="true">arrow_forward</span>
          </button>
        </div>
      </header>

      <main className="splash-main">
        <div className="splash-stack">
          <section className="splash-load" aria-label="Chargement">
            <div className="splash-load-head">
              <div className="splash-load-status">
                <span className="material-symbols-outlined" style={{ color: '#0047FF', fontSize: 22 }} aria-hidden="true">bolt</span>
                <span>{status}</span>
              </div>
              <span className="splash-pct">{progress} %</span>
            </div>
            <div className="splash-bar2" aria-hidden="true">
              <div className="splash-fill2" style={{ width: `${progress}%` }} />
            </div>
            <div className="splash-steps">
              <span>01. SCAN OFFRES &amp; CAMPUS</span>
              <span>02. AGENT IA &amp; BUDGET</span>
              <span>03. BIENVENUE</span>
            </div>
          </section>

          <section
            className={`splash-reveal ${phase === 'revealed' ? 'anim-logo-impact' : ''}`}
            style={{ opacity: phase === 'revealed' ? 1 : 0 }}
            aria-label="Bienvenue sur CapHorizon"
          >
            <div className="splash-stripe" aria-hidden="true" />
            <div className="splash-reveal-inner">
              <img src="/logo.jpg" alt="Logo CapHorizon" className="splash-logo2" />
              <div className="splash-reveal-text">
                <span className="splash-badge">Plateforme 100 % Gratuite</span>
                <h1 className="splash-title">CapHorizon — Ton cap, ton avenir.</h1>
                <p className="splash-sub">
                  Orientation par passions, recherche d’emploi géolocalisée, calcul du reste à vivre net et agent IA personnel.
                </p>
              </div>
            </div>
            <button type="button" className="splash-btn yellow big" onClick={finish}>
              <span>Démarrer maintenant</span>
              <span className="material-symbols-outlined" style={{ fontSize: 20 }} aria-hidden="true">rocket_launch</span>
            </button>
          </section>
        </div>
      </main>

      <footer className="splash-foot">
        <span>CAPHORIZON • ORIENTATION, EMPLOI &amp; BUDGET NET</span>
        <span>Clique sur « Rejouer l’animation » pour tester la transition complète</span>
      </footer>
    </div>
  );
}
