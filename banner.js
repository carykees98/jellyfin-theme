/* Jupiter banner and search posters. The banner features movies and shows picked for each person at the top of the home page.
   Original script for Jupiter's Jellyfin. Talks only to this server. */
(() => {
  if (window.__jupBanner) return;
  window.__jupBanner = true;
  const COUNT = 6, SECONDS = 12;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let timer;

  /* Jellyfin can load the theme later than this script, mostly on phones. So nothing jumps or
     shows unstyled, this script carries the basic layout and keeps its own copy of the theme. */
  const basics = document.createElement('style');
  basics.textContent = `
    :root { --jup-h: clamp(28rem, 78vh, 56rem); }
    .splashLogo { visibility: hidden; }
    /* Narrow screens show the server name until sign-in finishes, then the menu button. Hold the name
       back for its first 4 seconds so it doesn't flash; pages that really use it still get it. */
    @keyframes jup-name { from, to { visibility: hidden; } }
    @media (max-width: 899.95px) {
      body:not(:has(#loginPage:not(.hide))) header:not(:has([aria-controls="app-user-menu"])) .MuiButton-root:has(img[src*="icon-transparent"]) { animation: jup-name 4s; }
    }
    #indexPage .section0 { display: none; }
    #indexPage:not(:has(#jup-feature)) .homeSectionsContainer { padding-top: calc(var(--jup-h) - 2.5rem - 48px); }
    #indexPage .tabContent:has(#jup-feature) { padding-top: 0 !important; }
    #jup-feature { position: relative; overflow: hidden; height: var(--jup-h); margin: calc(var(--jup-bar, 48px) * -1) 0 -2.5rem; }
    #jup-feature[hidden] { display: none; }
    .jup-slide { position: absolute; inset: 0; opacity: 0; }
    #jup-early { position: fixed; z-index: 1; /* above Jellyfin's own full-screen background */ top: 0; left: 0; right: 0; height: var(--jup-h); overflow: hidden; pointer-events: none; }
    #jup-early > .jup-slide { animation: jup-in .25s; }
    @keyframes jup-in { from { opacity: 0; } }
    #jup-feature.first *, #jup-early * { transition: none !important; }
    #jup-feature.first.fade > * { animation: jup-in .25s; }
    /* Placeholder shapes where the title, text and buttons will be */
    .jup-bones { position: absolute; inset: 0; background: linear-gradient(transparent 55%, #0f0c0e), radial-gradient(120% 80% at 70% 20%, #2b2023, #171215 70%);
      -webkit-mask: linear-gradient(#000 70%, transparent); mask: linear-gradient(#000 70%, transparent); animation: jup-breathe 1.8s ease-in-out infinite; }
    .jup-bones i { position: absolute; left: 3.3%; border-radius: .5rem; background: rgb(246 236 222 / .13); }
    .jup-bones i:nth-child(1) { bottom: 14.6rem; width: min(17rem, 62%); height: 3.4rem; }
    .jup-bones i:nth-child(2) { bottom: 12.7rem; width: min(13rem, 48%); height: .9rem; }
    .jup-bones i:nth-child(3) { bottom: 10.9rem; width: min(36rem, 86%); height: .9rem; }
    .jup-bones i:nth-child(4) { bottom: 9.4rem; width: min(30rem, 72%); height: .9rem; }
    .jup-bones i:nth-child(5) { bottom: 5.5rem; width: 6.2rem; height: 2.6rem; border-radius: 2rem; }
    .jup-bones i:nth-child(6) { bottom: 5.5rem; width: 7.2rem; height: 2.6rem; border-radius: 2rem; margin-left: 7rem; }
    @keyframes jup-breathe { 50% { opacity: .55; } }
    @media (prefers-reduced-motion: reduce) { .jup-bones { animation: none; } }
    html.jup-early :is(.docspinner, .MuiCircularProgress-root) { visibility: hidden; }`;
  document.head.prepend(basics);
  const SAVED = 'jup-theme';
  let theme, stand;
  function keepTheme() {
    if (theme?.isConnected) return;
    theme = [...document.querySelectorAll('style')].find(s => s !== stand && s.textContent.startsWith('/* Jupiter'));
    try {
      if (theme) {
        if (localStorage.getItem(SAVED) !== theme.textContent) localStorage.setItem(SAVED, theme.textContent);
        stand?.remove();
        stand = null;
      } else if (!stand && localStorage.getItem(SAVED)) {
        stand = document.createElement('style');
        stand.textContent = localStorage.getItem(SAVED);
        document.head.append(stand);
      }
    } catch (e) { console.warn('Jupiter theme: could not keep a copy', e); }
  }
  keepTheme();

  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  };
  const bones = () => {
    const b = el('div', 'jup-bones');
    b.setAttribute('aria-hidden', 'true');
    b.append(...Array.from({ length: 6 }, () => el('i')));
    b.style.animationDelay = `-${Math.round(performance.now() % 1800)}ms`; /* stay in step when one replaces another */
    return b;
  };
  const length = ticks => {
    const m = Math.round(ticks / 6e8), h = Math.floor(m / 60);
    return h ? `${h}h ${m % 60}m` : `${m}m`;
  };

  async function play(api, item) {
    let target = item;
    if (item.Type === 'Series') {
      const next = await api.getNextUpEpisodes({ SeriesId: item.Id, UserId: api.getCurrentUserId(), Limit: 1 });
      target = next.Items[0] || item;
    }
    const [session] = await api.getSessions({ deviceId: api.deviceId() });
    if (!session) { location.hash = `#/details?id=${item.Id}&serverId=${api.serverId()}`; return; }
    await api.sendPlayCommand(session.Id, {
      ItemIds: target.Id, PlayCommand: 'PlayNow',
      StartPositionTicks: target.UserData?.PlaybackPositionTicks || 0
    });
  }

  const artwork = (api, item) => item.art && item.wide === innerWidth ? item.art : api.getScaledImageUrl(item.Id, {
    type: 'Backdrop', tag: item.BackdropImageTags[0], quality: 88,
    maxWidth: Math.min(innerWidth < 700 ? 1600 : 3840, Math.ceil(Math.max(innerWidth, innerHeight * 1.39) * Math.min(devicePixelRatio, 2) / 200) * 200)
  });

  const logoUrl = (api, item) => item.logo || api.getScaledImageUrl(item.Id, { type: 'Logo', tag: item.ImageTags.Logo, maxWidth: 800, quality: 90 });

  function slide(api, item) {
    const s = el('article', 'jup-slide');
    const art = el('img', 'jup-art');
    art.alt = '';
    art.decoding = 'sync';
    art.dataset.src = artwork(api, item);
    const info = el('div', 'jup-info');
    const title = el('h2', 'jup-title');
    if (item.ImageTags?.Logo) {
      const logo = el('img');
      logo.alt = item.Name;
      logo.src = logoUrl(api, item);
      title.append(logo);
    } else title.textContent = item.Name;
    const facts = [
      item.ProductionYear, item.OfficialRating,
      item.Type === 'Series' ? 'Series' : item.RunTimeTicks && length(item.RunTimeTicks),
      (item.Genres || []).slice(0, 2).join(', ')
    ].filter(Boolean).join('  ·  ');
    const buttons = el('div', 'jup-buttons');
    const go = el('button', 'jup-play', item.UserData?.PlaybackPositionTicks ? 'Resume' : 'Play');
    go.type = 'button';
    go.onclick = () => play(window.ApiClient, item).catch(e => console.error('Jupiter banner: could not play', e));
    const more = el('a', 'jup-more', 'More info');
    more.href = `#/details?id=${item.Id}&serverId=${api ? api.serverId() : ''}`;
    buttons.append(go, more);
    if (item.why) info.append(el('p', 'jup-why', item.why));
    info.append(title, el('p', 'jup-facts', facts), el('p', 'jup-plot', item.Overview), buttons);
    s.dataset.id = item.Id;
    s.append(art, info);
    return s;
  }

  const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1]);

  /* Picks for the signed-in person: half are unwatched titles similar to what they
     watched lately, half are random. All random if there's no history. */
  async function choose(api) {
    const user = api.getCurrentUserId();
    const fields = { Fields: 'Overview,Genres', EnableTotalRecordCount: false };
    const usable = i => i.BackdropImageTags?.length && !i.UserData?.Played && ['Movie', 'Series'].includes(i.Type);
    const picks = new Map();
    try {
      const recent = (await api.getItems(user, {
        IncludeItemTypes: 'Movie,Episode', Recursive: true, Filters: 'IsPlayed',
        SortBy: 'DatePlayed', SortOrder: 'Descending', Limit: 60, EnableTotalRecordCount: false
      })).Items;
      const seeds = new Map();
      for (const i of recent) {
        const id = i.SeriesId || i.Id;
        if (!seeds.has(id) && seeds.size < 6) seeds.set(id, i.SeriesName || i.Name);
      }
      const lists = await Promise.all([...seeds].map(([id, name], n) =>
        api.getSimilarItems(id, { userId: user, limit: 16, fields: 'Overview,Genres' })
          .then(r => ({ name, n, items: r.Items }), () => ({ name, n, items: [] }))));
      const scored = new Map();
      for (const { name, n, items } of lists) {
        items.filter(i => usable(i) && !seeds.has(i.Id)).forEach((i, rank) => {
          const points = (1 - n * .1) / (rank + 3), had = scored.get(i.Id);
          if (!had) scored.set(i.Id, { item: i, score: points, best: points, why: name });
          else { had.score += points; if (points > had.best) { had.best = points; had.why = name; } }
        });
      }
      const top = [...scored.values()].sort((a, b) => b.score - a.score).slice(0, 18);
      const used = {};
      for (const { item, why } of shuffle(top)) {
        if (picks.size >= COUNT / 2) break;
        if ((used[why] = (used[why] || 0) + 1) > 2) continue;
        picks.set(item.Id, { ...item, why: `Because you watched ${why}` });
      }
    } catch (e) { console.warn('Jupiter banner: using random picks', e); }
    const random = async extra => {
      const { Items } = await api.getItems(user, {
        IncludeItemTypes: 'Movie,Series', Recursive: true, SortBy: 'Random', Limit: COUNT * 2, ImageTypes: 'Backdrop', ...extra, ...fields
      });
      for (const i of Items) if (picks.size < COUNT && !picks.has(i.Id)) picks.set(i.Id, i);
    };
    await random({ Filters: 'IsUnplayed' });
    if (picks.size < COUNT) await random({});
    return shuffle([...picks.values()]);
  }

  /* Start choosing as soon as someone is signed in, before the page is drawn */
  let early;
  const signedIn = () => { try { return window.ApiClient?.getCurrentUserId() || null; } catch { return null; } };
  const prepare = user => {
    const ready = takeNext(user);
    early = { user, items: ready ? Promise.resolve(ready) : choose(window.ApiClient) };
    early.items.then(items => { if (items[0]) pictures(items[0]); }).catch(() => {});
  };

  /* Get a title's pictures into the browser's own cache */
  const pictures = item => {
    const api = window.ApiClient;
    new Image().src = artwork(api, item);
    if (item.ImageTags?.Logo) new Image().src = logoUrl(api, item);
  };

  /* Choose the next visit's titles ahead of time so the banner is ready at once */
  const NEXT = 'jup-next', DAYS = 3;
  let stocked = 0;
  /* Kept until new ones replace them, so closing the app early doesn't cost the next visit its head start */
  const readNext = () => {
    try {
      const n = JSON.parse(localStorage.getItem(NEXT));
      return n?.items.length === COUNT && Date.now() - n.at < DAYS * 864e5 ? n : null;
    } catch { return null; }
  };
  let held = readNext();
  function takeNext(user) {
    const n = held || readNext();
    held = null;
    return n?.user === user ? n.items : null;
  }

  /* Before Jellyfin has signed in and drawn the home page, show the first prepared title straight away,
     or placeholder shapes until its pictures are ready. It is only a picture; the working banner takes
     its place. Only for someone still signed in on this device. */
  let preview;
  const endPreview = () => {
    clearInterval(preview?.watch);
    preview?.box.remove();
    preview = null;
    document.documentElement.classList.remove('jup-early');
  };
  function startPreview() {
    const home = () => /^(#\/?(home(\.html)?)?([?].*)?)?$/.test(location.hash);
    if (!home()) return;
    let people;
    try {
      people = JSON.parse(localStorage.getItem('jellyfin_credentials')).Servers.filter(s => s.UserId && s.AccessToken).map(s => s.UserId);
    } catch { return; }
    if (!people?.length) return;
    const box = el('div');
    box.id = 'jup-early';
    box.setAttribute('aria-hidden', 'true');
    box.inert = true;
    box.append(bones());
    let ready = null;
    const user = people.includes(held?.user) && held.items[0].wide === innerWidth ? held.user : null;
    if (user) {
      const s = slide(null, held.items[0]), art = s.querySelector('.jup-art');
      s.classList.add('on');
      art.src = art.dataset.src;
      art.classList.add('ready');
      Promise.all([...s.querySelectorAll('img')].map(i => i.decode())).then(() => { ready = s; tick(); }, () => {});
    }
    const began = Date.now();
    const mine = preview = { box, user, picture: null };
    const tick = () => {
      if (preview !== mine) return;
      const now = signedIn();
      if (Date.now() - began > 6000 || !home() || scrollY > 4 || (user && now && now !== user) || document.querySelector('#loginPage:not(.hide)')) return endPreview();
      /* Wait for Jellyfin to settle on its phone or desktop layout, and for the theme before the picture */
      if (!/layout-/.test(document.documentElement.className)) return;
      if (!box.isConnected) {
        document.body.prepend(box);
        document.documentElement.classList.add('jup-early');
      }
      if (ready && !mine.picture && (theme || stand)) {
        mine.picture = ready;
        box.replaceChildren(ready);
      }
    };
    mine.watch = setInterval(tick, 30);
    tick();
  }
  async function stockNext() {
    const user = signedIn();
    if (!user || Date.now() - stocked < 60000) return;
    stocked = Date.now();
    try {
      const items = (await choose(window.ApiClient)).map(i => ({
        Id: i.Id, Name: i.Name, Type: i.Type, Overview: i.Overview, Genres: i.Genres, ProductionYear: i.ProductionYear,
        OfficialRating: i.OfficialRating, RunTimeTicks: i.RunTimeTicks, why: i.why, ImageTags: { Logo: i.ImageTags?.Logo },
        BackdropImageTags: i.BackdropImageTags.slice(0, 1), UserData: { PlaybackPositionTicks: i.UserData?.PlaybackPositionTicks },
        art: artwork(window.ApiClient, i), wide: innerWidth, logo: i.ImageTags?.Logo && logoUrl(window.ApiClient, i)
      }));
      if (items.length !== COUNT || signedIn() !== user) return;
      localStorage.setItem(NEXT, JSON.stringify({ user, at: Date.now(), items }));
      items.slice(0, 2).forEach(pictures);
    } catch (e) { console.warn('Jupiter banner: could not prepare the next picks', e); }
  }

  function build() {
    const user = signedIn();
    const rows = document.querySelector('#indexPage:not(.hide) .homeSectionsContainer');
    if (!rows || !user) return;
    const old = document.getElementById('jup-feature');
    if (old?.dataset.user === user && old.nextElementSibling === rows) return;
    old?.remove();
    /* If picking fails the box is hidden, not removed: removing it would trigger another try.
       Hold the banner's space right away so nothing moves when it fills in */
    const box = el('section');
    box.id = 'jup-feature';
    box.dataset.user = user;
    box.setAttribute('aria-label', 'Featured');
    /* Move an early picture into the banner as it is, so it never leaves the screen; otherwise use placeholders */
    const shown = preview?.user === user && preview.picture;
    if (shown) box.classList.add('first');
    box.append(shown || bones());
    rows.before(box);
    endPreview();
    const fit = () => {
      /* Slide the artwork up behind the see-through top bar */
      const bar = Math.max(0, box.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(box).marginTop));
      if (box.offsetParent) box.style.setProperty('--jup-bar', `${bar}px`);
    };
    fit();
    requestAnimationFrame(fit);
    if (early?.user !== user) prepare(user);
    const { items } = early;
    early = null;
    items.then(list => {
      if (!list.length) { box.hidden = true; endPreview(); }
      else if (box.isConnected) return fill(box, list);
    }).catch(e => { console.error('Jupiter banner:', e); box.hidden = true; endPreview(); });
  }

  async function fill(box, Items) {
    const slides = Items.map(i => slide(window.ApiClient, i));
    const shown = box.querySelector('.jup-slide');
    if (shown?.dataset.id === Items[0].Id) {
      shown.querySelector('.jup-more').href = slides[0].querySelector('.jup-more').getAttribute('href');
      slides[0] = shown;
    }
    setTimeout(stockNext, 2500);
    /* Bring in the first title, its logo and its artwork together (or after 3 seconds at most) */
    const first = slides[0].querySelector('.jup-art');
    if (slides[0] !== shown) first.src = first.dataset.src;
    if (slides[0] !== shown) await Promise.race([
      Promise.all([...slides[0].querySelectorAll('img')].map(i => i.decode().catch(() => {}))),
      new Promise(done => setTimeout(done, 3000))
    ]);
    if (!box.isConnected) return;
    const dots = el('div', 'jup-dots');
    let now = -1;
    const load = i => {
      const a = slides[i].querySelector('.jup-art');
      if (a.classList.contains('ready')) return;
      a.onload = () => a.classList.add('ready');
      if (!a.src) a.src = a.dataset.src;
      if (a.complete && a.naturalWidth) a.classList.add('ready');
    };
    const show = i => {
      now = i;
      load(i);
      slides.forEach((s, n) => { s.classList.toggle('on', n === i); s.inert = n !== i; });
      dots.querySelectorAll('.jup-dot').forEach((d, n) => d.setAttribute('aria-current', n === i));
      setTimeout(() => { load((i + 1) % slides.length); load((i + slides.length - 1) % slides.length); }, 900);
    };
    Items.forEach((item, i) => {
      const d = el('button', 'jup-dot');
      d.type = 'button';
      d.setAttribute('aria-label', `Show ${item.Name}`);
      d.onclick = () => { show(i); start(); };
      dots.append(d);
    });
    const start = () => {
      clearInterval(timer);
      timer = setInterval(() => {
        if (!box.isConnected) return clearInterval(timer);
        if (still.matches || document.hidden || !box.offsetParent || box.matches(':hover, :focus-within') || scrollY > innerHeight / 2) return;
        show((now + 1) % slides.length);
      }, SECONDS * 1000);
    };
    const step = by => { show((now + by + slides.length) % slides.length); start(); };
    const arrow = (icon, label, by) => {
      const b = el('button', 'jup-turn'), i = el('span', `material-icons ${icon}`);
      b.type = 'button';
      b.setAttribute('aria-label', label);
      i.setAttribute('aria-hidden', 'true');
      b.append(i);
      b.onclick = () => step(by);
      return b;
    };
    dots.prepend(arrow('chevron_left', 'Previous title', -1));
    dots.append(arrow('chevron_right', 'Next title', 1));
    if (slides.length > 1) {
      /* Swipe left or right on a touch screen. Kept from reaching Jellyfin, which may use swipes itself */
      let from = null;
      box.addEventListener('touchstart', e => {
        e.stopPropagation();
        from = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null;
      }, { passive: true });
      box.addEventListener('touchmove', e => e.stopPropagation(), { passive: true });
      box.addEventListener('touchcancel', () => { from = null; });
      box.addEventListener('touchend', e => {
        e.stopPropagation();
        if (!from) return;
        const x = e.changedTouches[0].clientX - from[0], y = e.changedTouches[0].clientY - from[1];
        from = null;
        if (Math.abs(x) > 45 && Math.abs(x) > Math.abs(y) * 1.5) step(x < 0 ? 1 : -1);
      });
      /* Side scroll with a trackpad, tilt wheel or Shift + wheel: one step per gesture */
      let moved = 0, done = false, quiet;
      box.addEventListener('wheel', e => {
        const x = e.deltaX || (e.shiftKey ? e.deltaY : 0);
        if (!x || Math.abs(x) < Math.abs(e.deltaX ? e.deltaY : 0)) return;
        e.preventDefault();
        clearTimeout(quiet);
        quiet = setTimeout(() => { moved = 0; done = false; }, 180);
        moved += x;
        if (!done && Math.abs(moved) > 40) { done = true; step(moved > 0 ? 1 : -1); }
      }, { passive: false });
    }
    /* The first title appears quickly, or is already on screen */
    for (const c of [...box.children]) if (c !== slides[0]) c.remove();
    box.classList.add('first');
    if (slides[0] !== shown) box.classList.add('fade');
    box.append(...slides.filter(s => s !== shown), dots);
    void box.offsetWidth;
    slides[0].querySelector('.jup-art').classList.add('ready');
    show(0);
    setTimeout(() => box.classList.remove('first', 'fade'), 400);
    if (slides.length > 1) start(); else dots.remove();
  }

  /* Search page: give each suggestion its poster (drawn by the theme) */
  function suggestions() {
    for (const link of document.querySelectorAll('.searchSuggestionsList a[href*="id="]')) {
      const id = new URLSearchParams(link.getAttribute('href').split('?')[1]).get('id');
      const tile = link.parentElement;
      if (!id || tile.dataset.jup === id || !window.ApiClient) continue;
      tile.dataset.jup = id;
      link.title = link.textContent;
      tile.style.setProperty('--jup-poster', `url("${window.ApiClient.getScaledImageUrl(id, { type: 'Primary', maxWidth: 360, quality: 88 })}")`);
    }
  }

  new MutationObserver(() => { keepTheme(); build(); suggestions(); }).observe(document.body, { childList: true, subtree: true });
  /* Coming back to the home page may mean something was just watched: refresh the prepared picks */
  document.addEventListener('viewshow', () => { build(); if (document.querySelector('#indexPage:not(.hide) .jup-slide')) stockNext(); });
  startPreview();
  const waiting = setInterval(() => {
    const user = signedIn();
    if (!user) return;
    clearInterval(waiting);
    if (!document.getElementById('jup-feature')) prepare(user);
    build();
  }, 50);
})();
