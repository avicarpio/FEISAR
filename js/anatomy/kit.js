/* ==========================================================
   FEISAR anatomy — modelling kit
   Every assembly of the FX350 is modelled in code with these primitives. An Asm merges
   everything it is given into one buffer per moving node, with per-vertex material data,
   so a whole assembly costs one draw call however many parts it has.

   Units are the craft model's own: 1 unit = 1.17 m, x to port (+) / starboard (−), y up, z forward (nose).
   ========================================================== */
import * as THREE from 'three';

/* ---------------- materials: colour, metalness, roughness ---------------- */
export const MAT = {
  white: ['#eef1f5', 0, .5], shell: ['#dfe5ec', 0, .55], grey: ['#aeb8c4', .1, .5], slate: ['#5b6675', .2, .5],
  dark: ['#2a313c', .15, .55], black: ['#14181f', .1, .6], carbon: ['#1c2129', .25, .42],
  steel: ['#c3cad3', .85, .3], titan: ['#97a0ab', .8, .38], gun: ['#59626e', .8, .4],
  copper: ['#cf7a45', .85, .32], brass: ['#d9ac4b', .85, .3], gold: ['#e8b93e', .7, .28],
  blue: ['#0a4fc4', 0, .45], teal: ['#2b98cf', 0, .45], yellow: ['#f7c412', 0, .5], red: ['#d8323c', 0, .5], orange: ['#ee7d1c', 0, .5],
  rubber: ['#23272e', 0, .85], fabric: ['#39434f', 0, .95], leather: ['#1f2a3d', 0, .7], ceramic: ['#f4efe4', 0, .7], pcb: ['#0f5a4a', .1, .5],
  plasma: ['#b05cff', 0, .3], amber: ['#ffb000', 0, .4], cyan: ['#59c3e6', 0, .4], lens7: ['#0b2a1a', .2, .1], skin: ['#caa184', 0, .7], screen: ['#07142c', 0, .25], lens: ['#101a2e', .3, .08],
};
const LINEAR = Object.fromEntries(Object.entries(MAT).map(([k, [hex, m, r]]) => { const c = new THREE.Color(hex); return [k, [c.r, c.g, c.b, m, r]]; }));

/* ---------------- small vector helpers ---------------- */
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const vec = p => (p.isVector3 ? p.clone() : new THREE.Vector3(p[0], p[1], p[2]));
export const mix3 = (a, b, t) => vec(a).lerp(vec(b), t);
export const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
const TAU = Math.PI * 2;
/** An orthonormal frame [u, v, w] with w along `axis`. */
export function frame(axis, up) {
  const w = vec(axis).normalize();
  let r = up ? vec(up) : Math.abs(w.y) > .9 ? V(0, 0, 1) : V(0, 1, 0);
  const u = r.clone().cross(w);
  if (u.lengthSq() < 1e-9) u.copy(Math.abs(w.x) > .9 ? V(0, 1, 0) : V(1, 0, 0)).cross(w);
  u.normalize();
  const v = w.clone().cross(u).normalize();
  return [u, v, w];
}

/* ---------------- sub-part registry: every named thing that can be pointed at ---------------- */
export const PARTS = [{ asm: null, name: '' }];

/* ---------------- one merged buffer ---------------- */
class Buf {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.f = []; this.i = []; this.count = 0; }
  vert(x, y, z, nx, ny, nz, mat, id, fx, fy) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(mat[0], mat[1], mat[2]); this.m.push(mat[3], mat[4], id); this.f.push(fx, fy);
    return this.count++;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 3));
    g.setAttribute('aMat', new THREE.BufferAttribute(new Float32Array(this.m), 3));
    g.setAttribute('aFx', new THREE.BufferAttribute(new Float32Array(this.f), 2));
    g.setIndex(new THREE.BufferAttribute(this.count > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1));
    this.p = this.n = this.c = this.m = this.f = this.i = null;
    return g;
  }
}

/**
 * One assembly. `quality` 0..1 scales the segment counts (phones build lighter geometry).
 * All primitives take world (craft) coordinates and an options object:
 *   mat    material name (see MAT)
 *   fx     what it does when the craft runs: 0 nothing · 1 field winding (glows violet) · 2 power line (amber pulses
 *          run along it) · 3 plasma (violet-white, grows with thrust) · 4 display or lamp (cyan, always on) ·
 *          5 coolant line (cyan pulses) · 6 data line (white pulses) · 7 sensor eye (green)
 */
