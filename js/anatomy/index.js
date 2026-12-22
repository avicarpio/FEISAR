/* ==========================================================
   FEISAR anatomy — the scene
   Runs inside the site's own canvas (world.js hands it the frame while #anatomy is open).
   It moves by itself once, on arrival; after that only the visitor moves it. Hover previews, a click decides,
   and choosing a system always does three things: the camera goes there, the rest fades, the card explains it.
   ========================================================== */
import * as THREE from 'three';
import { Stage, U } from './stage.js';
import { Craft } from './craft.js';
import { PARTS } from './kit.js';
import { SYSTEMS, CHAPTERS } from './systems.js';
import * as M from './model.js';

const $ = (s, el) => el.querySelector(s), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), RAD = Math.PI / 180;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const HOME = { az: 52.6, el: 24.9 }, HOLD = 2.4, MAX_ZOOM = 11;
const byId = Object.fromEntries(SYSTEMS.map(s => [s.id, s]));
const KEY = ['cell', 'thrust', 'emitters', 'armacall', 'core', 'sensors', 'bank', 'intake'];      // labelled when nothing is chosen; when room is short the last ones go first
const two = n => String(n).padStart(2, '0');

export class Anatomy {
  constructor(section, world) {
    this.section = section; this.world = world; this.built = false; this.active = false; this.dirty = 9;
    this.cam = { az: HOME.az, el: HOME.el, zoom: 1, x: 0, y: .25, z: .85 }; this.goal = { ...this.cam }; this.vel = {};
    this.sel = null; this.chapter = null; this.hover = 0; this.touched = false; this.t = 0; this.last = 0; this.pointer = { x: -1, y: -1, kind: matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse' };
    this.scale = null; this.times = [];
    this.dom(); this.inputs();
  }

  /* ---------------- building ---------------- */
  /** model everything, a slice at a time; safe to call early (idle time) */
  prepare() {
    if (this.flat) return Promise.resolve();
    return this.ready ??= (async () => {
      const phone = innerWidth < 760 || this.pointer.kind === 'touch' && Math.min(screen.width, screen.height) < 800, tier = phone ? 'low' : 'high'; this.tier = tier;
      this.stage = new Stage({ renderer: this.world.renderer, tier }); this.stage.onrestore = () => { this.dirty = 9; this.pause(); }; this.craft = new Craft(this.stage); this.craft.sways = tier === 'high';
      this.scale = phone ? Math.min(devicePixelRatio || 1, 2) : clamp((devicePixelRatio || 1) * 1.5, 1, 2);
      try { await Promise.race([document.fonts.ready, new Promise(ok => setTimeout(ok, 3000))]); } catch { /* labels fall back */ }
      await this.craft.build(this.world.model, SYSTEMS, { quality: phone ? .4 : 1, progress: p => this.section.style.setProperty('--built', p) });
      this.points = { open: this.craft.extent(true), shut: this.craft.extent(false) };
      const spots = [2.11, .55, -1.64, -1.64], xs = [0, 0, 1.12, -1.12]; this.stage.floor.material.userData.spots.value.forEach((v, i) => v.set(xs[i], spots[i], i < 2 ? .75 : .5, 0));
      if (!this.active) await this.stage.warm();              // compile and upload now, not at the moment the scene opens
      this.built = true; this.section.classList.add('is-built'); this.dirty = 9; if (this.active) this.arrive();
    })();
  }

  /** on a phone the three step buttons live in the bottom bar */
  dock() { const step = this.el.step, home = innerWidth <= 900 ? this.section : this.el.foot; if (step.parentNode !== home) home.prepend(step); }

  /** no 3D on this machine: a still picture, but every chapter and system can still be read */
  flatten() {
    const no = () => {}; if (this.craft?.root) this.real = this.craft; this.flat = true; this.craft = { asm: {}, panel: {}, isOpen: true, field: false, setOpen: no, setField: no, select: no, group: no, snap: no };
    this.section.classList.add('no-3d'); this.built = true; this.phase = null; this.ui(); this.dock(); if (!this.flatly) { this.flatly = true; addEventListener('resize', () => this.dock()); } return this;
  }
  /** the picture was only a rest for a machine that had fallen behind: the next visit tries the real thing again */
  unflatten() { if (!this.flat || !this.real || (this.again = (this.again || 0) + 1) > 2) return; this.flat = false; this.craft = this.real; this.section.classList.remove('no-3d'); this.pause(); }
  /** what comes after a hidden tab or a lost graphics card says nothing about how fast this machine is */
  pause() { this.last = 0; this.drawn = false; this.warm = 0; this.stuck = 0; this.times = []; }

  /* ---------------- scene life ---------------- */
  /** `below`: the visitor came up from the scene after this one, so scrolling up means going on, not zooming, until the pointer moves */
  enter(below = false) { this.active = true; this.coast = true; this.below = below; this.point0 = null; this.t = 0; this.last = 0; this.touched = false; this.unflatten(); this.reset(); if (this.flat) return; this.pause(); this.prepare().catch(e => { console.error('anatomy', e); this.flatten(); }); if (this.built) this.arrive(); }
  leave() { this.active = false; this.tour(false); this.phase = null; this.tip(null); for (const t of Object.values(this.el?.tag || {})) for (const e of [t.el, t.line, t.dot]) e.classList.remove('on'); if (this.built) { this.reset(); if (!this.flat) { this.craft.snap(); this.stage.rest(); } } }
  reset() { this.sel = this.chapter = null; this.home(); Object.assign(this.cam, this.goal); this.vel = {}; if (this.craft) { this.craft.select(null); this.craft.setOpen(false); this.craft.setField(false); this.craft.brakeOn = false; } this.ui(); }
  /** without motion it is open from the start, so that the frame is measured around the open craft */
  arrive() { if (REDUCED) this.craft.setOpen(true); this.layout(); this.home(); Object.assign(this.cam, this.goal); this.cur = this.fitS; this.phase = REDUCED ? null : 'hold'; this.phaseT = 0; this.dirty = 9; if (REDUCED) this.ui(); }
  /** the visitor has taken over: the camera is theirs, but the craft still opens when its time comes */
  touch() { if (!this.touched) { this.touched = true; this.section.classList.add('is-touched'); } this.dirty = Math.max(this.dirty, 2); }

  /* ---------------- commands ---------------- */
  open(on = !this.craft.isOpen) { if (!this.built) return; this.phase = null; if (!on) { this.select(null); this.pick(null); } this.craft.setOpen(on); this.home(); this.ui(); }
  field(on = !this.craft.field) { if (!this.built) return; this.phase = null; this.craft.setField(on); this.ui(); }
  /** choose a chapter: its systems keep their colour, the rest pales */
  pick(id) {
    if (!this.built) return; this.phase = null; this.tour(false); this.chapter = this.chapter === id ? null : id; if (this.chapter) this.craft.setOpen(true);
    this.sel = null; this.craft.select(null); this.craft.brakeOn = false; this.craft.group(this.chapter ? SYSTEMS.filter(s => s.ch === id).map(s => s.id) : null); this.home(); this.ui();
  }
  /** choose a system. `stay`: the visitor is already closer than its own view, so the camera does not move */
  select(id, { keepTour = false, stay = false } = {}) {
    if (!this.built) return; this.phase = null; if (!keepTour) this.tour(false);
    this.sel = id && byId[id] ? id : null; const s = byId[this.sel]; if (s && this.chapter && s.ch !== this.chapter) this.chapter = null;
    if (s) { this.craft.setOpen(true); this.refit(); if (!stay) this.frame_(s); } else this.home();
    this.craft.group(this.chapter && !s ? SYSTEMS.filter(q => q.ch === this.chapter).map(q => q.id) : null); this.craft.select(this.sel); this.craft.brakeOn = this.sel === 'pods'; this.hover = 0; this.tip(null); this.ui();
  }
  whole() { this.chapter = null; this.select(null); }
  /** next or previous: inside a chapter it stays with the systems of that chapter */
  step(d, opt) { const l = this.chapter ? SYSTEMS.filter(s => s.ch === this.chapter) : SYSTEMS, i = l.findIndex(s => s.id === this.sel); this.select(l[i < 0 ? (d > 0 ? 0 : l.length - 1) : (i + d + l.length) % l.length].id, opt); }
  tour(on) { if (!!on === !!this.touring) return; this.touring = !!on; this.tourT = 0; if (on) { this.touch(); if (!this.sel) this.step(1, { keepTour: true }); } this.ui(); }

  /* ---------------- camera ---------------- */
  /** the part of the screen the drawing may use, in CSS pixels */
  region() {
    const w = innerWidth, h = innerHeight;
    if (w <= 900) return w > h ? { x: w * .44, y: 54, w: w * .56, h: h - 118 } : { x: 0, y: 112, w, h: h * (w >= 600 ? .5 : h < 700 ? .3 : .4) };
    const more = Math.max(0, this.gutter - 76), left = Math.min(Math.max(w * .325, 400), 524) + more;     // on a wide screen the text stands further in, and the craft may use half of the margin on the right
    return { x: left, y: 96, w: w - left - this.gutter + more / 2, h: h - 96 - 118 };
  }
  layout() {
    this.dock(); this.resize = false;
    if (!this.built || this.flat) return; const w = innerWidth, h = innerHeight; this.w = w; this.h = h; this.gutter = Math.max(24, w - this.el.bar.getBoundingClientRect().right || 0); for (const t of Object.values(this.el.tag)) t.w = 0;
    this.stage.setSize(w, h, this.pixels(this.scale)); const r = this.R = this.region(), c = this.stage.camera; c.aspect = w / h;
    c.setViewOffset(w, h, w / 2 - (r.x + r.w / 2), h / 2 - (r.y + r.h / 2), w, h); this.refit(); if (!this.sel && this.goal.zoom <= 1.05) this.fitS = Math.max(this.fit.s, this.measure(this.craft.isOpen, this.goal.az, this.goal.el).s); this.cur ??= this.fitS; this.dirty = Math.max(this.dirty, 3); this.crisp = false;
  }
  /** four million pixels are plenty: a 4K screen does not need all of its own */
  pixels(scale) { return Math.min(scale, Math.max(.75, Math.sqrt(4.2e6 / (innerWidth * innerHeight)))); }
  refit() { if (this.R) { this.fit = this.measure(this.craft.isOpen); this.fitS = this.fit.s; } }
  /** units per pixel and centre that show the whole craft in the region, with room above and below it for the rows of names */
  measure(open, az = HOME.az, el = HOME.el) {
    const P = this.points[open ? 'open' : 'shut'], [u, v] = this.axes(az, el), n = new THREE.Vector3().crossVectors(u, v), R = this.R, names = open && innerWidth > 900, usual = az === HOME.az && el === HOME.el;
    const top = names ? usual ? 40 : 104 : 0, foot = names ? usual ? 24 : 58 : 0, lens = innerHeight / (2 * Math.tan(this.stage.camera.fov * RAD / 2)), deep = n.dot(new THREE.Vector3(0, .2, .85)); let cu = 0, cv = 0, s = 0;
    // three rounds: what stands nearer to the camera looks bigger, and how much depends on the distance being worked out
    for (let round = 0; round < 3; round++) {
      let a0 = 99, a1 = 99, b0 = -99, b1 = -99; const d = s * lens;
      for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2], k = s ? d / (d - (x * n.x + y * n.y + z * n.z - deep)) : 1, p = (x * u.x + y * u.y + z * u.z - cu) * k, q = (x * v.x + y * v.y + z * v.z - cv) * k; if (p < a0) a0 = p; if (p > b0) b0 = p; if (q < a1) a1 = q; if (q > b1) b1 = q; }
      s = Math.max((b0 - a0) / (R.w * .985), (b1 - a1) / ((R.h - top - foot) * .97)); cu += (a0 + b0) / 2; cv += (a1 + b1) / 2 + (top - foot) / 2 * s;
    }
    return { s, t: u.clone().multiplyScalar(cu).addScaledVector(v, cv).addScaledVector(n, deep) };
  }
  axes(az, el) { const a = az * RAD, e = el * RAD; return [new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)), new THREE.Vector3(-Math.sin(a) * Math.sin(e), Math.cos(e), -Math.cos(a) * Math.sin(e))]; }
  home() { if (this.R && !this.flat) { this.refit(); this.cur ??= this.fitS; } const t = this.fit?.t || new THREE.Vector3(0, .25, .85); this.goal = { az: HOME.az, el: HOME.el, zoom: 1, x: t.x, y: t.y, z: t.z }; this.dirty = Math.max(this.dirty, 2); }
  frame_(s) {
    if (this.flat) return;
    const A = this.craft.asm[s.id]; if (!A) return; const P = s.panel && this.craft.panel[s.panel], v = this.craft.isOpen && s.openView || s.view, c = P ? this.craft.centreOf(s.panel, this.craft.isOpen) : A.focus.clone(); if (!P) c.add(new THREE.Vector3(...(s.lift || [0, 0, 0])));
    const phone = innerWidth <= 900; this.goal = { az: v[0], el: v[1], zoom: v[2] * (phone ? .8 : 1), x: c.x, y: c.y, z: c.z }; this.dirty = Math.max(this.dirty, 2);
  }
  zoomBy(f, at) {
    const g = this.goal, z = clamp(g.zoom * f, 1, MAX_ZOOM), k = 1 - g.zoom / z; if (at && this.R) { const [u, v] = this.axes(g.az, g.el), un = this.cur / g.zoom, dx = at.x - (this.R.x + this.R.w / 2), dy = at.y - (this.R.y + this.R.h / 2); g.x += (u.x * dx - v.x * dy) * un * k; g.y += (u.y * dx - v.y * dy) * un * k; g.z += (u.z * dx - v.z * dy) * un * k; }
    g.zoom = z; if (z <= 1.001 && !this.sel) { const t = this.fit.t; Object.assign(g, { x: t.x, y: t.y, z: t.z }); } this.keep(); this.dirty = Math.max(this.dirty, 2); this.ui();
  }
  pan(dx, dy) { const g = this.goal, [u, v] = this.axes(g.az, g.el), un = this.cur / g.zoom; for (const k of 'xyz') g[k] += (-u[k] * dx + v[k] * dy) * un; this.keep(); }
  turn(dx, dy) {
    const g = this.goal; g.az -= dx * .32; g.el = clamp(g.el + dy * .26, -22, 78);
    // the whole craft stays on screen from every side: step back when the new angle needs more room
    if (!this.sel && g.zoom <= 1.05) { const f = this.measure(this.craft.isOpen, g.az, g.el); this.fitS = Math.max(f.s, this.measure(this.craft.isOpen).s); Object.assign(g, { x: f.t.x, y: f.t.y, z: f.t.z }); }
  }
  keep() { const g = this.goal; g.x = clamp(g.x, -2, 3); g.y = clamp(g.y, -1, 2); g.z = clamp(g.z, -3.6, 5.6); }

  /* ---------------- frame (called by world.js) ---------------- */
  frame(now) {
    if (!this.active || !this.built || this.flat) return;
    const ms = now - (this.last || now), dt = Math.min(ms / 1000, .1); this.last = now; this.t += dt;
    if (innerWidth !== this.w || innerHeight !== this.h) { this.layout(); if (!this.sel && this.goal.zoom <= 1.001) this.home(); }
    else if (this.resize) this.layout();     // a new size wipes the canvas, so it is only given just before a picture is drawn
    // left alone after opening, it shows the best part by itself: the field comes on and the craft leaves its stands
    if (this.phase === 'lift') { if (this.touched || this.sel || this.chapter || !this.craft.isOpen || this.craft.field) this.phase = null; else if (this.craft.openness() > .98 && (this.phaseT += dt) > 2.2) this.field(true); }
    if (this.phase === 'hold' && (this.phaseT += Math.min(ms / 1000, 1)) > HOLD) { this.phase = 'lift'; this.phaseT = 0; this.craft.setOpen(true); if (this.touched) { this.refit(); this.turn(0, 0); } else this.home(); this.ui(); }
    if (this.touring && (this.tourT += dt) > 6) { this.tourT = 0; this.step(1, { keepTour: true }); }
    // camera: critically damped towards its goal
    let cam = false; if (this.fitS && Math.abs(this.fitS - this.cur) > 1e-6) { const k = REDUCED ? 1 : 1 - Math.exp(-dt * 6); this.cur += (this.fitS - this.cur) * k; if (Math.abs(this.fitS - this.cur) < this.fitS * 5e-4) this.cur = this.fitS; cam = true; } const w = this.dragging ? 16 : 5.2; let daz = this.goal.az - this.cam.az; if (Math.abs(daz) > 180) this.cam.az += Math.sign(daz) * 360;
    for (const k of ['az', 'el', 'zoom', 'x', 'y', 'z']) { const log = k === 'zoom', s = log ? Math.log(this.cam[k]) : this.cam[k], g = log ? Math.log(this.goal[k]) : this.goal[k]; let v = this.vel[k] || 0, x = s; const n = 3, h = dt / n; for (let i = 0; i < n; i++) { v += (w * w * (g - x) - 2 * w * v) * h; x += v * h; } const eps = k === 'az' || k === 'el' ? .01 : 2e-4; if (REDUCED || Math.abs(g - x) < eps && Math.abs(v) < eps * 4) { if (x !== g || s !== g) cam = cam || Math.abs(s - g) > eps * .1; x = g; v = 0; } else cam = true; this.vel[k] = v; this.cam[k] = log ? Math.exp(x) : x; }
    const { moving, geo } = this.craft.update(dt, { calm: REDUCED });
    if (this.camMoves && !cam) this.pointer.moved = true;     // something else may lie under a mouse that has not moved
    this.camMoves = cam; if (cam || moving) { this.dirty = Math.max(this.dirty, 2); this.stillT = 0; } else this.stillT = (this.stillT || 0) + dt;
    // a slower machine moves the craft with fewer pixels; as soon as it stands still it gets one picture with all of them
    const full = this.top0 && this.scale < this.top0 && this.stillT > .12;
    if (this.crisp && (cam || moving)) { this.crisp = false; this.stage.setSize(this.w, this.h, this.pixels(this.scale)); }
    else if (full && !this.crisp) { this.crisp = true; this.stage.setSize(this.w, this.h, this.pixels(this.top0)); this.dirty = Math.max(this.dirty, 1); }
    const draws = this.dirty > 0; if (draws) { this.dirty--; this.place(); const slow = this.tier === 'low' && !moving; this.stage.render({ shadows: geo && (!slow || !(this.beat = ((this.beat || 0) + 1) % 5)) || this.dirty > 6, front: this.craft.front() }); this.tune(this.drawn ? ms : 0); if (this.flat) return; this.tags(); }
    this.drawn = draws && !this.crisp; if (this.flat) return; this.look(); this.probe(now);
  }
  place() {
    const c = this.stage.camera, { az, el, zoom, x, y, z } = this.cam, d = this.cur * this.h / (2 * Math.tan(c.fov * RAD / 2)), a = az * RAD, e = el * RAD, rise = this.craft.rise || 0;
    const T = this.eye ??= new THREE.Vector3(); T.set(x, y + rise * (zoom > 1.2 ? 1 : .35), z); c.zoom = zoom; c.position.set(T.x + Math.sin(a) * Math.cos(e) * d, T.y + Math.sin(e) * d, T.z + Math.cos(a) * Math.cos(e) * d); c.lookAt(T); c.near = Math.max(1, d - 12); c.far = d + 24; c.updateProjectionMatrix(); c.updateMatrixWorld(); this.stage.focus = d / zoom;
    const deg = Math.abs(el); this.stage.floor.visible = deg > 1; this.stage.floor.material.userData.see.value = clamp((deg - 1) / 6, 0, 1);
  }
  /** slower machines get fewer pixels, not fewer frames; after ten quiet seconds the sharper picture gets one more chance.
   *  a machine that cannot draw it at all (no graphics card) gets the still picture, with every text still there */
  tune(ms) {
    if (ms <= 0 || document.hidden || this.fixed || (this.warm = (this.warm || 0) + 1) < 3) return;      // the first pictures also compile the shaders
    if (ms > 700) { if ((this.stuck = (this.stuck || 0) + 1) > 1) { this.stage.rest(); this.flatten(); } return; } this.stuck = 0;
    this.times.push(ms); const n = this.times.length, sum = this.times.reduce((a, b) => a + b, 0); if (n < 36 && (n < 5 || sum < 1500)) return;
    const m = this.times.sort((a, b) => a - b)[n >> 1]; this.times = []; this.top ??= this.top0 = this.scale;
    if (m > 26) {
      this.quiet = 0; if (this.tried) this.top = this.scale * .78;
      const least = this.tier === 'low' ? .75 : .9; if (this.scale > least + .01) { this.scale = m > 90 ? least : Math.max(least, this.scale * .78); this.resize = true; this.warm = 0; }
      else if (m > 250) { this.stage.rest(); this.flatten(); }
    } else if (this.scale < this.top && m < 17.8 && (this.quiet = (this.quiet || 0) + 1) > 16) { this.quiet = 0; this.tried = true; this.scale = Math.min(this.top, this.scale / .78); this.resize = true; }
  }

  /* ---------------- pointing ---------------- */
  /** what is under the pointer: small systems win over the hull */
  under(x, y) { const id = this.stage.pick(x, y); return id; }
  systemOf(pid) { for (const [id, A] of Object.entries(this.craft.asm)) if (pid >= A.ids[0] && pid <= A.ids[1]) return id; const p = PARTS[pid]; return p && p.asm === 'hull' ? (p.name.startsWith('Canopy') ? 'canopy' : p.name.includes('outrigger') ? 'outriggers' : p.name.includes('airbrake') ? 'pods' : 'keel') : p && byId[p.asm] ? p.asm : null; }
  probe(now) {
    const p = this.pointer; if (!p.moved || this.dragging || now - (p.t || 0) < 60) return; p.t = now; p.moved = false;
    const pid = p.inside ? this.under(p.x, p.y) : 0; if (pid === this.hover) { this.tip(pid); return; } this.hover = pid; this.dirty = Math.max(this.dirty, 1); this.tip(pid);
  }
  tip(pid) {
    const el = this.el.tip, near = this.cam.zoom > 1.7 || this.sel, sys = pid ? this.systemOf(pid) : null, s = byId[sys], part = pid && PARTS[pid];
    if (!s || !this.craft) { el.classList.remove('on'); U.uHover.value.set(-1, -1); this.section.classList.remove('can-pick'); return; }
    const A = this.craft.asm[sys]; near ? U.uHover.value.set(pid - .5, pid + .5) : A && U.uHover.value.set(part.asm === 'hull' ? pid - .5 : A.ids[0] - .5, part.asm === 'hull' ? pid + .5 : A.ids[1] + .5);
    this.section.classList.toggle('can-pick', !(near && this.sel === sys));
    const own = near && part.name, name = own ? part.name : s.plain, note = own ? part.note || (part.name !== s.name ? s.plain : '') : this.craft.isOpen ? (s.name !== s.plain ? s.name : '') : 'Click to open the craft';
    if (el.dataset.k !== name) { el.dataset.k = name; $('b', el).textContent = name; $('span', el).textContent = note === name ? '' : note; }
    const x = clamp(this.pointer.x + 18, 8, innerWidth - 300), y = clamp(this.pointer.y + 20, 90, innerHeight - 150); el.style.transform = `translate(${x}px, ${y}px)`; el.classList.toggle('on', this.pointer.kind === 'mouse' && !this.dragging);
  }

  /* ---------------- labels on the drawing ---------------- */
  /** From the usual side the anchors are known to be in sight. From anywhere else each label is checked against the drawing
   *  once the craft stands still (one a frame), and only those whose system really is under the anchor are shown. */
  look() {
    const c = this.cam, usual = Math.abs(((c.az - HOME.az + 540) % 360) - 180) < 14 && Math.abs(c.el - HOME.el) < 12 && c.zoom < 1.35, still = !this.camMoves && this.stillT > .08;
    if (usual) { if (this.seen) { this.seen = null; this.dirty = Math.max(this.dirty, 1); } return; }
    if (!still) { if (!this.seen || this.seen.size || this.queue) { this.seen = new Set(); this.queue = null; this.dirty = Math.max(this.dirty, 1); } return; }
    if (!this.seen) this.seen = new Set(); if (!this.queue) this.queue = this.sel || !this.craft.isOpen ? [] : SYSTEMS.filter(s => this.craft.asm[s.id] && (!this.chapter || s.ch === this.chapter));
    const s = this.queue.shift(); if (!s) return; const q = this.anchor(s), R = this.R; if (q.x < R.x + 10 || q.x > R.x + R.w - 10 || q.y < R.y + 30 || q.y > R.y + R.h) return;
    for (const [dx, dy] of [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]]) { const id = this.under(q.x + dx, q.y + dy); if (id && this.systemOf(id) === s.id) { this.seen.add(s.id); this.dirty = Math.max(this.dirty, 1); return; } }
  }
  /** where a system's label points, in CSS pixels */
  anchor(s) {
    const v = this.tmp ??= new THREE.Vector3(), A = this.craft.asm[s.id], P = s.panel && this.craft.panel[s.panel]; v.copy(A.at).applyMatrix4((P ? P.g : A.g).matrixWorld);
    v.project(this.stage.camera); return { x: (v.x * .5 + .5) * this.w, y: (-v.y * .5 + .5) * this.h };
  }
  tags() {
    const phone = innerWidth <= 900, z = this.cam.zoom, seen = this.seen, show = this.craft.isOpen && !this.sel && this.craft.openness() > .82 && z < 6;
    let want = !show ? [] : this.chapter ? SYSTEMS.filter(s => s.ch === this.chapter) : seen ? SYSTEMS : phone ? [] : KEY.map(k => byId[k]);
    const rank = s => { const i = KEY.indexOf(s.id); return i < 0 ? 9 : i; }; if (seen) want = want.filter(s => seen.has(s.id)).sort((a, b) => rank(a) - rank(b)).slice(0, phone || z > 1.9 ? 5 : 8);
    const R = this.R, list = [], put = (t, on) => { for (const e of [t.el, t.line, t.dot]) e.classList.toggle('on', on); if (!on) t.was = null; };
    for (const s of SYSTEMS) { const t = this.el.tag[s.id], on = want.includes(s) && !!this.craft.asm[s.id]; if (on) list.push({ t, s, ...this.anchor(s), w: t.w || (t.w = t.el.offsetWidth) }); else put(t, false); }
    if (phone) { for (const q of list) put(q.t, true); return this.badges(list); }
    const near = this.section.classList.contains('is-close'), lo = R.x + (near ? 90 : 6), hi = R.x + R.w;
    for (const side of [-1, 1]) {
      let row = list.filter(q => (seen ? (q.y < R.y + R.h * .6 ? -1 : 1) : q.s.tag === 't' ? -1 : 1) === side), plan = null;
      while (row.length && !(plan = this.plan(row, side, seen && side > 0 ? 1 : 2, lo, hi))) { // no room for all: leave out the least important one that makes the rest fit
        const drop = [...row].sort((a, b) => rank(b.s) - rank(a.s)), out = drop.find(q => this.plan(row.filter(o => o !== q), side, 2, lo, hi)) || drop[0]; row = row.filter(q => q !== out); put(out.t, false); }
      for (const q of row) { const { l, y, r, a } = plan.get(q); q.t.was = [r, a, plan.n]; q.t.el.style.transform = `translate(${l.toFixed(1)}px, ${y}px) translateY(-50%)`; q.t.line.setAttribute('d', `M${q.x.toFixed(1)} ${y - side * 17} V${q.y.toFixed(1)}`); q.t.dot.setAttribute('cx', q.x.toFixed(1)); q.t.dot.setAttribute('cy', q.y.toFixed(1)); put(q.t, true); }
    }
  }
  /** Places one row of names, or gives up (null). Every leader is vertical, no leader passes behind another plate, no plate lies on
   *  another plate or on another dot. It keeps the last arrangement while that still works, then tries one row, then two. */
  plan(row, side, most, lo, hi) {
    if (!row.length) return new Map();
    const STEP = 41, H = 17, R = this.R, edge = side < 0 ? R.y + 24 : R.y + R.h - 36, all = [...row].sort((a, b) => a.x - b.x), wayUp = (q, r, n) => edge - side * (n - r) * STEP;
    const spot = (q, r, a, n) => { const l = clamp(q.x - [15, q.w - 15, q.w / 2][a], lo, hi - q.w), y = wayUp(q, r, n); return q.x > l + 3 && q.x < l + q.w - 3 && (y - q.y) * side > H + 10 ? { q, r, a, l, y } : null; };
    const clash = (p, q) => p.r === q.r && p.l < q.l + q.q.w + 10 && q.l < p.l + p.q.w + 10 || [[p, q], [q, p]].some(([m, o]) => m.q.x > o.l - 6 && m.q.x < o.l + o.q.w + 6 && (o.y - m.q.y) * side > -H - 6 && (m.y - o.y) * side > 0 || Math.abs(m.q.y - o.y) < H + 6 && m.q.x > o.l - 6 && m.q.x < o.l + o.q.w + 6);
    const out = (set, n) => { const m = new Map(set.map(p => [p.q, p])); m.n = n; return m; }, n0 = row[0].t.was?.[2];
    if (n0 !== undefined && row.every(q => q.t.was && q.t.was[2] === n0)) { const set = row.map(q => spot(q, q.t.was[0], q.t.was[1], n0)); if (set.every(Boolean) && !set.some((p, i) => set.some((q, k) => k > i && clash(p, q)))) return out(set, n0); }
    for (let n = 0; n < most; n++) {
      let left = 4000; const set = [], go = i => { if (i < 0) return true; for (let r = 0; r <= n; r++) for (const a of [0, 1, 2]) { if (--left < 0) return false; const p = spot(all[i], r, a, n); if (!p || set.some(q => clash(p, q))) continue; set.push(p); if (go(i - 1)) return true; set.pop(); } return false; };
      if (go(all.length - 1)) return out(set, n);
    }
    return null;
  }
  /** phones: round numbers, pushed apart until none covers another, tied to their part by a short line */
  badges(list) {
    const R = this.R, D = 38; for (const q of list) { q.u = q.x; q.v = q.y; }
    for (let k = 0; k < 40; k++) { let any = false; for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j]; let dx = b.u - a.u, dy = b.v - a.v, d = Math.hypot(dx, dy); if (d >= D) continue; if (d < .5) { dx = 1; dy = .3; d = 1.04; } const m = (D - d) / 2 + .2; a.u -= dx / d * m; a.v -= dy / d * m; b.u += dx / d * m; b.v += dy / d * m; any = true; } for (const q of list) { q.u = clamp(q.u, R.x + 20, R.x + R.w - 20); q.v = clamp(q.v, R.y + 18, R.y + R.h - 18); } if (!any) break; }
    for (const q of list) { const off = Math.hypot(q.u - q.x, q.v - q.y) > 9; q.t.el.style.transform = `translate(${q.u.toFixed(1)}px, ${q.v.toFixed(1)}px) translate(-50%, -50%)`; q.t.line.classList.toggle('on', off); q.t.dot.classList.toggle('on', off); if (off) { q.t.line.setAttribute('d', `M${q.u.toFixed(1)} ${q.v.toFixed(1)} L${q.x.toFixed(1)} ${q.y.toFixed(1)}`); q.t.dot.setAttribute('cx', q.x.toFixed(1)); q.t.dot.setAttribute('cy', q.y.toFixed(1)); } }
  }

  /* ---------------- interface ---------------- */
  dom() {
    const s = this.section, el = this.el = { stage: $('.anat__stage', s), tip: $('.anat__tip', s), card: $('.anat__card', s), intro: $('.anat__intro', s), foot: $('.anat__foot', s), bar: $('.anat__bar', s), step: $('.anat__step', s), tag: {} };
    $('.anat__chapters', s).innerHTML = '<button class="anat__go" data-act="tour"><b>Tour</b></button>' + CHAPTERS.map(c => `<button data-ch="${c.id}"><b>${c.name}</b><span>${c.ask}</span></button>`).join('');
    $('.anat__list', s).innerHTML = SYSTEMS.map(q => `<li><button data-sys="${q.id}" data-of="${q.ch}"><i>${two(q.no)}</i> <span>${q.plain}</span></button></li>`).join('');
    const tags = $('.anat__tags', s), svg = $('.anat__lines', s), NS = 'http://www.w3.org/2000/svg';
    for (const q of SYSTEMS) { const b = document.createElement('button'); b.className = 'anat__tag'; b.dataset.sys = q.id; b.tabIndex = -1; b.innerHTML = `<i>${two(q.no)}</i> <b>${q.plain}</b>`; tags.append(b); const line = document.createElementNS(NS, 'path'), dot = document.createElementNS(NS, 'circle'); dot.setAttribute('r', 3.5); svg.append(line, dot); el.tag[q.id] = { el: b, line, dot }; }
    // a number under the pointer, or reached with the keyboard, says its name and lights its system on the craft
    const list = $('.anat__list', s), say = $('.anat__name', s), quiet = say.textContent, tell = e => { const b = e.target.closest?.('[data-sys]'), q = b && byId[b.dataset.sys]; say.textContent = q ? `${two(q.no)} ${q.plain}` : quiet; say.classList.toggle('on', !!q); this.light(q?.id); };
    for (const k of ['pointerover', 'focusin']) list.addEventListener(k, tell); for (const k of ['pointerleave', 'focusout']) list.addEventListener(k, () => tell({ target: list }));
    s.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || !s.contains(b)) return; const d = b.dataset; if (d.sys || d.ch || d.act) this.touch(); if (!this.built) return;
      if (d.sys) this.select(d.sys); else if (d.ch) this.pick(d.ch);
      else ({ open: () => this.open(), field: () => this.field(), tour: () => this.tour(!this.touring), in: () => { this.tour(false); this.zoomBy(1.5); }, out: () => { this.tour(false); this.zoomBy(1 / 1.5); }, fit: () => { this.tour(false); this.sel ? this.frame_(byId[this.sel]) : this.home(); this.ui(); }, prev: () => this.step(-1), next: () => this.step(1), back: () => { const was = this.sel, held = document.activeElement === b; this.whole(); if (held) $(`.anat__list [data-sys="${was}"]`, s)?.focus({ preventScroll: true }); } })[d.act]?.();
    });
  }
  light(id) { if (this.flat || !this.built) return; const A = this.craft.asm[id]; A ? U.uHover.value.set(A.ids[0] - .5, A.ids[1] + .5) : U.uHover.value.set(-1, -1); this.dirty = Math.max(this.dirty, 1); }
  ui() {
    const s = this.section, c = this.craft, open = !!c?.isOpen, on = !!c?.field, q = byId[this.sel], ch = CHAPTERS.find(k => k.id === this.chapter); s.dataset.mode = q ? 'part' : ch ? 'chapter' : 'whole';
    s.querySelectorAll('[data-ch]').forEach(b => b.setAttribute('aria-pressed', b.dataset.ch === this.chapter)); s.querySelectorAll('.anat__list [data-sys]').forEach(b => { b.setAttribute('aria-current', b.dataset.sys === this.sel); b.parentNode.classList.toggle('dim', !!this.chapter && b.dataset.of !== this.chapter && !q); });
    const set = (a, t) => { $(`.anat__bar [data-act="${a}"] span`, s).textContent = t; }; set('open', open ? 'Put it together' : 'Open it up'); set('field', on ? 'Set it down' : 'Switch it on'); set('tour', this.touring ? 'Stop the tour' : 'Guided tour');
    s.classList.toggle('is-close', !!q || this.goal.zoom > 1.05);
    if (ch && innerWidth <= 900) { const row = $('.anat__chapters', s), b = $(`[data-ch="${ch.id}"]`, row); row.scrollTo({ left: b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2, behavior: REDUCED ? 'auto' : 'smooth' }); }
    const key = q ? q.id : ch ? 'ch-' + ch.id : on ? 'on' : open && !this.flat ? 'open' : 'whole', tap = this.pointer.kind === 'touch' ? 'Tap' : 'Click'; if (this.key !== key) {
      this.key = key; const box = this.el.card, rows = f => `<dl>${f.map(([k, v]) => `<div><dt>${k}</dt><dd>${v.replace('°', '<i>°</i>')}</dd></div>`).join('')}</dl>`;
      box.innerHTML = q ? `<p class="anat__no">${two(q.no)} <em>of ${SYSTEMS.length}</em>${q.plain !== q.name ? ` · ${q.plain}` : ''}</p><h3>${q.name}</h3><p class="anat__maker">${q.city} · ${q.land}${q.extra ? `<br>${q.extra}` : ''}</p><p>${q.text}</p>${rows(q.facts)}`
        : ch ? `<h3>${ch.ask}</h3><p>${ch.text}</p>` : on ? `<h3>It is flying.</h3><p>The field has taken ${Math.round(M.MASS).toLocaleString('en-GB')} kg off the stands. Violet is the field, yellow the current, light blue the cold. A real one will not lift until the canopy is locked.</p><div class="anat__fly">${rows([['Hover height', `${M.SHIP.hoverNom.toFixed(2)} m`], ['Current, each coil', `${M.SHIP.iNom} kA`], ['Tru-Fly', '42,000 rpm']])}</div>` : `<p>The FX350 is held up by the track: four emitters under it push against magnets cast into every league circuit, hard enough to keep ${Math.round(M.MASS).toLocaleString('en-GB')} kg hovering at ${M.SHIP.hoverNom.toFixed(1)} metres.</p><p>${key === 'open' ? `Sixteen systems from twelve nations do it. ${tap} a part, a number or a question.` : this.flat ? 'Sixteen systems from twelve nations do it. Choose a number or a question.' : 'Open it to see the sixteen systems inside.'}</p>`;
      box.classList.remove('in'); void box.offsetWidth; box.classList.add('in'); this.el.intro.scrollTop = 0;
    }
    dispatchEvent(new CustomEvent('feisar:hint', { detail: this.hint() })); this.dirty = Math.max(this.dirty, 2);
  }
  hint() { if (this.flat) return ['↓', 'Pick a system · scroll to continue']; const touch = this.pointer.kind === 'touch', z = this.goal.zoom > 1.05; if (touch) return z ? ['✥', 'Drag to look around · pinch to zoom'] : ['◎', 'Tap a part · pinch to zoom · swipe up to go on']; return this.sel || z ? ['✥', 'Drag to turn · Esc for the whole craft'] : ['↕', this.below ? 'Drag to turn · click a part · scroll to move on' : 'Drag to turn · click a part · scroll up to zoom']; }

  /* ---------------- input ---------------- */
  inputs() {
    document.addEventListener('visibilitychange', () => this.pause());
    const st = this.el.stage, pts = new Map(); let down = null, pinch = null;
    const track = e => { Object.assign(this.pointer, { x: e.clientX, y: e.clientY, moved: true, kind: e.pointerType === 'mouse' || e.pointerType === 'pen' ? 'mouse' : 'touch' }); };
    st.addEventListener('pointermove', e => {
      track(e); this.pointer.inside = true; if (this.below) { this.point0 ??= [e.clientX, e.clientY]; if (Math.hypot(e.clientX - this.point0[0], e.clientY - this.point0[1]) > 24) { this.below = false; this.ui(); } }
      const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if (pinch && pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; this.pan(m.x - pinch.m.x, m.y - pinch.m.y); this.zoomBy(d / pinch.d, m); pinch = { d, m }; return; }
      if (!down) return; down.far += Math.hypot(dx, dy); if (down.far < 6) return;
      if (e.pointerType === 'touch' && !down.kind) { const tx = Math.abs(e.clientX - down.x), ty = Math.abs(e.clientY - down.y); down.kind = this.goal.zoom <= 1.05 && !this.sel && ty > tx * 1.2 ? 'swipe' : 'turn'; } if (down.kind === 'swipe') return;
      if (!this.dragging) { this.dragging = true; this.touch(); this.tour(false); this.section.classList.add('is-dragging'); this.tip(null); }
      down.pan || e.shiftKey ? this.pan(dx, dy) : this.turn(dx, dy); this.dirty = Math.max(this.dirty, 2);
    });
    st.addEventListener('pointerdown', e => {
      track(e); if (e.pointerType === 'mouse' && e.button > 2) return; e.stopPropagation(); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { st.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }; down = null; this.touch(); this.tour(false); } else down = { x: e.clientX, y: e.clientY, far: 0, pan: e.button === 2 || e.button === 1, t: performance.now() };
    });
    const up = e => {
      pts.delete(e.pointerId); if (pts.size < 2) pinch = null; const d = down; down = null; if (this.dragging) { this.dragging = false; this.section.classList.remove('is-dragging'); this.ui(); return; }
      if (e.type !== 'pointerup' || !d || d.far >= 8 || !this.built || this.flat || d.pan) return; this.touch(); const id = this.near(e.clientX, e.clientY, e.pointerType === 'touch' ? 16 : 6), sys = id && this.systemOf(id);
      if (!this.craft.isOpen) { if (sys) this.open(true); } else if (sys && sys !== this.sel) this.select(sys, { stay: this.goal.zoom > Math.max(1.6, (this.craft.isOpen && byId[sys].openView || byId[sys].view)[2] * 1.05) }); else if (!sys && (this.sel || this.chapter)) this.whole();
    };
    st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up); st.addEventListener('contextmenu', e => e.preventDefault());
    // a finger that turns or pinches the craft must not also change the scene
    st.addEventListener('touchstart', e => { if (e.touches.length > 1 || this.goal.zoom > 1.05 || this.sel) e.stopPropagation(); }, { passive: true });
    st.addEventListener('pointerleave', () => { this.pointer.inside = false; this.pointer.moved = true; });
    st.addEventListener('dblclick', e => { e.preventDefault(); if (!this.built || this.flat) return; this.goal.zoom > 6 ? (this.home(), this.ui()) : this.zoomBy(2, { x: e.clientX, y: e.clientY }); });
    // the wheel zooms at the pointer; a gesture that has zoomed stays a zoom, and only a new downward one at full size goes on to the next scene
    // the tail of the flick that brought the visitor here is not a zoom: wait for a pause in the wheel first
    let wheelAt = 0, wheelMag = 0; addEventListener('wheel', e => { const m = Math.abs(e.deltaY) * (e.deltaMode === 1 ? 18 : 1), gap = e.timeStamp - wheelAt; if (gap > (m < wheelMag ? 450 : 300) || m > wheelMag * 1.8 + 12) this.coast = false; wheelAt = e.timeStamp; wheelMag = m; }, { capture: true, passive: true });
    // it works the same over the drawing, the labels, the text and the buttons
    let zoomT = 0, dyWas = 0; this.section.addEventListener('wheel', e => {
      if (!this.built || this.flat || this.coast || innerWidth <= 900 && e.target.closest('.anat__intro')) return; const dy = e.deltaY * (e.deltaMode === 1 ? 18 : 1), t = performance.now(), whole = !this.sel && this.goal.zoom <= 1.001, going = t - zoomT < (whole ? 650 : 320), fine = e.ctrlKey || e.metaKey;
      if (!fine && !going && whole && (dy > 0 || this.below)) return;
      e.preventDefault(); e.stopPropagation(); if (dy < 0 || !whole || dy < dyWas) zoomT = t; dyWas = dy; this.touch();      // at full size a trackpad running down holds the scene, a wheel that keeps rolling soon moves on
      this.tour(false);
      const q = byId[this.sel]; if (q && !fine && dy > 0 && this.goal.zoom <= (this.craft.isOpen && q.openView || q.view)[2] * 1.02) return this.whole(); this.zoomBy(Math.exp(-dy * (fine ? .011 : .0019)), { x: e.clientX, y: e.clientY }); if (dy > 0 && this.sel && this.goal.zoom <= 1.001) this.whole();
    }, { passive: false });
    addEventListener('keydown', e => {
      if (!this.active || !this.built || e.target.closest('input, select, textarea') || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.cmd.open')) return;
      const k = e.key, acts = { ArrowRight: () => this.step(1), ArrowLeft: () => this.step(-1), o: () => this.open(), e: () => this.field(), t: () => this.tour(!this.touring), '+': () => this.zoomBy(1.5), '=': () => this.zoomBy(1.5), '-': () => this.zoomBy(1 / 1.5), Escape: () => { if (this.sel) this.whole(); else if (this.goal.zoom > 1.01) { this.home(); this.ui(); } else if (this.chapter) this.pick(this.chapter); else if (this.craft.field) this.field(false); } };
      // the numbers on the drawing: 1 to 16, two digits typed one after the other
      if (/^\d$/.test(k)) { const t = performance.now(), n = (t - (this.digT || -1e9) < 700 ? this.dig * 10 : 0) + +k; this.dig = n > 16 ? +k : n; this.digT = t; const q = SYSTEMS[this.dig - 1]; if (q) { e.preventDefault(); this.touch(); this.select(q.id); } return; }
      const f = acts[k] || acts[k.toLowerCase()] || (k === ' ' && !e.target.closest('button') ? () => this.open() : null); if (!f) return; e.preventDefault(); this.touch(); f();
    });
  }
  /** nearest system within r pixels: a small part next to the pointer beats the hull under it */
  near(x, y, r) { const hit = this.under(x, y), sys = hit && this.systemOf(hit); if (hit && sys !== 'keel') return hit; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, id = this.under(x + Math.cos(a) * r, y + Math.sin(a) * r); if (id && this.systemOf(id) && this.systemOf(id) !== 'keel') return id; } return hit; }
}
