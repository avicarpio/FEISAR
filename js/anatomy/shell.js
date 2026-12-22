/* ==========================================================
   FEISAR anatomy — the skin
   Takes the site's own craft (assets/models/feisar_fx350.glb), cuts it where a maintenance crew would
   open it, and gives every panel real thickness: an inner composite face and a rim. Also reads the
   inside of the hull so frames and stringers can be cut to its true section.
   ========================================================== */
import * as THREE from 'three';
import { PARTS, MAT } from './kit.js';
import { texturedMaterial, partMaterial, windowed, navLit } from './stage.js';

const T = .02;                                             // panel thickness, units (2.3 cm)
/** panels in opening order. `off` is how far each one travels, `rot` [axis, angle, hinge point] how it swings.
 *  `phantom` panels are not carried away: they dissolve and stay as a phantom outline, the draughtsman's
 *  way of showing something that has been taken off. The far side, the tail and the keel pan never move. */
export const PANELS = {
  canopy: { name: 'Canopy', off: [0, 0, 0], rot: [[1, 0, 0], -1.082, [0, 1.146, -.157]] },
  sideR: { name: 'Port flank', off: [2.0, -.46, .4], rot: [[0, 0, 1], -.22, [.6, 0, 0]], with: 'keel' },
  nose: { name: 'Nose cone', off: [0, 0, 2.35], with: 'keel' },
  deck: { name: 'Forward deck', off: [0, 0, 0], phantom: true },
  spine: { name: 'Dorsal spine', off: [0, 0, 0], phantom: true },
  sideL: { name: 'Starboard flank', off: [0, 0, 0], with: 'keel' },
  tail: { name: 'Tail cowl', off: [0, 0, 0], with: 'keel' },
  belly: { name: 'Keel pan', off: [0, 0, 0], with: 'keel' },
  arms: { name: 'Armacall outriggers', off: [0, 0, 0], with: 'outriggers' },
  brakeR: { name: 'Port airbrake', on: 'sideR', hinge: [[.63, -.77, 0], [.665, .645, -.71]], with: 'pods' },
  brakeL: { name: 'Starboard airbrake', on: 'sideL', hinge: [[-.63, -.77, 0], [-.665, .645, -.71]], with: 'pods' },
};

/** the draughtsman's dashed blue line: something that has been taken off, or the way it went */
export function dashed() {
  const m = new THREE.LineDashedMaterial({ color: 0x0047bb, dashSize: .07, gapSize: .035, transparent: true, opacity: 0, depthWrite: false });
  m.onBeforeCompile = sh => { sh.fragmentShader = 'layout(location = 1) out highp vec4 gInfo;\n' + sh.fragmentShader.replace('#include <premultiplied_alpha_fragment>', '#include <premultiplied_alpha_fragment>\n gInfo = vec4(0.);').replace('#include <colorspace_fragment>', ''); }; return m;
}