export class Asm {
  constructor(id, { quality = 1 } = {}) {
    this.id = id; this.q = quality;
    this.root = { name: 'fixed', buf: new Buf(), pivot: V(0, 0, 0), spin: null };
    this.nodes = [this.root]; this.cur = this.root;
    this.decals = []; this.lights = [];
    this.part('');
  }
  /** Start a named sub-part: everything after it is pointed at, outlined and described as this. */
  part(name, note = '') {
    this.pid = PARTS.length;
    PARTS.push({ asm: this.id, name, note });
    return this;
  }
  /** sides of a round part; on phones a part a few millimetres wide gets fewer */
  seg(n, R = 1) { return Math.max(this.q < .6 && R < .02 ? 5 : 6, Math.round(n * (.45 + .55 * this.q) * (this.q < .6 ? Math.min(1, .45 + R * 4) : 1))); }
  /** Build a moving node: geometry added inside `fn` turns about `pivot` round `axis`.
   *  drive: 'fly' (Tru-Fly), 'gimbal', 'fan', 'pump', 'brake'; rate: turns per second at full drive (slowed for the eye). */
  spin(pivot, axis, { drive = 'fan', rate = 1, phase = 0 } = {}, fn) {
    const node = { name: drive, buf: new Buf(), pivot: vec(pivot), spin: { axis: vec(axis).normalize(), drive, rate, phase } };
    const prev = this.cur; this.nodes.push(node); this.cur = node; fn(this); this.cur = prev;
    return this;
  }
  /** Everything modelled inside `fn` is bolted to the panel `on` and leaves with it when the craft opens. */
  aboard(on, fn) {
    const node = { name: 'aboard', buf: new Buf(), pivot: V(0, 0, 0), spin: null, aboard: on }, prev = this.cur, was = this.rides;
    this.nodes.push(node); this.cur = node; this.rides = on; fn(this); this.cur = prev; this.rides = was;
    return this;
  }
  /** Something that follows a panel (`on`, see PANELS in shell.js). Everything is modelled with the panel shut.
   *  side 'foot': turns about `foot`, always aimed at the point `head` of the panel (the body of a ram or a gas spring)
   *  side 'head': hangs on that point and is aimed back at the foot (its rod) · side 'ride': moves as if screwed to the panel */
  follow(on, foot, head, side, fn) {
    const node = { name: 'follow', buf: new Buf(), pivot: vec(side === 'foot' ? foot : head), spin: null, aboard: this.rides, follow: { on, foot: vec(foot), head: vec(head), side } };
    const prev = this.cur; this.nodes.push(node); this.cur = node; fn(this); this.cur = prev;
    return this;
  }

  /* -------- raw geometry -------- */
  /** positions/normals (flat arrays) + index, already in craft space */
  raw(pos, nor, idx, { mat = 'grey', fx = 0, coord = null } = {}) {
    const b = this.cur.buf, o = this.cur.pivot, m = LINEAR[mat] || LINEAR.grey, base = b.count;
    if (!LINEAR[mat]) console.warn('anatomy: unknown material', mat);
    for (let k = 0; k < pos.length; k += 3) b.vert(pos[k] - o.x, pos[k + 1] - o.y, pos[k + 2] - o.z, nor[k], nor[k + 1], nor[k + 2], m, this.pid, fx, coord ? coord[k / 3] : 0);
    for (let k = 0; k < idx.length; k++) b.i.push(base + idx[k]);
    return this;
  }
  /** Any THREE geometry, placed by a Matrix4 */
  mesh(geo, matrix, opt = {}) {
    const g = geo.clone(); if (matrix) g.applyMatrix4(matrix);
    if (!g.attributes.normal) g.computeVertexNormals();
    const idx = g.index ? g.index.array : Array.from({ length: g.attributes.position.count }, (_, i) => i);
    this.raw(g.attributes.position.array, g.attributes.normal.array, idx, opt); g.dispose();
    return this;
  }

