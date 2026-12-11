import { useState, type ReactNode } from 'react';

/**
 * Section repliable : le titre (et les actions) restent visibles,
 * le contenu se range dans un menu que l'on ouvre — page allégée.
 */
export default function Section({
  title,
  icon,
  defaultOpen = false,
  right,
  id,
  className,
  children,
}: {
  title: string;
  icon?: string;
  defaultOpen?: boolean;
  right?: ReactNode;
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className={`nb-card ${className || ''}`} id={id} style={{ padding: 0, overflow: 'hidden' }}>
      <div className="acc-headwrap">
        <span className="acc-title">
          {icon && <span className="material-symbols-outlined" style={{ fontSize: 20, color: '#0047FF' }} aria-hidden="true">{icon}</span>}
          {title}
        </span>
        <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {right}
          <button
            type="button"
            className="icon-btn acc-toggle"
            style={{ width: 38, height: 38, boxShadow: 'none' }}
            aria-expanded={open}
            aria-label={open ? `Replier ${title}` : `Ouvrir ${title}`}
            onClick={() => setOpen(v => !v)}
          >
            <span className={`material-symbols-outlined acc-chev ${open ? 'open' : ''}`} aria-hidden="true">expand_more</span>
          </button>
        </span>
      </div>
      {open && <div className="acc-body">{children}</div>}
    </section>
  );
}
