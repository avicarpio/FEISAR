/* ==========================================================
   FEISAR anatomy — the craft: skin, frames and systems as one machine that opens
   ========================================================== */
import * as THREE from 'three';
import { Asm, PARTS } from './kit.js';
import { partMaterial, U } from './stage.js';
import { buildShell, dashed, PANELS } from './shell.js';
import { layDecals } from './decals.js';
import { buildStand } from './parts/keel.js';
import { buildPlumes } from './plume.js';

export const HOVER = .3421;                                 // units the field lifts the craft (0.80 m on the stands → 1.20 m)
export const FLOOR = -.704;                                 // the track under it: emitter faces stand 0.80 m above when docked
const ease = (s, target, dt, w) => {                       // critically damped follow
  const h = Math.min(dt, .05), a = w * w * (target - s.x) - 2 * w * s.v; s.v += a * h; s.x += s.v * h;
  if (Math.abs(target - s.x) < 4e-4 && Math.abs(s.v) < 4e-4) { s.x = target; s.v = 0; return false; }
  return true;
};
const moves = p => p.phantom || p.rot || p.off?.some(v => v);   // panels that go somewhere when the craft opens
const breathe = () => new Promise(r => setTimeout(r));      // lets the page keep animating while parts are modelled

export class Craft {
  constructor(stage) {
    this.stage = stage; this.root = new THREE.Group(); stage.scene.add(this.root);
    this.asm = {}; this.panel = {}; this.open = 0; this.selected = null; this.field = false; this.clock = 0;
    this.f = { x: 0, v: 0 }; this.th = { x: 0, v: 0 }; this.fly = { x: 0, v: 0 }; this.brake = { x: 0, v: 0 }; this.brakeOn = false;
  }
  async build(model, systems, { quality = 1, only = null, progress = () => {} } = {}) {
    const shell = this.shell = buildShell(model, this.stage);
    for (const [id, g] of Object.entries(shell.panels)) { if (!PANELS[id].hinge) this.root.add(g); this.panel[id] = { g, s: { x: 0, v: 0 }, at: 0, target: 0, ...PANELS[id] }; if (g.userData.phantom) this.root.add(g.userData.phantom); }
    this.stage.floor.position.y = FLOOR;
    this.env = shell.envelope;
    { const a = new Asm('stand', { quality }); buildStand(a, FLOOR); const m = partMaterial(); this.stand = new THREE.Mesh(a.root.buf.geometry(), m); this.stand.castShadow = this.stand.receiveShadow = true; this.stage.scene.add(this.stand); }
    await breathe();
    const decals = []; let k = 0;
    for (const sys of systems) {
      if (!sys.build || only && !only.includes(sys.id)) continue;
      const a = new Asm(sys.id, { quality }), from = PARTS.length - 1; a.part(sys.name);
      const t0 = performance.now(); sys.build(a, { env: this.env });
      const g = new THREE.Group(); g.name = sys.id; const spins = [], mats = [], follow = [], riders = []; let tris = 0;
      for (const n of a.nodes) {
        if (!n.buf.count) { n.mesh = null; continue; }
        const m = partMaterial(), mesh = new THREE.Mesh(n.buf.geometry(), m); mesh.castShadow = mesh.receiveShadow = true; mesh.position.copy(n.pivot); n.mesh = mesh; mats.push(m);
        if (n.aboard) { let r = riders.find(r => r.name === n.aboard); if (!r) { r = new THREE.Group(); r.name = n.aboard; r.userData.rider = true; riders.push(r); this.panel[n.aboard].g.add(r); } r.add(mesh); } else g.add(mesh); tris += mesh.geometry.index.count / 3;
        if (n.follow) follow.push({ mesh, ...n.follow });
        if (n.spin) spins.push({ mesh, ...n.spin, a: n.spin.phase });
      }
      (sys.panel ? this.panel[sys.panel].g : this.root).add(g); g.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(g);
      this.asm[sys.id] = { sys, g, spins, mats, follow, riders, box, centre: box.getCenter(new THREE.Vector3()), focus: sys.look ? new THREE.Vector3(...sys.look) : box.getCenter(new THREE.Vector3()), at: sys.at ? new THREE.Vector3(...sys.at) : box.getCenter(new THREE.Vector3()), radius: box.getSize(new THREE.Vector3()).length() / 2, s: { x: 0, v: 0 }, fade: { x: 0, v: 0 }, ids: [from, PARTS.length - 1], tris, ms: performance.now() - t0 };
      decals.push(...a.decals); progress(++k / systems.length); await breathe();
    }
    const by = layDecals(decals, n => n.mesh) || [];
    for (const [host, m] of by) for (const A of Object.values(this.asm)) if (host.parent === A.g || A.riders.includes(host.parent)) A.mats.push(m);
    this.panelMats = {}; for (const [id, p] of Object.entries(this.panel)) { this.panelMats[id] = []; p.g.traverse(o => { if (o.isMesh && !o.parent.userData.rider && !o.parent.parent?.userData.rider) this.panelMats[id].push(o.material); }); p.fade = { x: 0, v: 0 }; }
    this.plumes = buildPlumes(); this.root.add(this.plumes); this.ways = this.travel(); this.root.add(this.ways);
    this.moved = true;
  }
  /** take the skin off (or put it back), one panel after another */
  setOpen(on) {
    if (this.isOpen === on) return; this.isOpen = on;
    const order = Object.keys(PANELS).filter(id => this.panel[id] && moves(PANELS[id])); if (!on) order.reverse();
    order.forEach((id, i) => { const p = this.panel[id]; p.at = this.clock + i * (on ? .3 : .12); p.target = on ? 1 : 0; });
  }
  select(id) { this.selected = this.asm[id] ? id : null; }
  /** keep these systems in full colour and let the rest pale (null: everything) */
  group(ids) { this.kept = ids; }
  /** groups to draw over the ghosts, once those are pale enough */
  front() { const ids = this.selected ? [this.selected] : this.kept; if (!ids) return null; const other = Object.entries(this.asm).find(([id]) => !ids.includes(id)); if (!other || other[1].fade.x < .45) return null; return [...ids.map(id => this.asm[id]).filter(Boolean).flatMap(A => [A.sys.panel ? this.panel[A.sys.panel].g : A.g, ...A.riders]), ...Object.entries(this.panel).filter(([id, p]) => p.with && !p.phantom && ids.includes(p.with)).map(([, p]) => p.g)]; }
  /** does this piece of skin belong to what is chosen? */
  goesWith(id) { const ids = this.selected ? [this.selected] : this.kept || [], p = this.panel[id]; return ids.includes(p.with) || ids.some(k => this.asm[k]?.sys.panel === id); }
  openness() { const l = Object.values(this.panel).filter(p => p.target !== undefined && moves(p)); return l.reduce((s, p) => s + p.s.x, 0) / l.length; }
  /** jump to the end of every movement (leaving the scene) */
  snap() { for (const p of Object.values(this.panel)) { p.at = 0; if (p.s) p.s.want = p.target; } for (let i = 0; i < 240; i++) this.update(1 / 30, {}); }
  setField(on) { this.field = on; }
  /** where a panel stands when it is `e` open: 0 on the craft, 1 at the end of its travel */
  pose(p, e, o) {
    const [x, y, z] = p.off || [0, 0, 0]; o.position.set(x * e, y * e, z * e); o.quaternion.identity();
    if (p.rot) { const [ax, an, pv] = p.rot, v = new THREE.Vector3(...pv); o.quaternion.setFromAxisAngle(new THREE.Vector3(...ax), an * e); o.position.add(v).sub(v.clone().applyQuaternion(o.quaternion)); } return o;
  }
  /** middle of a panel at the end of its travel, wherever it is now */
  centreOf(id, open) { const p = this.panel[id]; p.mid ??= (() => { p.g.updateWorldMatrix(true, true); return new THREE.Box3().setFromObject(p.g).getCenter(new THREE.Vector3()).applyMatrix4(p.g.matrixWorld.clone().invert()); })(); const o = this.pose(p, open ? 1 : 0, new THREE.Object3D()); o.updateMatrix(); return p.mid.clone().applyMatrix4(o.matrix); }
  /** points on the outside of everything, open or shut, thinned out: what the camera has to keep in sight */
  extent(open) {
    const seen = new Set(), out = [], v = new THREE.Vector3(), C = .07; this.root.updateMatrixWorld(true);
    const add = (g, M) => { const inv = g.matrixWorld.clone().invert(); g.traverse(m => { const P = m.isMesh && m.geometry.attributes.position; if (!P) return; const T = M.clone().multiply(inv).multiply(m.matrixWorld), step = 1 + (P.count / 4000 | 0); for (let i = 0; i < P.count; i += step) { v.fromBufferAttribute(P, i).applyMatrix4(T); const k = `${v.x / C | 0},${(v.y + 9) / C | 0},${(v.z + 9) / C | 0}`; if (!seen.has(k)) { seen.add(k); out.push(v.x, v.y, v.z); } } }); };
    for (const p of Object.values(this.panel)) if (!p.hinge) { const o = this.pose(p, open ? 1 : 0, new THREE.Object3D()); o.updateMatrix(); add(p.g, o.matrix); }
    if (open) for (const A of Object.values(this.asm)) if (!A.sys.panel) add(A.g, new THREE.Matrix4()); add(this.stand, new THREE.Matrix4());
    return new Float32Array(out);
  }
  /** dashed lines from a panel back to where it was bolted on */
  travel() {
    const v = new THREE.Vector3(), ways = { sideR: [[0, 1, -.35], [0, -.55, 1], [0, -1, -.6]], nose: [[1, -.3, -3], [-1, -.3, -3], [0, 1, -3]] }, at = [];
    for (const [id, dirs] of Object.entries(ways)) {
      const p = this.panel[id], P = p.g.children[0].geometry.attributes.position, o = this.pose(p, 1, new THREE.Object3D()); o.updateMatrix();
      for (const d of dirs) { let best = -99, q = null; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const k = v.x * d[0] + v.y * d[1] + v.z * d[2]; if (k > best) { best = k; q = v.clone(); } } at.push(q, q.clone().applyMatrix4(o.matrix)); }
    }
    const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(at), dashed()); l.computeLineDistances(); l.renderOrder = 6; l.userData.noPick = true; return l;
  }
  /** rams, gas springs and their clevises follow the panel they are bolted to */
  link() {
    const h = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Quaternion();
    for (const A of Object.values(this.asm)) for (const f of A.follow) {
      const p = this.panel[f.on]; if (!p) continue;
      if (p.hinge) h.fromArray(p.hinge[1]).negate().add(f.head).applyQuaternion(p.g.quaternion).add(a.fromArray(p.hinge[1])); else { p.g.updateMatrix(); h.copy(f.head).applyMatrix4(p.g.matrix); }
      const inside = A.sys.panel === f.on; if (f.side !== 'foot' && !inside) f.mesh.position.copy(h);
      if (f.side === 'ride') { f.mesh.quaternion.copy(p.g.quaternion); continue; }
      q.setFromUnitVectors(a.copy(f.head).sub(f.foot).normalize(), b.copy(h).sub(f.foot).normalize());
      if (inside) f.mesh.quaternion.copy(p.g.quaternion).invert().multiply(q); else f.mesh.quaternion.copy(q);
    }
  }
  /** advance; returns { moving, shadows } */
  update(dt, { calm = false } = {}) {
    this.clock += dt; let moving = false, geo = this.moved; this.moved = false;
    if (calm) dt = .05;
    for (const [id, p] of Object.entries(this.panel)) {
      const want = this.clock >= p.at || calm ? p.target : p.s.want ?? 0; p.s.want = want; if (p.target !== want) moving = true;
      const n = calm ? 60 : 1; for (let i = 0; i < n; i++) if (ease(p.s, want, dt, p.target ? 3.4 : 4.4)) { moving = geo = true; } if (calm && geo) moving = false;
      const e = p.s.x;
      if (p.hinge) { const a = (this.brake?.x || 0) * .96; if (a !== p.a) { p.a = a; p.g.quaternion.setFromAxisAngle(new THREE.Vector3(...p.hinge[0]).normalize(), (id === 'brakeR' ? 1 : -1) * a); geo = true; } continue; }
      if (p.phantom) {                                      // swept off nose to tail, leaving its outline
        const [z0, z1] = p.range ??= (b => [b.min.z - .05, b.max.z + .1])(new THREE.Box3().setFromObject(p.g)), on = e > .001;
        for (const m of this.panelMats[p.g.name]) if (m.userData.cut) m.userData.cut.value = on ? z0 + (z1 - z0) * e : -99;
        p.g.visible = e < .999; p.g.userData.phantom.material.opacity = .55 * Math.max(0, e * 2 - 1); continue;
      }
      if (p.g.userData.glass) p.g.userData.glass.opacity = .42 - .3 * e;      // against the sky the panes look dark: once open they must not hide the machine behind
      this.pose(p, e, p.g);
    }
    { const e = Math.min(this.panel.sideR.s.x, this.panel.nose.s.x), w = this.ways, k = Math.max(0, e * 3 - 2) * (1 - (this.back?.x || 0)); w.material.opacity = .6 * k; w.visible = k > .01; }
    if (geo) this.link();
    for (const [id, A] of Object.entries(this.asm)) {
      const on = this.selected === id, dim = this.selected ? (on ? 0 : 1) : this.kept ? (this.kept.includes(id) ? 0 : 1) : 0;
      if (ease(A.s, on ? 1 : 0, dt, 5)) moving = geo = true;
      if (ease(A.fade, dim, dt, 7)) moving = true;
      const L = A.sys.lift || [0, 0, 0]; A.g.position.set(L[0] * A.s.x, L[1] * A.s.x, L[2] * A.s.x);
      for (const m of A.mats) m.userData.fade.value = A.fade.x;
    }
    for (const [id, p] of Object.entries(this.panel)) { if (ease(p.fade, this.selected || this.kept ? (this.goesWith(id) ? 0 : 1) : 0, dt, 7)) moving = true; for (const m of this.panelMats[id]) if (m.userData.fade) m.userData.fade.value = p.fade.x; }
    // the stands and the shadow step back too when something is chosen
    { const back = this.back ??= { x: 0, v: 0 }; if (ease(back, this.selected || this.kept ? 1 : 0, dt, 7)) moving = true; if (this.stand) this.stand.material.userData.fade.value = back.x; this.stage.floor.material.opacity = .3 - .18 * back.x; }
    // the field and everything it drives
    if (ease(this.f, this.field ? 1 : 0, dt, this.field ? 2.2 : 3)) moving = true;
    if (ease(this.th, this.field ? .62 : 0, dt, 1.8)) moving = true;
    if (ease(this.brake, this.brakeOn ? 1 : 0, dt, 5)) moving = true;
    if (ease(this.fly, this.field ? 1 : 0, dt, this.field ? 1.4 : .8)) moving = true;
    for (const m of this.shell.fieldGlow) { m.emissiveIntensity = .9 * this.f.x; m.opacity = this.f.x; }
    U.uField.value = this.f.x; U.uThrust.value = this.th.x; U.uFly.value = this.fly.x; U.uTime.value = this.clock;
    const live = this.f.x + this.fly.x > .002;
    const was = this.rise; { const up = Math.min(1, Math.max(0, (this.f.x - .35) / .65)), sway = calm || !this.sways ? 0 : up; this.root.position.y = this.rise = HOVER * up + Math.sin(this.clock * 1.7) * .012 * sway; this.root.rotation.z = Math.sin(this.clock * .9) * .006 * sway; }
    this.plumes.visible = this.th.x > .02; if (this.rise !== was) geo = true;
    if (live) {
      moving = true; const v = { fly: this.fly.x, gimbal: 1, fan: this.th.x + this.f.x * .15, pump: this.f.x };
      for (const A of Object.values(this.asm)) for (const s of A.spins) {
        if (s.drive === 'gimbal') s.a = s.phase + Math.sin(this.clock * s.rate) * .22 * this.fly.x; else if (s.drive === 'brake') s.a = s.phase * 0 + this.th.x * s.rate; else s.a += dt * s.rate * Math.PI * 2 * (v[s.drive] ?? 0);
        s.mesh.quaternion.setFromAxisAngle(s.axis, s.a);
      }
    }
    return { moving, geo };
  }
}
