// Page de chargement (écran de démarrage) — recréée fidèlement à partir
// du design Stitch « CareerPath AI Companion » exporté dans le projet
// (mêmes couleurs, polices, logo et ombres néo-brutalistes) : Stitch n'étant
// pas accessible depuis cet environnement (aucun connecteur), l'écran a été
// reconstruit à partir des 5 écrans Stitch déjà exportés localement.
export default function LoadingPage({ message = 'Chargement de ton espace…' }: { message?: string }) {
  return (
    <div className="splash" role="status" aria-live="polite" aria-label="Chargement de l'application">
      <div className="splash-card">
        <div className="splash-brand">
          <img src="/logo.jpg" alt="Logo CapHorizon" className="splash-logo" />
          <div>
            <div className="splash-name">CapHorizon</div>
            <div className="splash-tag">Ton cap, ton avenir.</div>
          </div>
        </div>
        <div className="splash-bar" aria-hidden="true"><div className="splash-bar-fill" /></div>
        <div className="thinking-dots" aria-hidden="true"><span /><span /><span /></div>
        <p className="splash-msg">{message}</p>
      </div>
    </div>
  );
}