  /* -------- box with chamfered edges -------- */
  /** c centre, s [x,y,z] sizes; r chamfer; dir/up orient it (local z along dir, local y towards up) */
  box(c, s, { r, mat = 'grey', dir, up, fx = 0 } = {}) {
    const h = [s[0] / 2, s[1] / 2, s[2] / 2], k = this.q < .6 && Math.min(...s) < .035 ? 0 : Math.min(r ?? Math.min(...s) * .12, ...h.map(v => v * .98));
    const [u, v, w] = dir ? frame(dir, up) : [X, Y, Z], O = vec(c);
    const P = (x, y, z) => [O.x + u.x * x + v.x * y + w.x * z, O.y + u.y * x + v.y * y + w.y * z, O.z + u.z * x + v.z * y + w.z * z];
    const pos = [], nor = [], idx = []; let n = 0;
    const face = (pts, nx, ny, nz) => {
      const l = Math.hypot(nx, ny, nz), q = [(u.x * nx + v.x * ny + w.x * nz) / l, (u.y * nx + v.y * ny + w.y * nz) / l, (u.z * nx + v.z * ny + w.z * nz) / l];
      const a = pts.map(p => P(...p));
      const e1 = [a[1][0] - a[0][0], a[1][1] - a[0][1], a[1][2] - a[0][2]], e2 = [a[2][0] - a[0][0], a[2][1] - a[0][1], a[2][2] - a[0][2]];
      const out = (e1[1] * e2[2] - e1[2] * e2[1]) * q[0] + (e1[2] * e2[0] - e1[0] * e2[2]) * q[1] + (e1[0] * e2[1] - e1[1] * e2[0]) * q[2];
      a.forEach(p => { pos.push(...p); nor.push(...q); });
      for (let t = 1; t < a.length - 1; t++) out > 0 ? idx.push(n, n + t, n + t + 1) : idx.push(n, n + t + 1, n + t);
      n += a.length;
    };
    const [a, b, d] = h, A = a - k, B = b - k, D = d - k;
    for (const q of [-1, 1]) { face([[-A, -B, q * d], [A, -B, q * d], [A, B, q * d], [-A, B, q * d]], 0, 0, q); face([[-A, q * b, -D], [A, q * b, -D], [A, q * b, D], [-A, q * b, D]], 0, q, 0); face([[q * a, -B, -D], [q * a, B, -D], [q * a, B, D], [q * a, -B, D]], q, 0, 0); }
    if (k > 1e-5) for (const q of [-1, 1]) for (const t of [-1, 1]) {
      face([[-A, q * b, t * D], [A, q * b, t * D], [A, q * B, t * d], [-A, q * B, t * d]], 0, q, t);
      face([[q * a, -B, t * D], [q * a, B, t * D], [q * A, B, t * d], [q * A, -B, t * d]], q, 0, t);
      face([[q * a, t * B, -D], [q * a, t * B, D], [q * A, t * b, D], [q * A, t * b, -D]], q, t, 0);
      for (const e of [-1, 1]) face([[q * a, t * B, e * D], [q * A, t * b, e * D], [q * A, t * B, e * d]], q, t, e);
    }
    return this.raw(pos, nor, idx, { mat, fx });
  }