/* ---------------- geometry helpers ---------------- */
const keyOf = (p, i) => `${p[i * 3].toFixed(3)},${p[i * 3 + 1].toFixed(3)},${p[i * 3 + 2].toFixed(3)}`;
/** triangles of a mesh in craft space with their attributes */
function soup(mesh) {
  const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone(); mesh.updateWorldMatrix(true, false); g.applyMatrix4(mesh.matrixWorld);
  return g;
}
function pickTris(g, keep) {
  const names = ['position', 'normal', 'uv'].filter(n => g.attributes[n]), n = g.attributes.position.count / 3, P = g.attributes.position.array, out = Object.fromEntries(names.map(k => [k, []]));
  for (let t = 0; t < n; t++) {
    const v = P.subarray(t * 9, t * 9 + 9), c = [(v[0] + v[3] + v[6]) / 3, (v[1] + v[4] + v[7]) / 3, (v[2] + v[5] + v[8]) / 3];
    if (keep(c, v, t)) for (const k of names) { const s = g.attributes[k].itemSize * 3; out[k].push(...g.attributes[k].array.subarray(t * s, t * s + s)); }
  }
  const r = new THREE.BufferGeometry(); for (const k of names) r.setAttribute(k, new THREE.BufferAttribute(new Float32Array(out[k]), g.attributes[k].itemSize));
  return r;
}
/** connected pieces of a triangle soup → array of piece index per triangle */
function pieces(g) {
  const P = g.attributes.position.array, n = P.length / 9, id = new Map(), par = [], find = a => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
  const w = Array.from({ length: n * 3 }, (_, i) => { const k = keyOf(P, i); if (!id.has(k)) { id.set(k, par.length); par.push(par.length); } return id.get(k); });
  for (let t = 0; t < n; t++) { par[find(w[t * 3])] = find(w[t * 3 + 1]); par[find(w[t * 3 + 1])] = find(w[t * 3 + 2]); }
  const box = {}; const of = Array.from({ length: n }, (_, t) => find(w[t * 3]));
  of.forEach((c, t) => { const b = box[c] ??= { lo: [9, 9, 9], hi: [-9, -9, -9], n: 0 }; b.n++; for (let i = 0; i < 9; i++) { b.lo[i % 3] = Math.min(b.lo[i % 3], P[t * 9 + i]); b.hi[i % 3] = Math.max(b.hi[i % 3], P[t * 9 + i]); } });
  return { of, box };
}
/** inner face and rim of an open shell, as a kit-style geometry (white composite rim, dark inner face) */
function backing(g, pid) {
  const P = g.attributes.position.array, n = P.length / 9, vn = new Map(), edges = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), N = [];
  for (let t = 0; t < n; t++) {
    a.fromArray(P, t * 9); b.fromArray(P, t * 9 + 3); c.fromArray(P, t * 9 + 6);
    const q = b.clone().sub(a).cross(c.clone().sub(a)); const area = q.length(); if (area < 1e-9) { N.push(null); continue; } q.divideScalar(area); N.push(q);      // the faces of the model all wind outwards
    const corner = [a, b, c].map((p, i) => { const e1 = [b, c, a][i].clone().sub(p).normalize(), e2 = [c, a, b][i].clone().sub(p).normalize(); return Math.acos(Math.max(-1, Math.min(1, e1.dot(e2)))); });
    for (let i = 0; i < 3; i++) { const k = keyOf(P, t * 3 + i), s = vn.get(k) || new THREE.Vector3(); s.addScaledVector(q, corner[i]); vn.set(k, s); const k2 = keyOf(P, t * 3 + (i + 1) % 3), e = k < k2 ? k + '|' + k2 : k2 + '|' + k; edges.has(e) ? edges.get(e).n++ : edges.set(e, { n: 1, i: t * 3 + i, j: t * 3 + (i + 1) % 3 }); }
  }
  const pos = [], nor = [], col = [], mat = [], fx = [], inn = new THREE.Color('#8d959f'), rim = new THREE.Color('#0047bb');
  const at = i => a.fromArray(P, i * 3).clone(), inward = i => { const p = at(i), q = vn.get(keyOf(P, i)); return p.addScaledVector(q.clone().normalize(), -T); };
  const tri = (p, q, r, no, cl, mr) => { for (const v of [p, q, r]) { pos.push(v.x, v.y, v.z); nor.push(no.x, no.y, no.z); col.push(cl.r, cl.g, cl.b); mat.push(...mr, pid); fx.push(cl === inn ? 9 : 0, 0); } };
  for (let t = 0; t < n; t++) if (N[t]) tri(inward(t * 3), inward(t * 3 + 1), inward(t * 3 + 2), N[t].clone().negate(), inn, [.05, .7]);
  for (const e of edges.values()) if (e.n === 1) { const p = at(e.i), q = at(e.j), p2 = inward(e.i), q2 = inward(e.j), no = q.clone().sub(p).cross(p2.clone().sub(p)).normalize(); tri(p, q, q2, no, rim, [0, .6]); tri(p, q2, p2, no, rim, [0, .6]); }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); r.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); r.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); r.setAttribute('aMat', new THREE.Float32BufferAttribute(mat, 3)); r.setAttribute('aFx', new THREE.Float32BufferAttribute(fx, 2));
  return r;
}

