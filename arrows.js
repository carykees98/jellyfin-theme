/* Jupiter arrows: big arrows at the left and right edge of every row of posters.
   Original script for Jupiter's Jellyfin. Talks to nothing.
   Jellyfin has small ones, but leaves them out when a computer says its main pointer isn't a mouse,
   as laptops with a touchscreen do. These always work, except on phones and TVs. */
(() => {
  if (window.__jupArrows) return;
  window.__jupArrows = true;

  const css = document.createElement('style');
  css.textContent = `
    .jup-edges { display: none; }
    .layout-desktop .jup-edges { display: block; position: relative; height: 0; }
    .jup-edges button { position: absolute; z-index: 3; display: grid; place-items: center; width: max(3.3vw, 2.8rem); padding: 0; border: 0; color: #f6ecde; cursor: pointer; opacity: .85; transition: opacity .18s ease-out; }
    .jup-edges button:first-child { left: 0; background: linear-gradient(90deg, rgb(15 12 14 / .92), rgb(15 12 14 / .55)); border-radius: 0 .5rem .5rem 0; }
    .jup-edges button:last-child { right: 0; background: linear-gradient(270deg, rgb(15 12 14 / .92), rgb(15 12 14 / .55)); border-radius: .5rem 0 0 .5rem; }
    .jup-edges .material-icons { font-size: 2.6rem; transition: transform .18s ease-out; }
    .jup-edges button:hover .material-icons { transform: scale(1.25); color: #eebe82; }
    .jup-edges button.jup-end { opacity: 0 !important; pointer-events: none; }
    /* With a mouse, they appear when it is over the row */
    @media (hover: hover) { .jup-edges button { opacity: 0; } :hover > .jup-edges button { opacity: 1; } }
    .layout-desktop .emby-scrollbuttons:has(~ .jup-edges), .layout-desktop .jup-row:has(> .jup-edges) .jup-head button { display: none !important; }
    .layout-desktop .emby-scroller:has(+ .jup-edges) { scrollbar-width: none; }
    @media (prefers-reduced-motion: reduce) { .jup-edges button, .jup-edges .material-icons { transition: none; } }`;
  document.head.append(css);

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const pad = e => { const s = getComputedStyle(e); return (parseFloat(s.paddingLeft) || 0) + (parseFloat(s.paddingRight) || 0); };

  /* Jellyfin's rows either scroll normally or slide their contents, depending on the device. Its own functions handle both */
  function measure(row) {
    if (row.classList.contains('jup-track')) return { at: row.scrollLeft, seen: row.clientWidth - pad(row), all: row.scrollWidth - pad(row) };
    const slider = row.getScrollSlider?.();
    if (!slider) return null;
    const slides = row.getScrollEventName() !== 'scroll', gap = pad(row) + pad(slider);
    return slides ?
      { at: row.getScrollPosition() || 0, seen: row.offsetWidth - gap, all: row.getScrollSize() || 0 } :
      { at: row.scrollLeft, seen: row.clientWidth, all: row.scrollWidth };
  }
  function go(row, way) {
    const m = measure(row), cards = [...row.querySelectorAll('.card, .jup-tile')].filter(c => c.offsetWidth);
    if (!m) return;
    /* Move by whole posters, so none is skipped or left cut in half at the start */
    const step = cards.length > 1 ? cards[1].getBoundingClientRect().left - cards[0].getBoundingClientRect().left : 0;
    const by = step > 0 ? Math.max(1, Math.floor(m.seen / step)) * step : m.seen * .85;
    const to = Math.max(0, Math.min(m.all - m.seen, m.at + way * by));
    if (row.classList.contains('jup-track')) row.scrollTo({ left: to, behavior: still.matches ? 'auto' : 'smooth' });
    else if (row.getScrollEventName() === 'scroll') row.scrollTo({ left: to, behavior: still.matches ? 'auto' : 'smooth' });
    else row.scrollToPosition(to, still.matches);
  }

  const known = new WeakSet();
  function add(row) {
    known.add(row);
    const edges = document.createElement('div');
    edges.className = 'jup-edges';
    const [back, on] = [['chevron_left', 'Previous', -1], ['chevron_right', 'Next', 1]].map(([icon, label, way]) => {
      const b = document.createElement('button'), i = document.createElement('span');
      b.type = 'button';
      b.tabIndex = -1; /* the keyboard already moves through the posters themselves */
      b.setAttribute('aria-label', label);
      b.className = 'jup-end';
      i.className = `material-icons ${icon}`;
      i.setAttribute('aria-hidden', 'true');
      b.append(i);
      b.addEventListener('click', () => { go(row, way); setTimeout(update, 400); });
      edges.append(b);
      return b;
    });
    row.after(edges);

    function update() {
      const m = row.isConnected && row.offsetWidth && measure(row);
      if (!m) return;
      back.classList.toggle('jup-end', m.at < 5);
      on.classList.toggle('jup-end', m.at + m.seen > m.all - 5);
      /* As tall as the pictures, not the names under them */
      const face = row.querySelector('.cardScalable, .jup-tile'), base = edges.getBoundingClientRect().top;
      if (!face) return;
      const f = face.getBoundingClientRect();
      if (!f.height) return;
      for (const b of [back, on]) { b.style.top = `${Math.round(f.top - base)}px`; b.style.height = `${Math.round(f.height)}px`; }
    }
    let due = false;
    const soon = () => { if (!due) { due = true; requestAnimationFrame(() => { due = false; update(); }); } };
    row.addEventListener('scroll', soon, { passive: true });
    row.addEventListener('scrollanimate', soon, { passive: true });
    const size = new ResizeObserver(soon);
    size.observe(row);
    if (row.firstElementChild) size.observe(row.firstElementChild);
    edges.parentElement.addEventListener('pointerenter', soon, { passive: true });
    soon();
  }

  function look() {
    if (!document.documentElement.classList.contains('layout-desktop')) return;
    for (const row of document.querySelectorAll('.emby-scroller:not([data-horizontal="false"]), .jup-row:not(.jup-wait) > .jup-track'))
      if (!known.has(row) && row.parentElement && row.querySelector('.card, .jup-tile') && (row.classList.contains('jup-track') || row.scroller)) add(row);
  }
  let waiting = false;
  new MutationObserver(() => {
    if (waiting) return;
    waiting = true;
    setTimeout(() => { waiting = false; look(); }, 120);
  }).observe(document.documentElement, { childList: true, subtree: true });
  look();
})();