  /* -------- turned bodies -------- */
  /** profile [[s, r], …] along `axis` from `o`; corners sharper than ~32° stay crisp, the rest shade smoothly.
   *  arc [a0, a1] in radians cuts a sector (its walls are closed). */
  lathe(o, axis, profile, { mat = 'grey', seg = 32, arc = null, fx = 0, up } = {}) {
    const [u, v, w] = frame(axis, up), O = vec(o), N = this.seg(seg, Math.max(...profile.map(p => p[1]))), a0 = arc ? arc[0] : 0, a1 = arc ? arc[1] : TAU;
    const pos = [], nor = [], idx = []; let n = 0;
    const segN = []; for (let k = 0; k < profile.length - 1; k++) { const ds = profile[k + 1][0] - profile[k][0], dr = profile[k + 1][1] - profile[k][1], l = Math.hypot(ds, dr) || 1; segN.push([-dr / l, ds / l]); }
    // outward: the profile may run either way; keep normals pointing away from the enclosed area
    let area = 0; for (let k = 0; k < profile.length - 1; k++) area += (profile[k + 1][0] - profile[k][0]) * (profile[k + 1][1] + profile[k][1]);
    const flip = area < 0 ? -1 : 1;
    const ring = (s, r, ns, nr) => {
      for (let j = 0; j <= N; j++) {
        const a = a0 + (a1 - a0) * j / N, c = Math.cos(a), t = Math.sin(a);
        const dx = u.x * c + v.x * t, dy = u.y * c + v.y * t, dz = u.z * c + v.z * t;
        pos.push(O.x + w.x * s + dx * r, O.y + w.y * s + dy * r, O.z + w.z * s + dz * r);
        nor.push(w.x * ns + dx * nr, w.y * ns + dy * nr, w.z * ns + dz * nr);
      }
      n += N + 1; return n - N - 1;
    };
    for (let k = 0; k < segN.length; k++) {
      const [s0, r0] = profile[k], [s1, r1] = profile[k + 1];
      if (Math.abs(s0 - s1) < 1e-7 && Math.abs(r0 - r1) < 1e-7) continue;
      const blend = (i, j) => { const A = segN[i], B = segN[j]; if (!B || A[0] * B[0] + A[1] * B[1] < .85) return A; const l = Math.hypot(A[0] + B[0], A[1] + B[1]); return [(A[0] + B[0]) / l, (A[1] + B[1]) / l]; };
      const n0 = blend(k, k - 1), n1 = blend(k, k + 1);
      const A = ring(s0, r0, n0[0] * flip, n0[1] * flip), B = ring(s1, r1, n1[0] * flip, n1[1] * flip);
      for (let j = 0; j < N; j++) flip > 0 ? idx.push(A + j, A + j + 1, B + j, B + j, A + j + 1, B + j + 1) : idx.push(A + j, B + j, A + j + 1, B + j, B + j + 1, A + j + 1);
    }
    if (arc) for (const [a, sgn] of [[a0, -1], [a1, 1]]) {
      const c = Math.cos(a), t = Math.sin(a), d = u.clone().multiplyScalar(c).addScaledVector(v, t), q = u.clone().multiplyScalar(-t).addScaledVector(v, c).multiplyScalar(sgn);
      const tri = THREE.ShapeUtils.triangulateShape(profile.map(p => new THREE.Vector2(p[0], p[1])), []), base = n;
      for (const [s, r] of profile) { const p = O.clone().addScaledVector(w, s).addScaledVector(d, r); pos.push(p.x, p.y, p.z); nor.push(q.x, q.y, q.z); n++; }
      for (const f of tri) { const [i, j, k] = f, p = m => V(pos[(base + m) * 3], pos[(base + m) * 3 + 1], pos[(base + m) * 3 + 2]); const g = p(j).sub(p(i)).cross(p(k).sub(p(i))).dot(q); g > 0 ? idx.push(base + i, base + j, base + k) : idx.push(base + i, base + k, base + j); }
    }
    return this.raw(pos, nor, idx, { mat, fx });
  }
  /** Solid cylinder (or cone, r1) between two points, chamfered ends */
  cyl(p0, p1, r, { r1 = r, mat = 'grey', seg = 24, ch, fx = 0 } = {}) {
    const a = vec(p0), d = vec(p1).sub(a), L = d.length(); if (L < 1e-6) return this;
    const k = Math.min(ch ?? Math.min(r, r1) * .12, L * .3, Math.min(r, r1) * .5);
    return this.lathe(a, d, [[0, 0], [0, r - k], [k, r], [L - k, r1], [L, r1 - k], [L, 0]], { mat, seg, fx });
  }
  /** Hollow pipe section between two points */
  sleeve(p0, p1, rIn, rOut, { mat = 'grey', seg = 32, arc = null, fx = 0, up } = {}) {
    const a = vec(p0), d = vec(p1).sub(a), L = d.length(), k = Math.min((rOut - rIn) * .25, L * .2);
    return this.lathe(a, d, [[0, rIn], [0, rOut - k], [k, rOut], [L - k, rOut], [L, rOut - k], [L, rIn], [0, rIn]], { mat, seg, arc, fx, up });
  }
  ball(c, r, { mat = 'grey', seg = 20, squash = 1, axis = [0, 1, 0], fx = 0 } = {}) {
    const p = []; for (let k = 0; k <= 10; k++) { const a = -Math.PI / 2 + Math.PI * k / 10; p.push([Math.sin(a) * r * squash, Math.max(0, Math.cos(a) * r)]); }
    return this.lathe(c, axis, p, { mat, seg, fx });
  }
  torus(c, axis, R, r, { mat = 'grey', seg = 40, sides = 10, arc = null, fx = 0 } = {}) {
    const [u, v] = frame(axis), O = vec(c), N = this.seg(seg), pts = [], a0 = arc ? arc[0] : 0, a1 = arc ? arc[1] : TAU;
    for (let j = 0; j <= N; j++) { const a = a0 + (a1 - a0) * j / N; pts.push(O.clone().addScaledVector(u, Math.cos(a) * R).addScaledVector(v, Math.sin(a) * R)); }
    return this.sweep(pts, r, { mat, sides, closed: !arc, fx });
  }