/* ---------------- the hull's inside, for frames and checks ---------------- */
export class Envelope {
  constructor(tris) { this.t = tris; }                      // flat array, 9 numbers per triangle
  /** first wall met from (0, cy) at each of `n` directions in the plane z: [[x, y], …] */
  section(z, { cy = .35, n = 96, inset = T + .004 } = {}) {
    const seg = [], t = this.t;
    for (let k = 0; k < t.length; k += 9) { const q = []; for (let e = 0; e < 3; e++) { const i = k + e * 3, j = k + ((e + 1) % 3) * 3, za = t[i + 2] - z, zb = t[j + 2] - z; if (za * zb < 0) { const f = za / (za - zb); q.push([t[i] + (t[j] - t[i]) * f, t[i + 1] + (t[j + 1] - t[i + 1]) * f]); } } if (q.length === 2) seg.push(q); }
    const hit = (dx, dy) => { let best = Infinity; for (const [a, b] of seg) { const ex = b[0] - a[0], ey = b[1] - a[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue; const wx = a[0], wy = a[1] - cy, s = (wx * ey - wy * ex) / den, u = (wx * dy - wy * dx) / den; if (s > .02 && u >= -.002 && u <= 1.002 && s < best) best = s; } return best; };
    const out = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a), d = hit(dx, dy); if (d < 9) out.push([dx * (d - inset / Math.max(.35, 1)), cy + dy * (d - inset)]); }
    return out;
  }
  /** height of the lowest skin above and the highest skin below a point */
  span(x, y, z) { let lo = -Infinity, hi = Infinity; const t = this.t; for (let k = 0; k < t.length; k += 9) { const ax = t[k], ay = t[k + 1], az = t[k + 2], bx = t[k + 3], by = t[k + 4], bz = t[k + 5], cx = t[k + 6], cy = t[k + 7], cz = t[k + 8], d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-9) continue; const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d; if (u < 0 || v < 0 || u + v > 1) continue; const h = u * ay + v * by + (1 - u - v) * cy; h >= y ? hi = Math.min(hi, h) : lo = Math.max(lo, h); } return [lo, hi]; }
}

