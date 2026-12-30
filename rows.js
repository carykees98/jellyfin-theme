/* Jupiter rows: personal rows for the home page, above Recently Added.
   Original script for Jupiter's Jellyfin. Talks only to this server.
   Rows are worked out after each visit and saved on the device, so the next visit draws them at once. */
(() => {
  if (window.__jupRows) return;
  window.__jupRows = true;
  const SAVED = 'jup-rows', DAY = 864e5, SIZE = 14;

  const css = document.createElement('style');
  css.textContent = `
    #jup-rows { margin-bottom: 1.2rem; }
    #jup-rows.jup-hold, #jup-rows.jup-hold ~ * { visibility: hidden; }
    .jup-row { margin-bottom: 1.5rem; }
    .jup-head { display: flex; align-items: center; height: 2.9rem; padding-right: 3.3%; }
    .jup-head h2 { flex: 1; min-width: 0; margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .jup-head button { display: none; width: 2.4rem; height: 2.4rem; padding: 0; border: 0; border-radius: 50%; background: none; color: #f6ecde; cursor: pointer; font-size: 1.5rem; }
    .jup-head button:hover { background: rgb(246 236 222 / .12); }
    .jup-head button:disabled { opacity: .3; cursor: default; }
    @media (hover: hover) and (pointer: fine) { .jup-head button { display: grid; place-items: center; } }
    .jup-track { display: flex; overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: none; padding: 1.3rem 3.3% 1.3rem; scroll-padding-left: 3.3%; margin: -1rem 0 -1rem -.55rem; }
    .jup-tiles .jup-track { margin-left: -.3rem; }
    .jup-track::-webkit-scrollbar { display: none; }
    .jup-track > .card { flex: none; }
    .jup-track .cardImageContainer { overflow: hidden; }
    .jup-pic { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    .jup-wide .cardImageContainer:not(.jup-titled)::after { content: ""; position: absolute; inset: 0; background: linear-gradient(15deg, rgb(15 12 14 / .88), rgb(15 12 14 / .25) 48%, transparent 70%); }
    .jup-name { position: absolute; z-index: 1; left: 7%; right: 7%; bottom: 9%; display: block; text-align: left; color: #f6ecde; font-weight: 800; font-size: 1.25rem; line-height: 1.1; letter-spacing: -.01em; text-shadow: 0 1px 8px rgb(15 12 14); white-space: normal; }
    .jup-name small { display: block; margin-top: .3rem; font-size: .8rem; font-weight: 600; letter-spacing: 0; color: #eebe82; }
    img.jup-name { right: auto; width: auto; max-width: 58%; max-height: 42%; object-fit: contain; object-position: left bottom; filter: drop-shadow(0 1px 8px rgb(15 12 14 / .8)); }
    .jup-tile { position: relative; flex: none; width: 11.5rem; height: 6.4rem; margin: 0 .3rem; padding: 0; overflow: hidden; border: 0; border-radius: .6rem; color: #fff; font: inherit; text-decoration: none; cursor: pointer; text-align: left; }
    .jup-tile b { position: absolute; z-index: 1; left: .85rem; top: .75rem; max-width: 7.2rem; font-size: 1.08rem; font-weight: 800; line-height: 1.12; text-shadow: 0 1px 6px rgb(0 0 0 / .45); }
    .jup-tile img { position: absolute; right: -.7rem; bottom: -1.1rem; width: 4.2rem; height: 6.3rem; object-fit: cover; border-radius: .3rem; transform: rotate(18deg); box-shadow: 0 4px 14px rgb(0 0 0 / .5); }
    .jup-tile .material-icons { position: absolute; right: .7rem; bottom: .5rem; font-size: 3.2rem; opacity: .9; }
    .jup-lucky { background: linear-gradient(120deg, #f6ecde, #eebe82 55%, #e26a42); color: #2a1008; }
    .jup-lucky b { text-shadow: none; }
    .jup-track a:focus-visible, .jup-track button:focus-visible { outline: 3px solid #eebe82; outline-offset: 2px; }
    .layout-desktop .jup-tile { transition: transform .22s cubic-bezier(.2, .8, .3, 1.2), box-shadow .22s ease-out; } .layout-desktop .jup-tile:hover { z-index: 2; transform: translateY(-.15rem) scale(1.06); box-shadow: 0 0 0 3px #eebe82, 0 0 18px rgb(238 190 130 / .45); }
    .jup-wait .cardImageContainer::after { display: none; }
    .jup-wait .cardImageContainer, .jup-wait .jup-tile { background: rgb(246 236 222 / .09); }
    .jup-wait .cardText { visibility: hidden; }
    .jup-wait h2 { width: 14rem; flex: none; height: 1.3rem; border-radius: .4rem; background: rgb(246 236 222 / .11); }
    @media (prefers-reduced-motion: reduce) { .jup-tile { transition: none !important; transform: none !important; } }`;
  document.head.append(css);

  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  };
  const icon = name => { const i = el('span', `material-icons ${name}`); i.setAttribute('aria-hidden', 'true'); return i; };
  const plain = text => {
    /* Some names were saved with their & written as code, sometimes several times over */
    let t = text;
    for (let i = 0; i < 8 && /&(amp|#39|quot);/.test(t); i++) t = t.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
    return t;
  };
  const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  const signedIn = () => { try { return window.ApiClient?.getCurrentUserId() || null; } catch { return null; } };
  const details = id => `#/details?id=${id}&serverId=${window.ApiClient.serverId()}`;
  const picture = (id, type, tag, maxWidth) => window.ApiClient.getScaledImageUrl(id, { type, tag, maxWidth, quality: 88 });

  /* Open pages through Jellyfin's own router. A plain link counts as "going back" there, so a page opened
     twice would come back at the old scroll position. Covers these rows and the banner's More info */
  const open = href => {
    const router = window.Emby?.Page;
    if (router?.show) Promise.resolve(router.show(href.replace(/^#/, ''))).catch(() => {}); else location.hash = href;
  };
  document.addEventListener('click', e => {
    const a = e.target.closest?.('#jup-rows a[href^="#/"], #jup-feature a[href^="#/"]');
    if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    open(a.getAttribute('href'));
  });

  /* ---- Choosing ---- */
  const tagged = re => i => (i.Tags || []).some(t => re.test(t));
  const genre = (...g) => i => (i.Genres || []).some(x => g.includes(x));
  const years = (a, b) => i => i.ProductionYear >= a && i.ProductionYear <= b;
  const film = i => i.Type === 'Movie' && i.RunTimeTicks;
  const minutes = i => i.RunTimeTicks / 6e8;
  const THEMES = [
    ['Lost in Space', tagged(/^(space|outer space|astronaut|spacecraft|space travel|space opera|spaceship|nasa|alien planet)/i)],
    ['Capes and Cowls', tagged(/superhero/i)],
    ['Spies and Secret Agents', tagged(/\b(spy|spies|secret agent|espionage|mi6|cia)\b/i)],
    ['Bending Time', tagged(/time (travel|loop|machine)/i)],
    ['Magic and Mischief', tagged(/magic|wizard|witch/i)],
    ['Assassins and Fighters', tagged(/martial arts|assassin|hitman/i)],
    ['Based on True Stories', tagged(/true story|biography/i)],
    ['Game Day', tagged(/^(boxing|boxer|boxing champion|sports?|sports (film|movie|team)|american football|baseball|basketball|golf|olympic games|olympics|cycling|tour de france)$/i)],
    ['Seventies Classics', years(1970, 1979)],
    ['Back to the Eighties', years(1980, 1989)],
    ['Nineties Night', years(1990, 1999)],
    ['Action from the 2000s', i => years(2000, 2009)(i) && genre('Action')(i)],
    ['Under an Hour and 45', i => film(i) && minutes(i) < 105],
    ['Epics Worth the Evening', i => film(i) && minutes(i) >= 150],
    ['Need a Laugh', genre('Comedy')],
    ['Whodunits', genre('Mystery')],
    ['Crime Pays', genre('Crime')],
    ['Animated Favorites', genre('Animation')],
    ['Highly Rated', i => i.CommunityRating >= 7.8]
  ];
  const slim = i => ({ id: i.Id, name: plain(i.Name), year: i.ProductionYear, poster: i.ImageTags?.Primary, back: i.BackdropImageTags?.[0], thumb: i.ImageTags?.Thumb, logo: i.ImageTags?.Thumb ? null : i.ImageTags?.Logo });

  async function choose(user, last) {
    const api = window.ApiClient, quiet = { EnableTotalRecordCount: false };
    const [all, recent, sets, genres, prefs] = await Promise.all([
      api.getItems(user, { IncludeItemTypes: 'Movie,Series', Recursive: true, Fields: 'Genres,Tags,DateCreated', Limit: 3000, ...quiet }).then(r => r.Items),
      api.getItems(user, { IncludeItemTypes: 'Movie,Episode', Recursive: true, Filters: 'IsPlayed', SortBy: 'DatePlayed', SortOrder: 'Descending', Limit: 60, ...quiet }).then(r => r.Items, () => []),
      api.getItems(user, { IncludeItemTypes: 'BoxSet', Recursive: true, Fields: 'ChildCount', ...quiet }).then(r => r.Items, () => []),
      api.getGenres(user, { IncludeItemTypes: 'Movie,Series', Recursive: true }).then(r => r.Items, () => []),
      api.getDisplayPreferences('usersettings', user, 'emby').then(r => r.CustomPrefs || {}, () => ({}))
    ]);
    const used = new Set(), rows = [];
    const fresh = i => !i.UserData?.Played;
    const add = (row, min = 6) => {
      if (row.items.length < min) return false;
      row.items = row.items.slice(0, SIZE);
      row.items.forEach(i => used.add(i.Id));
      rows.push({ ...row, items: row.items.map(slim) });
      return true;
    };
    const unused = i => !used.has(i.Id);

    /* Similar to something watched lately */
    const seeds = new Map();
    for (const i of recent) if (seeds.size < 8) seeds.set(i.SeriesId || i.Id, i.SeriesName || i.Name);
    const order = shuffle([...seeds]).sort((a, b) => (a[1] === last?.because) - (b[1] === last?.because));
    let because;
    for (const [id, name] of order.slice(0, 4)) {
      const items = await api.getSimilarItems(id, { userId: user, limit: 30 }).then(r => r.Items, () => []);
      if (add({ kind: 'wide', title: `Because you watched ${plain(name)}`, items: items.filter(i => fresh(i) && !seeds.has(i.Id) && i.BackdropImageTags?.length) })) { because = name; break; }
    }

    /* Genre tiles, each with a poster from that genre */
    const posters = new Set();
    const tiles = genres.map(g => {
      const inside = all.filter(i => i.Genres?.includes(g.Name) && i.ImageTags?.Primary);
      const face = shuffle(inside).sort((a, b) => posters.has(a.Id) - posters.has(b.Id))[0];
      if (inside.length < 5) return null;
      posters.add(face.Id);
      return { id: g.Id, name: plain(g.Name), count: inside.length, face: face.Id, poster: face.ImageTags.Primary };
    }).filter(Boolean).sort((a, b) => b.count - a.count);
    rows.push({ kind: 'tiles', title: 'Pick a mood', items: tiles });

    /* Two themes that change each visit: one with posters, one with wide artwork */
    const themes = THEMES.concat(new Date().getMonth() === 11 ? [['Christmas Crackers', tagged(/christmas/i)]] : []);
    const pool = shuffle(themes).sort((a, b) => (last?.themes || []).includes(a[0]) - (last?.themes || []).includes(b[0]));
    const shown = [];
    const theme = kind => {
      while (pool.length) {
        const [title, test] = pool.shift();
        const fits = shuffle(all.filter(i => test(i) && unused(i) && (kind === 'tall' ? i.ImageTags?.Primary : i.BackdropImageTags?.length)));
        if (add({ kind, title, items: fits.sort((a, b) => fresh(b) - fresh(a)) }, 7)) { shown.push(title); return; }
      }
    };
    theme('tall');

    const names = new Set();
    const groups = shuffle(sets).filter(s => {
      const n = plain(s.Name).toLowerCase();
      return s.ChildCount > 1 && s.BackdropImageTags?.length && !names.has(n) && names.add(n);
    });
    if (groups.length > 3) rows.push({ kind: 'sets', title: 'Collections', items: groups.slice(0, SIZE).map(s => ({ ...slim(s), logo: null, thumb: null, name: plain(s.Name).replace(/ collection$/i, ''), count: s.ChildCount })) });

    const old = Date.now() - 180 * DAY;
    add({ kind: 'tall', title: 'Forgotten gems', items: shuffle(all.filter(i => fresh(i) && unused(i) && i.CommunityRating >= 7 && Date.parse(i.DateCreated) < old && !i.UserData?.PlaybackPositionTicks && i.ImageTags?.Primary)) });
    theme('wide');

    /* Where Recently Added sits in this person's home page settings */
    let recentAt = 6;
    for (let n = 0; n < 10; n++) if (prefs[`homesection${n}`] === 'latestmedia') { recentAt = n; break; }
    return { user, at: Date.now(), because, themes: shown, recentAt, rows };
  }

  const read = user => {
    try {
      const s = JSON.parse(localStorage.getItem(SAVED));
      return s?.user === user && s.rows.length && Date.now() - s.at < 7 * DAY ? s : null;
    } catch { return null; }
  };
  const save = s => { try { localStorage.setItem(SAVED, JSON.stringify(s)); } catch (e) { console.warn('Jupiter rows: could not save', e); } };

  /* ---- Drawing ---- */
  const HUES = ['#a8432a', '#2f6d7a', '#7a3b69', '#8a6a1f', '#3b5a9a', '#5b7a35', '#9a3350', '#4d4694', '#1f7a62', '#a65a1e'];
  const pic = (src, cls) => {
    const p = el('img', cls);
    p.alt = '';
    p.loading = 'lazy';
    p.decoding = 'async';
    p.src = src;
    return p;
  };
  function card(kind, i) {
    const wide = kind !== 'tall', shape = wide ? 'Backdrop' : 'Portrait';
    const c = el('div', `card overflow${shape}Card card-hoverable`), box = el('div', 'cardBox cardBox-bottompadded'), art = el('div', 'cardScalable');
    const a = el('a', 'cardImageContainer coveredImage cardContent');
    art.append(el('div', `cardPadder cardPadder-overflow${shape}`), a);
    box.append(art);
    c.append(box);
    if (i) {
      a.href = details(i.id);
      a.setAttribute('aria-label', i.count ? `${i.name}, ${i.count} titles` : i.name);
      a.append(pic(wide ? i.thumb ? picture(i.id, 'Thumb', i.thumb, 640) : picture(i.id, 'Backdrop', i.back, 640) : picture(i.id, 'Primary', i.poster, 400), 'jup-pic'));
      if (i.thumb && wide) a.classList.add('jup-titled');
      else if (wide) {
        if (i.logo) a.append(pic(picture(i.id, 'Logo', i.logo, 360), 'jup-name'));
        else {
          const n = el('span', 'jup-name', i.name);
          if (i.count) n.append(el('small', '', `${i.count} titles`));
          a.append(n);
        }
      }
    }
    if (!wide) box.append(el('div', 'cardText cardText-first', i?.name || '\u00a0'), el('div', 'cardText cardText-secondary', String(i?.year || '\u00a0')));
    return c;
  }
  function lucky() {
    const b = el('button', 'jup-tile jup-lucky');
    b.type = 'button';
    b.append(el('b', '', 'Surprise me'), icon('casino'));
    b.onclick = async () => {
      b.disabled = true;
      try {
        const api = window.ApiClient, ask = { IncludeItemTypes: 'Movie,Series', Recursive: true, SortBy: 'Random', Limit: 1 };
        const user = api.getCurrentUserId();
        const item = (await api.getItems(user, { ...ask, Filters: 'IsUnplayed' })).Items[0] || (await api.getItems(user, ask)).Items[0];
        if (item) open(details(item.Id));
      } catch (e) { console.error('Jupiter rows: could not pick a surprise', e); }
      b.disabled = false;
    };
    return b;
  }
  function tile(g, n) {
    const a = el('a', 'jup-tile');
    if (!g) return a;
    const hue = HUES[n % HUES.length];
    a.href = `#/list?genreId=${g.id}&serverId=${window.ApiClient.serverId()}`;
    a.style.background = hue; /* for engines without color-mix */
    a.style.background = `linear-gradient(135deg, ${hue}, color-mix(in srgb, ${hue} 55%, #0f0c0e))`;
    a.append(el('b', '', g.name), pic(picture(g.face, 'Primary', g.poster, 200)));
    return a;
  }
  function row(r) {
    const s = el('section', `jup-row jup-${r.kind === 'sets' ? 'wide' : r.kind}`), head = el('div', 'jup-head padded-left'), track = el('div', 'jup-track');
    const back = el('button'), on = el('button');
    s.setAttribute('aria-label', r.title);
    head.append(el('h2', 'sectionTitle sectionTitle-cards', r.title), back, on);
    [[back, 'chevron_left', 'Previous', -1], [on, 'chevron_right', 'Next', 1]].forEach(([b, i, label, way]) => {
      b.type = 'button';
      b.setAttribute('aria-label', label);
      b.append(icon(i));
      b.onclick = () => track.scrollBy({ left: way * track.clientWidth * .85, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
    const ends = () => { back.disabled = track.scrollLeft < 5; on.disabled = track.scrollLeft + track.clientWidth > track.scrollWidth - 5; };
    track.addEventListener('scroll', ends, { passive: true });
    new ResizeObserver(ends).observe(track);
    /* Side swipes belong to the row, not to Jellyfin's own swipe between tabs */
    for (const t of ['touchstart', 'touchmove', 'touchend']) track.addEventListener(t, e => e.stopPropagation(), { passive: true });
    if (r.kind === 'tiles') track.append(lucky(), ...r.items.map(tile));
    else track.append(...r.items.map(i => card(r.kind, i)));
    s.append(head, track);
    return s;
  }
  function waiting() {
    return ['wide', 'tiles', 'tall', 'wide', 'tall', 'wide'].map(kind => {
      const s = el('section', `jup-row jup-wait jup-${kind}`), head = el('div', 'jup-head padded-left'), track = el('div', 'jup-track');
      s.setAttribute('aria-hidden', 'true');
      head.append(el('h2'));
      track.style.overflow = 'hidden';
      track.append(...Array.from({ length: 9 }, () => kind === 'tiles' ? tile() : card(kind)));
      s.append(head, track);
      return s;
    });
  }

  /* ---- Placing ---- */
  let current, preparing = false;
  async function stock(user, last) {
    if (preparing) return;
    preparing = true;
    try { const next = await choose(user, last); if (signedIn() === user) save(next); }
    catch (e) { console.warn('Jupiter rows: could not prepare the next visit', e); }
    preparing = false;
  }
  /* Continue Watching and Next Up arrive a moment later and sit above these rows. Keep the rows out of sight
     until those are in, so nothing visibly moves; never for longer than 1.2 seconds */
  async function hold(box) {
    box.classList.add('jup-hold');
    const until = Date.now() + 1200, api = window.ApiClient, user = api.getCurrentUserId();
    const any = ask => ask.then(r => r.Items.length > 0, () => false);
    /* Same question Jellyfin asks: only shows watched within this many days (a year unless changed on this device) */
    const days = parseInt(localStorage.getItem(`${user}-maxDaysForNextUp`), 10);
    const since = new Date(Date.now() - (Number.isNaN(days) ? 365 : days) * DAY).toISOString().slice(0, 10);
    let need = null;
    Promise.all([
      any(api.getResumableItems(user, { Limit: 1, Recursive: true, MediaTypes: 'Video', EnableTotalRecordCount: false })),
      any(api.getNextUpEpisodes({ UserId: user, Limit: 1, EnableResumable: false, NextUpDateCutoff: since, EnableTotalRecordCount: false }))
    ]).then(a => { need = a.filter(Boolean).length; });
    const above = () => {
      let n = 0;
      for (let s = box.previousElementSibling; s; s = s.previousElementSibling) if (s.offsetHeight > 5 && s.querySelector('.card')) n++;
      return n;
    };
    while (Date.now() < until && (need === null || above() < need)) await new Promise(done => setTimeout(done, 30));
    box.classList.remove('jup-hold');
  }
  function place() {
    const user = signedIn();
    const home = document.querySelector('#indexPage:not(.hide) .homeSectionsContainer');
    if (!user || !home?.querySelector(':scope > .section6')) return;
    if (current?.user === user && home.contains(current.box)) return;
    /* Same rows for the rest of this visit; new ones after half an hour or for someone else */
    if (current?.user !== user || Date.now() - current.at > 18e5) {
      const box = el('div'), saved = read(user);
      box.id = 'jup-rows';
      current = { user, box, at: Date.now(), recentAt: saved?.recentAt ?? 6 };
      if (saved) {
        box.append(...saved.rows.map(row));
        setTimeout(stock, 6000, user, saved);
      } else {
        box.append(...waiting());
        choose(user).then(s => {
          if (signedIn() !== user) return;
          save(s);
          box.replaceChildren(...s.rows.map(row));
        }).catch(e => { console.error('Jupiter rows:', e); box.replaceChildren(); });
      }
    }
    document.querySelectorAll('#jup-rows').forEach(b => { if (b !== current.box) b.remove(); });
    home.querySelector(`:scope > .section${current.recentAt}`).before(current.box);
    hold(current.box).catch(() => current.box.classList.remove('jup-hold'));
  }
  /* Movie pages on phones ask for artwork the size of the screen in points, which looks soft on a sharp
     screen and softer still when shown tall. Swap in a larger copy once it has loaded */
  function sharpen() {
    if (!document.documentElement.classList.contains('layout-mobile')) return;
    for (const art of document.querySelectorAll('#itemDetailPage .itemBackdrop')) {
      if (art.dataset.jup) continue;
      art.dataset.jup = '1';
      const want = Math.min(1920, Math.ceil(Math.max(innerWidth, innerHeight * 1.07) * Math.min(devicePixelRatio, 2) / 200) * 200);
      const check = () => {
        const now = art.style.backgroundImage, url = now.match(/url\(["']?(.*?)["']?\)/)?.[1];
        const size = +url?.match(/maxWidth=(\d+)/i)?.[1];
        if (!size || size >= want) return;
        const big = new Image();
        big.src = url.replace(/maxWidth=\d+/i, `maxWidth=${want}`);
        big.decode().then(() => { if (art.style.backgroundImage === now) art.style.backgroundImage = `url("${big.src}")`; }, () => {});
      };
      new MutationObserver(check).observe(art, { attributes: true, attributeFilter: ['style'] });
      check();
    }
  }
  const safely = () => { try { place(); sharpen(); } catch (e) { console.error('Jupiter rows:', e); } };
  new MutationObserver(safely).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('viewshow', safely);
  safely();
})();
