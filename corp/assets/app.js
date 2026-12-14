// Navigation mobile + année du pied de page. Aucune dépendance, aucun build.
(() => {
  const btn = document.querySelector('[data-menu]');
  const nav = document.querySelector('[data-nav]');

  if (btn && nav) {
    const setOpen = (open) => {
      nav.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', String(open));
      btn.querySelector('.material-sym').textContent = open ? '✕' : '☰';
      const label = btn.querySelector('.menu-label');
      if (label) label.textContent = open ? 'Fermer' : 'Menu';
    };
    btn.addEventListener('click', () => setOpen(!nav.classList.contains('open')));
    nav.addEventListener('click', (e) => {
      if (e.target.closest('a')) setOpen(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') setOpen(false);
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth > 760) setOpen(false);
    });
  }

  document.querySelectorAll('[data-year]').forEach((el) => {
    el.textContent = String(new Date().getFullYear());
  });
})();
