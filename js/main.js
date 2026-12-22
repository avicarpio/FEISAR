/* ==========================================================
   FEISAR — 2207 interface: scenes, HUD & motion (vanilla)
   Unofficial Wipeout fan site
   ========================================================== */
(() => {
  'use strict';

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const calmQuery = matchMedia('(prefers-reduced-motion: reduce)');
  let REDUCED = calmQuery.matches;
  calmQuery.addEventListener('change', e => { REDUCED = e.matches; });
  const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const fmt = (n, d = 0) => {
    const [i, f] = Math.abs(n).toFixed(d).split('.');
    return (n < 0 ? '-' : '') + i.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (f ? '.' + f : '');
  };
  // list prices in 2207 euros: shown in millions
  const euro = n => '<small class="cur">€</small>' + fmt(n / 1e6, 1) + '<small class="cur"> M</small>';
  const { SHIPS, HQS, LEFT, PILOTS, YEARS } = window.FEISAR;

  /* ---------------------------------------------------------
     STAR RINGS
     --------------------------------------------------------- */
  const starPts = (cx, cy, R, r = R * .42) => {
    const p = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R;
      p.push((cx + Math.cos(a) * rr).toFixed(2) + ',' + (cy + Math.sin(a) * rr).toFixed(2));
    }
    return p.join(' ');
  };
  const ring = (cx, cy, rad, size, n = 12) => Array.from({ length: n }, (_, i) => {
    const a = i / n * Math.PI * 2 - Math.PI / 2;
    return `<polygon points="${starPts(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, size)}"/>`;
  }).join('');
  $('#bootRing').innerHTML = ring(100, 100, 72, 11);
  $('#okRing').innerHTML = ring(100, 100, 72, 12);

  /* ---------------------------------------------------------
     SPLIT TEXT
     --------------------------------------------------------- */
  let chIndex = 0;
  $$('[data-split]').forEach(el => splitChars(el, c => c.style.setProperty('--i', chIndex++)));

  const nav = $('#nav');

  /* ---------------------------------------------------------
     BOOT
     --------------------------------------------------------- */
  (() => {
    const boot = $('#boot'), log = $('#bootLog'), bar = $('#bootBar'), pct = $('#bootPct');
    const lines = [
      '> FEISAR // FEDERAL BUILD 2207',
      '> OPERATIONAL HQ ............ VÄSTERÅS',
      '> TRU-FLY™ STABILITY CORE ... ONLINE',
      '> SYRUS THRUST CHAMBERS ..... READY',
      '> MEMBER STATE NODES ........ 12/12',
      '> AG-FIELD STABILITY ........ 99.997%',
      '> STRENGTH IN UNITY.',
    ];
    const dur = REDUCED ? 300 : 2100;
    const t0 = performance.now();
    let shown = 0, finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      setTimeout(() => { window.FEISAR_IGNITED = true; window.dispatchEvent(new Event('feisar:ignite')); }, 350);
      boot.classList.add('done');
      document.body.classList.remove('is-loading');
      setTimeout(() => document.body.classList.add('ready'), 450);
      window.dispatchEvent(new Event('feisar:start'));
      setTimeout(() => boot.classList.add('gone'), 1500);
    };
    // the bar follows the real download of the craft (the slowest asset); a minimum intro time keeps
    // the boot readable on fast connections, and the site opens once the craft is ready
    let modelReady = false, modelP = 0, shownE = 0, heard = t0, prev = t0;
    addEventListener('feisar:model-progress', e => { modelP = Math.max(modelP, e.detail); heard = performance.now(); });
    addEventListener('feisar:model-ready', () => { modelReady = true; modelP = 1; });
    // never trap the visitor: if the 3D cannot start, or nothing has been heard from it for a while, the site opens
    // with still pictures (body.still); a craft that arrives later takes their place
    const without3D = () => { if (modelReady || window.FEISAR_DEBUG) return;      // once world.js has started, a single error is not the end of the 3D
      document.body.classList.add('no-webgl'); dispatchEvent(new Event('feisar:model-ready')); };
    addEventListener('error', e => {
      if (e.target.tagName === 'SCRIPT' ? /js\/world\.js/.test(e.target.src) : /js\/world\.js|\/three\//.test(e.filename || '')) without3D();
    }, true);
    const step = now => {
      const p = clamp((now - t0) / dur, 0, 1), timeE = 1 - Math.pow(1 - p, 2.2);
      if (!modelReady && (now - heard > 8000 || now - t0 > 15000)) { modelReady = true; modelP = 1; document.body.classList.add('still'); }
      const target = REDUCED ? 1 : Math.min(timeE, .12 + .88 * modelP);
      shownE = lerp(shownE, target, 1 - Math.pow(.00001, Math.min(1, (now - prev) / 1000))); prev = now;
      if (target >= 1 && shownE > .99) shownE = 1;
      bar.style.transform = `scaleX(${shownE})`;
      pct.textContent = String(Math.round(shownE * 100)).padStart(3, '0') + '%';
      const want = Math.min(lines.length, Math.floor(shownE * lines.length + .3));
      while (shown < want) { const d = document.createElement('div'); d.textContent = lines[shown++]; log.appendChild(d); }
      if (shownE >= 1 && (modelReady || REDUCED)) finish(); else if (!finished) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    addEventListener('keydown', e => { if (e.key === 'Escape') finish(); });
  })();

  /* ---------------------------------------------------------
     TEXT SCRAMBLE
     --------------------------------------------------------- */
  // Decode effect without jitter: every character keeps its real glyph in the layout (made invisible while
  // decoding) and the random glyph is painted on top of that fixed slot, so the line width never changes.
  // Glyphs tick every ~55 ms instead of every frame.
  const WIDE = 'ABCDEFGHKLNPRSTUVXYZ023456789#', NARROW = '1J/<>+';
  function splitChars(el, each) {
    const text = el.textContent, words = text.split(' ');
    // screen readers get the whole text once; the letters are only a picture of it
    const sr = document.createElement('span'); sr.className = 'sr'; sr.textContent = text;
    el.replaceChildren(sr);
    words.forEach((w, wi) => {
      const word = document.createElement('span');
      word.className = 'word'; word.setAttribute('aria-hidden', 'true');
      [...w].forEach((c, ci) => { const sp = document.createElement('span'); sp.className = 'ch'; sp.textContent = c; sp.style.setProperty('--c', ci); each?.(sp); word.appendChild(sp); });
      el.appendChild(word);
      if (wi < words.length - 1) el.appendChild(document.createTextNode(' '));
    });
  }
  function decode(el, { delay = 0, per = 26, cycles = 7 } = {}) {
    const chs = $$('.ch', el);
    cancelAnimationFrame(el._dec);
    if (REDUCED) { chs.forEach(c => c.classList.remove('dec')); return; }
    // a wide letter in a narrow place would lie over its neighbours, so every place gets glyphs of its own kind
    const size = parseFloat(getComputedStyle(el).fontSize), sets = chs.map(c => c.offsetWidth < size * .66 ? NARROW : WIDE), any = k => sets[k][(Math.random() * sets[k].length) | 0];
    chs.forEach((c, k) => { c.classList.add('dec'); c.dataset.g = any(k); });
    const t0 = performance.now() + delay;
    let lastTick = 0;
    const step = now => {
      const tick = now - lastTick > 55;
      if (tick) lastTick = now;
      let left = 0;
      chs.forEach((c, k) => {
        if (!c.classList.contains('dec')) return;
        const local = now - t0 - k * per;
        if (local > cycles * 55) { c.classList.remove('dec'); return; }
        left++;
        if (tick && local > -per * 2) c.dataset.g = any(k);
      });
      if (left) el._dec = requestAnimationFrame(step);
    };
    el._dec = requestAnimationFrame(step);
  }
  // changing labels (spec name, city, hint, form reference) decode into their new text
  function scrambleTo(el, text) {
    el.textContent = text;
    splitChars(el);
    decode(el, { per: 14, cycles: 6 });
  }

  /* ---------------------------------------------------------
     FLEET CARDS
     --------------------------------------------------------- */
  // craft of which only small pictures exist are printed as dots, in the colour of the text around them
  // later: the file is asked for once the site has opened (wake), so the first scene never waits for it
  const picture = (s, later) => s.dots
    ? `<span class="print" role="img" aria-label="${s.name}, a print from the archive" ${later ? `data-mask="${s.img}"` : `style="${maskOf(s.img)}"`}></span>`
    : `<img ${later ? 'data-src' : 'src'}="${s.img}" alt="${s.name}" draggable="false" decoding="async">`;
  const maskOf = url => `-webkit-mask-image:url(${url});mask-image:url(${url})`;
  const wake = root => {
    $$('img[data-src]', root).forEach(im => { im.src = im.dataset.src; im.removeAttribute('data-src'); });
    $$('[data-mask]', root).forEach(el => { el.style.cssText += ';' + maskOf(el.dataset.mask); el.removeAttribute('data-mask'); });
  };
  addEventListener('feisar:start', () => (window.requestIdleCallback || (f => setTimeout(f, 600)))(() => { wake(document); $$('#fleetTrack img').forEach(im => im.decode().catch(() => {})); }, { timeout: 2500 }));
  const statsHTML = (st, zero) => st.map(([k, v, max]) =>
    `<div class="stat${v > max ? ' over' : ''}"><span>${k}</span><div class="stat__bar"><i style="--v:${zero ? 0 : Math.min(v / max, 1)}"></i></div><b>${zero ? '—' : `${v}/${max}`}</b></div>`).join('');

  (() => {
    const track = $('#fleetTrack');
    track.innerHTML = SHIPS.map((s, i) => `
      <article class="ship-card" data-ship="${i}">
        <div class="ship-card__inner">
          <div class="ship-card__glare"></div>
          <div class="ship-card__top">
            <span class="ship-card__league mono">${s.league}</span>
            <span class="ship-card__year">${s.year}</span>
          </div>
          <div class="ship-card__art${s.dots ? ' ship-card__art--print' : ''}">
            ${s.dots ? `<span class="ship-card__archive mono">Archive · ${s.year}</span>` : ''}
            ${s.champion ? '<span class="badge mono">★ 2164 champion</span>' : ''}
            ${s.price === null ? '<span class="badge mono">Prototype</span>' : ''}
            ${picture(s, true)}
          </div>
          <div class="ship-card__code">${s.code} · ${s.cls}</div>
          <h3 class="ship-card__name">${s.name}</h3>
          <div class="ship-card__game">${s.game}</div>
          <div class="stats">${statsHTML(s.stats, true)}</div>
          <div class="ship-card__foot">
            <span class="ship-card__price">${s.price ? euro(s.price) : 'On request'}</span>
            <button class="ship-card__cfg" data-cfg="${i}" aria-label="Spec sheet of the ${s.name}">Spec sheet</button>
          </div>
        </div>
      </article>`).join('') + `
      <article class="ship-card ship-card--end">
        <div class="ship-card__inner">
          <span class="mono">FEISAR federal fleet</span>
          <h3>Every craft.<br>Every league.<br>One continent behind you.</h3>
          <a href="#acquire" class="btn btn--yellow magnetic"><span>Order yours</span><i class="chev">›</i></a>
        </div>
      </article>`;

    // the bars fill up again on every visit
    const rows = $$('.ship-card[data-ship]', track).map(card => $$('.stat', card).map((row, j) => { const [, v, max] = SHIPS[card.dataset.ship].stats[j]; return { i: row.querySelector('i'), b: row.querySelector('b'), v, max }; }));
    let timers = [];
    $('#fleet').addEventListener('scene:reset', () => { timers.forEach(clearTimeout); timers = []; rows.flat().forEach(r => { r.i.style.setProperty('--v', 0); r.b.textContent = '—'; }); });
    $('#fleet').addEventListener('scene:enter', () => rows.forEach((card, k) => card.forEach((r, j) => {
      timers.push(setTimeout(() => { r.i.style.setProperty('--v', Math.min(r.v / r.max, 1)); r.b.textContent = `${r.v}/${r.max}`; }, 350 + Math.min(k, 6) * 60 + j * 90));
    })));
  })();

  /* ---------------------------------------------------------
     SPEC SHEET
     --------------------------------------------------------- */
  const spec = (() => {
    // a plan as an engineer draws it: from above, from the side and from the front, all to one scale
    const view = (name, alt, ...dims) => `<figure class="plan__view plan__view--${name}"><img src="assets/ships/fx350-${name}.webp" alt="${alt}" draggable="false">${dims.map(([k, v]) => `<i class="meas meas--${k}"><b>${v}</b></i>`).join('')}</figure>`;
    const plan = ([long, wide, high]) => `<div class="plan">${view('top', 'FX350 from above', ['x', long])}${view('side', 'From the side', ['y', high])}${view('front', 'From the front', ['x', wide])}</div>`;
    const tabs = $('#specTabs'), imgBox = $('#specImg');
    let cur = -1, shownPrice = 0, tween = 0;
    const showTab = () => { const b = $('.spec__tab.on', tabs); if (b && tabs.scrollWidth > tabs.clientWidth) tabs.scrollLeft = b.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - b.offsetWidth) / 2; };   // on a phone the row of tabs scrolls
    $('#spec').addEventListener('scene:enter', () => requestAnimationFrame(showTab));
    tabs.innerHTML = SHIPS.map((s, i) => `<button class="spec__tab" data-s="${i}">${s.code}</button>`).join('');
    $('#formCraft').innerHTML = SHIPS.map((s, i) => `<option value="${i}">${s.name} (${s.year})</option>`).join('');
    const tweenPrice = to => {
      const from = shownPrice, t0 = performance.now(), mine = ++tween;
      const step = now => {
        if (mine !== tween) return;                             // another craft has been picked meanwhile
        const p = clamp((now - t0) / 800, 0, 1), e = 1 - Math.pow(1 - p, 3);
        shownPrice = lerp(from, to, e);
        $('#specPrice').innerHTML = euro(Math.round(shownPrice / 1e5) * 1e5);
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    // the order scene shows the same craft, and its list can change it
    const order = i => {
      const s = SHIPS[i], box = $('#acqCraft');
      $('#formCraft').value = i;
      [...box.children].forEach(old => { old.classList.add('leave'); setTimeout(() => old.remove(), 500); });
      const shot = document.createElement('div'); shot.className = 'shot enter'; shot.innerHTML = s.size ? '<img src="assets/ships/fx350-rear.webp" alt="FX350 from behind" draggable="false">' : picture(s); box.append(shot);
      $('#acqName').textContent = s.name; $('#acqPrice').innerHTML = s.price ? euro(s.price) : 'On request';
    };
    $('#formCraft').addEventListener('change', e => set(+e.target.value));
    const set = i => {
      if (i === cur) return;
      cur = i;
      const s = SHIPS[i];
      $$('.spec__tab', tabs).forEach(b => { const on = +b.dataset.s === i; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      showTab();
      [...imgBox.children].forEach(old => { old.classList.remove('enter'); old.classList.add('leave'); setTimeout(() => old.remove(), 600); });
      const shot = document.createElement('div'); shot.className = 'shot enter'; shot.innerHTML = s.size ? plan(s.size) : picture(s); imgBox.append(shot);
      scrambleTo($('#specName'), s.name.toUpperCase());
      scrambleTo($('#specCode'), s.code);
      $('#specLeague').textContent = s.cls;
      $('#specGame').textContent = s.game;
      $('#specDims').textContent = s.dims ? `L × W × H  ${s.dims}` : `${s.league} · ${s.year}`;
      $('#specDesc').textContent = s.desc;
      $('#specStats').innerHTML = statsHTML(s.stats, true);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        $$('#specStats .stat').forEach((row, j) => {
          const [, v, max] = s.stats[j];
          row.querySelector('i').style.setProperty('--v', Math.min(v / max, 1));
          row.querySelector('b').textContent = `${v}/${max}`;
        });
      }));
      $('#specTech').innerHTML = s.tech.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
      $('#specPilots').innerHTML = s.pilots.map(p => `<span class="chip">${p}</span>`).join('');
      if (s.price) tweenPrice(s.price); else { tween++; $('#specPrice').textContent = 'On request'; shownPrice = 0; }
      order(i);
      dispatchEvent(new Event('feisar:craft'));                 // the sheet may have another height now: the scene is fitted again
    };
    tabs.addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) set(+b.dataset.s); });
    set(SHIPS.findIndex(s => s.id === 'fx350'));

    return { set, step: d => set((cur + d + SHIPS.length) % SHIPS.length) };
  })();

  /* a row of things shown one after another until the visitor takes over: pilots, years */
  const tour = (sec, show, { first, next, every }) => {
    let timer = 0;
    const stop = () => { clearInterval(timer); timer = 0; };
    sec.addEventListener('scene:enter', () => {
      stop(); show(first);
      if (!REDUCED) timer = setInterval(() => { if (document.hidden) return; const n = next(); if (n == null) stop(); else show(n); }, every);
    });
    sec.addEventListener('scene:leave', stop);
    return { stop, pick: i => { stop(); show(i); } };
  };

  /* ---------------------------------------------------------
     PILOTS — six slabs in the colours of the craft they flew; one is open
     --------------------------------------------------------- */
  (() => {
    const sec = $('#pilots'), row = $('#pilotsRow');
    // black or white on a colour, whichever reads better
    const inkOn = hex => { const [r, g, b] = [1, 3, 5].map(k => { const v = parseInt(hex.slice(k, k + 2), 16) / 255; return v <= .04 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }), L = .2126 * r + .7152 * g + .0722 * b; return (L + .05) / .0575 > 1.05 / (L + .05) ? '#0a1530' : '#ffffff'; };
    row.innerHTML = PILOTS.map((p, i) => {
      const k = SHIPS.findIndex(s => s.id === p.ship), craft = SHIPS[k], [ground, edge, band] = p.livery;
      return `<article class="slab reveal" style="--d:${i};--ground:${ground};--edge:${edge};--band:${band};--on:${inkOn(ground)};--on-band:${inkOn(band)}">
        <i class="slab__band" aria-hidden="true"></i>
        <span class="slab__no" aria-hidden="true">${i + 1}</span>
        <button type="button" class="slab__tab" data-pilot="${i}" aria-expanded="false"><b>${p.name}</b><span class="mono">${p.league}</span></button>
        <div class="slab__in">
          <div class="slab__craft">${picture(craft, true)}</div>
          <div class="slab__txt">
            <span class="mono">${p.league} · ${p.years}</span>
            <h3>${p.name}</h3>
            <p class="slab__note">${p.note}</p>
            <p>${p.text}</p>
            <button type="button" class="slab__go" data-cfg="${k}">${craft.name}</button>
          </div>
        </div>
      </article>`; }).join('');
    const slabs = $$('.slab', row);
    let open = -1;
    const show = i => {
      open = (i + slabs.length) % slabs.length;
      slabs.forEach((el, k) => { const on = k === open; el.classList.toggle('open', on); $('.slab__tab', el).setAttribute('aria-expanded', on); $('.slab__in', el).inert = !on; });
    };
    const t = tour(sec, show, { first: slabs.length - 1, next: () => open + 1, every: 3600 });
    row.addEventListener('click', e => { const el = e.target.closest('.slab'); if (el && !e.target.closest('[data-cfg]')) t.pick(slabs.indexOf(el)); });
    row.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) t.stop(); });
    sec.step = d => t.pick(open + d);
    sec.addEventListener('scene:enter', () => wake(row));
    show(slabs.length - 1);
  })();

  /* ---------------------------------------------------------
     RESEARCH — the budget as a flight of stairs; the craft climbs it year by year
     --------------------------------------------------------- */
  (() => {
    const sec = $('#research'), box = $('#stairs'), max = YEARS.at(-1).bn;
    const total = YEARS.map((y, i) => YEARS.slice(0, i + 1).reduce((s, q) => s + q.bn, 0));
    box.innerHTML = '<div class="stairs__bars">' + YEARS.map((y, i) => `<button type="button" class="stairs__bar" data-year="${i}" style="--i:${i};--h:${(y.bn / max).toFixed(4)}" aria-label="${y.year}: €${y.bn} billion"><i></i><span class="mono"><b data-s="${String(y.year).slice(2)}">${y.year}</b><em>€${y.bn}bn</em></span></button>`).join('') + '</div>'
      + '<div class="stairs__sum" aria-hidden="true"><b></b><b></b></div>'
      + '<img class="stairs__craft" data-src="assets/ships/fx350-side.webp" alt="" draggable="false">';
    const bars = $$('.stairs__bar', box), craft = $('.stairs__craft', box), sums = $$('.stairs__sum b', box);
    let cur = -1, run = 0, shown = 0;
    // the craft hovers over the step, nose at its far edge; the big number changes colour where the lit bar stands behind it
    const place = () => {
      if (cur < 0 || !box.clientWidth) return;
      const W = box.clientWidth, w = W / bars.length, cw = craft.offsetWidth, h = bars[cur].firstElementChild.offsetHeight, was = craft._x;
      const x = clamp((cur + 1) * w - cw * .9, 6, W - cw - 10);
      craft._x = x; craft.style.transform = `translate(${x.toFixed(1)}px, ${(-h - Math.max(8, w * .1)).toFixed(1)}px)`;
      craft.classList.toggle('back', was != null && x < was);
      sums[1].parentNode.style.setProperty('--l', `${cur * w}px`); sums[1].parentNode.style.setProperty('--r', `${W - (cur + 1) * w}px`);
    };
    const count = to => {
      const from = shown, t0 = performance.now(), mine = ++run, dur = REDUCED ? 1 : 900;
      const step = now => { if (mine !== run) return; const p = clamp((now - t0) / dur, 0, 1); shown = lerp(from, to, 1 - Math.pow(1 - p, 3)); const txt = `<span class="mono">Put into research since 2197</span><small class="cur">€</small>${Math.round(shown)}bn`; sums.forEach(b => { b.innerHTML = txt; }); if (p < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    };
    const show = i => {
      if (i === cur || !YEARS[i]) return;
      cur = i;
      const y = YEARS[i], go = $('#yearGo');
      bars.forEach((b, k) => { b.classList.toggle('on', k === i); b.classList.toggle('past', k < i); b.setAttribute('aria-pressed', k === i); });
      scrambleTo($('#yearNo'), String(y.year)); $('#yearSum').textContent = `€${y.bn}bn`; $('#yearText').textContent = y.text;
      go.removeAttribute('data-part'); go.removeAttribute('data-cfg');
      if (y.part) { go.href = '#anatomy'; go.dataset.part = y.part; go.textContent = 'See it in the craft'; } else { const k = SHIPS.findIndex(s => s.id === y.ship); go.href = '#spec'; go.dataset.cfg = k; go.textContent = `See the ${SHIPS[k].code.split('/')[0]}`; }
      place(); count(total[i]);
    };
    const t = tour(sec, show, { first: 0, next: () => cur + 1 < YEARS.length ? cur + 1 : null, every: 2600 });
    sec.addEventListener('scene:reset', () => { cur = -1; shown = 0; craft._x = null; });
    sec.addEventListener('scene:enter', () => { wake(box); craft.addEventListener('load', place, { once: true }); });
    let moved = false; box.addEventListener('pointermove', e => { if (e.movementX || e.movementY) moved = true; });
    const pick = e => { const b = e.target.closest('[data-year]'); if (b && (moved || e.type === 'click')) t.pick(+b.dataset.year); };
    box.addEventListener('mousemove', pick); box.addEventListener('click', pick);
    box.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) pick({ target: e.target, type: 'click' }); });
    sec.addEventListener('scene:leave', () => { moved = false; });
    addEventListener('resize', place); document.fonts?.ready.then(place);
    sec.step = d => t.pick(clamp(cur + d, 0, YEARS.length - 1));
  })();

  /* ---------------------------------------------------------
     FEDERATION — a dot map of Europe with twelve stars, and what each city builds
     --------------------------------------------------------- */
  (() => {
    const LON0 = -12, LON1 = 32, LAT0 = 64, LAT1 = 34, VW = 600, VH = 560;
    const px = (lon, lat) => [(lon - LON0) / (LON1 - LON0) * VW, (LAT0 - lat) / (LAT0 - LAT1) * VH];
    const polys = [
      [[-9, 37], [-9.5, 39], [-9, 42.5], [-8, 43.7], [-2, 43.5], [-1.3, 46], [-4.6, 47.8], [-1.5, 48.7], [1.5, 50], [3, 51.3], [4.5, 52.6], [5, 53.4], [8.5, 53.8], [8.5, 55.5], [8, 57], [10.5, 57.7], [10.7, 56], [12.5, 55.5], [10.5, 54.4], [14, 54], [18, 54.8], [21, 55], [21, 57], [24, 57.5], [24, 59.4], [28, 59.5], [30, 60.2], [42, 61], [42, 44], [38, 44.5], [36, 45.2], [33, 44.5], [30, 45.6], [28.5, 43.5], [28, 41.7], [26, 40.6], [24, 40.7], [23.5, 38], [22, 36.5], [21, 38], [19.5, 40.5], [19.5, 42], [16, 43.5], [13.6, 45.6], [12.3, 45.3], [12.5, 44], [14, 42.2], [16, 41.4], [18.5, 40.2], [17, 39], [16, 38], [15.6, 40.1], [14.2, 40.8], [12, 41.8], [10.5, 43], [8.5, 44.3], [7, 43.6], [4, 43.5], [3, 42.5], [3.2, 41.8], [0.5, 40.6], [-0.3, 39.5], [0, 38.6], [-2, 36.7], [-5.5, 36], [-7.5, 37]],
      [[5.5, 58], [5, 61], [5, 62.5], [8, 63.5], [12, 66], [15, 68.5], [18, 70], [23, 71], [28, 71], [30, 70], [29, 69], [28.5, 68], [30, 67], [29.5, 64], [31, 62.5], [28, 60.6], [25, 60.3], [22.5, 60.1], [21.5, 61.5], [21.5, 63.5], [25, 65], [24, 65.8], [21.5, 65.5], [19, 63.5], [17.5, 62.5], [17, 61], [18.6, 60], [16.5, 57.5], [16, 56.2], [14, 55.4], [12.8, 55.7], [11, 58.9], [10.5, 59.3], [8, 58]],
      [[-5.7, 50], [1.5, 51], [1.7, 52.8], [0, 53.5], [-1.5, 55], [-2, 56], [-1.8, 57.5], [-3, 58.6], [-5, 58.6], [-6, 57.5], [-5.5, 56], [-4.8, 55], [-3, 54.8], [-3.2, 53.4], [-4.5, 53.3], [-4.3, 52.5], [-5.2, 51.8], [-3, 51.4]],
      [[-6, 52], [-6, 54], [-7.5, 55.3], [-10, 54.2], [-10, 52], [-9, 51.5]],
      [[8.2, 39], [9.8, 39.2], [9.6, 41.1], [8.2, 40.9]],
      [[8.6, 41.4], [9.5, 41.4], [9.5, 43], [8.6, 42.6]],
      [[12.4, 38], [15.6, 38.2], [15.1, 36.7], [12.5, 37.6]],
      [[23.5, 35.3], [26.3, 35.1], [26, 35.4], [23.6, 35.6]],
    ];
    const inside = (x, y, poly) => {
      let c = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i], [xj, yj] = poly[j];
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
      }
      return c;
    };
    let dots = '';
    const gap = 10;
    for (let y = gap / 2; y < VH; y += gap)
      for (let x = gap / 2; x < VW; x += gap) {
        const lon = LON0 + x / VW * (LON1 - LON0), lat = LAT0 - y / VH * (LAT0 - LAT1);
        if (polys.some(p => inside(lon, lat, p))) dots += `<circle class="map-dot" cx="${x}" cy="${y}" r="1.7"/>`;
      }
    $('#mapDots').innerHTML = dots;
    const [hx, hy] = px(HQS[0].lon, HQS[0].lat), at = HQS.map(s => px(s.lon, s.lat));
    // from each city to Västerås: the line draws itself that way when the city is chosen, and its part travels along it
    const road = at.map(([x, y]) => `M${x.toFixed(1)} ${y.toFixed(1)} Q${((hx + x) / 2 + (y - hy) * .2).toFixed(1)} ${((hy + y) / 2 - (x - hx) * .2 - 16).toFixed(1)} ${hx.toFixed(1)} ${hy.toFixed(1)}`);
    $('#mapLinks').innerHTML = road.slice(1).map((d, i) => `<path class="map-link" style="--i:${i}" d="${d}"/>`).join('') + '<path class="map-road" pathLength="1"/><path class="map-run" pathLength="1"/>';
    $('#mapNodes').innerHTML = HQS.map((s, i) => `<g class="map-node${s.op ? ' map-op' : ''}" data-site="${i}" style="--i:${i}" transform="translate(${at[i].map(v => v.toFixed(1)).join(' ')})" role="button" tabindex="0" aria-label="${s.city}: ${s.makes}">
        <circle class="hit" r="22"/><circle class="pulse" r="9"/><polygon points="${starPts(0, 0, s.op ? 13 : 9)}"/>
        <text x="${s.left ? -17 : s.op ? 23 : 17}" y="4" text-anchor="${s.left ? 'end' : 'start'}">${s.city}</text>
      </g>`).join('') + (([x, y]) => `<g class="map-node map-left" data-site="${HQS.length}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" role="button" tabindex="0" aria-label="${LEFT.city}">
        <circle class="hit" r="16"/><polygon points="${starPts(0, 0, 8)}"/><text x="-15" y="4" text-anchor="end">${LEFT.city}</text></g>`)(px(LEFT.lon, LEFT.lat));

    const sec = $('#federation'), site = $('#site'), pic = $('#sitePic'), nodes = $$('.map-node'), links = $$('.map-link'), lit = $$('.map-road, .map-run');
    // every picture is in the page from the start, so a change of city never waits for the network
    pic.innerHTML = HQS.map(s => s.part ? `<img data-src="assets/parts/${s.part}.webp" alt="" draggable="false" decoding="async">` : `<b>${s.sum}</b>`).join('');
    const load = () => wake(pic);
    let cur = -1, timer = 0, ask = null, chosen = false;
    const select = i => {
      const gone = i === HQS.length && chosen; chosen = false;     // the thirteenth star is never on the tour
      if (!gone) i = (i + HQS.length) % HQS.length;
      if (i === cur) return;
      cur = i;
      const s = gone ? LEFT : HQS[i];
      sec.classList.toggle('gone', gone);
      nodes.forEach((el, k) => { el.classList.toggle('on', k === i); el.setAttribute('aria-pressed', k === i); });
      links.forEach((el, k) => el.classList.toggle('on', k === i - 1));
      [...pic.children].forEach((el, k) => el.classList.toggle('on', k === i));
      lit.forEach(el => { el.classList.remove('go'); el.setAttribute('d', !gone && i ? road[i] : ''); }); void site.offsetWidth; lit.forEach(el => el.classList.toggle('go', !gone && i > 0));
      $('#siteNo').textContent = `${String(i + 1).padStart(2, '0')} / ${HQS.length} · ${s.land}`;
      scrambleTo($('#siteCity'), s.city.toUpperCase());
      $('#siteMakes').textContent = s.makes; $('#siteText').textContent = s.text;
      const a = $('#siteGo'); a.hidden = gone; if (gone) return;
      a.href = s.part ? '#anatomy' : '#research'; a.textContent = s.part ? 'See it in the craft' : 'See where it goes';
      if (s.part) a.dataset.part = s.part; else delete a.dataset.part;
    };
    // it visits a city every five seconds until the visitor picks one
    const stop = () => { clearInterval(timer); timer = 0; $('#siteTxt').setAttribute('aria-live', 'polite'); };
    // (a pointer that only happens to rest where a star appears has not picked it)
    let moved = false; addEventListener('pointermove', e => { if (e.movementX || e.movementY) moved = true; });
    const pick = e => { const el = e.target.closest('[data-site]'); if (el && (moved || !e.type.startsWith('mouse'))) { stop(); chosen = true; select(+el.dataset.site); chosen = false; } };
    // on a small map the stars stand close together: a tap goes to the nearest one
    $('#mapSvg').addEventListener('click', e => {
      if (e.target.closest('[data-site]')) return;
      const near = nodes.map(el => { const q = $('polygon', el).getBoundingClientRect(); return [Math.hypot(q.left + q.width / 2 - e.clientX, q.top + q.height / 2 - e.clientY), +el.dataset.site]; }).sort((a, b) => a[0] - b[0])[0];
      if (near[0] < 46) { stop(); chosen = true; select(near[1]); chosen = false; }
    });
    ['mouseover', 'mousemove', 'click'].forEach(ev => $('#mapNodes').addEventListener(ev, pick));
    $('#mapNodes').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(e); } });
    const step = d => { stop(); select(cur >= HQS.length ? (d > 0 ? 0 : HQS.length - 1) : cur + d); };
    site.addEventListener('click', e => { const b = e.target.closest('[data-step]'); if (b) step(+b.dataset.step); });
    site.addEventListener('pointerenter', stop); site.addEventListener('focusin', stop);
    sec.addEventListener('scene:enter', () => { load(); moved = false; $('#siteTxt').setAttribute('aria-live', 'off'); cur = -1; select(ask ?? 0); stop(); if (!REDUCED && ask == null) timer = setInterval(() => { if (!document.hidden) select(cur + 1); }, 5000); ask = null; });
    sec.addEventListener('scene:leave', stop);
    sec.show = i => { if (sec.classList.contains('is-active')) { stop(); select(i); } else ask = i; };      // from the search
    sec.step = step;                                            // the arrow keys, see below
    select(0);
  })();

  /* ---------------------------------------------------------
     REVEALS / COUNTERS / SCRAMBLE
     --------------------------------------------------------- */
  $$('.scramble').forEach(el => { splitChars(el); el.style.setProperty('--line', [...el.parentNode.querySelectorAll('.scramble')].indexOf(el)); });
  // every scene replays its entrance each time it becomes active
  // (reset with transitions switched off, so a revisit replays exactly like the first visit — no half states)
  const enterScene = sc => {
    const items = $$('.reveal', sc);
    sc.classList.add('resetting');
    items.forEach(el => el.classList.remove('in'));
    $$('.scramble', sc).forEach(el => el.classList.remove('in'));
    sc.dispatchEvent(new CustomEvent('scene:reset'));
    void sc.offsetWidth;
    sc.classList.remove('resetting');
    requestAnimationFrame(() => requestAnimationFrame(() => items.forEach(el => el.classList.add('in'))));
    requestAnimationFrame(() => requestAnimationFrame(() => $$('.scramble', sc).forEach((el, k) => { el.classList.add('in'); decode(el, { delay: 120 + k * 120 }); })));
  };

  /* ---------------------------------------------------------
     CURSOR / MAGNETIC / TILT
     --------------------------------------------------------- */
  let drawCursor = () => {};
  if (FINE) {
    const cursor = $('#cursor'), dot = $('#cursorDot'), body = document.body.classList;
    const hoverSel = 'a, button, [role="button"], .ship-card, .slab, input, select, .cmd li, [data-next]';
    let mx = 0, my = 0, cx = 0, cy = 0, on = false, mag = null;
    // while the pointer is away (outside the window, over a frame, on a touch) there is no drawn cursor to leave behind
    const show = v => { if (on === v) return; on = v; body.toggle('has-cursor', v); if (!v) freeMagnet(); };
    const freeMagnet = () => { if (mag) { mag.classList.remove('mag-on'); mag.style.transform = ''; mag = null; } };
    addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') { show(false); return; }
      mx = e.clientX; my = e.clientY;
      if (!on) { cx = mx; cy = my; show(true); }
      dot.style.transform = `translate(${mx}px,${my}px)`;
      const m = e.target.closest?.('.magnetic');
      if (m !== mag) freeMagnet();
      if (!m) return;
      if (!mag) { const r = m.getBoundingClientRect(); mag = m; m._c = [r.left + r.width / 2, r.top + r.height / 2]; m.classList.add('mag-on'); }
      m.style.transform = `translate(${(mx - m._c[0]) * .25}px, ${(my - m._c[1]) * .35}px)`;
    });
    document.documentElement.addEventListener('pointerleave', () => show(false));
    document.addEventListener('mouseout', e => { if (!e.relatedTarget) show(false); });
    document.addEventListener('mouseover', e => { if (e.target.tagName === 'IFRAME') show(false); else cursor.classList.toggle('hover', !!e.target.closest(hoverSel)); });
    addEventListener('blur', () => show(false));
    document.addEventListener('visibilitychange', () => show(false));
    drawCursor = dt => {
      if (!on || (Math.abs(cx - mx) < .1 && Math.abs(cy - my) < .1)) return;
      const k = 1 - Math.pow(.0000015, dt); cx = lerp(cx, mx, k); cy = lerp(cy, my, k);
      cursor.style.transform = `translate(${cx}px,${cy}px)`;
    };
    // the scene under a resting pointer has changed: ask again what it is on
    addEventListener('feisar:scene', () => { freeMagnet(); if (on) cursor.classList.toggle('hover', !!document.elementFromPoint(mx, my)?.closest(hoverSel)); });
    const tilt = (host, inner, max) => {
      host.addEventListener('pointermove', e => {
        const r = host.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        inner.style.transform = `rotateY(${(px - .5) * max}deg) rotateX(${(.5 - py) * max}deg)`;
        inner.style.setProperty('--gx', px * 100 + '%'); inner.style.setProperty('--gy', py * 100 + '%');
      });
      host.addEventListener('pointerleave', () => { inner.style.transform = ''; });
    };
    $$('.ship-card').forEach(h => tilt(h, h.firstElementChild, 9));
  }

  /* ---------------------------------------------------------
     SCENE CONTROLLER — one full-screen scene at a time, no page scroll.
     Wheel / swipe / arrow keys / rail / menu / command palette / the browser's back and forward
     jump between scenes with a warp transition; the launch scene takes a hold, the anatomy turns and zooms.
     --------------------------------------------------------- */
  const STAGE = window.FEISAR_STAGE = window.FEISAR_STAGE || { zone: null, p: 0, boost: 0, kick: 0 };
  const scenes = $$('.scene'), N = scenes.length, main = $('main');
  const rail = $('#rail'), warp = $('#warp'), progress = $('#progress');
  const pad2 = n => String(n).padStart(2, '0');
  // scenes that no longer exist lead to the one that took their place, so old links keep working
  const MOVED = { order: 'acquire', unity: 'federation', network: 'federation', statement: 'federation', heritage: 'fleet', track: 'hero', engineering: 'anatomy', investors: 'research' };
  const idOf = id => scenes.findIndex(s => s.id === (MOVED[id] || id));
  const flat = () => /\b(no-webgl|still)\b/.test(document.body.className);      // no 3D on this machine, or not yet: still pictures
  // every hint ends with how to move on, so scrolling behaves the same everywhere
  const HINTS = {
    hero: ['↓', 'Scroll or hold to launch'],
    fleet: ['⇆', `Scroll through ${SHIPS.length} craft`],
    federation: ['↓', 'Pick a star · scroll to continue'],
    acquire: ['↓', 'Scroll for credits'],
    credits: ['↑', 'Back to launch'],
    any: ['↓', 'Scroll to continue'],
  };
  const TOUCH_HINTS = {
    hero: ['↑', 'Swipe up, or hold to launch'],
    fleet: ['⇆', 'Swipe through the fleet'],
    federation: ['↑', 'Tap a star, or swipe up'],
    pilots: ['↑', 'Tap a pilot, or swipe up'],
    research: ['↑', 'Tap a year, or swipe up'],
    acquire: ['↑', 'Swipe up for credits'],
    credits: ['↓', 'Swipe down to go back'],
    any: ['↑', 'Swipe up to continue'],
  };
  const icon = d => `<svg viewBox="0 0 14 14" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICONS = {
    '↓': '<path d="M7 2v10M3.5 8.5 7 12l3.5-3.5"/>', '↑': '<path d="M7 12V2M3.5 5.5 7 2l3.5 3.5"/>',
    '⇆': '<path d="M2 4.5h10M9.5 2 12 4.5 9.5 7M12 9.5H2M4.5 7 2 9.5 4.5 12"/>', '↕': '<path d="M7 1.5v11M4.5 4 7 1.5 9.5 4M4.5 10 7 12.5 9.5 10"/>',
    '✥': '<path d="M7 1.5v11M1.5 7h11M5.4 3.1 7 1.5l1.6 1.6M5.4 10.9 7 12.5l1.6-1.6M3.1 5.4 1.5 7l1.6 1.6M10.9 5.4 12.5 7l-1.6 1.6"/>',
  };
  const setHint = (key, txt) => {
    const el = $('#hintTxt');
    if (el.dataset.t === txt) return;
    el.dataset.t = txt; $('#hintKey').innerHTML = icon(ICONS[key] || ICONS['↓']);
    scrambleTo(el, txt.toUpperCase());
  };

  // one numbering for the whole site: the order of the scenes
  scenes.forEach((sc, i) => {
    sc.tabIndex = -1; sc.setAttribute('aria-label', sc.dataset.title);
    $('.section-num', sc)?.prepend(`${pad2(i + 1)} / `);
  });
  rail.innerHTML = scenes.map((sc, i) => `<button data-go="${i}" aria-label="${sc.dataset.title}"><i></i><span class="mono">${pad2(i + 1)}</span><b>${sc.dataset.title}</b></button>`).join('');
  const navAll = $('#navAll');
  if (navAll) navAll.innerHTML = scenes.map((sc, i) => `<button data-go="${i}"><i>${pad2(i + 1)}</i>${sc.dataset.title}</button>`).join('');
  $('#scTot').textContent = '/' + pad2(N);

  let cur = -1, busy = false, started = false, trip = 0, queued = null, lockUntil = 0, spent = false;
  let pull = 0, lastPull = 0, pullKeep = 0, steadyAt = 0, scrubP = 0, holdP = 0, zoneT = 0, auto = false;
  // the present stream of wheel events has done its work: nothing for `lock` ms, and a wheel that simply keeps rolling
  // counts as a new gesture only after `steady` ms
  const use = (lock = 0, steady = 600) => { const now = performance.now(); spent = true; lockUntil = Math.max(lockUntil, now + lock); steadyAt = now + steady; };

  const navTo = $$('a[href^="#"]', nav);
  const mark = (el, on) => { el.classList.toggle('active', on); on ? el.setAttribute('aria-current', 'true') : el.removeAttribute('aria-current'); };
  // the way on: a scene taller than the screen is shown to its end first, and the last scene leads back to the first
  const nextBtn = $('.next-btn');
  const unseen = () => { const sc = scenes[cur]; return !sc.dataset.zone && sc.scrollHeight - sc.clientHeight - sc.scrollTop > 24; };
  const drawNext = () => {
    const [txt, arrow, name] = unseen() ? ['More', '↓', 'More of this scene'] : cur === N - 1 ? ['Launch', '↑', 'Back to launch'] : ['Next', '↓', 'Next scene'];
    if (nextBtn.dataset.t === txt) return;
    nextBtn.dataset.t = txt; nextBtn.firstElementChild.textContent = txt; nextBtn.lastElementChild.textContent = arrow; nextBtn.setAttribute('aria-label', name);
  };
  // every way on from the first scene is a launch: the arrow, a swipe or a click let the craft go just as a hold does
  const lift = () => { if (scenes[cur].id !== 'hero' || flat() || REDUCED) return false; auto = true; return true; };
  const advance = () => { const sc = scenes[cur]; if (busy || lift()) return; if (unseen()) sc.scrollBy({ top: sc.clientHeight * .7, behavior: REDUCED ? 'auto' : 'smooth' }); else go(cur === N - 1 ? 0 : cur + 1); };
  const onScroll = () => { if (cur < 0) return; nav.classList.toggle('scrolled', scenes[cur].scrollTop > 8); drawNext(); };
  scenes.forEach(sc => sc.addEventListener('scroll', onScroll, { passive: true }));

  const hud = () => {
    const sc = scenes[cur], here = '#' + sc.id, b = document.body;
    $$('button', rail).forEach((el, i) => { el.classList.toggle('on', i === cur); mark(el, i === cur); });
    if (navAll) $$('button', navAll).forEach((el, i) => mark(el, i === cur));
    navTo.forEach(a => mark(a, a.getAttribute('href') === here));
    $('#scNum').textContent = pad2(cur + 1);
    $('#scArc').style.strokeDashoffset = 163.4 * (1 - (cur + 1) / N);
    progress.style.transform = `scaleX(${(cur + 1) / N})`;
    const set = b.classList.contains('coarse') ? TOUCH_HINTS : HINTS;
    const still = flat() && sc.id === 'hero';                   // nothing to hold here
    setHint(...(still ? set.any : set[sc.id] || set.any));
    b.dataset.scene = sc.id;
    b.classList.toggle('scene-3d', !!sc.dataset.zone);
    b.classList.toggle('last-scene', cur === N - 1);
    nav.classList.toggle('on-yellow', sc.id === 'acquire');
    nav.classList.toggle('on-blue', ['federation', 'spec', 'research', 'credits'].includes(sc.id)); nav.dataset.on = sc.id;
    document.title = cur ? `${sc.dataset.title} | FEISAR fan site` : HOME_TITLE;
    $('#hintGo').textContent = cur === N - 1 ? 'Go to the first scene. ' : 'Next scene. ';
    onScroll();
  };
  const HOME_TITLE = document.title;

  // target: index or id; instant: no transition; keep: leave the address bar alone (it is already right)
  // launched: the craft has just left through the gate, and its twelve stars become the twelve cities
  const go = (target, instant = false, keep = false, launched = false) => {
    const i = typeof target === 'string' ? idOf(target) : clamp(target, 0, N - 1);
    if (i < 0) return;
    if (!started) { queued = i; return; }                       // asked for during the boot: that is where the site opens
    setMenu(false); closeCmd();
    if (busy && !instant) { if (keep) queued = i; return; }     // the browser's back button waits its turn; nothing else does
    if (i === cur) return;
    const from = cur, prev = scenes[cur], next = scenes[i], down = i > cur, mine = ++trip;
    busy = true; use(950, 1250);
    if (!keep) history.pushState(null, '', '#' + next.id);
    const stars = launched && !instant && !REDUCED && next.id === 'federation' && window.FEISAR_WORLD?.gate();
    document.body.classList.remove('flying');
    if (!instant && !REDUCED && !stars) {
      warp.dataset.to = next.id;
      $('#warpNum').textContent = pad2(i + 1);
      $('#warpTitle').textContent = next.dataset.title.toUpperCase();
      warp.classList.remove('run', 'up', 'down'); void warp.offsetWidth;
      warp.classList.add('run', down ? 'down' : 'up');
      if (prev) prev.classList.add(down ? 'leave-up' : 'leave-down');
    }
    const swap = () => {
      // whatever happened before, exactly one scene is active after this
      scenes.forEach(sc => { const was = sc.classList.contains('is-active'); sc.classList.remove('is-active', 'leave-up', 'leave-down'); if (was) sc.dispatchEvent(new CustomEvent('scene:leave')); });
      next.scrollTop = 0;
      next.classList.add('is-active');
      cur = i;
      fitScene(next);
      Object.assign(STAGE, { zone: next.dataset.zone || null, idle: false, p: 0, boost: 0 });
      holdP = scrubP = pull = zoneT = 0; auto = false; release();
      if (!instant && !REDUCED) STAGE.kick++;      // warp blur / flash on the new 3D scene as the bars open
      hud();
      enterScene(next);
      next.dispatchEvent(new CustomEvent('scene:enter', { detail: { from } }));
      dispatchEvent(new Event('feisar:scene'));
      if (!document.activeElement?.closest('.cmd')) next.focus({ preventScroll: true });     // the keyboard continues from here
    };
    const settle = () => { busy = false; drawNext(); setTimeout(drawNext, 1200); if (queued != null) { const q = queued; queued = null; go(q, false, true); } };
    if (instant || REDUCED) { swap(); settle(); return; }
    if (stars) { starJump(stars, next, swap, settle); return; }
    // swap while every bar covers the screen: timed from the bars' actual animation start (a timer started
    // here would drift whenever the browser is busy and reveal the swap in a strip)
    let swapped = false;
    const doSwap = () => { if (swapped || mine !== trip) return; swapped = true; swap(); setTimeout(() => { if (mine === trip) settle(); }, 420); };
    warp.querySelector('i').addEventListener('animationstart', () => setTimeout(doSwap, 455), { once: true });
    setTimeout(doSwap, 900);                      // fallback (e.g. animations throttled)
  };
  window.FEISAR_GO = go;

  /* the sky turns federation blue from the point where the craft disappeared, the scene changes under it, and the stars
     fly from the ring to their places on the map */
  function starJump(from, next, swap, settle) {
    const over = document.createElement('div'); over.className = 'starjump'; over.setAttribute('aria-hidden', 'true');
    const cx = from.reduce((s, p) => s + p[0], 0) / 12, cy = from.reduce((s, p) => s + p[1], 0) / 12;
    const at = (x, y, r, turn) => `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${turn}deg) scale(${(r / 50).toFixed(4)})`;
    over.innerHTML = '<i></i>' + from.map(() => `<svg viewBox="-50 -50 100 100"><polygon points="${starPts(0, 0, 50)}"/></svg>`).join('');
    document.body.append(over);
    const [sky, ...stars] = over.children, fan = (x, y) => [cx + (x - cx) * 1.12, cy + (y - cy) * 1.12];
    stars.forEach((el, k) => { const [x, y, r] = from[k]; el.style.transform = at(x, y, r, 0); el.animate([{ transform: at(x, y, r, 0) }, { transform: at(...fan(x, y), r * 1.25, 36) }], { duration: 560, easing: 'cubic-bezier(.3, 0, .2, 1)', fill: 'forwards' }); });
    sky.style.setProperty('--x', cx + 'px'); sky.style.setProperty('--y', cy + 'px');
    setTimeout(() => {
      next.classList.add('by-stars'); swap();
      // where the cities will stand once the entrance of the scene is over
      next.classList.add('measuring');
      const to = $$('.map-node:not(.map-left) polygon', next).map(p => { const r = p.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, Math.max(4, r.width / 1.9)]; });
      next.classList.remove('measuring');
      // ring and map are matched by direction, so the paths fan out and do not cross; Västerås, the first city, is the last to arrive
      const mx = to.reduce((s, p) => s + p[0], 0) / 12, my = to.reduce((s, p) => s + p[1], 0) / 12, turn = (x, y) => Math.atan2(y, x);
      const ring = from.map((p, k) => k).sort((a, b) => turn(from[a][0] - cx, from[a][1] - cy) - turn(from[b][0] - cx, from[b][1] - cy));
      const city = to.map((p, k) => k).sort((a, b) => turn(to[a][0] - mx, to[a][1] - my) - turn(to[b][0] - mx, to[b][1] - my));
      let end = 0;
      ring.forEach((k, n) => {
        const c = city[n], delay = c ? 60 + (c - 1) * 40 : 520, [x, y, r] = from[k];
        end = Math.max(end, delay + 950);
        stars[k].animate([{ transform: at(...fan(x, y), r * 1.25, 36) }, { transform: at(...to[c], 180) }], { duration: 950, delay, easing: 'cubic-bezier(.6, 0, .1, 1)', fill: 'forwards' });
      });
      sky.classList.add('off');
      setTimeout(() => { next.classList.remove('by-stars'); next.classList.add('starred'); over.remove(); }, end + 20);
      next.addEventListener('scene:leave', () => next.classList.remove('starred', 'by-stars'), { once: true });
      setTimeout(settle, 700);
    }, 560);
  }

  // the address bar: every scene has its own link, and back / forward walk through the scenes visited
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const fromURL = () => { if (!started) return; let h = location.hash.slice(1); if (MOVED[h]) history.replaceState(null, '', '#' + (h = MOVED[h])); const i = h ? idOf(h) : 0; if (i >= 0 && (busy || i !== cur)) go(i, false, true); };
  addEventListener('popstate', fromURL); addEventListener('hashchange', fromURL);

  // desktop: a content scene fits one screen, so the wheel never scrolls inside a scene first. The layout does the
  // fitting; this only takes up a last few per cent (CSS zoom, never below 92 %: text must stay readable)
  const fitScene = sc => {
    if (!sc || sc.dataset.zone || sc.id === 'fleet') return;
    const targets = [...sc.children].filter(c => c.matches('.wrap, .footer__marquee') && sc.id !== 'research');
    targets.forEach(t => { t.style.zoom = ''; });
    if (innerWidth <= 900 || !targets.length) return;
    sc.classList.add('measuring');                // entrance animation off while measuring (it offsets the content)
    let z = 1;
    for (let k = 0; k < 3 && z > .92; k++) {
      const over = sc.scrollHeight - sc.clientHeight;
      if (over <= 0) break;
      z = Math.max(.92, z * (1 - (over + 4) / sc.scrollHeight));
      targets.forEach(t => { t.style.zoom = z.toFixed(3); });
    }
    sc.classList.remove('measuring');
  };
  addEventListener('feisar:craft', () => { if (cur >= 0 && scenes[cur].id === 'spec') { fitScene(scenes[cur]); onScroll(); } });
  addEventListener('resize', () => { if (cur >= 0) fitScene(scenes[cur]); if (innerWidth > 1180) setMenu(false); onScroll(); });
  document.fonts?.ready.then(() => { if (cur >= 0) fitScene(scenes[cur]); onScroll(); });

  // the hero headline and copy replay their intro on every return to the launch scene
  let heroVisits = 0;
  $('#hero').addEventListener('scene:enter', () => {
    if (heroVisits++ === 0) return;
    $$('#hero .split .ch, #hero .reveal-line').forEach(el => { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; });
  });

  addEventListener('feisar:start', () => {
    started = true;
    const i = queued ?? idOf(location.hash.slice(1)), asked = queued != null; queued = null;
    if (asked || MOVED[location.hash.slice(1)]) history.replaceState(null, '', '#' + scenes[i].id);
    go(Math.max(0, i), true, true);
  });

  /* ---------------- menu (up to 1180 px) ---------------- */
  const burger = $('#burger');
  burger.setAttribute('aria-expanded', 'false');
  const menuOpen = () => nav.classList.contains('open');
  const behind = on => { for (const el of [main, rail, $('#dock')]) el.inert = on; };        // what lies behind an open menu or search cannot be reached
  function setMenu(on) {
    if (on === menuOpen()) return;
    const inside = nav.contains(document.activeElement);
    nav.classList.toggle('open', on); document.body.classList.toggle('menu-open', on);
    burger.setAttribute('aria-expanded', String(on)); behind(on);
    if (on) { const at = $('.active', navAll); at?.scrollIntoView({ block: 'nearest' }); at?.focus({ preventScroll: true }); } else if (inside) burger.focus({ preventScroll: true });
  }
  burger.addEventListener('click', () => { if (started) setMenu(!menuOpen()); });

  // links, rail and buttons pointing at scenes
  document.addEventListener('click', e => {
    if (cur < 0) { if (e.target.closest('a[href^="#"]')) e.preventDefault(); return; }
    if (e.target.closest('[data-next]')) { advance(); return; }
    const r = e.target.closest('[data-go]');
    if (r) { go(+r.dataset.go); return; }
    // data-cfg: the craft on the spec sheet; data-ship: the card of the fleet; data-part: the system of the anatomy
    const a = e.target.closest('a[href^="#"], button[data-cfg]');
    if (!a) return;
    e.preventDefault();
    if (a.dataset.cfg) spec.set(+a.dataset.cfg);
    if (a.dataset.ship) fleetAsk = +a.dataset.ship;
    go(a.dataset.cfg ? 'spec' : a.getAttribute('href').slice(1));
    if (a.dataset.part) showPart(a.dataset.part);
  });
  // the anatomy may still be building: choose the part as soon as it can be chosen, unless the visitor has moved on
  const showPart = part => {
    const t0 = performance.now(), timer = setInterval(() => {
      const a = window.FEISAR_ANATOMY, here = scenes[cur].id === 'anatomy';
      if (here && a?.built && a.active) { clearInterval(timer); a.touch(); a.select(part); } else if (performance.now() - t0 > 20000 || (!here && !busy)) clearInterval(timer);
    }, 150);
  };

  // does the active scene (or the element under the pointer) still have room to scroll that way?
  const canScroll = (el, dy) => {
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      if (n.scrollHeight > n.clientHeight + 6 && /(auto|scroll)/.test(getComputedStyle(n).overflowY)) {
        if (dy > 0 ? n.scrollTop + n.clientHeight < n.scrollHeight - 2 : n.scrollTop > 2) return true;
      }
      if (n.classList.contains('scene')) break;
    }
    return false;
  };

  /* ---------------- fleet carousel ----------------
     Mouse: the cards slide with the wheel or a drag, and at either end the wheel moves on to the next scene.
     Touch and narrow windows: the browser's own sideways scrolling with snap points. */
  const fleetSec = $('#fleet'), fleetTrack = $('#fleetTrack'), fleetProg = $('#fleetProg');
  const cards = $$('.ship-card', fleetTrack);
  let fx = 0, fxT = 0, fxV = 0, skewed = false, fleetEnd = 0, slidAt = 0, fleetBack = false, fleetAsk = null;
  const fleetNative = () => document.body.classList.contains('coarse') || innerWidth <= 900;
  // where the row stands when a card is the first one in view, and which card that is now
  const cardAt = c => c.offsetLeft - cards[0].offsetLeft;
  const nearest = x => cards.reduce((best, c, i) => Math.abs(cardAt(c) - x) < Math.abs(cardAt(cards[best]) - x) ? i : best, 0);
  // the seasons over the cards: one stop per year on the grid, each at its first craft
  const years = SHIPS.reduce((list, s, i) => { if (list.at(-1)?.year !== s.year) list.push({ year: s.year, league: s.league.split(' ')[0], i }); return list; }, []);
  $('#fleetYears').insertAdjacentHTML('beforeend', years.map(y => `<button type="button" data-card="${y.i}" aria-label="${y.year}, ${y.league}"><b>${y.year}</b><span class="mono">${y.league}</span></button>`).join(''));
  const yearBtns = $$('#fleetYears button');
  yearBtns.forEach(b => b.addEventListener('click', () => { fleetBack = false; slidAt = 0; fleetTo(+b.dataset.card); }));
  const fleetHUD = (x, end) => {
    if (scenes[cur] === fleetSec) setHint(...(end > 0 && x >= end - 3 ? (document.body.classList.contains('coarse') ? TOUCH_HINTS : HINTS).any : (document.body.classList.contains('coarse') ? TOUCH_HINTS : HINTS).fleet));
    // the place in the row counted in cards, and from that the place on the line of years
    const last = x > end - 4 && end > 0, k = last ? SHIPS.length : clamp(x / ((cardAt(cards[1]) || 1)), 0, SHIPS.length);
    let y = years.length - 1; while (y && years[y].i > k + .02) y--;
    const next = years[y + 1]?.i ?? SHIPS.length;
    fleetProg.style.transform = `scaleX(${last ? 1 : ((y + clamp((k - years[y].i) / (next - years[y].i), 0, 1)) / years.length).toFixed(4)})`;
    const seen = last ? years.length - 1 : years.findLastIndex(q => q.i <= nearest(x));
    yearBtns.forEach((b, i) => { if (b.classList.contains('active') !== (i === seen)) mark(b, i === seen); b.classList.toggle('past', i < seen); });
  };
  const fleetNativeHUD = () => { if (fleetNative()) fleetHUD(fleetTrack.scrollLeft, fleetTrack.scrollWidth - fleetTrack.clientWidth); };
  const fleetSize = () => {
    if (fleetNative()) { fleetTrack.style.transform = ''; fleetTrack.style.removeProperty('--sk'); fleetNativeHUD(); return; }
    fleetTrack.scrollLeft = 0;
    const pad = parseFloat(getComputedStyle(fleetTrack).paddingLeft) || 0, last = cards[cards.length - 1];
    fleetEnd = Math.max(0, last.offsetLeft + last.offsetWidth + pad - innerWidth);
    fxT = clamp(fxT, 0, fleetEnd); fx = clamp(fx, 0, fleetEnd); drawFleet();
  };
  const drawFleet = () => { fleetTrack.style.transform = `translate3d(${-fx}px,0,0)`; fleetHUD(fx, fleetEnd); };
  const fleetTo = i => { const x = cardAt(cards[i]); if (fleetNative()) fleetTrack.scrollTo({ left: x, behavior: REDUCED ? 'auto' : 'smooth' }); else fxT = clamp(x, 0, fleetEnd); };
  // one card on or back, in either mode
  const fleetStep = d => {
    if (!fleetNative()) { const at = cards.findIndex(c => cardAt(c) >= fxT - 4); fxT = clamp(cardAt(cards[clamp((at < 0 ? cards.length - 1 : at) + d, 0, cards.length - 1)]), 0, fleetEnd); return; }
    fleetTrack.scrollTo({ left: cardAt(cards[clamp(nearest(fleetTrack.scrollLeft) + d, 0, cards.length - 1)]), behavior: REDUCED ? 'auto' : 'smooth' });
  };
  // a row that was slid freely (trackpad, drag) comes to rest with a whole card at the left
  const fleetSnap = () => { slidAt = 0; const x = cardAt(cards[nearest(fxT)]); fxT = Math.abs(fleetEnd - fxT) < Math.abs(x - fxT) ? fleetEnd : clamp(x, 0, fleetEnd); };
  fleetTrack.addEventListener('scroll', fleetNativeHUD, { passive: true });
  // keyboard: the card that has the focus slides into view
  fleetTrack.addEventListener('focusin', e => {
    const c = e.target.closest('.ship-card'); if (!c || fleetNative() || !e.target.matches(':focus-visible')) return;
    const l = c.offsetLeft - fxT, first = cards[0].offsetLeft;
    if (l < first - 4 || l + c.offsetWidth > innerWidth - first + 4) fxT = clamp(l < first ? c.offsetLeft - first : c.offsetLeft + c.offsetWidth + first - innerWidth, 0, fleetEnd);
  });
  // coming from before it: the first craft; coming back: where you left it, and the wheel upwards leaves at once; a link can ask for a card
  fleetSec.addEventListener('scene:enter', e => {
    if (e.detail.from < cur) { fx = fxT = 0; fleetTrack.scrollLeft = 0; }
    fleetSize(); fleetBack = e.detail.from > cur && fleetAsk == null; slidAt = 0;
    if (fleetAsk == null) return;
    const x = cardAt(cards[fleetAsk]); fleetAsk = null;
    if (fleetNative()) { fleetTrack.scrollLeft = x; fleetNativeHUD(); } else { fx = fxT = clamp(x, 0, fleetEnd); drawFleet(); }
  });
  addEventListener('resize', () => { if (cur >= 0 && scenes[cur] === fleetSec) fleetSize(); });
  // the whole card opens its spec sheet; a drag that ends on a card does not
  fleetTrack.addEventListener('click', e => { if (dragMoved) { e.preventDefault(); e.stopPropagation(); return; } const c = e.target.closest('.ship-card[data-ship]'); if (c && !e.target.closest('a, button')) { spec.set(+c.dataset.ship); go('spec'); } }, true);

  // body.coarse follows the pointer the visitor uses (a tablet with a trackpad can change it on the way)
  const COARSE = matchMedia('(pointer: coarse)');
  const setCoarse = () => { document.body.classList.toggle('coarse', COARSE.matches); if (cur >= 0) { hud(); if (scenes[cur] === fleetSec) fleetSize(); } };
  COARSE.addEventListener?.('change', setCoarse); setCoarse();

  /* ---------------- wheel ----------------
     Every scene is "pull to advance": the wheel fills a meter, and only a full meter changes scene, one scene at a time.
     Mouse: three notches, however slowly they come. Trackpad: a clear push; the inertia that follows is spent, so it
     never carries the visitor over a second scene. */
  const NOTCHES = 3, PUSH = 360;       // notches of a mouse wheel, or px of a trackpad, needed to change scene
  let wheelAt = -1e9, wheelMag = 0, same = 0, notch = false, stepAt = -1e9;
  // seen before anything else on the page, so that wheel events used by the anatomy scene count as well. A new gesture is a
  // clear push against the dying inertia of the last one, or a pause: longer if the wheel only carries on slowing down
  addEventListener('wheel', e => {
    const size = Math.abs(Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode === 1 ? 18 : 1), gap = e.timeStamp - wheelAt, now = performance.now();
    if (!size) return;
    same = Math.abs(size - wheelMag) < 1 ? same + 1 : 0;
    notch = size >= 50 && (gap > 40 || same > 0);                // a mouse wheel: big steps, all alike. A trackpad sends many small ones that shrink
    const fresh = gap > (size < wheelMag ? 450 : 300) || size > wheelMag * 1.8 + 12;
    wheelAt = e.timeStamp; wheelMag = size;
    if (!busy && now >= lockUntil && (fresh || notch && same > 1 && now >= steadyAt)) spent = false;
  }, { capture: true, passive: true });
  addEventListener('wheel', e => {
    if (!started || e.ctrlKey || menuOpen() || cmdOpen()) return;
    const sc = scenes[cur], now = performance.now(), unit = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? innerHeight : 1;
    const side = Math.abs(e.deltaX) > Math.abs(e.deltaY), dy = (side ? e.deltaX : e.deltaY) * unit, d = Math.sign(dy);
    if (!dy) return;
    if (sc === fleetSec && !busy) {
      if (fleetNative()) {
        if (side) return;                                       // the track scrolls by itself
        const room = dy > 0 ? fleetTrack.scrollLeft < fleetTrack.scrollWidth - fleetTrack.clientWidth - 4 : fleetTrack.scrollLeft > 4;
        if (room) { e.preventDefault(); if (now - stepAt > 260) { stepAt = now; fleetStep(d); } use(500); return; }
      } else if (now < lockUntil) { e.preventDefault(); return; }
      else if ((dy > 0 ? fxT < fleetEnd - 1 : fxT > 1) && !(fleetBack && dy < 0)) {
        e.preventDefault(); fleetBack = false;
        if (notch) { if (now - stepAt > 90) { stepAt = now; slidAt = 0; fleetStep(d); } }        // one notch, one card
        else if (!spent) { fxT = clamp(fxT + dy * 1.1, 0, fleetEnd); slidAt = now; }
        if (fxT <= 0 || fxT >= fleetEnd) use(450);
        return;
      } else if (Math.abs(fx - fxT) > 40) { e.preventDefault(); return; }      // still sliding to the last card
    }
    if (side && sc !== fleetSec) return;                        // sideways is the browser's own gesture
    if (canScroll(e.target, dy)) { use(); return; }
    e.preventDefault();
    if (busy || spent || now < lockUntil) return;
    // launch scene: the wheel scrubs the opening cinematic (camera, captions, ignition) instead of leaving it
    if (sc.id === 'hero' && !flat()) {
      if (scrubP >= .84 || holdP >= .84) return;                // committed: the craft is on its way
      if (dy > 0 || scrubP > 0) { scrubP = clamp(scrubP + dy / 1500, 0, .84); lastPull = now; return; }
    }
    const to = cur + d;
    if (to < 0 || to >= N) return;
    lastPull = now; pullKeep = 900;
    if (pull * d < 0) pull = 0;                                 // the other way: a new pull
    pull = clamp(pull + (notch ? d * (1 / NOTCHES + .001) : clamp(dy, -100, 100) / PUSH), -1, 1);
    if (Math.abs(pull) >= 1) { pull = 0; go(to); }
  }, { passive: false });

  // the anatomy scene says what the mouse or finger does at the moment
  addEventListener('feisar:hint', e => { if (cur >= 0 && scenes[cur].id === 'anatomy') setHint(...e.detail); });

  /* ---------------- touch ----------------
     A vertical swipe changes scene only if the scene was already at that edge when the finger went down, so the end of a
     long scene is always seen at rest. The first 10 px decide the direction; a hold, an orbit or a second finger ends the swipe. */
  const SWIPE = 80;
  let swipe = null;
  const tip = document.createElement('div');                    // the pull meter on touch screens
  tip.className = 'pull-tip mono'; tip.setAttribute('aria-hidden', 'true'); tip.innerHTML = '<b></b><i></i>'; document.body.append(tip);
  const drawTip = () => {
    const p = swipe?.axis === 'y' ? swipe.p : 0, to = cur + Math.sign(p), on = Math.abs(p) > .08 && to >= 0 && to < N;
    tip.classList.toggle('on', on); if (!on) return;
    tip.classList.toggle('up', p < 0); tip.classList.toggle('full', Math.abs(p) >= 1);
    const txt = `${pad2(to + 1)} / ${scenes[to].dataset.title}`; if (tip.firstChild.textContent !== txt) tip.firstChild.textContent = txt;
    tip.style.setProperty('--p', Math.min(1, Math.abs(p)).toFixed(3));
  };
  addEventListener('touchstart', e => { if (e.touches.length > 1) { swipe = null; drawTip(); } }, { passive: true, capture: true });
  addEventListener('touchstart', e => {
    swipe = null;
    if (!started || busy || e.touches.length > 1 || menuOpen() || cmdOpen() || document.activeElement?.matches('input, select, textarea') || !e.target.closest('.scene')) return;
    const t = e.touches[0];
    swipe = { x: t.clientX, y: t.clientY, axis: null, p: 0, down: !canScroll(e.target, 1), up: !canScroll(e.target, -1) };
  }, { passive: true });
  addEventListener('touchmove', e => {
    if (!swipe) return;
    const t = e.touches[0], dx = swipe.x - t.clientX, dy = swipe.y - t.clientY;
    if (!swipe.axis) { if (Math.hypot(dx, dy) < 10) return; swipe.axis = Math.abs(dy) > Math.abs(dx) * 1.2 ? 'y' : 'x'; }
    if (swipe.axis === 'y') { swipe.p = (dy > 0 ? swipe.down : swipe.up) ? dy / SWIPE : 0; pull = clamp(swipe.p, -1, 1); lastPull = performance.now(); pullKeep = 180; drawTip(); }
  }, { passive: true });
  const endSwipe = e => {
    const s = swipe; swipe = null; drawTip();
    if (!s || e.type !== 'touchend' || s.axis !== 'y' || Math.abs(s.p) < 1 || busy) return;
    pull = 0; if (!(s.p > 0 && lift())) go(cur + Math.sign(s.p));
  };
  addEventListener('touchend', endSwipe, { passive: true }); addEventListener('touchcancel', endSwipe, { passive: true });

  /* ---------------- hold and drag ----------------
     Hold (pointer or space): launch. Drag: slide the fleet. The anatomy has controls of its own.
     A finger has to rest for a moment first, so that a swipe is never taken for a hold. */
  let holding = false, dragX = null, dragMoved = false, holdTimer = 0, fling = 0, flingAt = 0, downAt = [0, 0];
  let hx = innerWidth / 2, hy = innerHeight / 2, rpx = hx, rpy = hy;
  const interactive = 'a, button, input, select, textarea, label, .rail, .dock, .cmd, .nav';
  let padAt = 0; const padBox = () => { const q = $('#launchpad').getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2, r: q.width / 2 + 8 }; };
  const startHold = () => { holding = true; swipe = null; drawTip(); document.body.classList.add('holding'); };
  addEventListener('pointerdown', e => {
    dragMoved = false;
    if (!started || busy || e.button > 0 || !e.isPrimary || e.target.closest(interactive)) return;
    const sc = scenes[cur], touch = e.pointerType === 'touch';
    if (sc === fleetSec) { if (!fleetNative()) { dragX = e.clientX; fling = 0; flingAt = e.timeStamp; } return; }
    if (sc.id !== 'hero') return;
    dragX = e.clientX; downAt = [e.clientX, e.clientY];
    rpx = hx = e.clientX; rpy = hy = e.clientY;                 // the ring starts under the finger
    padAt = Math.hypot(e.clientX - padBox().x, e.clientY - padBox().y) < padBox().r ? performance.now() : 0;
    if (touch) holdTimer = setTimeout(startHold, 170); else startHold();
  });
  addEventListener('pointermove', e => {
    if (!e.isPrimary) return;
    hx = e.clientX; hy = e.clientY;
    if (dragX == null) return;
    const dx = e.clientX - dragX, sc = scenes[cur];
    if (!holding && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 10) clearTimeout(holdTimer);
    if (sc === fleetSec) {
      if (Math.abs(dx) > 6) dragMoved = true;
      if (dragMoved) { fxT = clamp(fxT - dx, 0, fleetEnd); fleetBack = false; slidAt = performance.now(); dragX = e.clientX; fling = lerp(fling, dx / Math.max(1, e.timeStamp - flingAt), .4); flingAt = e.timeStamp; }
    }
  });
  function release() {
    if (dragMoved && cur >= 0 && scenes[cur] === fleetSec && performance.now() - flingAt < 80) fxT = clamp(fxT - fling * 320, 0, fleetEnd);      // the cards run on a little when they are let go
    clearTimeout(holdTimer);
    holding = false; dragX = null; document.body.classList.remove('holding'); setTimeout(() => { dragMoved = false; }); }
  addEventListener('pointerup', e => { const tap = padAt && performance.now() - padAt < 320 && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 12; padAt = 0; release(); if (tap && !busy) lift(); });      // a short tap on the pad launches too
  addEventListener('pointercancel', () => { padAt = 0; release(); }); addEventListener('blur', release);
  addEventListener('contextmenu', e => { if (holding || (document.body.classList.contains('coarse') && e.target.closest('.scene[data-zone]'))) e.preventDefault(); });

  addEventListener('keydown', e => {
    if (e.key === 'Escape') { setMenu(false); closeCmd(); return; }
    if (!started) return;
    const typing = e.target.closest('input, select, textarea');
    if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); openCmd(); return; }
    if (cmdOpen() || menuOpen() || typing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === '/') { e.preventDefault(); openCmd(); return; }
    const sc = scenes[cur], D = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key], S = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (e.key === ' ' && sc.id === 'hero' && !e.target.closest('a, button, [role="button"]')) {
      e.preventDefault(); if (holding || e.repeat) return;
      const r = launchpad.getBoundingClientRect();
      rpx = hx = r.left + r.width / 2; rpy = hy = r.top + r.height / 2;
      startHold(); return;
    }
    if (D) {
      e.preventDefault();
      if (canScroll(sc, D)) sc.scrollBy({ top: D * (e.key.startsWith('Page') ? sc.clientHeight * .85 : 120), behavior: REDUCED || e.repeat ? 'auto' : 'smooth' });
      else if (!e.repeat && !(D > 0 && lift())) go(cur + D);    // a key held down does not run through the site
    } else if (S && sc === fleetSec) { fleetBack = false; slidAt = 0; fleetStep(S); }
    else if (S && sc.id === 'spec') spec.step(S);
    else if (S && sc.step) sc.step(S);
    else if (e.repeat) return;
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(N - 1);
    else if (/^[1-9]$/.test(e.key) && sc.id !== 'anatomy') go(+e.key - 1);      // there the numbers choose a part
  });
  addEventListener('keyup', e => { if (e.key === ' ') release(); });

  /* ---------------- command palette ---------------- */
  const cmd = $('#cmd'), cmdInput = $('#cmdInput'), cmdList = $('#cmdList');
  // what people may call a scene
  const ALSO = { hero: 'start home 3d hold', federation: 'cities map europe hq headquarters', fleet: 'ships craft all', spec: 'stats data technical dimensions', anatomy: 'inside parts engine cutaway 3d', pilots: 'people drivers', research: 'money budget investors shares', acquire: 'buy acquire price reserve', credits: 'about legal fan disclaimer license' };
  const PARTS = { sensors: 'Nose sensors', trim: 'Trim coils', armacall: 'Flight computer', cell: 'Pilot cell', canopy: 'Canopy', outriggers: 'Cannons', emitters: 'Lift coils', bank: 'Capacitors', core: 'Balance wheel', shield: 'Shield', intake: 'Intakes', thrust: 'Engine', pods: 'Wing pods', thermal: 'Cooling', harness: 'Cables and pipes', keel: 'Hull' };
  const ENTRIES = [
    ...scenes.map((sc, i) => ({ group: 'Scenes', label: sc.dataset.title, tag: pad2(i + 1), find: `${sc.id} ${ALSO[sc.id]}`, run: () => go(i) })),
    ...SHIPS.map((s, i) => ({ group: 'Craft', label: s.name, tag: `${s.code} · ${s.year}`, find: `${s.cls} ${s.game} ${s.pilots.join(' ')} spec sheet`, run: () => { spec.set(i); go('spec'); } })),
    ...Object.entries(PARTS).map(([id, name], i) => ({ group: 'Inside the FX350', label: name, tag: pad2(i + 1), find: `${id} anatomy part system`, run: () => { go('anatomy'); showPart(id); } })),
    ...HQS.map((s, i) => ({ group: 'Cities', label: s.city, tag: s.makes, find: `${s.land} federation headquarters`, run: () => { go(idOf('federation')); $('#federation').show(i); } })),
  ];
  let cmdSel = 0, cmdItems = ENTRIES, cmdBack = null;
  cmdList.setAttribute('role', 'listbox'); cmdInput.setAttribute('role', 'combobox'); cmdInput.setAttribute('aria-controls', 'cmdList'); cmdInput.setAttribute('aria-expanded', 'true');
  const selCmd = (i, scroll = true) => {
    cmdSel = clamp(i, 0, Math.max(0, cmdItems.length - 1));
    $$('[data-i]', cmdList).forEach(li => { const on = +li.dataset.i === cmdSel; li.classList.toggle('on', on); li.setAttribute('aria-selected', on); if (on) { cmdInput.setAttribute('aria-activedescendant', li.id); if (scroll) (cmdSel ? li : cmdList.firstElementChild).scrollIntoView({ block: 'nearest' }); } });
  };
  const renderCmd = () => {
    const words = cmdInput.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    cmdItems = ENTRIES.filter(x => { const hay = `${x.label} ${x.tag} ${x.find}`.toLowerCase(); return words.every(w => hay.includes(w)); });
    cmdList.innerHTML = cmdItems.map((x, i) => (x.group !== cmdItems[i - 1]?.group ? `<li class="cmd__group mono" role="presentation">${x.group}</li>` : '') +
      `<li id="cmd-${i}" role="option" data-i="${i}"><b>${x.label}</b><span class="mono">${x.tag}</span></li>`).join('') || '<li class="none mono">No match in the federal index</li>';
    cmdList.scrollTop = 0;
    selCmd(0);
  };
  function cmdOpen() { return cmd.classList.contains('open'); }
  function openCmd() { if (!started || cmdOpen()) return; setMenu(false); release(); cmdBack = document.activeElement; cmd.classList.add('open'); behind(true); nav.inert = true; cmdInput.value = ''; renderCmd(); cmdInput.focus(); setTimeout(() => { if (cmdOpen()) cmdInput.focus(); }, 60); }
  function closeCmd() { if (!cmdOpen()) return; cmd.classList.remove('open'); behind(false); nav.inert = false; cmdInput.blur(); cmdBack?.focus?.({ preventScroll: true }); cmdBack = null; }
  const runCmd = i => { const x = cmdItems[i]; if (!x) return; closeCmd(); x.run(); };
  $('#cmdBtn').addEventListener('click', openCmd);
  cmd.addEventListener('click', e => { const li = e.target.closest('[data-i]'); if (li) runCmd(+li.dataset.i); else if (e.target === cmd || e.target.closest('.cmd__head')) closeCmd(); });
  cmdList.addEventListener('pointermove', e => { const li = e.target.closest('[data-i]'); if (li && +li.dataset.i !== cmdSel) selCmd(+li.dataset.i, false); });
  cmdInput.addEventListener('input', renderCmd);
  cmdInput.addEventListener('keydown', e => {
    const d = { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8 }[e.key];
    if (d) { selCmd(cmdSel + d); e.preventDefault(); } else if (e.key === 'Enter') runCmd(cmdSel); else if (e.key === 'Tab') e.preventDefault();
  });

  /* ---------------- frame ---------------- */
  // pointer parallax for scene layers marked [data-depth]
  const depthEls = $$('[data-depth]').map(el => ({ el, sc: el.closest('.scene'), d: parseFloat(el.dataset.depth) }));
  let pmx = 0, pmy = 0, moved = true;
  addEventListener('pointermove', e => {
    pmx = e.clientX / innerWidth - .5; pmy = e.clientY / innerHeight - .5; moved = true;
    lx = e.clientX; ly = e.clientY; lens.hidden = e.pointerType === 'touch';
  });
  // the grid that lights up around the pointer: one small element that moves, instead of a mask over the whole scene
  const lens = document.createElement('i');
  let lx = -999, ly = -999;
  lens.className = 'lens'; lens.hidden = true; lens.setAttribute('aria-hidden', 'true');
  addEventListener('feisar:scene', () => { moved = true; const sc = scenes[cur]; if (sc.dataset.zone) lens.remove(); else sc.prepend(lens); });

  /* moving type: the footer line */
  const marquees = $$('[data-marquee]').map(el => { el.innerHTML += el.innerHTML + el.innerHTML; return { el, sc: el.closest('.scene'), dir: parseFloat(el.dataset.marquee), x: 0, w: 0 }; }).filter(m => m.sc);
  const measure = () => marquees.forEach(m => { m.w = m.el.scrollWidth / 3; });
  marquees.forEach(m => m.sc.addEventListener('scene:enter', measure)); addEventListener('resize', measure);
  document.fonts?.ready.then(measure);

  const hintMeter = $('#hintMeter');
  const holdRing = $('#holdRing'), holdTxt = $('#holdTxt'), launchpad = $('#launchpad');
  let prevT = performance.now(), meterWas = -1, ringWas = false;

  const tick = now => {
    requestAnimationFrame(tick);
    const dt = clamp((now - prevT) / 1000, 0, .25); prevT = now;       // real time, so nothing slows down with the frame rate
    drawCursor(dt);
    if (cur < 0) return;
    const sc = scenes[cur];
    zoneT += dt;

    marquees.forEach(m => {
      if (m.sc !== sc || !m.w || REDUCED) return;
      m.x = ((m.x - 45 * m.dir * dt) % m.w - m.w) % m.w;
      m.el.style.transform = `translate3d(${m.x}px,0,0)`;
    });

    // interactive 3D scenes
    let ringOn = false, ringP = 0, ringLabel = '';
    if (pull && now - lastPull > pullKeep) { pull *= Math.pow(pullKeep > 500 ? .12 : .004, dt); if (Math.abs(pull) < .01) pull = 0; }   // waits for the next notch, then runs down
    let meter = Math.abs(pull);
    if (sc.id === 'hero') {
      const LAST = .125;                                           // the last act, out through the gate of stars, takes its time
      if (auto && scrubP < .84) scrubP = Math.min(.84, scrubP + dt * .27);
      if (holding && holdP < .84) holdP += dt * .26;
      else if (holdP < .84) holdP = Math.max(0, holdP - dt * .5);
      else holdP += dt * LAST;                                     // committed: the craft launches
      if (scrubP >= .84) scrubP = Math.min(1, scrubP + dt * LAST);
      const hp = Math.min(1, Math.max(holdP, scrubP));
      if (hp >= 1 && !busy) go(cur + 1, false, false, true);       // launch → the next scene, no skipping
      STAGE.p = hp; STAGE.boost = holding ? 1 : 0;
      STAGE.idle = hp < .005 && !holding && zoneT > 1 && now - lastPull > 900;   // at rest
      ringOn = holding || (holdP > .01 && holdP < .84); ringP = Math.min(1, holdP / .84); ringLabel = holdP >= .84 ? 'Launch' : holdP < .12 ? 'Hold' : '';
      launchpad.style.opacity = 1 - Math.min(1, hp * 8);
      // in flight the interface leaves; a launch that is left half way brings it back
      document.body.classList.toggle('flying', hp > .1 && (holding || auto || hp >= .84 || now - lastPull < 1500));
      launchpad.style.pointerEvents = hp > .1 ? 'none' : '';
      meter = Math.max(meter, Math.min(1, hp / .84));
    }
    if (meter !== meterWas) {
      meterWas = meter;
      hintMeter.style.transform = `scaleX(${meter.toFixed(3)})`;
      document.body.classList.toggle('pulling', meter > .02);
    }
    if (ringOn !== ringWas) holdRing.classList.toggle('on', ringWas = ringOn);
    if (ringOn) {
      const k = 1 - Math.pow(.00000003, dt); rpx = lerp(rpx, hx, k); rpy = lerp(rpy, hy, k);
      holdRing.style.transform = `translate(${rpx}px, ${rpy}px)`;
      holdRing.style.setProperty('--p', ringP.toFixed(3));
      if (holdTxt.textContent !== ringLabel) { holdTxt.textContent = ringLabel; holdRing.classList.toggle('quiet', !ringLabel); }      // the arc alone tells the rest
    }

    // fleet carousel
    if (slidAt && dragX == null && now - slidAt > 170) fleetSnap();
    if (sc === fleetSec && !fleetNative() && (Math.abs(fx - fxT) > .05 || skewed)) {
      const was = fx;
      fx = lerp(fx, fxT, 1 - Math.pow(.004, dt)); if (Math.abs(fx - fxT) < .3) fx = fxT;
      fxV = dt ? lerp(fxV, (fx - was) / dt, .2) : 0;
      drawFleet();
      const sk = REDUCED ? 0 : clamp(fxV * -.0035, -6, 6); skewed = Math.abs(sk) > .05;
      fleetTrack.style.setProperty('--sk', skewed ? `${sk.toFixed(2)}deg` : '0deg');      // the card slants, its inside keeps the tilt of the pointer: the two never compete
    }

    if (moved && !sc.dataset.zone) { lens.style.translate = `${lx - 260}px ${ly - 260}px`; lens.style.backgroundPosition = `${-(lx - 260) % 48 - 1}px ${-(ly - 260) % 48 - 1}px`; }
    if (moved && !REDUCED) { moved = false; depthEls.forEach(x => { if (x.sc === sc) x.el.style.transform = `translate3d(${pmx * x.d * 60}px, ${pmy * x.d * 40}px, 0)`; }); }
  };
  requestAnimationFrame(tick);

  /* ---------------------------------------------------------
     CURSOR LIGHT TRAIL
     --------------------------------------------------------- */
  if (FINE && !REDUCED) {
    const tc = $('#trail'), tx = tc.getContext('2d');
    const pts = [];
    let running = false;
    const size = () => { const d = Math.min(devicePixelRatio || 1, 2); tc.width = innerWidth * d; tc.height = innerHeight * d; tx.setTransform(d, 0, 0, d, 0, 0); };
    size(); addEventListener('resize', size);
    const draw = () => {
      const now = performance.now();
      while (pts.length && now - pts[0].t > 420) pts.shift();
      tx.clearRect(0, 0, innerWidth, innerHeight);
      running = pts.length > 0;
      if (!running) return;                                     // nothing left to draw: stop until the pointer moves again
      requestAnimationFrame(draw);
      tx.lineCap = 'round';
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], k = 1 - (now - b.t) / 420;
        tx.strokeStyle = `rgba(${Math.round(lerp(255, 0, k))}, ${Math.round(lerp(204, 90, k))}, ${Math.round(lerp(0, 220, k))}, ${k * .85})`;
        tx.lineWidth = 1 + k * 7;
        tx.beginPath(); tx.moveTo(a.x, a.y); tx.lineTo(b.x, b.y); tx.stroke();
      }
    };
    addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; pts.push({ x: e.clientX, y: e.clientY, t: performance.now() }); if (!running) { running = true; requestAnimationFrame(draw); } });
    document.documentElement.addEventListener('pointerleave', () => { pts.length = 0; });
  }

  /* ---------------------------------------------------------
     STILL PICTURES — shown while there is no 3D to show: no WebGL, three.js blocked, a lost graphics context
     --------------------------------------------------------- */
  { const im = new Image(); im.draggable = false; im.alt = ''; im.className = 'still'; im.decoding = 'async'; $('.hero__stage').prepend(im);
    const look = () => { if (flat() && !im.src) im.src = innerWidth > 900 ? 'assets/hero-still.webp' : innerHeight > innerWidth ? 'assets/hero-still-phone.webp' : 'assets/hero-still-low.webp'; };
    look(); new MutationObserver(look).observe(document.body, { attributes: true, attributeFilter: ['class'] }); }

  /* ---------------------------------------------------------
     FORM (simulation — nothing is transmitted)
     --------------------------------------------------------- */
  const form = $('#acqForm'), formOk = $('#formOk');
  const fields = [...form.children].filter(c => c !== formOk);
  formOk.setAttribute('role', 'status'); formOk.insertAdjacentHTML('beforeend', '<button type="button" class="form__again">New order</button>'); formOk.inert = true;
  // an empty form again, with the craft from the spec sheet still chosen
  const renew = () => { if (!formOk.classList.contains('on')) return; const craft = form.elements.craft.value; formOk.classList.remove('on'); $('#acquire').classList.remove('sent'); formOk.inert = true; fields.forEach(f => { f.inert = false; }); form.reset(); form.elements.craft.value = craft; };
  form.addEventListener('submit', e => {
    e.preventDefault();
    const ref = 'FSR-' + Math.random().toString(36).slice(2, 6).toUpperCase() + '-' + (Math.random() * 9000 + 1000 | 0);
    const f = form.elements, craft = SHIPS[f.craft.value].name;
    $('#formSaid').textContent = `${craft}, reserved for ${f.team.value.trim()}. ${f.pilot.value.trim()}, start training your neck: at full thrust every kilo weighs six.`;
    formOk.classList.add('on'); $('#acquire').classList.add('sent'); formOk.inert = false; fields.forEach(f => { f.inert = true; });
    setTimeout(() => scrambleTo($('#formRef'), ref), 300);
    formOk.tabIndex = -1; formOk.focus({ preventScroll: true });      // the button that had the focus is gone
  });
  $('.form__again').addEventListener('click', () => { renew(); form.elements.team.focus(); });
  $('#acquire').addEventListener('scene:leave', renew);

  window.FEISAR_READY = true;                                   // everything above ran: see the first script in index.html
})();
