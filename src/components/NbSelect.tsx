import { useEffect, useRef, useState } from 'react';

export type NbOption = string | { value: string; label: string };

function normalize(o: NbOption): { value: string; label: string } {
  return typeof o === 'string' ? { value: o, label: o } : o;
}

/**
 * Boîte d'options dans le design du site (remplace les <select> natifs,
 * dont la liste ouverte a le style du téléphone/navigateur).
 * Même bordure épaisse, ombre portée et couleurs que les autres composants.
 */
export default function NbSelect({
  value,
  onChange,
  options,
  placeholder,
  ariaLabel,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  options: NbOption[];
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const opts = options.map(normalize);
  const selected = opts.find(o => o.value === value);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') setOpen(false); }
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function pick(v: string) {
    onChange(v);
    setOpen(false);
  }

  return (
    <div className="nb-select" ref={ref}>
      <button
        type="button"
        className={`nb-select-btn ${open ? 'open' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => setOpen(v => !v)}
      >
        <span className="nb-select-label">{selected ? selected.label : (placeholder || value || 'Choisir…')}</span>
        <span className={`material-symbols-outlined nb-select-chevron ${open ? 'open' : ''}`} aria-hidden="true">expand_more</span>
      </button>
      {open && (
        <div className="nb-select-panel" role="listbox" aria-label={ariaLabel}>
          {opts.map(o => {
            const isSel = o.value === value;
            return (
              <button
                key={`${o.value}-${o.label}`}
                type="button"
                role="option"
                aria-selected={isSel}
                className={`nb-select-option ${isSel ? 'selected' : ''}`}
                onClick={() => pick(o.value)}
              >
                <span>{o.label}</span>
                {isSel && <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">check</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
