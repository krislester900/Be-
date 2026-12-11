import { NavLink } from 'react-router-dom';
import type { Profile } from '../lib/types';
import { useLycee } from '../hooks/useLycee';
import LyceeWhoForm from '../components/LyceeWhoForm';
import { fmtNote, JALONS } from '../lib/lycee';
import type { LyceeData } from '../lib/lycee';

export default function LyceePage({ profile, onProfileChange, lycee, onLyceeChange }: { profile: Profile; onProfileChange: (p: Profile) => void; lycee?: LyceeData | null; onLyceeChange?: (l: LyceeData) => void }) {
  const { data, patch, stats } = useLycee(profile, onProfileChange, lycee, onLyceeChange);
  const jalons = JALONS.filter(j => j.classes.includes('Toutes') || (data.classe && j.classes.includes(data.classe)));
  const faits = jalons.filter(j => data.jalonsFaits.includes(j.id)).length;

  const cards = [
    {
      to: '/lycee/notes', icon: 'grade', titre: 'Mes notes', couleur: '#FFD600',
      desc: 'Tes matières, tes notes (/20) et tes moyennes qui se calculent toutes seules.',
      detail: stats.moyenneGenerale !== null ? `Moyenne générale : ${fmtNote(stats.moyenneGenerale)}/20` : 'Aucune note pour le moment',
    },
    {
      to: '/lycee/plans', icon: 'flag', titre: 'Mon plan après le BAC', couleur: '#CFF7EC',
      desc: 'Tes vœux de formations et tes étapes, de la Seconde jusqu’aux inscriptions post-BAC.',
      detail: `${data.voeux.length} vœu(x) · ${faits}/${jalons.length} étapes faites`,
    },
    {
      to: '/lycee/profil', icon: 'favorite', titre: 'Qui es-tu ? Tes penchants', couleur: '#FFE9F3',
      desc: 'Ce que tu aimes, ce qui compte pour toi, tes forces — pour choisir des filières qui te ressemblent.',
      detail: data.psycho.interets.length ? 'Ton portrait est prêt à être découvert' : 'Réponds à quelques questions, en douceur',
    },
  ];

  return (
    <div className="page-grid">
      <div className="section-head">
        <div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
            <span className="nb-tag" style={{ background: '#FFD600' }}>Lycéens — Côte d’Ivoire</span>
            <span className="nb-tag" style={{ background: '#CFF7EC' }}>Notes · Plan · Penchants</span>
          </div>
          <h2 className="section-title">Espace Lycéen</h2>
          <p className="section-sub">Trois pages pour avancer sereinement : tes notes, ton plan après le BAC, et qui tu es vraiment — pour choisir des filières qui te ressemblent.</p>
        </div>
      </div>

      <LyceeWhoForm data={data} onPatch={patch} />

      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        {cards.map(c => (
          <section key={c.to} className="nb-card" style={{ padding: 20, flex: '1 1 250px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <span className="material-symbols-outlined" style={{ fontSize: 34, width: 52, height: 52, borderRadius: 12, border: '2px solid #111', background: c.couleur, display: 'flex', alignItems: 'center', justifyContent: 'center' }} aria-hidden="true">{c.icon}</span>
            <h3 style={{ margin: 0, fontFamily: '"Wix Madefor Display",sans-serif', fontSize: 19, fontWeight: 700 }}>{c.titre}</h3>
            <p style={{ margin: 0, color: '#434657', fontSize: 14, lineHeight: '20px', flex: 1 }}>{c.desc}</p>
            <p style={{ margin: 0, fontSize: 13, fontWeight: 700 }}>{c.detail}</p>
            <NavLink to={c.to} className="nb-btn primary" style={{ justifyContent: 'center', padding: '9px 12px' }}>Ouvrir<span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">arrow_forward</span></NavLink>
          </section>
        ))}
      </div>

      <p style={{ fontSize: 13, color: '#434657', margin: 0 }}>Tes notes, vœux et portrait sont conservés sur cet appareil. Ta classe, ta série et ta ville sont synchronisées dans ton profil (conseils de l’agent et orientation).</p>
    </div>
  );
}
