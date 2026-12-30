/* Jupiter for the old desktop app: makes the theme work in Jellyfin Media Player 1.x.
   Original script for Jupiter's Jellyfin. Talks to nothing. Does nothing anywhere else.
   That app draws pages with a 2020 browser engine (Chromium 83), which skips any style rule containing something
   it doesn't know. This writes a second copy of the theme's rules in words it does know. */
(() => {
  if (window.__jupLegacy || !/JellyfinMediaPlayer 1\./.test(navigator.userAgent)) return;
  window.__jupLegacy = true;
  document.documentElement.classList.add('jup-legacy');

  if (!Element.prototype.replaceChildren) {
    Element.prototype.replaceChildren = function (...nodes) {
      while (this.lastChild) this.lastChild.remove();
      this.append(...nodes);
    };
  }

  /* ---- Reading CSS ---- */
  /* Splits at a character, ignoring any inside brackets or quotes */
  function split(text, at) {
    const out = [];
    let depth = 0, quote = '', from = 0;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; }
      else if (c === '"' || c === "'") quote = c;
      else if (c === '(' || c === '[') depth++;
      else if (c === ')' || c === ']') depth--;
      else if (c === at && !depth) { out.push(text.slice(from, i)); from = i + 1; }
    }
    out.push(text.slice(from));
    return out;
  }
  function close(text, open) { /* the bracket that closes the one at this place */
    let depth = 0, quote = '';
    const a = text[open], b = { '(': ')', '{': '}' }[a];
    for (let i = open; i < text.length; i++) {
      const c = text[i];
      if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; }
      else if (c === '"' || c === "'") quote = c;
      else if (c === a) depth++;
      else if (c === b && !--depth) return i;
    }
    return text.length;
  }

  /* ---- :has() ---- Each different one gets a number. Elements it is true for carry that number in data-jup-has */
  const tests = [];
  function number(inside) {
    let n = tests.findIndex(t => t.inside === inside);
    if (n < 0) {
      n = tests.length;
      tests.push({ inside, parts: split(inside, ',').reduce((all, p) => all.concat(selectors(p.trim())), []).map(p => {
        const [, way, find] = p.match(/^([>+~]?)\s*([\s\S]+)$/);
        return { way, find };
      }) });
    }
    return n;
  }
  /* Keep a rule as strong as it was, so the same rules win */
  function strength(inside) {
    const count = s => [(s.match(/#[\w-]/g) || []).length, (s.match(/\.[a-z_-]|\[|:(?!not|is|has|:)/gi) || []).length];
    const [ids, classes] = split(inside, ',').map(count).sort((x, y) => y[0] - x[0] || y[1] - x[1])[0];
    return ':not(#_)'.repeat(ids) + ':not(._)'.repeat(Math.max(0, classes - 1));
  }

  /* One selector in, the ones that together mean the same out (none if it can't be said) */
  function selectors(s) {
    if (/:focus-visible/.test(s)) return [];
    const has = s.indexOf(':has(');
    if (has >= 0) {
      const end = close(s, has + 4), inside = s.slice(has + 5, end).trim();
      if (/:hover/.test(inside)) return [];
      const mark = `[data-jup-has~="${number(inside)}"]`, before = s.slice(0, has), after = s.slice(end + 1);
      return selectors(before.endsWith(':not(') && after[0] === ')' ?
        `${before}${mark})${strength(inside)}${after.slice(1)}` : `${before}${mark}${strength(inside)}${after}`);
    }
    const is = s.indexOf(':is(');
    if (is >= 0) {
      const end = close(s, is + 3), before = s.slice(0, is), after = s.slice(end + 1);
      return split(s.slice(is + 4, end), ',').reduce((all, p) => all.concat(selectors(before + p.trim() + after)), []);
    }
    return [s];
  }

  /* Shorthands for several sides at once */
  function sides(d) {
    const m = d.match(/^(inset|(?:padding|margin)-inline|border-block):\s*([^!]+?)\s*(!important)?$/);
    if (!m) return d;
    const hard = m[3] ? ' !important' : '';
    if (m[1] === 'border-block') return `border-top: ${m[2]}${hard}; border-bottom: ${m[2]}${hard}`;
    const [p, q = p, r = p, s = q] = split(m[2], ' ').filter(Boolean);
    if (m[1] !== 'inset') { const w = m[1].split('-')[0]; return `${w}-left: ${p}${hard}; ${w}-right: ${q}${hard}`; }
    return `top: ${p}${hard}; right: ${q}${hard}; bottom: ${r}${hard}; left: ${s}${hard}`;
  }

  function rules(text) {
    let out = '', i = 0;
    while (i < text.length) {
      const open = text.indexOf('{', i);
      if (open < 0) break;
      const head = text.slice(i, open).trim(), end = close(text, open), body = text.slice(open + 1, end);
      i = end + 1;
      if (/^@(media|supports)/.test(head)) out += `${head} {\n${rules(body)}}\n`;
      else if (head[0] !== '@' && !(head === ':root' && body.includes('data:'))) {
        const list = split(head, ',').reduce((all, s) => all.concat(selectors(s.trim())), []);
        const say = split(body, ';').map(d => d.trim()).filter(Boolean).map(sides).join('; ');
        /* One by one, so a selector this engine still doesn't know can't take the others with it */
        for (const s of list) out += `${s} { ${say} }\n`;
      }
    }
    return out;
  }

  /* ---- What can't be translated word for word ---- */
  const EXTRA = `
    .jup-buttons > * + * { margin-left: .7rem; }
    .jup-tabs button + button { margin-left: 1.9rem; }
    .mainDetailButtons .btnPlay::after { margin-left: .4em; }
    .searchSuggestionsList:not([data-jup-has]) a { margin: 0 .6rem .6rem 0; }
    body .backgroundContainer::before { height: var(--w); }
    body .backgroundContainer::after { height: calc(50vw * 140 / 900); }
    .searchSuggestionsList [data-jup] a::before { height: 0; padding-top: 150%; }
  `;

  /* ---- Keeping up with the page ---- */
  const copies = new Map();
  function styles() {
    let changed = false;
    for (const s of document.querySelectorAll('style')) {
      if (s.dataset.jupLegacy) continue;
      const text = s.textContent;
      const known = copies.get(s);
      if (known ? known.text === text && known.copy.isConnected : !/jup-/.test(text)) continue;
      const copy = known ? known.copy : document.createElement('style');
      copy.dataset.jupLegacy = '1';
      copy.textContent = rules(text.replace(/\/\*[\s\S]*?\*\//g, '')) + (text.startsWith('/* Jupiter') ? EXTRA : '');
      s.after(copy);
      copies.set(s, { text, copy });
      changed = true;
    }
    for (const [s, { copy }] of copies) if (!s.isConnected) { copy.remove(); copies.delete(s); }
    return changed;
  }
  let marked = new Map();
  function marks() {
    const now = new Map();
    const add = (e, n) => { if (!now.has(e)) now.set(e, new Set()); now.get(e).add(n); };
    tests.forEach(({ parts }, n) => {
      for (const { way, find } of parts) {
        let found;
        try { found = document.querySelectorAll(find); } catch { continue; }
        for (const e of found) {
          if (way === '>') { if (e.parentElement) add(e.parentElement, n); }
          else if (way === '+') { if (e.previousElementSibling) add(e.previousElementSibling, n); }
          else if (way === '~') for (let p = e.previousElementSibling; p; p = p.previousElementSibling) add(p, n);
          else for (let p = e.parentElement; p && !(now.has(p) && now.get(p).has(n)); p = p.parentElement) add(p, n);
        }
      }
    });
    for (const [e, set] of now) {
      const value = [...set].join(' ');
      if (e.getAttribute('data-jup-has') !== value) e.setAttribute('data-jup-has', value);
    }
    for (const e of marked.keys()) if (!now.has(e)) e.removeAttribute('data-jup-has');
    marked = now;
  }
  let due = false;
  const update = () => { due = false; try { styles(); marks(); } catch (e) { console.error('Jupiter legacy:', e); } };
  /* Before the next picture is drawn, so nobody sees the page rearrange */
  new MutationObserver(() => { if (!due) { due = true; requestAnimationFrame(update); } })
    .observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'src'] });
  update();
})();