  /* -------- swept bodies -------- */
  /** Tube through exact points (already smooth). radius may be a function of the length share 0..1 */
  sweep(pts, r, { mat = 'grey', sides = 10, closed = false, caps = true, fx = 0 } = {}) {
    const n = pts.length, M = Math.max(5, Math.round(sides * (.6 + .4 * this.q))), rad = typeof r === 'function' ? r : () => r;
    const T = pts.map((p, i) => { const a = pts[closed ? (i - 1 + n - 1) % (n - 1) : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % (n - 1) : Math.min(n - 1, i + 1)]; return b.clone().sub(a).normalize(); });
    const len = [0]; for (let i = 1; i < n; i++) len.push(len[i - 1] + pts[i].distanceTo(pts[i - 1]));
    const L = len[n - 1] || 1;
    let [u] = frame(T[0]); const U = [u.clone()];
    for (let i = 1; i < n; i++) { u = u.clone().addScaledVector(T[i], -u.dot(T[i])); u.lengthSq() < 1e-8 ? [u] = frame(T[i]) : u.normalize(); U.push(u.clone()); }
    if (closed) {                                                    // spread the closing twist
      const end = U[n - 1], a = Math.atan2(end.clone().cross(U[0]).dot(T[0]), end.dot(U[0]));
      for (let i = 0; i < n; i++) U[i].applyAxisAngle(T[i], a * i / (n - 1));
    }
    const pos = [], nor = [], idx = [], co = [];
    for (let i = 0; i < n; i++) {
      const v = T[i].clone().cross(U[i]), R = rad(len[i] / L, len[i]);
      for (let j = 0; j <= M; j++) { const a = j / M * TAU, c = Math.cos(a), s = Math.sin(a), nx = U[i].x * c + v.x * s, ny = U[i].y * c + v.y * s, nz = U[i].z * c + v.z * s; pos.push(pts[i].x + nx * R, pts[i].y + ny * R, pts[i].z + nz * R); nor.push(nx, ny, nz); co.push(len[i]); }
      if (i < n - 1) for (let j = 0; j < M; j++) { const A = i * (M + 1) + j, B = A + M + 1; idx.push(A, A + 1, B, B, A + 1, B + 1); }
    }
    if (caps && !closed) for (const [i, s] of [[0, -1], [n - 1, 1]]) {
      const base = pos.length / 3, v = T[i].clone().cross(U[i]), R = rad(i ? 1 : 0, len[i]);
      pos.push(pts[i].x, pts[i].y, pts[i].z); nor.push(T[i].x * s, T[i].y * s, T[i].z * s); co.push(len[i]);
      for (let j = 0; j <= M; j++) { const a = j / M * TAU, q = pts[i].clone().addScaledVector(U[i], Math.cos(a) * R).addScaledVector(v, Math.sin(a) * R); pos.push(q.x, q.y, q.z); nor.push(T[i].x * s, T[i].y * s, T[i].z * s); co.push(len[i]); if (j) s > 0 ? idx.push(base, base + j, base + j + 1) : idx.push(base, base + j + 1, base + j); }
    }
    return this.raw(pos, nor, idx, { mat, fx, coord: co });
  }
  /** Rigid pipe: straight legs with rounded corners (bend = corner radius) */
  pipe(ctrl, r, { bend = r * 3, mat = 'steel', sides = 12, fx = 0, ends = 0, endMat } = {}) {
    const pts = this.route(ctrl, bend); this.sweep(pts, r, { mat, sides, fx });
    if (ends) for (const [p, q] of [[pts[0], pts[1]], [pts[pts.length - 1], pts[pts.length - 2]]]) { const d = q.clone().sub(p).normalize(); this.cyl(p, p.clone().addScaledVector(d, r * 1.6), r * ends, { mat: endMat || mat, seg: 6, ch: r * .2 }); }
    return this;
  }
  /** Flexible cable: a smooth curve through the control points */
  cable(ctrl, r, { mat = 'rubber', sides = 8, fx = 0, plugs = false, tension = .5 } = {}) {
    const c = new THREE.CatmullRomCurve3(ctrl.map(vec), false, 'catmullrom', tension), pts = c.getSpacedPoints(Math.max(8, Math.round(c.getLength() / .022 * (.5 + .5 * this.q)))); this.sweep(pts, r, { mat, sides, fx });
    if (plugs) for (const [p, q] of [[pts[0], pts[2]], [pts[pts.length - 1], pts[pts.length - 3]]]) { const d = q.clone().sub(p).normalize(); this.cyl(p, p.clone().addScaledVector(d, r * 4.5), r * 1.7, { mat: 'gun', seg: 12 }); this.cyl(p.clone().addScaledVector(d, r * 4.5), p.clone().addScaledVector(d, r * 7), r * 1.35, { mat: 'rubber', seg: 12 }); }
    return this;
  }
  /** Corrugated hose */
  hose(ctrl, r, { mat = 'rubber', pitch = r * .9, sides = 12, fx = 0 } = {}) {
    const c = new THREE.CatmullRomCurve3(ctrl.map(vec)), L = c.getLength(), n = Math.max(12, Math.round(L / pitch * 4 * (.6 + .4 * this.q))), pts = c.getSpacedPoints(n);
    return this.sweep(pts, (s, l) => r * (1 + .11 * Math.cos(l / pitch * TAU)), { mat, sides, fx });
  }
  /** A loom: `n` cables running side by side along one route, tied every `tie` units */
  loom(ctrl, n, r, { mats = ['rubber'], tie = .28, tieMat = 'yellow', fx = 0 } = {}) {
    const c = new THREE.CatmullRomCurve3(ctrl.map(vec)), L = c.getLength(), m = Math.max(8, Math.round(L / .03 * (.5 + .5 * this.q))), P = c.getSpacedPoints(m), F = c.computeFrenetFrames(m, false);
    let [u] = frame(F.tangents[0]); const R = n === 1 ? 0 : r * (n < 4 ? 1.12 : n < 7 ? 1.95 : 2.5), U = [];
    for (let i = 0; i <= m; i++) { const t = F.tangents[i]; u = u.clone().addScaledVector(t, -u.dot(t)).normalize(); U.push([u, t.clone().cross(u)]); }
    for (let k = 0; k < n; k++) { const inner = n >= 7 && k === n - 1, a = k / (n >= 7 ? n - 1 : n) * TAU, rr = inner ? 0 : R; this.sweep(P.map((p, i) => p.clone().addScaledVector(U[i][0], Math.cos(a + i / m * 1.2) * rr).addScaledVector(U[i][1], Math.sin(a + i / m * 1.2) * rr)), r, { mat: mats[k % mats.length], sides: 7, fx }); }
    if (tie) for (let s = tie / 2; s < L - tie * .2; s += tie) { const t = s / L, p = c.getPointAt(t), d = c.getTangentAt(t); this.cyl(p.clone().addScaledVector(d, -r * .8), p.clone().addScaledVector(d, r * .8), R + r * 1.35, { mat: tieMat, seg: 14 }); }
    return this;
  }
  /** Helical winding */
  coil(o, axis, R, r, length, turns, { mat = 'copper', sides = 7, fx = 0, r1 = R } = {}) {
    const [u, v, w] = frame(axis), O = vec(o), n = Math.round(turns * this.seg(26)), pts = [];
    for (let i = 0; i <= n; i++) { const t = i / n, a = t * turns * TAU, q = R + (r1 - R) * t; pts.push(O.clone().addScaledVector(w, t * length).addScaledVector(u, Math.cos(a) * q).addScaledVector(v, Math.sin(a) * q)); }
    return this.sweep(pts, r, { mat, sides, fx });
  }
  /** Control points → polyline with circular corners */
  route(ctrl, bend) {
    const c = ctrl.map(vec), out = [c[0]];
    for (let i = 1; i < c.length - 1; i++) {
      const a = c[i - 1].clone().sub(c[i]), b = c[i + 1].clone().sub(c[i]), la = a.length(), lb = b.length(); a.divideScalar(la); b.divideScalar(lb);
      const th = Math.acos(Math.max(-1, Math.min(1, a.dot(b)))); if (th > 3.1) { out.push(c[i]); continue; }
      const d = Math.min(bend / Math.tan(th / 2), la * .49, lb * .49), R = d * Math.tan(th / 2), n = Math.max(3, Math.round((Math.PI - th) * 5));
      const ctr = c[i].clone().addScaledVector(a.clone().add(b).normalize(), R / Math.sin(th / 2)), p0 = c[i].clone().addScaledVector(a, d).sub(ctr), p1 = c[i].clone().addScaledVector(b, d).sub(ctr), ax = p0.clone().cross(p1).normalize(), sw = Math.PI - th;
      for (let k = 0; k <= n; k++) out.push(ctr.clone().add(p0.clone().applyAxisAngle(ax, sw * k / n)));
    }
    out.push(c[c.length - 1]);
    const res = [out[0]]; for (let i = 1; i < out.length; i++) if (out[i].distanceTo(res[res.length - 1]) > 1e-4) res.push(out[i]);
    return res;
  }

