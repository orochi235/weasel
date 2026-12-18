// Points each embed at the Stoat app and fits it to the page. An embed is laid out at the width its fence gives
// (hooks/embeds.py) and drawn scaled to the column's width; where that draws it smaller than it is, its button opens
// it at its own size over the page. The iframe never moves in the document, so what a reader did in it is still there either way.
(() => {
  const root = new URL(document.querySelector('script[src$="assets/embeds.js"]').src, location.href);
  // Built beside the site; under dev:guide, hooks/embeds.py sends this path to Stoat's dev server.
  const base = new URL('../stoat/', root).href;
  /** The gap kept between an opened embed and the window's edges, and the frame's border, in CSS pixels. */
  const MARGIN = 24;
  const BORDER = 1;
  /** The figure whose embed is open over the page, if one is. */
  let opened = null;

  const parts = (figure) => ({
    slot: figure.querySelector('.guide-embed__slot'),
    toggle: figure.querySelector('.guide-embed__toggle'),
  });

  /** Draws the embed across the column's width, or opened, as large as the window allows up to its own size. */
  function fit(figure) {
    const width = Number(figure.dataset.width);
    const height = Number(figure.dataset.height);
    const { slot, toggle } = parts(figure);
    const inline = (slot.clientWidth - 2 * BORDER) / width;
    const open = figure === opened;
    const scale = open
      ? Math.min(1, (innerWidth - 2 * MARGIN) / width, (innerHeight - 3 * MARGIN - toggle.offsetHeight) / height)
      : inline;
    figure.style.setProperty('--embed-scale', String(scale));
    // The button offers a larger drawing, so it shows only where the column draws the embed smaller than it is.
    toggle.hidden = !open && inline >= 1;
  }

  function setOpen(figure, open) {
    if (open && opened) setOpen(opened, false);
    const { slot, toggle } = parts(figure);
    // The opened embed leaves the page's flow, so its slot keeps the height it had and the text does not jump.
    slot.style.height = open ? `${slot.offsetHeight}px` : '';
    opened = open ? figure : null;
    figure.classList.toggle('guide-embed--open', open);
    document.documentElement.classList.toggle('guide-embed-opened', open);
    toggle.textContent = open ? 'Close' : 'Full size';
    toggle.setAttribute('aria-expanded', String(open));
    fit(figure);
  }

  const resized = new ResizeObserver((entries) => {
    for (const entry of entries) fit(entry.target.closest('.guide-embed'));
  });

  for (const figure of document.querySelectorAll('figure.guide-embed')) {
    const frame = figure.querySelector('iframe[data-embed]');
    const { slot, toggle } = parts(figure);
    figure.style.setProperty('--embed-w', figure.dataset.width);
    figure.style.setProperty('--embed-h', figure.dataset.height);
    frame.src = `${base}?${frame.dataset.embed}`;
    toggle.addEventListener('click', () => setOpen(figure, figure !== opened));
    // A click on the dimmed page around an opened embed closes it.
    figure.querySelector('.guide-embed__stage').addEventListener('click', (event) => {
      if (figure === opened && event.target === event.currentTarget) setOpen(figure, false);
    });
    resized.observe(slot);
  }

  addEventListener('resize', () => {
    if (opened) fit(opened);
  });
  // Escape reaches this page only while the embed itself does not hold the keys, where it is the app's to use.
  addEventListener('keydown', (event) => {
    if (opened && event.key === 'Escape') setOpen(opened, false);
  });
})();