/* ---------------- build ---------------- */
/** `model` is the craft's scene graph as loaded, at rest */
export function buildShell(model, stage) {
  const src = {}; model.updateMatrixWorld(true); model.traverse(o => { if (o.isMesh) src[o.name] = { g: soup(o), m: o.material }; });
  const body = src.hull.m, hp = pieces(src.hull.g), HB = c => hp.box[hp.of[c]];
  const isFunnel = b => b.lo[2] < -.7 && b.hi[2] < -.6 && b.lo[2] > -1.75 && b.n < 30;                 // the intakes are rebuilt as real ducts
  const spineTri = v => Math.min(v[2], v[5], v[8]) > -2.12 && Math.min(v[1], v[4], v[7]) > .55;
  // a flank without its airbrake (its own plate) and without the outrigger, which is bolted to the frame and stays
  const isArm = b => b.lo[1] > .28 && b.hi[1] < .47 && b.hi[2] < .54;
  const flank = (s, want) => { const g = src['side_' + s].g, p = pieces(g); return pickTris(g, (c, v, t) => { const b = p.box[p.of[t]], out = [0, 3, 6].every(i => Math.abs(v[i]) * .76 + v[i + 1] * .65 > .9); return (isArm(b) ? 'arm' : isFunnel(b) ? (out ? 'brake' : 'well') : 'skin') === want; }); };
  // two ledges behind the rear hoop belong to the flanks: they must not swing up with the canopy
  const ledge = v => v[2] < -.139 && v[5] < -.139 && v[8] < -.139 && Math.min(Math.abs(v[0]), Math.abs(v[3]), Math.abs(v[6])) > .3, cf = src.canopy_frame;
  const parts = {
    nose: [[src.nose.g, body]],
    deck: [[pickTris(src.hull.g, (c, v, t) => HB(t).n < 60 && HB(t).lo[2] > .9), body]],
    spine: [[pickTris(src.hull.g, (c, v, t) => HB(t).n > 60 && spineTri(v)), body]],
    tail: [[pickTris(src.hull.g, (c, v, t) => HB(t).n > 60 && !spineTri(v) && c[2] < -1.9 && Math.abs(c[0]) < .36 && c[1] > .02), body], [pickTris(src.rear.g, c => Math.abs(c[0]) < .3), src.rear.m]],
    belly: [[pickTris(src.hull.g, (c, v, t) => HB(t).n > 60 && !spineTri(v) && !(c[2] < -1.9 && Math.abs(c[0]) < .36 && c[1] > .02)), body], [pickTris(src.rear.g, c => Math.abs(c[0]) >= .3), src.rear.m]],
    sideR: [[flank('R', 'skin'), body], [pickTris(cf.g, (c, v) => ledge(v) && c[0] > 0), cf.m]], sideL: [[flank('L', 'skin'), body], [pickTris(cf.g, (c, v) => ledge(v) && c[0] < 0), cf.m]],
    brakeR: [[flank('R', 'brake'), body]], brakeL: [[flank('L', 'brake'), body]], arms: [[flank('R', 'arm'), body], [flank('L', 'arm'), body]],
    canopy: [[pickTris(cf.g, (c, v) => !ledge(v)), cf.m]],
  };
  // glow strips travel with the panel they are painted on
  const glow = pieces(src.glow.g), GP = src.glow.g.attributes.position.array, home = {};
  const near = b => { const c = [0, 1, 2].map(i => (b.lo[i] + b.hi[i]) / 2); let best = 'belly', bd = 9; for (const [id, list] of Object.entries(parts)) for (const [g] of list) { const p = g.attributes.position.array; for (let k = 0; k < p.length; k += 9) { const m = [0, 1, 2].map(i => (p[k + i] + p[k + 3 + i] + p[k + 6 + i]) / 3), d = Math.hypot(...m.map((x, i) => x - c[i])) - .25 * Math.cbrt(1); for (const q of [0, 3, 6]) { const e = Math.min(d, Math.hypot(p[k + q] - c[0], p[k + q + 1] - c[1], p[k + q + 2] - c[2])); if (e < bd) { bd = e; best = id; } } } } return best; };
  const atJet = b => b.lo[2] < -2.9 && Math.hypot(Math.abs(b.lo[0] + b.hi[0]) / 2 - .66, (b.lo[1] + b.hi[1]) / 2 - .155) < .03;      // the inner lamp of each pair gives its place to the jet
  for (const [c, b] of Object.entries(glow.box)) home[c] = atJet(b) || isFunnel(b) || (b.lo[1] > .7 && b.hi[2] < 1) ? null : near(b);

  const panels = {}, solid = []; let base = PARTS.length;
  for (const [id, list] of Object.entries(parts)) {
    const group = new THREE.Group(); group.name = id; const pid = PARTS.length; PARTS.push({ asm: 'hull', name: PANELS[id].name, note: '' });
    const pickM = stage.pickMaterial(pid), win = id === 'belly' ? windowed : m => m; win(pickM);
    for (const [g, m] of list) {
      if (!g.attributes.position.count) continue;
      const mm = texturedMaterial(m.clone(), pid); mm.side = THREE.DoubleSide; mm.envMapIntensity = .6; if (mm.normalScale) mm.normalScale.setScalar(.35);
      win(mm); const front = new THREE.Mesh(g, mm); front.castShadow = front.receiveShadow = true; front.userData.pick = pickM; group.add(front);
      if (id !== 'arms') { const back = new THREE.Mesh(backing(g, pid), win(partMaterial())); back.castShadow = back.receiveShadow = true; if (id === 'belly') back.userData.pick = pickM; group.add(back); }      // the arms are closed boxes, nobody sees their inside
      if (!['canopy', 'arms'].includes(id)) solid.push(...g.attributes.position.array);
    }
    if (PANELS[id].phantom) {
      const e = new THREE.EdgesGeometry(list[0][0], 24), m = dashed();
      const l = new THREE.LineSegments(e, m); l.computeLineDistances(); l.renderOrder = 6; l.userData.noPick = true; group.userData.phantom = l;
    }
    if (PANELS[id].hinge) { const [, pv] = PANELS[id].hinge; for (const o of group.children) o.geometry.translate(-pv[0], -pv[1], -pv[2]); group.position.set(...pv); panels[PANELS[id].on].add(group); }
    panels[id] = group;
  }
  // canopy glass
  const glassPid = PARTS.length; PARTS.push({ asm: 'canopy', name: 'Canopy glass', note: 'Laminated Torino glass, 9 mm' });
  const glass = new THREE.Mesh(src.canopy_glass.g, texturedMaterial(new THREE.MeshStandardMaterial({ color: 0x18344f, transparent: true, opacity: .42, roughness: .06, metalness: .1, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.6 }), glassPid));
  glass.userData.pick = stage.pickMaterial(glassPid); glass.renderOrder = 5; panels.canopy.add(glass); panels.canopy.userData.glass = glass.material;
  const fieldGlow = [];                                    // the strip round the belly windows: lit by the field, dark without it
  for (const id of Object.keys(parts)) {
    const g = pickTris(src.glow.g, (c, v, t) => home[glow.of[t]] === id); if (!g.attributes.position.count) continue;
    const m = src.glow.m.clone(); m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = 0; m.polygonOffsetUnits = -2; m.side = THREE.FrontSide; m.emissiveIntensity = .9;
    if (PANELS[id].hinge) g.translate(...PANELS[id].hinge[1].map(v => -v)); const tm = navLit(texturedMaterial(m, 0)); if (id === 'belly') { windowed(tm); fieldGlow.push(tm); } const s = new THREE.Mesh(g, tm); s.userData.noPick = true; s.renderOrder = 2; panels[id].add(s);
  }
  return { panels, fieldGlow, envelope: new Envelope(new Float32Array(solid)), ids: [base, PARTS.length - 1] };
}