  /* -------- plates and profiles -------- */
  /** Flat plate: outline [[x,y],…] in the plane (u, v) at o, thickness t along u×v; holes = [[…outline…]] or {c:[x,y], r} */
  plate(o, u, v, outline, t, { mat = 'grey', holes = [], ch = 0, fx = 0 } = {}) {
    const U = vec(u).normalize(), W = U.clone().cross(vec(v)).normalize(), VV = W.clone().cross(U).normalize(), O = vec(o);
    const sh = new THREE.Shape(outline.map(p => new THREE.Vector2(p[0], p[1])));
    for (const h of holes) { if (Array.isArray(h)) sh.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1])))); else { const q = new THREE.Path(); q.absellipse(h.c[0], h.c[1], h.r, h.r2 ?? h.r, 0, TAU, true); sh.holes.push(q); } }
    const g = new THREE.ExtrudeGeometry(sh, { depth: t - 2 * ch, bevelEnabled: ch > 0, bevelSize: ch, bevelThickness: ch, bevelOffset: -ch, bevelSegments: 1, curveSegments: this.seg(16) });
    if (ch) g.translate(0, 0, ch);
    const flat = g.index ? g.toNonIndexed() : g; flat.deleteAttribute('normal'); flat.computeVertexNormals();
    this.mesh(flat, new THREE.Matrix4().makeBasis(U, VV, W).setPosition(O), { mat, fx }); g.dispose();
    return this;
  }
  /** Rectangle outline helper with rounded or cut corners, centred */
  static rect(w, h, r = 0, cut = false) {
    if (!r) return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
    const p = [], q = cut ? 1 : 5; for (const [cx, cy, a] of [[w / 2 - r, -h / 2 + r, -90], [w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 90], [-w / 2 + r, -h / 2 + r, 180]]) for (let k = 0; k <= q; k++) { const b = (a + 90 * k / q) * Math.PI / 180; p.push([cx + Math.cos(b) * r, cy + Math.sin(b) * r]); }
    return p;
  }

  /* -------- hardware -------- */
  bolt(p, axis, s = .008, { mat = 'steel' } = {}) { const a = vec(p), w = vec(axis).normalize(); if (this.q < .6) return this.lathe(a, w, [[0, s], [s * .9, s * .9], [s * .9, 0]], { mat, seg: 6 }); return this.lathe(a, w, [[0, 0], [0, s], [s * .75, s], [s * .95, s * .8], [s * .95, 0]], { mat, seg: 6 }); }
  boltRing(o, axis, R, n, s = .007, { mat = 'steel', phase = 0, arc = TAU } = {}) {
    const [u, v, w] = frame(axis), O = vec(o);
    for (let k = 0; k < n; k++) { const a = phase + arc * k / n; this.lathe(O.clone().addScaledVector(u, Math.cos(a) * R).addScaledVector(v, Math.sin(a) * R), w, this.q < .6 ? [[0, s], [s * .8, s * .9], [s * .8, 0]] : [[0, 0], [0, s], [s * .8, s], [s * .8, 0]], { mat, seg: 6 }); }
    return this;
  }
  /** Flange disc with a bolt circle on the face that looks along `axis` */
  flange(o, axis, R, t, { n = 10, s, rIn = 0, mat = 'steel', both = false } = {}) {
    const a = vec(o), w = vec(axis).normalize(), b = a.clone().addScaledVector(w, t), q = s ?? Math.max(.004, R * .055), RR = rIn ? (R + rIn) / 2 : R * .84;
    rIn ? this.sleeve(a, b, rIn, R, { mat }) : this.cyl(a, b, R, { mat, seg: 32, ch: t * .2 });
    this.boltRing(b, w, RR, n, q); if (both) this.boltRing(a, w.clone().negate(), RR, n, q);
    return this;
  }
  /** Ring of twisted blades between two radii */
  blades(o, axis, r0, r1, n, { chord = .05, twist = .6, pitch = .7, thick = .006, mat = 'steel', lean = 0 } = {}) {
    const [u, v, w] = frame(axis), O = vec(o), K = 4;
    for (let k = 0; k < n; k++) {
      const pos = [], nor = [], idx = [];
      const at = (i, side, face) => { const t = i / K, r = r0 + (r1 - r0) * t, a = k / n * TAU + lean * t, d = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)), tg = u.clone().multiplyScalar(-Math.sin(a)).addScaledVector(v, Math.cos(a)), g = pitch + twist * t, c = chord * (1 - .15 * t), dir = w.clone().multiplyScalar(Math.cos(g)).addScaledVector(tg, Math.sin(g)), no = tg.clone().multiplyScalar(Math.cos(g)).addScaledVector(w, -Math.sin(g)); return [O.clone().addScaledVector(d, r).addScaledVector(dir, side * c / 2).addScaledVector(no, face * thick / 2), no.multiplyScalar(face)]; };
      for (const f of [1, -1]) { const base = pos.length / 3; for (let i = 0; i <= K; i++) for (const s of [-1, 1]) { const [p, q] = at(i, s, f); pos.push(p.x, p.y, p.z); nor.push(q.x, q.y, q.z); } for (let i = 0; i < K; i++) { const A = base + i * 2; f > 0 ? idx.push(A, A + 2, A + 1, A + 1, A + 2, A + 3) : idx.push(A, A + 1, A + 2, A + 1, A + 3, A + 2); } }
      this.raw(pos, nor, idx, { mat });
    }
    return this;
  }
  /** Stack of thin fins: n plates of size s, stepping by `step` from centre c */
  fins(c, s, n, step, { mat = 'steel', r = 0 } = {}) { const O = vec(c), d = vec(step); for (let k = 0; k < n; k++) this.box(O.clone().addScaledVector(d, k - (n - 1) / 2), s, { mat, r }); return this; }
  /** P-clamp holding a pipe of radius r to a surface below it (direction `down`) */
  clamp(p, along, down, r, { mat = 'gun' } = {}) { const O = vec(p), t = vec(along).normalize(), d = vec(down).normalize(); this.sleeve(O.clone().addScaledVector(t, -r * .7), O.clone().addScaledVector(t, r * .7), r * 1.02, r * 1.4, { mat, seg: 16 }); this.box(O.clone().addScaledVector(d, r * 1.75), [r * 2.6, r * .8, r * 1.4], { mat, dir: t, up: d.clone().negate() }); return this; }
  /** Straight I/box beam between two points */
  beam(p0, p1, w, h, { mat = 'titan', up = [0, 1, 0], r } = {}) { const a = vec(p0), b = vec(p1), d = b.clone().sub(a); return this.box(a.clone().add(b).multiplyScalar(.5), [w, h, d.length()], { mat, dir: d, up, r: r ?? Math.min(w, h) * .15 }); }

  /** Printed plate or stencil: text lines on a quad. o centre, u right, v up (unit vectors), h height in units */
  decal(o, u, v, h, lines, { style = 'plate' } = {}) { this.decals.push({ o: vec(o), u: vec(u).normalize(), v: vec(v).normalize(), h, lines: [].concat(lines), style, node: this.cur }); return this; }
}
