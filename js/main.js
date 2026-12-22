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
  const initials = name => { const w = name.split(' ').filter(x => /^[A-Z]/.test(x)); return (w[0][0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase(); };
  // list prices in 2207 euros: shown in millions
  const euro = n => '<small class="cur">€</small>' + fmt(n / 1e6, 1) + '<small class="cur"> M</small>';
  const { SHIPS, HQS, PILOTS, BODY } = window.FEISAR;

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
  $('#unityRing').innerHTML = ring(110, 110, 66, 8);
  $('#unityCodes').innerHTML = HQS.map((h, i) =>
    `<text x="110" y="14" text-anchor="middle" transform="rotate(${i * 30} 110 110)">${h.city.toUpperCase()}</text>`).join('');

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
      '> SYRUS THRUST CHAMBERS ..... 98.2%',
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
      if (!modelReady && (now - heard > 12000 || now - t0 > 40000)) { modelReady = true; modelP = 1; document.body.classList.add('still'); }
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
  const GLYPHS = 'ABCDEFGHJKLMNPRSTUVXYZ0123456789#/<>+';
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
    chs.forEach(c => { c.classList.add('dec'); c.dataset.g = GLYPHS[(Math.random() * GLYPHS.length) | 0]; });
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
        if (tick && local > -per * 2) c.dataset.g = GLYPHS[(Math.random() * GLYPHS.length) | 0];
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
  // a picture that is too small to be enlarged is shown at about its own size, as a print from the archive
  const picture = (s, attr = '') => { const img = `<img src="${s.img}" alt="${s.name}" draggable="false" ${attr}>`; return s.small ? `<figure class="archive" style="--w:${s.small}px">${img}<figcaption class="mono">Archive · ${s.year}</figcaption></figure>` : img; };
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
          <div class="ship-card__art">
            ${s.champion ? '<span class="badge mono">★ 2164 champion</span>' : ''}
            ${s.price === null ? '<span class="badge mono">Prototype</span>' : ''}
            ${picture(s, 'decoding="async" fetchpriority="low"')}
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
    $('#fleetTotal').textContent = String(SHIPS.length).padStart(2, '0');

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
    const set = i => {
      if (i === cur) return;
      cur = i;
      const s = SHIPS[i];
      $$('.spec__tab', tabs).forEach(b => { const on = +b.dataset.s === i; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      showTab();
      [...imgBox.children].forEach(old => { old.classList.remove('enter'); old.classList.add('leave'); setTimeout(() => old.remove(), 600); });
      const shot = document.createElement('div'); shot.className = 'shot enter'; shot.innerHTML = picture(s); imgBox.append(shot);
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
      $('#specPilots').innerHTML = s.pilots.map(p => `<span class="chip"><i>${initials(p)}</i>${p}</span>`).join('');
      if (s.price) tweenPrice(s.price); else { tween++; $('#specPrice').textContent = 'On request'; shownPrice = 0; }
      $('#formCraft').value = i;
      dispatchEvent(new Event('feisar:craft'));                 // the sheet may have another height now: the scene is fitted again
    };
    tabs.addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) set(+b.dataset.s); });
    set(SHIPS.findIndex(s => s.id === 'fx350'));

    const viewer = $('#specViewer');
    if (FINE) {
      viewer.addEventListener('pointermove', e => {
        const r = viewer.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        imgBox.style.transform = `translate(${x * 18}px, ${y * 12}px)`;
      });
      viewer.addEventListener('pointerleave', () => { imgBox.style.transform = ''; });
    }
    return { set, step: d => set((cur + d + SHIPS.length) % SHIPS.length) };
  })();

  /* ---------------------------------------------------------
     PILOTS
     --------------------------------------------------------- */
  const CODE39 = { 0: 'nnnwwnwnn', 1: 'wnnwnnnnw', 2: 'nnwwnnnnw', 3: 'wnwwnnnnn', 4: 'nnnwwnnnw', 5: 'wnnwwnnnn', 6: 'nnwwwnnnn', 7: 'nnnwnnwnw', 8: 'wnnwnnwnn', 9: 'nnwwnnwnn', '*': 'nwnnwnwnn' };
  const barcode = no => {                                       // a real Code 39 of the pilot's own number
    let x = 0, bars = '';
    for (const c of `*${no}*`) { [...CODE39[c]].forEach((w, k) => { const n = w === 'w' ? 3 : 1; if (k % 2 === 0) bars += `M${x} 0h${n}v10h-${n}z`; x += n; }); x++; }
    return `<svg class="pilot__bar" viewBox="0 0 ${x - 1} 10" preserveAspectRatio="none" aria-hidden="true"><path d="${bars}"/></svg>`;
  };
  const helmet = ([shell, stripe, edge]) => `<svg class="pilot__helmet" viewBox="0 0 64 60" aria-hidden="true">
    <path fill="${shell}" d="M5 34C5 15 17 4 34 4s26 12 26 27c0 7-2 11-8 12H40l-5 11H18C9 54 5 45 5 34Z"/>
    <path fill="${stripe}" d="M9 21C13 10 22 4 34 4c4 0 8 .7 11 2-14 1-25 7-31 20-3 7-3 15-1 24-5-4-8-10-8-16 0-5 1-9 4-13Z"/>
    <path fill="${edge}" d="M13 47h25l-3 7H18c-2 0-4-3-5-7Z"/>
    <path fill="#111a2e" d="M37 18h19c3 4 4 9 4 13 0 5-2 8-6 8H38c-6 0-9-4-9-10s3-11 8-11Z"/>
    <path fill="#fff" opacity=".32" d="M39 21h10l-6 14h-5c-4 0-6-3-6-7s3-7 7-7Z"/></svg>`;
  $('#pilotsGrid').innerHTML = PILOTS.map((p, i) => {
    const no = String(i + 1).padStart(3, '0'), craft = SHIPS.find(s => s.id === p.ship);
    return `
    <article class="pilot reveal${p.gold ? ' gold' : ''}" style="--d:${i % 3}">
      <div class="pilot__top">${helmet(p.helmet)}
        <div class="pilot__league mono">${p.league}<span>${p.years}</span></div>
      </div>
      <img class="pilot__craft" src="${craft.img}" alt="${craft.name}" decoding="async" fetchpriority="low" draggable="false"${craft.small ? ` style="max-width:${craft.small * .6}px"` : ''}>
      <h4>${p.name}</h4>
      <p>${p.note}</p>
      <div class="pilot__result">${p.result}</div>
      <div class="pilot__code">${barcode(no)}<span class="mono">FSR-PIL-${no}</span></div>
    </article>`; }).join('');

  /* ---------------------------------------------------------
     CHART
     --------------------------------------------------------- */
  (() => {
    const data = [9.4, 10.1, 10.8, 11.6, 12.9, 13.8, 15.1, 16.4, 17.2, 18.7, 21.3];
    $('#chartBars').innerHTML = data.map((v, i) =>
      `<div class="chart__bar" style="--i:${i};--h:${v / 24 * 100}%"><i></i><em>€${v}bn</em><span>${String((2197 + i) % 100).padStart(2, '0')}</span></div>`).join('');
  })();

  /* ---------------------------------------------------------
     EUROPE DOT MAP — twelve headquarters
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
    const step = 10;
    for (let y = step / 2; y < VH; y += step)
      for (let x = step / 2; x < VW; x += step) {
        const lon = LON0 + x / VW * (LON1 - LON0), lat = LAT0 - y / VH * (LAT0 - LAT1);
        if (polys.some(p => inside(lon, lat, p))) dots += `<circle class="map-dot" cx="${x}" cy="${y}" r="1.7"/>`;
      }
    $('#mapDots').innerHTML = dots;
    const op = px(HQS[0].lon, HQS[0].lat);
    $('#mapLinks').innerHTML = HQS.slice(1).map((s, i) => {
      const [x, y] = px(s.lon, s.lat);
      const mx = (op[0] + x) / 2 + (y - op[1]) * .2, my = (op[1] + y) / 2 - (x - op[0]) * .2 - 16;
      return `<path class="map-link" data-site="${i + 1}" d="M${op[0]} ${op[1]} Q${mx} ${my} ${x} ${y}"/>`;
    }).join('');
    const leftLabels = ['LS', 'BC', 'TL', 'PA', 'AM'];
    $('#mapNodes').innerHTML = HQS.map((s, i) => {
      const [x, y] = px(s.lon, s.lat);
      const left = leftLabels.includes(s.code);
      return `<g class="map-node${s.op ? ' map-op' : ''}" data-site="${i}" transform="translate(${x} ${y})">
        <circle class="pulse" r="6" style="animation-delay:${i * .22}s"/>
        ${s.op ? '<rect x="-12" y="-12" width="24" height="24"/>' : ''}
        <circle class="core" r="${s.op ? 6 : 4.5}"/>
        <text x="${left ? -12 : 12}" y="4" text-anchor="${left ? 'end' : 'start'}">${s.city.toUpperCase()}</text>
      </g>`;
    }).join('');
    $('#sitesList').innerHTML = HQS.map((s, i) => `<li data-site="${i}" class="${s.op ? 'op' : ''}" role="button" tabindex="0"><span class="mono">${String(i + 1).padStart(2, '0')}</span><b>${s.city}</b></li>`).join('');
    // the bar under the map: only the name of the city is decoded, its role can be read at once
    const info = $('#mapInfo'), rows = $$('#sitesList li'), nodes = $$('.map-node'), links = $$('.map-link');
    info.innerHTML = '<b class="map__city"></b> <span class="map__role"></span>';
    const [city, role] = info.children;
    let at = -1, timer = 0, user = false;
    const select = i => {
      if (i === at) return;
      at = i;
      [...rows, ...nodes, ...links].forEach(el => el.classList.toggle('on', +el.dataset.site === i));
      rows.forEach((el, k) => el.setAttribute('aria-pressed', k === i));
      scrambleTo(city, `${String(i + 1).padStart(2, '0')} · ${HQS[i].city.toUpperCase()}`);
      role.textContent = HQS[i].role;
    };
    const pick = e => { const el = e.target.closest('[data-site]'); if (el) { user = true; select(+el.dataset.site); } };
    ['mouseover', 'click', 'focusin'].forEach(ev => { $('#sitesList').addEventListener(ev, pick); $('#mapNodes').addEventListener(ev, pick); });
    $('#sitesList').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(e); } });
    // it visits a city every five seconds until the visitor picks one
    const sec = $('#network');
    sec.addEventListener('scene:enter', () => { user = false; at = -1; select(0); clearInterval(timer); timer = setInterval(() => { if (!user && !document.hidden) select((at + 1) % HQS.length); }, 5000); });
    sec.addEventListener('scene:leave', () => clearInterval(timer));
    select(0);
  })();

  /* ---------------------------------------------------------
     STOCK CHART
     --------------------------------------------------------- */
  const stock = (() => {
    const cv = $('#stockCanvas'), ctx = cv.getContext('2d'), tabs = $('.stock__tabs');
    const priceEl = $('#stockPrice'), deltaEl = $('#stockDelta');
    const LAST = 2418.6, PAD = { t: 26, b: 26, r: 62 };          // room on the right for the end dot and the prices, below for the dates
    const NOW = new Date(); NOW.setFullYear(2207);
    const DAY = 864e5, ago = d => new Date(NOW - d * DAY), date = (t, o) => t.toLocaleDateString('en-GB', o), clock = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.round(m) % 60).padStart(2, '0')}`;
    const OPEN = 540, HOURS = 510, Y0 = 2036, YEARS = 2207 + (NOW - new Date(2207, 0, 1)) / DAY / 365 - Y0;       // trading from 09:00 to 17:30; the share is as old as the agency
    // the time line of each range: where its labels stand (0 to 1), and the name of any moment on it
    const AXIS = {
      '1D': { name: 'one day', ticks: [540, 660, 780, 900, 1020].map(m => [(m - OPEN) / HOURS, clock(m)]), at: k => clock(OPEN + k * HOURS) },
      '1M': { name: 'one month', ticks: [28, 21, 14, 7, 0].map(d => [1 - d / 30, date(ago(d), { day: 'numeric', month: 'short' })]), at: k => date(ago(30 * (1 - k)), { day: 'numeric', month: 'short', year: 'numeric' }) },
      '1Y': { name: 'one year', ticks: [10, 8, 6, 4, 2, 0].map(m => { const t = new Date(2207, NOW.getMonth() - m, 1); return [1 - (NOW - t) / DAY / 365, date(t, { month: 'short' })]; }), at: k => date(ago(365 * (1 - k)), { day: 'numeric', month: 'short', year: 'numeric' }) },
      MAX: { name: 'since 2036', ticks: [2040, 2080, 2120, 2160, 2200].map(y => [(y - Y0) / YEARS, String(y)]), at: k => String(Math.floor(Y0 + k * YEARS)) },
    };
    const change = v => { const d = (v - open) / open * 100; return Math.abs(d) >= 1000 ? `×${fmt(v / open, 1)}` : `${Math.abs(d).toFixed(2)}%`; };      // since 2036 it has grown 25 times over: a percentage says nothing
    const RANGES = { '1D': { n: 120, open: 2375.37, vol: 7 }, '1M': { n: 120, open: 2201.4, vol: 30 }, '1Y': { n: 120, open: 1874.2, vol: 74 }, MAX: { n: 160, open: 96, vol: 90, bend: 2.4 } };
    let W = 0, H = 0, data = [], open = 0, live = LAST, liveAt = 0, ticks = 0, range = '1D', from = 0, mouse = null;
    // a random walk, tilted as a whole so that it starts at the opening price and ends at today's
    const walk = ({ n, open: o, vol, bend = 1 }) => {
      let v = 0; const w = Array.from({ length: n }, (_, i) => i ? v += (Math.random() - .5) * vol : 0);
      return w.map((x, i) => { const k = i / (n - 1); return o + (LAST - o) * Math.pow(k, bend) + (x - w[n - 1] * k) * (bend > 1 ? .15 + k * .85 : 1); });
    };
    cv.setAttribute('role', 'img');
    const series = Object.fromEntries(Object.entries(RANGES).map(([k, r]) => [k, walk(r)]));      // the past does not change when a tab is pressed again
    const setRange = k => { range = k; data = series[k]; data[data.length - 1] = live; open = data[0]; from = performance.now(); cv.setAttribute('aria-label', `Share price, ${AXIS[k].name}: from ${fmt(open, 2)} to ${fmt(live, 2)} euro, ${live >= open ? 'up' : 'down'} ${change(live).replace('×', 'times ')}`); };
    const press = b => $$('button', tabs).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
    setRange('1D'); press($('button', tabs));
    tabs.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { press(b); setRange(b.textContent.trim()); } });
    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    cv.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); mouse = (e.clientX - r.left) / r.width * W; });
    cv.addEventListener('pointerleave', () => { mouse = null; });
    const draw = now => {
      if (cv.clientWidth !== W || cv.clientHeight !== H) resize();       // same frame as the redraw
      if (!W || !H) return;
      if (now - liveAt > 900) {                                 // trading: the price moves a little around its close
        liveAt = now; live += (Math.random() - .5) * 1.8 + (LAST - live) * .2;
        if (range === '1D' && ++ticks % 8 === 0) { data.push(live); data.shift(); } else data[data.length - 1] = live;
      }
      const grown = REDUCED ? 1 : 1 - Math.pow(1 - clamp((now - from) / 900, 0, 1), 3);
      const mn = Math.min(...data), mx = Math.max(...data), n = Math.max(2, Math.ceil(data.length * grown));
      const X = i => i / (data.length - 1) * (W - PAD.r), Y = v => PAD.t + (1 - (v - mn) / (mx - mn || 1)) * (H - PAD.t - PAD.b);
      ctx.clearRect(0, 0, W, H);
      ctx.lineWidth = 1; ctx.font = `500 ${W > 1000 ? 12 : 11}px "JetBrains Mono", ui-monospace, monospace`; ctx.fillStyle = '#5a657d'; ctx.textBaseline = 'middle';
      // prices: round steps, four or five of them
      const raw = (mx - mn) / 4, ten = 10 ** Math.floor(Math.log10(raw)), stepV = [1, 2, 2.5, 5, 10].map(k => k * ten).find(v => v >= raw * .9);
      ctx.textAlign = 'left';
      for (let v = Math.ceil(mn / stepV) * stepV; v <= mx; v += stepV) {
        const y = Math.round(Y(v)) + .5;
        ctx.strokeStyle = 'rgba(10,21,48,.09)'; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W - PAD.r, y); ctx.stroke();
        ctx.fillText(fmt(v, stepV < 1 ? 1 : 0), W - PAD.r + 20, y);
      }
      // dates
      const ax = AXIS[range]; ctx.textAlign = 'center';
      ax.ticks.forEach(([k, txt], i) => {
        if (k < 0 || (W < 340 && i % 2)) return;
        const x = Math.round(k * (W - PAD.r)) + .5;
        ctx.strokeStyle = 'rgba(10,21,48,.2)'; ctx.beginPath(); ctx.moveTo(x, H - PAD.b + 4); ctx.lineTo(x, H - PAD.b + 9); ctx.stroke();
        ctx.fillText(txt, Math.max(x, ctx.measureText(txt).width / 2), H - 7);
      });
      const col = '#0047bb', base = H - PAD.b + 4, grad = ctx.createLinearGradient(0, 0, 0, base);
      grad.addColorStop(0, 'rgba(0,71,187,.18)'); grad.addColorStop(1, 'rgba(0,71,187,0)');
      const line = () => { for (let i = 0; i < n; i++) ctx.lineTo(X(i), Y(data[i])); };
      ctx.beginPath(); ctx.moveTo(0, base); line(); ctx.lineTo(X(n - 1), base); ctx.closePath(); ctx.fillStyle = grad; ctx.fill();
      ctx.beginPath(); line(); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke();
      const lx = X(n - 1), ly = Y(data[n - 1]);
      ctx.fillStyle = '#ffcc00'; ctx.beginPath(); ctx.arc(lx, ly, 5, 0, 7); ctx.fill(); ctx.stroke();
      ctx.globalAlpha = REDUCED ? .4 : .3 + .3 * Math.sin(now / 220);
      ctx.beginPath(); ctx.arc(lx, ly, 12, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
      let shown = data[data.length - 1];
      if (mouse != null) {
        const i = clamp(Math.round(mouse / (W - PAD.r) * (data.length - 1)), 0, data.length - 1);
        shown = data[i];
        ctx.strokeStyle = 'rgba(10,21,48,.35)'; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(X(i), 20); ctx.lineTo(X(i), base); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(X(i), Y(data[i]), 5, 0, 7); ctx.fill();
        // the moment under the pointer
        const when = ax.at(i / (data.length - 1)), w = ctx.measureText(when).width + 16, x = clamp(X(i) - w / 2, 0, W - w);
        ctx.fillStyle = '#0a1530'; ctx.fillRect(x, 0, w, 20); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(when, x + w / 2, 10.5);
      }
      const price = fmt(shown, 2);
      if (priceEl.textContent === price) return;
      priceEl.textContent = price;
      deltaEl.textContent = (shown >= open ? '▲ ' : '▼ ') + change(shown);
      deltaEl.className = shown >= open ? 'up' : 'down';
    };
    $('#investors').addEventListener('scene:enter', () => { from = performance.now(); });
    return { draw };
  })();

  /* ---------------------------------------------------------
     REVEALS / COUNTERS / SCRAMBLE
     --------------------------------------------------------- */
  const countUp = el => {
    const to = parseFloat(el.dataset.count), d = +(el.dataset.decimals || 0), pre = el.dataset.prefix || '', suf = el.dataset.suffix || '';
    const t0 = performance.now(), dur = REDUCED ? 1 : 2000, mine = el._run = (el._run || 0) + 1;
    const step = now => {
      if (mine !== el._run) return;                             // a new visit has started its own count
      const p = clamp((now - t0) / dur, 0, 1), e = 1 - Math.pow(1 - p, 4);
      el.innerHTML = (pre === '€' ? '<small class="cur">€</small>' : pre) + fmt(to * e, d) + suf;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  $$('.scramble').forEach(el => { splitChars(el); el.style.setProperty('--line', [...el.parentNode.querySelectorAll('.scramble')].indexOf(el)); });
  // every scene replays its entrance each time it becomes active
  // (reset with transitions switched off, so a revisit replays exactly like the first visit — no half states)
  const enterScene = sc => {
    const items = $$('.reveal, .chart, .tl__item', sc);
    sc.classList.add('resetting');
    items.forEach(el => el.classList.remove('in'));
    $$('.scramble', sc).forEach(el => el.classList.remove('in'));
    sc.dispatchEvent(new CustomEvent('scene:reset'));
    void sc.offsetWidth;
    sc.classList.remove('resetting');
    requestAnimationFrame(() => requestAnimationFrame(() => items.forEach(el => el.classList.add('in'))));
    requestAnimationFrame(() => requestAnimationFrame(() => $$('.scramble', sc).forEach((el, k) => { el.classList.add('in'); decode(el, { delay: 120 + k * 120 }); })));
    $$('[data-count]', sc).forEach(countUp);
  };

  /* ---------------------------------------------------------
     CURSOR / MAGNETIC / TILT
     --------------------------------------------------------- */
  let drawCursor = () => {};
  if (FINE) {
    const cursor = $('#cursor'), dot = $('#cursorDot'), body = document.body.classList;
    const hoverSel = 'a, button, [role="button"], [role="link"], [data-tilt], .ship-card, .sites li, .map-node, .dir, .pilot, input, select, .spec__viewer, .cmd li, [data-next]';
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
    $$('[data-tilt]').forEach(h => tilt(h, h.firstElementChild, 12));
    $$('.ship-card').forEach(h => tilt(h, h.firstElementChild, 9));
  }

  /* ---------------------------------------------------------
     SCENE CONTROLLER — one full-screen scene at a time, no page scroll.
     Wheel / swipe / arrow keys / rail / menu / command palette / the browser's back and forward
     jump between scenes with a warp transition; the 3D scenes take hold and drag input.
     --------------------------------------------------------- */
  const STAGE = window.FEISAR_STAGE = window.FEISAR_STAGE || { zone: null, p: 0, boost: 0, drag: 0, kick: 0, part: 0 };
  const scenes = $$('.scene'), N = scenes.length, main = $('main');
  const rail = $('#rail'), warp = $('#warp'), progress = $('#progress');
  const pad2 = n => String(n).padStart(2, '0');
  const idOf = id => scenes.findIndex(s => s.id === id);
  const flat = () => document.body.classList.contains('no-webgl');       // no 3D on this machine: still pictures
  // every hint ends with how to move on, so scrolling behaves the same everywhere
  const HINTS = {
    hero: ['↓', 'Scroll or hold to launch'],
    fleet: ['⇆', `Scroll through ${SHIPS.length} craft`],
    track: ['◉', 'Hold to boost · scroll to continue'],
    engineering: ['⟲', 'Drag to turn · hold to put it together · scroll to continue'],
    network: ['↓', 'Pick a city · scroll to continue'],
    acquire: ['↓', 'Scroll for credits'],
    credits: ['↑', 'Back to launch · scroll up for the last scene'],
    any: ['↓', 'Scroll to continue'],
  };
  const TOUCH_HINTS = {
    hero: ['↑', 'Swipe up, or hold to launch'],
    fleet: ['⇆', 'Swipe through the fleet'],
    track: ['◉', 'Hold to boost · swipe up to continue'],
    engineering: ['⟲', 'Drag to turn · hold to put it together'],
    network: ['◎', 'Tap a city · swipe up to continue'],
    acquire: ['↑', 'Swipe up for credits'],
    credits: ['↓', 'Swipe down to go back'],
    any: ['↑', 'Swipe up to continue'],
  };
  const icon = d => `<svg viewBox="0 0 14 14" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICONS = {
    '↓': '<path d="M7 2v10M3.5 8.5 7 12l3.5-3.5"/>', '↑': '<path d="M7 12V2M3.5 5.5 7 2l3.5 3.5"/>',
    '⇆': '<path d="M2 4.5h10M9.5 2 12 4.5 9.5 7M12 9.5H2M4.5 7 2 9.5 4.5 12"/>', '↕': '<path d="M7 1.5v11M4.5 4 7 1.5 9.5 4M4.5 10 7 12.5 9.5 10"/>',
    '◉': '<circle cx="7" cy="7" r="5.3"/><circle cx="7" cy="7" r="2" fill="currentColor"/>', '◎': '<circle cx="7" cy="7" r="5.3"/><circle cx="7" cy="7" r="2.4"/>',
    '⟲': '<path d="M2.6 5.2A5 5 0 1 1 2 7.6M2.2 2.2v3.2h3.2"/>',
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
  let pull = 0, lastPull = 0, pullKeep = 0, steadyAt = 0, scrubP = 0, holdP = 0, zoneT = 0;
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
  const advance = () => { const sc = scenes[cur]; if (busy) return; if (unseen()) sc.scrollBy({ top: sc.clientHeight * .7, behavior: REDUCED ? 'auto' : 'smooth' }); else go(cur === N - 1 ? 0 : cur + 1); };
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
    const still = flat() && sc.dataset.zone && sc.id !== 'anatomy' || REDUCED && sc.id === 'track';     // nothing to hold here
    setHint(...(still ? set.any : set[sc.id] || set.any));
    b.dataset.scene = sc.id;
    b.classList.toggle('scene-3d', !!sc.dataset.zone);
    b.classList.toggle('last-scene', cur === N - 1);
    nav.classList.toggle('on-yellow', sc.id === 'acquire');
    nav.classList.toggle('on-blue', sc.id === 'statement' || sc.id === 'credits');
    document.title = cur ? `${sc.dataset.title} | FEISAR` : HOME_TITLE;
    $('#hintGo').textContent = cur === N - 1 ? 'Go to the first scene. ' : 'Next scene. ';
    onScroll();
  };
  const HOME_TITLE = document.title;

  // target: index or id; instant: no transition; keep: leave the address bar alone (it is already right)
  const go = (target, instant = false, keep = false) => {
    const i = typeof target === 'string' ? idOf(target) : clamp(target, 0, N - 1);
    if (i < 0) return;
    if (!started) { queued = i; return; }                       // asked for during the boot: that is where the site opens
    setMenu(false); closeCmd();
    if (busy && !instant) { if (keep) queued = i; return; }     // the browser's back button waits its turn; nothing else does
    if (i === cur) return;
    const from = cur, prev = scenes[cur], next = scenes[i], down = i > cur, mine = ++trip;
    busy = true; use(950, 1250);
    if (!keep) history.pushState(null, '', '#' + next.id);
    if (!instant && !REDUCED) {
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
      Object.assign(STAGE, { zone: next.dataset.zone || null, idle: false, p: 0, drag: 0, boost: 0 });
      holdP = scrubP = pull = zoneT = 0; release();
      if (!instant && !REDUCED) STAGE.kick++;      // warp blur / flash on the new 3D scene as the bars open
      hud();
      enterScene(next);
      next.dispatchEvent(new CustomEvent('scene:enter', { detail: { from } }));
      dispatchEvent(new Event('feisar:scene'));
      if (!document.activeElement?.closest('.cmd')) next.focus({ preventScroll: true });     // the keyboard continues from here
    };
    const settle = () => { busy = false; drawNext(); setTimeout(drawNext, 1200); if (queued != null) { const q = queued; queued = null; go(q, false, true); } };
    if (instant || REDUCED) { swap(); settle(); return; }
    // swap while every bar covers the screen: timed from the bars' actual animation start (a timer started
    // here would drift whenever the browser is busy and reveal the swap in a strip)
    let swapped = false;
    const doSwap = () => { if (swapped || mine !== trip) return; swapped = true; swap(); setTimeout(() => { if (mine === trip) settle(); }, 420); };
    warp.querySelector('i').addEventListener('animationstart', () => setTimeout(doSwap, 455), { once: true });
    setTimeout(doSwap, 900);                      // fallback (e.g. animations throttled)
  };
  window.FEISAR_GO = go;

  // the address bar: every scene has its own link, and back / forward walk through the scenes visited
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const fromURL = () => { if (!started) return; const h = location.hash.slice(1), i = h ? idOf(h) : 0; if (i >= 0 && (busy || i !== cur)) go(i, false, true); };
  addEventListener('popstate', fromURL); addEventListener('hashchange', fromURL);

  // desktop: a content scene fits one screen, so the wheel never scrolls inside a scene first. The layout does the
  // fitting; this only takes up a last few per cent (CSS zoom, never below 92 %: text must stay readable)
  const fitScene = sc => {
    if (!sc || sc.dataset.zone || sc.id === 'fleet') return;
    const targets = [...sc.children].filter(c => c.matches('.wrap, .footer__marquee'));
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

  // decode the fleet / spec images in idle time after start-up, so entering those scenes never stalls
  addEventListener('feisar:start', () => (window.requestIdleCallback || (f => setTimeout(f, 800)))(() => {
    $$('#fleetTrack img').forEach(im => im.decode().catch(() => {}));
  }, { timeout: 4000 }));

  // the hero headline and copy replay their intro on every return to the launch scene
  let heroVisits = 0;
  $('#hero').addEventListener('scene:enter', () => {
    if (heroVisits++ === 0) return;
    $$('#hero .split .ch, #hero .reveal-line').forEach(el => { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; });
  });

  addEventListener('feisar:start', () => {
    started = true;
    const i = queued ?? idOf(location.hash.slice(1)), asked = queued != null; queued = null;
    if (asked) history.replaceState(null, '', '#' + scenes[i].id);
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
  const fleetSec = $('#fleet'), fleetTrack = $('#fleetTrack'), fleetProg = $('#fleetProg'), fleetIdx = $('#fleetIdx'), fleetBg = $('.fleet__bgtype');
  const cards = $$('.ship-card', fleetTrack);
  let fx = 0, fxT = 0, fxV = 0, skewed = false, fleetEnd = 0, slidAt = 0, fleetBack = false, fleetAsk = null;
  const fleetNative = () => document.body.classList.contains('coarse') || innerWidth <= 900;
  // where the row stands when a card is the first one in view, and which card that is now
  const cardAt = c => c.offsetLeft - cards[0].offsetLeft;
  const nearest = x => cards.reduce((best, c, i) => Math.abs(cardAt(c) - x) < Math.abs(cardAt(cards[best]) - x) ? i : best, 0);
  const fleetHUD = (x, end) => { const p = clamp(x / Math.max(1, end), 0, 1), n = pad2(p > .995 ? SHIPS.length : Math.min(SHIPS.length, 1 + nearest(x))); fleetProg.style.width = p * 100 + '%'; if (fleetIdx.textContent !== n) fleetIdx.textContent = n; };
  const fleetNativeHUD = () => { if (fleetNative()) fleetHUD(fleetTrack.scrollLeft, fleetTrack.scrollWidth - fleetTrack.clientWidth); };
  const fleetSize = () => {
    if (fleetNative()) { fleetTrack.style.transform = ''; if (fleetBg) fleetBg.style.transform = ''; fleetTrack.style.removeProperty('--sk'); fleetNativeHUD(); return; }
    fleetTrack.scrollLeft = 0;
    const pad = parseFloat(getComputedStyle(fleetTrack).paddingLeft) || 0, last = cards[cards.length - 1];
    fleetEnd = Math.max(0, last.offsetLeft + last.offsetWidth + pad - innerWidth);
    fxT = clamp(fxT, 0, fleetEnd); fx = clamp(fx, 0, fleetEnd); drawFleet();
  };
  const drawFleet = () => { fleetTrack.style.transform = `translate3d(${-fx}px,0,0)`; if (fleetBg) fleetBg.style.transform = `translate3d(${-fx * .3}px,0,0)`; fleetHUD(fx, fleetEnd); };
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
    pull = 0; go(cur + Math.sign(s.p));
  };
  addEventListener('touchend', endSwipe, { passive: true }); addEventListener('touchcancel', endSwipe, { passive: true });

  /* ---------------- hold and drag ----------------
     Hold (pointer or space): launch on the hero, boost on the track, reassemble in engineering. Drag: turn the craft, slide the fleet.
     A finger has to rest for a moment first, so that a swipe is never taken for a hold. */
  let holding = false, dragX = null, dragMoved = false, holdTimer = 0, fling = 0, flingAt = 0, heldAt = -1e9, downAt = [0, 0], turnedAt = -1e9;
  let hx = innerWidth / 2, hy = innerHeight / 2, rpx = hx, rpy = hy;
  const interactive = 'a, button, input, select, textarea, label, .sites, .map-node, .spec__tabs, .stock, .rail, .dock, .cmd, .nav, .eng-card';
  const startHold = () => { holding = true; swipe = null; drawTip(); document.body.classList.add('holding'); };
  addEventListener('pointerdown', e => {
    dragMoved = false;
    if (!started || busy || e.button > 0 || !e.isPrimary || e.target.closest(interactive)) return;
    const sc = scenes[cur], touch = e.pointerType === 'touch';
    if (sc === fleetSec) { if (!fleetNative()) { dragX = e.clientX; fling = 0; flingAt = e.timeStamp; } return; }
    if (!sc.dataset.zone || sc.id === 'anatomy') return;
    dragX = e.clientX; downAt = [e.clientX, e.clientY];
    rpx = hx = e.clientX; rpy = hy = e.clientY;                 // the ring starts under the finger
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
    } else if (sc.id === 'engineering' && swipe?.axis !== 'y') {
      if (Math.abs(e.clientX - downAt[0]) > 8) dragMoved = true;
      if (!dragMoved) return;
      STAGE.drag += dx * .006; dragX = e.clientX; turnedAt = performance.now();
      holding = false; document.body.classList.remove('holding');
    }
  });
  function release() {
    if (dragMoved && cur >= 0 && scenes[cur] === fleetSec && performance.now() - flingAt < 80) fxT = clamp(fxT - fling * 320, 0, fleetEnd);      // the cards run on a little when they are let go
    clearTimeout(holdTimer); if (holding && document.body.classList.contains('coarse')) heldAt = performance.now();              // a long press on a number is not a tap
    holding = false; dragX = null; document.body.classList.remove('holding'); setTimeout(() => { dragMoved = false; }); }
  addEventListener('pointerup', release); addEventListener('pointercancel', release); addEventListener('blur', release);
  addEventListener('contextmenu', e => { if (holding || (document.body.classList.contains('coarse') && e.target.closest('.scene[data-zone]'))) e.preventDefault(); });

  addEventListener('keydown', e => {
    if (e.key === 'Escape') { setMenu(false); closeCmd(); return; }
    if (!started) return;
    const typing = e.target.closest('input, select, textarea');
    if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); openCmd(); return; }
    if (cmdOpen() || menuOpen() || typing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === '/') { e.preventDefault(); openCmd(); return; }
    const sc = scenes[cur], D = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key], S = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (e.key === ' ' && sc.dataset.zone && sc.id !== 'anatomy' && !e.target.closest('a, button, [role="button"]')) {
      e.preventDefault(); if (holding || e.repeat) return;
      const r = sc.id === 'hero' && launchpad?.getBoundingClientRect();
      rpx = hx = r ? r.left + r.width / 2 : innerWidth / 2; rpy = hy = r ? r.top + r.height / 2 : innerHeight / 2;
      startHold(); return;
    }
    if (D) {
      e.preventDefault();
      if (canScroll(sc, D)) sc.scrollBy({ top: D * (e.key.startsWith('Page') ? sc.clientHeight * .85 : 120), behavior: REDUCED || e.repeat ? 'auto' : 'smooth' });
      else if (!e.repeat) go(cur + D);                          // a key held down does not run through the site
    } else if (S && sc === fleetSec) { fleetBack = false; slidAt = 0; fleetStep(S); }
    else if (S && sc.id === 'spec') spec.step(S);
    else if (S && sc.id === 'engineering') { if (parts.compact()) parts.step(S); else { STAGE.drag -= S * .22; turnedAt = performance.now(); } }
    else if (e.repeat) return;
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(N - 1);
    else if (/^[1-9]$/.test(e.key) && sc.id !== 'anatomy') go(+e.key - 1);      // there the numbers choose a part
  });
  addEventListener('keyup', e => { if (e.key === ' ') release(); });

  /* ---------------- engineering: numbers, and the card for screens with no room for labels ---------------- */
  const parts = (() => {
    const sec = $('#engineering'), stage = $('.eng__stage', sec);
    const items = BODY.map((b, i) => {
      const lab = $(`.eng-label[data-part="${b.part}"]`, sec);
      if (!lab) return null;
      const no = pad2(i + 1); $('em', lab).textContent = no; lab.dataset.i = i;
      return { lab, no, name: $('b', lab).textContent, from: $('span', lab).textContent };
    }).filter(Boolean);
    const card = document.createElement('div');
    card.className = 'eng-card'; card.setAttribute('role', 'group'); card.setAttribute('aria-label', 'Body sections');
    card.innerHTML = `<button data-step="-1" aria-label="Previous part">${icon('<path d="M9 2.5 4.5 7 9 11.5"/>')}</button><div aria-live="polite"><em></em><b></b><span></span></div><button data-step="1" aria-label="Next part">${icon('<path d="M5 2.5 9.5 7 5 11.5"/>')}</button>`;
    stage.append(card);
    let at = 0, timer = 0;
    const show = i => {
      at = STAGE.part = (i + items.length) % items.length;
      const it = items[at];
      items.forEach((x, k) => x.lab.classList.toggle('on', k === at));
      $('em', card).textContent = it.no; $('b', card).textContent = it.name; $('span', card).textContent = it.from;
      card.firstElementChild.nextElementSibling.classList.remove('in'); void card.offsetWidth; card.firstElementChild.nextElementSibling.classList.add('in');
    };
    const stop = () => { clearInterval(timer); timer = 0; };
    const compact = () => getComputedStyle(card).display !== 'none';
    const step = d => { stop(); show(at + d); };
    card.addEventListener('click', e => { const b = e.target.closest('[data-step]'); if (b) step(+b.dataset.step); });
    items.forEach((it, i) => it.lab.addEventListener('click', () => { if (compact() && !dragMoved && performance.now() - heldAt > 60) { stop(); show(i); } }));
    let sx = null;
    card.addEventListener('pointerdown', e => { sx = e.clientX; });
    card.addEventListener('pointerup', e => { if (sx != null && Math.abs(e.clientX - sx) > 40) step(e.clientX < sx ? 1 : -1); sx = null; });
    // it goes through the parts by itself until the visitor takes over
    sec.addEventListener('scene:enter', () => { show(0); stop(); if (!REDUCED) timer = setInterval(() => { if (!document.hidden && !holding) show(at + 1); }, 3600); });
    sec.addEventListener('scene:leave', stop);
    show(0);
    return { step, compact };
  })();

  /* ---------------- command palette ---------------- */
  const cmd = $('#cmd'), cmdInput = $('#cmdInput'), cmdList = $('#cmdList');
  const ENTRIES = [
    ...scenes.map((sc, i) => ({ group: 'Scenes', label: sc.dataset.title, tag: pad2(i + 1), find: sc.id, run: () => go(i) })),
    ...SHIPS.map((s, i) => ({ group: 'Craft', label: s.name, tag: `${s.code} · ${s.year}`, find: `${s.cls} ${s.game} ${s.pilots.join(' ')} spec sheet`, run: () => { spec.set(i); go('spec'); } })),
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

    if (sc.id === 'investors') stock.draw(now);

    // interactive 3D scenes
    let ringOn = false, ringP = 0, ringLabel = '';
    if (pull && now - lastPull > pullKeep) { pull *= Math.pow(pullKeep > 500 ? .12 : .004, dt); if (Math.abs(pull) < .01) pull = 0; }   // waits for the next notch, then runs down
    let meter = Math.abs(pull);
    if (sc.id === 'hero') {
      if (holding && holdP < .84) holdP += dt * .26;
      else if (holdP < .84) holdP = Math.max(0, holdP - dt * .5);
      else holdP += dt * .5;                                       // committed: the craft launches
      if (scrubP >= .84) scrubP = Math.min(1, scrubP + dt * .5);   // scrolled to the end: launch
      const hp = Math.min(1, Math.max(holdP, scrubP));
      if (hp >= 1 && !busy) go(cur + 1);                           // launch → the next scene, no skipping
      STAGE.p = hp; STAGE.boost = holding ? 1 : 0;
      STAGE.idle = hp < .005 && !holding && zoneT > 1 && now - lastPull > 900;   // at rest
      ringOn = holding || (holdP > .01 && holdP < .84); ringP = Math.min(1, holdP / .84); ringLabel = holdP >= .84 ? 'Launch' : 'Hold';
      launchpad.style.opacity = 1 - Math.min(1, hp * 8);
      launchpad.style.pointerEvents = hp > .1 ? 'none' : '';
      meter = Math.max(meter, Math.min(1, hp / .84));
    } else if (sc.id === 'track') {
      STAGE.boost = lerp(STAGE.boost, holding ? 1 : 0, 1 - Math.pow(.05, dt));
      ringOn = holding; ringP = STAGE.boost; ringLabel = 'Boost';
    } else if (sc.id === 'engineering') {
      STAGE.p = lerp(STAGE.p, holding ? .04 : .6, 1 - Math.pow(holding ? .2 : .35, dt));
      if (dragX == null && now - turnedAt > 2600) { STAGE.drag = Math.atan2(Math.sin(STAGE.drag), Math.cos(STAGE.drag)) * Math.pow(.25, dt); }   // turns back to where the labels are
      ringOn = holding; ringP = clamp(1 - (STAGE.p - .04) / .56, 0, 1); ringLabel = 'Assemble';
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
      if (holdTxt.textContent !== ringLabel) holdTxt.textContent = ringLabel;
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
  $$('.hero__stage, .track__stage, .eng__stage').forEach(st => {
    const im = new Image(); im.src = 'assets/craft-still.webp'; im.draggable = false; im.alt = ''; im.className = 'still'; im.decoding = 'async';
    st.prepend(im);
  });

  addEventListener('feisar:start', () => {                      // a still picture cannot be turned
    const p = $('.eng__intro p'); if (p && document.body.classList.contains('no-webgl')) p.textContent = p.textContent.replace(/\s*Drag to .*$/s, '');
  });

  /* ---------------------------------------------------------
     FORM (simulation — nothing is transmitted)
     --------------------------------------------------------- */
  const form = $('#acqForm'), formOk = $('#formOk');
  const fields = [...form.children].filter(c => c !== formOk);
  formOk.setAttribute('role', 'status'); formOk.insertAdjacentHTML('beforeend', '<button type="button" class="form__again">New request</button>'); formOk.inert = true;
  // an empty form again, with the craft from the spec sheet still chosen
  const renew = () => { if (!formOk.classList.contains('on')) return; const craft = form.elements.craft.value; formOk.classList.remove('on'); formOk.inert = true; fields.forEach(f => { f.inert = false; }); form.reset(); form.elements.craft.value = craft; };
  form.addEventListener('submit', e => {
    e.preventDefault();
    const ref = 'FSR-' + Math.random().toString(36).slice(2, 6).toUpperCase() + '-' + (Math.random() * 9000 + 1000 | 0);
    formOk.classList.add('on'); formOk.inert = false; fields.forEach(f => { f.inert = true; });
    setTimeout(() => scrambleTo($('#formRef'), ref), 300);
  });
  $('.form__again').addEventListener('click', () => { renew(); form.elements.team.focus(); });
  $('#acquire').addEventListener('scene:leave', renew);
})();
