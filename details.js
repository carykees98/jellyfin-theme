/* Jupiter details: tabs on movie, show, season, episode and collection pages.
   Original script for Jupiter's Jellyfin. Talks only to this server.
   It only groups what Jellyfin already puts on the page; if it can't tell what a page is, it leaves it alone. */
(() => {
  if (window.__jupDetails) return;
  window.__jupDetails = true;

  /* Which tabs each kind of page has, in order. The first one is open on arrival */
  const TABS = {
    Movie: ['suggested', 'extras', 'cast', 'scenes', 'details'],
    Video: ['suggested', 'extras', 'cast', 'scenes', 'details'],
    Series: ['main', 'suggested', 'extras', 'cast', 'details'],
    Season: ['main', 'suggested', 'extras', 'cast', 'details'],
    Episode: ['main', 'extras', 'cast', 'scenes', 'suggested', 'details'],
    BoxSet: ['main', 'suggested', 'extras', 'cast', 'details']
  };
  const NAMES = { main: 'More', suggested: 'Suggested', extras: 'Extras', cast: 'Cast', scenes: 'Scenes', details: 'Details' };
  const HOME = {
    collectionsCollapsible: 'suggested', similarCollapsible: 'suggested',
    specialsCollapsible: 'extras', additionalPartsCollapsible: 'extras', musicVideosCollapsible: 'extras',
    castCollapsible: 'cast', guestCastCollapsible: 'cast', scenesCollapsible: 'scenes'
  };

  const css = document.createElement('style');
  css.textContent = `
    .jup-wait .detailPageSecondaryContainer, .jup-wait :is(.itemTags, .itemExternalLinks, .itemDetailsGroup, .trackSelections) { visibility: hidden; }
    /* Room for the tallest usual row, so switching tabs doesn't make the page jump */
    /* Until we know if there is artwork, don't show a layout that may be about to change */
    .layout-desktop .jup-wait :is(.detailPagePrimaryContainer, .detailLogo) { visibility: hidden; }
    .jup-stale .backdropContainer, .layout-desktop body:has(.jup-wait:not(.hide)) .backdropContainer { opacity: 0; }
    .jup-tabbed .detailPageSecondaryContainer { min-height: 33rem; box-sizing: border-box; }
    .jup-tabbed .jup-off { display: none !important; }
    .jup-tabs { position: relative; z-index: 1; display: flex; gap: 1.9rem; width: fit-content; max-width: 100%; margin: .4rem 0 .9rem; overflow-x: auto; scrollbar-width: none; }
    .jup-tabs::-webkit-scrollbar { display: none; }
    .jup-tabs button { position: relative; flex: none; padding: .7rem 0 .8rem; border: 0; background: none; color: rgb(246 236 222 / .62); font: inherit; font-size: 1.08rem; font-weight: 700; cursor: pointer; }
    .jup-tabs button::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 3px; border-radius: 3px; background: var(--jup-stripe, #e26a42); opacity: 0; }
    .jup-tabs button[aria-selected="true"] { color: #f6ecde; }
    .jup-tabs button[aria-selected="true"]::after { opacity: 1; }
    .jup-tabs button:focus-visible { outline: 3px solid #eebe82; outline-offset: -3px; border-radius: .4rem; }
    @media (hover: hover) { .jup-tabs button:hover { color: #f6ecde; } }
    /* A tab with one row doesn't need the row's name too. On computers its arrows move up beside the tabs */
    .jup-tabbed .jup-solo h2 { display: none; }
    .layout-desktop .jup-tabbed .jup-solo:has(> .emby-scrollbuttons) { position: relative; margin-top: 0; }
    .layout-desktop .jup-tabbed .jup-solo > .emby-scrollbuttons { position: absolute; right: 0; top: -3.9rem; }
    .layout-mobile .jup-tabbed .jup-solo > .emby-scrollbuttons { display: none; }
    .jup-tabbed .collectionItems .padded-left { padding-left: 0; }
    .jup-tabbed .overview { -webkit-line-clamp: 3; }
    .jup-tabbed .overview.detail-clamp-text { margin-bottom: .2rem; }
    .jup-tabbed .overview-controls { justify-content: flex-start; }
    .jup-tabbed .overview-expand { margin: 0; padding: .3rem 0; color: #eebe82; }
    .layout-desktop .jup-tabbed .detailPagePrimaryContainer { min-height: 0 !important; }
    .layout-desktop .jup-tabbed .detailSectionContent > .tagline { margin: .6rem 0 .5rem; }
    .jup-details { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr)); gap: 1.2rem 4rem; max-width: 78rem; padding: .3rem 3.3% 1.5rem 0; }
    .jup-details > div > * { margin-top: 0 !important; }
    #itemDetailPage.jup-tabbed .jup-details .itemDetailsGroup { padding: 0; border: 0; background: none; }
    #itemDetailPage.jup-tabbed .jup-details .itemTags { display: block; overflow: visible; line-height: 1.8; opacity: 1; margin-bottom: 1rem; }
    #itemDetailPage.jup-tabbed .jup-details :is(.itemTags, .itemExternalLinks) a { color: rgb(246 236 222 / .8); font-weight: 600; }
    #itemDetailPage.jup-tabbed .jup-details a:hover { color: #eebe82; }
    .jup-details :is(.itemTags, .itemExternalLinks):empty { display: none; }
    #itemDetailPage .detailRibbon:has(> .jup-pop) { position: relative; z-index: 3; }
    .jup-pop { display: none; position: absolute; z-index: 5; top: 100%; left: 3.3%; width: min(32rem, 93.4%); box-sizing: border-box; margin-top: .3rem; padding: 1rem 1.1rem; border-radius: .9rem; background: #241c1e; border: 1px solid rgb(246 236 222 / .14); box-shadow: 0 14px 40px rgb(0 0 0 / .6); }
    .jup-pop.on { display: block; }
    #itemDetailPage.jup-tabbed .jup-pop .trackSelections:not(.hide) { margin: 0; padding: 0; border: 0; background: none; max-width: none; }
    .jup-tracks[aria-expanded="true"] { color: #eebe82 !important; }`;
  document.head.append(css);

  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  };
  /* Only touch a class when it really changes, so watching the page can't loop */
  const mark = (e, cls, on) => { if (e.classList.contains(cls) !== on) e.classList.toggle(cls, on); };
  const state = new WeakMap();

  function look(id) {
    const ask = async () => {
      for (let i = 0; i < 20 && !window.ApiClient?.getCurrentUserId?.(); i++) await new Promise(r => setTimeout(r, 100));
      return (await window.ApiClient.getItem(window.ApiClient.getCurrentUserId(), id));
    };
    return Promise.race([ask(), new Promise(r => setTimeout(r, 4000))]).catch(() => null);
  }

  /* Will Jellyfin show artwork behind this page? It only says so once the picture has arrived */
  function artwork(page, item) {
    const mine = name => localStorage.getItem(window.ApiClient.getCurrentUserId() + '-' + name);
    const has = item?.BackdropImageTags?.length || item?.ParentBackdropItemId && item.ParentBackdropImageTags?.length;
    mark(page, 'jup-lit', !!has && (mine('detailsBanner') !== 'false' || mine('enableBackdrops') === 'true'));
    if (idNow() !== item?.Id) return; /* already on another page */
    owner = has && (item.BackdropImageTags?.length ? item.Id : item.ParentBackdropItemId);
    fresh();
  }
  /* Until this page's own picture arrives, hide the one left over from the page before */
  let owner = null;
  const fresh = () => mark(document.documentElement, 'jup-stale', !!owner && !document.querySelector(`.displayingBackdropImage[data-url*="/Items/${owner}/"]`));

  /* ---- Audio and subtitles button ---- */
  function closePops(except) {
    for (const pop of document.querySelectorAll('.jup-pop.on')) {
      if (pop === except) continue;
      pop.classList.remove('on');
      pop.parentElement.querySelector('.jup-tracks')?.setAttribute('aria-expanded', 'false');
    }
  }
  function addTracks(page) {
    const form = page.querySelector('.trackSelections'), row = page.querySelector('.mainDetailButtons');
    if (!form || !row) return null;
    const pop = el('div', 'jup-pop');
    form.before(pop);
    row.after(pop);
    pop.append(form);
    const button = el('button', 'button-flat detailButton emby-button jup-tracks');
    button.type = 'button';
    button.title = 'Audio and subtitles';
    button.setAttribute('aria-label', button.title);
    button.setAttribute('aria-expanded', 'false');
    const inner = el('div', 'detailButton-content'), icon = el('span', 'material-icons detailButton-icon subtitles');
    icon.setAttribute('aria-hidden', 'true');
    inner.append(icon);
    button.append(inner);
    button.addEventListener('click', () => {
      const on = pop.classList.toggle('on');
      button.setAttribute('aria-expanded', String(on));
      if (on) pop.querySelector('select:not([disabled])')?.focus({ preventScroll: true });
    });
    (row.querySelector('.btnReplay') || row.querySelector('.btnPlay') || row.lastElementChild).after(button);
    return { button, form };
  }
  /* Close on a click outside, but only if the press began outside too: the Windows app opens its
     dropdowns in a separate window, and letting go of the mouse then looks like a click elsewhere */
  const inPop = e => !!e.target.closest?.('.jup-tracks, .jup-pop');
  let pressedIn = false;
  for (const type of ['pointerdown', 'keydown']) document.addEventListener(type, e => { pressedIn = inPop(e); }, true);
  document.addEventListener('click', e => { if (!pressedIn && !inPop(e)) closePops(); }, true);
  document.addEventListener('keydown', e => {
    const pop = e.key === 'Escape' && document.querySelector('.jup-pop.on');
    if (!pop) return;
    e.preventDefault();
    e.stopPropagation();
    closePops();
    pop.parentElement.querySelector('.jup-tracks')?.focus();
  }, true);

  /* ---- Tabs ---- */
  const headings = e => [...e.querySelectorAll('h2')].filter(h => h.textContent.trim() && !h.closest('.hide'));

  function draw(page) {
    const s = state.get(page);
    if (!s?.bar) return;
    const groups = {};
    for (const e of s.box.children) {
      if (e === s.bar || e.classList.contains('hide')) continue;
      if (e === s.panel) { if (e.querySelector('a, .detailsGroupItem:not(.hide)')) groups.details = [e]; continue; }
      if (!e.querySelector('.card, .listItem, h2')) continue;
      const g = HOME[e.id] || 'main';
      (groups[g] = groups[g] || []).push(e);
    }
    const order = TABS[s.type].includes('main') || !groups.main ? TABS[s.type] : [...TABS[s.type], 'main'];
    const ready = order.filter(t => groups[t]);
    /* Rows arrive one by one. Wait a moment for the usual first tab before settling for another */
    if (s.picked && ready.includes(s.picked)) s.open = s.picked;
    else if (ready.includes(order[0])) s.open = order[0];
    else s.open = Date.now() > s.patience ? ready[0] : null;

    if (groups.main) {
      const names = groups.main.flatMap(headings).map(h => h.textContent.trim());
      s.main = { Series: 'Seasons', Season: 'Episodes', Episode: 'Episodes' }[s.type] || (names.length === 1 ? names[0] : s.type === 'BoxSet' ? 'Titles' : NAMES.main);
    }
    for (const t of order) {
      let b = s.buttons[t];
      if (!b) {
        b = s.buttons[t] = el('button', '', NAMES[t]);
        b.type = 'button';
        b.setAttribute('role', 'tab');
        b.addEventListener('click', () => { s.picked = t; draw(page); });
        s.bar.append(b);
      }
      const name = t === 'main' && s.main || NAMES[t], on = String(t === s.open);
      if (b.textContent !== name) b.textContent = name;
      if (b.hidden !== !groups[t]) b.hidden = !groups[t];
      if (b.getAttribute('aria-selected') !== on) { b.setAttribute('aria-selected', on); b.tabIndex = on === 'true' ? 0 : -1; }
    }
    if (!s.open && ready.length) s.buttons[ready[0]].tabIndex = 0;
    for (const t in groups) {
      const solo = t !== 'details' && groups[t].flatMap(headings).length === 1;
      for (const e of groups[t]) { mark(e, 'jup-off', t !== s.open); mark(e, 'jup-solo', solo); }
    }
    if (s.tracks) {
      const { button, form } = s.tracks;
      mark(button, 'hide', form.classList.contains('hide') || !form.querySelector('.selectContainer:not(.hide)'));
    }
  }

  function setUp(page, type) {
    const s = state.get(page), box = page.querySelector('.detailPageSecondaryContainer');
    if (!box) return;
    s.type = type;
    s.box = box;
    s.buttons = {};
    s.patience = Date.now() + 2500;
    s.bar = el('div', 'jup-tabs');
    s.bar.setAttribute('role', 'tablist');
    s.bar.addEventListener('keydown', e => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      const shown = [...s.bar.children].filter(b => !b.hidden), next = shown[(shown.indexOf(document.activeElement) + step + shown.length) % shown.length];
      e.preventDefault();
      e.stopPropagation();
      next.click();
      next.focus();
    });
    s.panel = el('div', 'jup-details');
    const facts = el('div'), more = el('div');
    facts.append(...page.querySelectorAll('.itemDetailsGroup'));
    more.append(...page.querySelectorAll('.itemTags, .itemExternalLinks'));
    s.panel.append(facts, more);
    /* Jellyfin keeps the seasons, episodes or movies up beside the description */
    box.prepend(s.bar, ...page.querySelectorAll('.detailSection > .nextUpSection, .detailSection > .collectionItems, .detailSection > #listChildrenCollapsible'));
    /* Similar titles first, then the collection it belongs to */
    const similar = box.querySelector(':scope > #similarCollapsible'), sets = box.querySelector(':scope > #collectionsCollapsible');
    if (similar && sets) similar.after(sets);
    box.append(s.panel);
    s.tracks = addTracks(page);
    page.classList.add('jup-tabbed');
    let due = 0;
    const later = () => { due = due || setTimeout(() => { due = 0; draw(page); }, 30); };
    const watch = new MutationObserver(later), what = { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] };
    watch.observe(box, what);
    if (s.tracks) watch.observe(s.tracks.form, what);
    setTimeout(() => draw(page), 2600);
    draw(page);
  }

  async function visit(page, id) {
    if (!page || !id || document.documentElement.classList.contains('layout-tv')) return;
    const old = state.get(page);
    if (old?.id === id) return;
    if (old?.bar) {
      /* Jellyfin reused this page for something else: keep the tabs, forget the choice */
      Object.assign(old, { id, picked: null, patience: Date.now() + 2500 });
      const item = await look(id), type = item?.Type;
      if (old.id !== id) return;
      artwork(page, item);
      if (TABS[type]) old.type = type;
      draw(page);
      return;
    }
    state.set(page, { id });
    page.classList.add('jup-wait');
    try {
      const item = await look(id), type = item?.Type;
      if (state.get(page).id === id) {
        artwork(page, item);
        if (TABS[type]) setUp(page, type);
      }
    } catch (e) {
      console.error('Jupiter details:', e);
      page.classList.remove('jup-tabbed');
    } finally {
      page.classList.remove('jup-wait');
    }
  }
  const idNow = () => new URLSearchParams(location.hash.split('?')[1]).get('id');
  document.addEventListener('viewbeforeshow', e => {
    closePops();
    owner = null;
    fresh();
    if (e.target.id === 'itemDetailPage') visit(e.target, e.detail?.params?.id || idNow());
  });
  visit(document.querySelector('#itemDetailPage:not(.hide)'), idNow());
  /* Pictures are swapped by changing this attribute */
  new MutationObserver(fresh).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['data-url'] });
})();
