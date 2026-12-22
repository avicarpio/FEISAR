/* Pilot cell — Lisbon. An open carbon-ceramic tub on four elastic mounts, everything the pilot touches, and the pilot.
   The port wall is cut away along a blue face, as in any good cutaway: you look at the person, not at a wall.
   Canopy fittings — frame from Helsinki, glass from Turin: all that is bolted to the canopy frame and lifts with it.

   The figure is 1.75 m tall. Body, gloves, boots and helmet are distance fields (bones with a measured radius table,
   blended at the joints) turned into one smooth surface; colours are cut into that surface along exact lines. */
import * as THREE from 'three';
import { Asm, V, vec, mix3, frame } from './../kit.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t;
const step = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** smooth table: [[t, …values], …] → t ↦ values (Catmull–Rom, monotone enough for radii) */
const table = rows => { const n = rows.length, w = rows[0].length - 1; return t => { let i = 0; while (i < n - 2 && t > rows[i + 1][0]) i++; const A = rows[Math.max(0, i - 1)], B = rows[i], C = rows[i + 1], D = rows[Math.min(n - 1, i + 2)], f = clamp((t - B[0]) / (C[0] - B[0]), 0, 1), out = []; for (let k = 1; k <= w; k++) { const m0 = (C[k] - A[k]) / Math.max(1e-6, C[0] - A[0]) * (C[0] - B[0]), m1 = (D[k] - B[k]) / Math.max(1e-6, D[0] - B[0]) * (C[0] - B[0]), f2 = f * f, f3 = f2 * f; out.push((2 * f3 - 3 * f2 + 1) * B[k] + (f3 - 2 * f2 + f) * m0 + (3 * f2 - 2 * f3) * C[k] + (f3 - f2) * m1); } return out; }; };
/** straight table: exact corners */
const lin = rows => t => { let i = 0; while (i < rows.length - 2 && t > rows[i + 1][0]) i++; const B = rows[i], C = rows[i + 1], f = clamp((t - B[0]) / (C[0] - B[0]), 0, 1); return B.slice(1).map((v, k) => mix(v, C[k + 1], f)); };

/** small hardware, light enough to use by the hundred: a hexagon head, and a plain round peg */
const hex = (a, p, n, s = .005, { mat = 'steel' } = {}) => a.lathe(vec(p), vec(n), [[0, s], [s * .8, s], [s * .8, 0]], { mat, seg: 6 });
const peg = (a, p, n, r, h, mat = 'gun', seg = 10, fx = 0) => a.lathe(vec(p), vec(n), [[0, r], [h, r], [h, 0]], { mat, seg, fx });

/** below 12 mm a chamfer is thinner than the ink line even at full zoom: small boxes and rods are built without; round parts get facets to suit their radius */
const fine = a => {
  const K = Asm.prototype, tiny = (o, d) => (d < .0125 ? { ...o, r: 0 } : o);
  a.box = (c, s, o = {}) => K.box.call(a, c, s, o.r === undefined ? tiny(o, Math.min(...s)) : o);
  a.beam = (p, q, w, h, o = {}) => K.beam.call(a, p, q, w, h, tiny(o, Math.min(w, h)));
  a.cyl = (p, q, r, o = {}) => { const A = vec(p), d = vec(q).sub(A), L = d.length(); return Math.max(r, o.r1 ?? r) > .016 || L < 1e-6 ? K.cyl.call(a, p, q, r, o) : a.lathe(A, d, [[0, 0], [0, r], [L, o.r1 ?? r], [L, 0]], { mat: o.mat, fx: o.fx, seg: o.seg ?? 12 }); };
  a.pipe = (c, r, o = {}) => K.pipe.call(a, c, r, { sides: r < .01 ? 8 : 12, ...o });
  a.lathe = (c, d, prof, o = {}) => K.lathe.call(a, c, d, prof, { ...o, seg: Math.min(o.seg ?? 32, Math.round(9 + 520 * prof.reduce((m, q) => Math.max(m, q[1]), 0))) });
  a.sweep = (pts, r, o = {}) => K.sweep.call(a, pts, r, { ...o, sides: Math.min(o.sides ?? 10, typeof r === 'number' ? Math.round(5 + 420 * r) : 99) });
  return a;
};

/* ================= sheets: grids of points with smooth normals ================= */
/** rows of points → surface. closed: the columns wrap round. t: gives the sheet thickness, with a rim */
function sheet(a, rows, { mat = 'grey', back = mat, rim = back, closed = false, t = 0, caps = false } = {}) {
  const R = rows.length, C = rows[0].length, P = rows.map(r => r.map(vec)), N = P.map((r, i) => r.map((_, j) => { const u = P[Math.min(R - 1, i + 1)][j].clone().sub(P[Math.max(0, i - 1)][j]), v = closed ? P[i][(j + 1) % C].clone().sub(P[i][(j + C - 1) % C]) : P[i][Math.min(C - 1, j + 1)].clone().sub(P[i][Math.max(0, j - 1)]); return u.cross(v).normalize(); }));
  const put = (off, s, m) => { const pos = [], nor = [], idx = [], W = closed ? C + 1 : C; for (let i = 0; i < R; i++) for (let j = 0; j < W; j++) { const p = P[i][j % C], n = N[i][j % C]; pos.push(p.x + n.x * off, p.y + n.y * off, p.z + n.z * off); nor.push(n.x * s, n.y * s, n.z * s); } for (let i = 0; i < R - 1; i++) for (let j = 0; j < W - 1; j++) { const A = i * W + j, B = A + W; s > 0 ? idx.push(A, B, A + 1, A + 1, B, B + 1) : idx.push(A, A + 1, B, B, A + 1, B + 1); } a.raw(pos, nor, idx, { mat: m }); };
  put(0, 1, mat); if (t) put(-t, -1, back);
  const strip = (e, m) => { const pos = [], nor = [], idx = []; for (let k = 0; k < e.length - 1; k++) { const q = [e[k][0], e[k + 1][0], e[k + 1][1], e[k][1]], n = q[1].clone().sub(q[0]).cross(q[3].clone().sub(q[0])); if (n.lengthSq() < 1e-16) continue; n.normalize(); const b = pos.length / 3; for (const p of q) { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); } a.raw(pos, nor, idx, { mat: m }); };
  if (t) { const e = (i, j) => [P[i][j], P[i][j].clone().addScaledVector(N[i][j], -t)], row = [...Array(R).keys()], col = [...Array(C).keys()]; if (closed) col.push(0); strip(col.map(j => e(0, j)), rim); strip(col.map(j => e(R - 1, j)), rim); if (!closed) { strip(row.map(i => e(i, 0)), rim); strip(row.map(i => e(i, C - 1)), rim); } }
  if (caps) for (const i of [0, R - 1]) { const c = P[i].reduce((s, p) => s.add(p), V(0, 0, 0)).divideScalar(C), n = P[i][0].clone().sub(c).cross(P[i][Math.floor(C / 4)].clone().sub(c)).normalize(), pos = [c.x, c.y, c.z], nor = [n.x, n.y, n.z], idx = []; for (let j = 0; j <= C; j++) { const p = P[i][j % C]; pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); if (j) idx.push(0, j, j + 1); } a.raw(pos, nor, idx, { mat: rim }); }
  return a;
}
/** a closed outline (list of [x, y]) carried along stations: at(i) → function (x, y) → point */
const loft = (a, n, outline, at, opt) => sheet(a, Array.from({ length: n + 1 }, (_, i) => outline(i / n).map(([x, y]) => at(i / n, x, y))), { closed: true, caps: true, ...opt });

/* ================= bodies: distance field → surface ================= */
/** a bone from p to q with elliptical sections; tab [[share, side radius, front radius, side shift, front shift], …]; folds [[share, width, depth, waves], …] */
class Bone {
  constructor(p, q, front, tab, folds = []) {
    const A = vec(p), T = vec(q).sub(A), L = this.L = T.length(); T.divideScalar(L); const F = vec(front); F.addScaledVector(T, -F.dot(T)).normalize(); const X = T.clone().cross(F);
    this.a = [A.x, A.y, A.z]; this.m = [X.x, X.y, X.z, F.x, F.y, F.z, T.x, T.y, T.z]; const f = table(tab.map(r => [...r, 0, 0].slice(0, 5))), n = this.n = 40; this.lut = new Float32Array((n + 2) * 4); for (let i = 0; i <= n + 1; i++) this.lut.set(f(Math.min(1, i / n)), i * 4);
    this.folds = folds.map(([s, w, d, k]) => [s * L, w, d, k * TAU]); this.s = this.u = this.f = 0;
  }
  d(x, y, z) {
    const m = this.m, l = this.lut; x -= this.a[0]; y -= this.a[1]; z -= this.a[2];
    const s = x * m[6] + y * m[7] + z * m[8], c = clamp(s, 0, this.L), e = s - c, t = c / this.L * this.n, i = t | 0, g = t - i, k = i * 4;
    let rx = l[k] + (l[k + 4] - l[k]) * g, rf = l[k + 1] + (l[k + 5] - l[k + 1]) * g; const u = x * m[0] + y * m[1] + z * m[2] - l[k + 2] - (l[k + 6] - l[k + 2]) * g, f = x * m[3] + y * m[4] + z * m[5] - l[k + 3] - (l[k + 7] - l[k + 3]) * g;
    this.s = s; this.u = u; this.f = f;
    for (const [s0, w, d, q] of this.folds) { const h = (s - s0) / w; if (h * h < 6) { const r = d * Math.exp(-h * h) * Math.sin(h * q + u / rx * 1.7 + f / rf * 1.1); rx += r; rf += r; } }
    const re = Math.min(rx, rf), a = u / rx, b = f / rf, h = e / re, k0 = Math.sqrt(a * a + b * b + h * h), a1 = a / rx, b1 = b / rf, h1 = h / re, k1 = Math.sqrt(a1 * a1 + b1 * b1 + h1 * h1);
    return k1 < 1e-6 ? -re : k0 * (k0 - 1) / k1;
  }
}
const smin = (a, b, k) => { const h = k - Math.abs(a - b); return h > 0 ? Math.min(a, b) - h * h / (4 * k) : Math.min(a, b); };
const smax = (a, b, k) => -smin(-a, -b, k);
/** walk the zero surface of D from a point inside it, cell size h → { P, N, I } */
function solid(D, lo, hi, seed, h) {
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 2, ny = Math.ceil((hi[1] - lo[1]) / h) + 2, nz = Math.ceil((hi[2] - lo[2]) / h) + 2, S = [1, nx, nx * ny], val = new Float32Array(nx * ny * nz).fill(NaN), vid = new Int32Array(nx * ny * nz).fill(-2);
  const at = q => { let v = val[q]; if (v !== v) { const k = Math.floor(q / S[2]), j = Math.floor((q - k * S[2]) / nx), i = q - k * S[2] - j * nx; v = val[q] = D(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h) || 1e-9; } return v; };
  const c0 = seed.map((v, i) => Math.floor((v - lo[i]) / h)); let q0 = c0[0] + c0[1] * S[1] + c0[2] * S[2]; while (at(q0) * at(q0 + 1) > 0) q0++;
  const O = [0, 1, nx, nx + 1, S[2], S[2] + 1, S[2] + nx, S[2] + nx + 1], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], F = [[0, 2, 4, 6, -1], [1, 3, 5, 7, 1], [0, 1, 4, 5, -nx], [2, 3, 6, 7, nx], [0, 1, 2, 3, -S[2]], [4, 5, 6, 7, S[2]]];
  const P = [], N = [], I = [], cells = [], stack = [q0], v = new Float64Array(8), e = Math.min(h * .35, .005); vid[q0] = -1;
  while (stack.length) {
    const q = stack.pop(), k = Math.floor(q / S[2]), j = Math.floor((q - k * S[2]) / nx), i = q - k * S[2] - j * nx; if (i < 1 || j < 1 || k < 1 || i > nx - 3 || j > ny - 3 || k > nz - 3) continue;
    for (let c = 0; c < 8; c++) v[c] = at(q + O[c]);
    let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of E) if (v[a] * v[b] < 0) { const t = v[a] / (v[a] - v[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    if (!n) continue;
    x = lo[0] + (i + x / n) * h; y = lo[1] + (j + y / n) * h; z = lo[2] + (k + z / n) * h;
    let gx = v[1] + v[3] + v[5] + v[7] - v[0] - v[2] - v[4] - v[6], gy = v[2] + v[3] + v[6] + v[7] - v[0] - v[1] - v[4] - v[5], gz = v[4] + v[5] + v[6] + v[7] - v[0] - v[1] - v[2] - v[3], g = Math.hypot(gx, gy, gz) || 1; const w = clamp(D(x, y, z) / Math.max(.4, g / (4 * h)), -h, h) / g; x -= gx * w; y -= gy * w; z -= gz * w;
    const A = D(x + e, y - e, z - e), B = D(x - e, y - e, z + e), C = D(x - e, y + e, z - e), G = D(x + e, y + e, z + e); gx = A - B - C + G; gy = C + G - A - B; gz = B + G - A - C; g = Math.hypot(gx, gy, gz) || 1; gx /= g; gy /= g; gz /= g;
    vid[q] = P.length / 3; P.push(x, y, z); N.push(gx, gy, gz); cells.push(q);
    for (const [a, b, c, d, o] of F) { const t = v[a] > 0; if (((v[b] > 0) !== t || (v[c] > 0) !== t || (v[d] > 0) !== t) && vid[q + o] === -2) { vid[q + o] = -1; stack.push(q + o); } }
  }
  const tri = (a, b, c) => { const x = P[a * 3], y = P[a * 3 + 1], z = P[a * 3 + 2], ux = P[b * 3] - x, uy = P[b * 3 + 1] - y, uz = P[b * 3 + 2] - z, wx = P[c * 3] - x, wy = P[c * 3 + 1] - y, wz = P[c * 3 + 2] - z; (uy * wz - uz * wy) * (N[a * 3] + N[b * 3]) + (uz * wx - ux * wz) * (N[a * 3 + 1] + N[b * 3 + 1]) + (ux * wy - uy * wx) * (N[a * 3 + 2] + N[b * 3 + 2]) > 0 ? I.push(a, b, c) : I.push(a, c, b); };
  for (const q of cells) for (let x = 0; x < 3; x++) if ((val[q] > 0) !== (at(q + S[x]) > 0)) { const s = S[(x + 1) % 3], t = S[(x + 2) % 3], a = vid[q], b = vid[q - s], c = vid[q - s - t], d = vid[q - t]; if (b >= 0 && c >= 0 && d >= 0) { tri(a, b, c); tri(a, c, d); } }
  return { P, N, I };
}
/** cut the triangles exactly along g(p) = level for every [g, levels] and paint each piece: paint(values of all g) → material.
 *  lift { material: height } raises a colour above its neighbours and closes its edge with a wall */
function painted(a, m, cuts, paint, { mirror = false, lift = {} } = {}) {
  const P = m.P.slice(), N = m.N.slice(), n = P.length / 3; let I = m.I;
  const G = cuts.map(([g]) => { const r = new Array(n); for (let i = 0; i < n; i++) r[i] = g(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); return r; });
  cuts.forEach(([, levels], c) => { for (const L of levels) {
    const g = G[c], out = [], seen = new Map(), mid = (i, j) => { const key = i < j ? i * 1e6 + j : j * 1e6 + i; let v = seen.get(key); if (v === undefined) { const t = (L - g[i]) / (g[j] - g[i]); v = P.length / 3; for (let k = 0; k < 3; k++) P.push(mix(P[i * 3 + k], P[j * 3 + k], t)); const q = [0, 1, 2].map(k => mix(N[i * 3 + k], N[j * 3 + k], t)), l = Math.hypot(...q) || 1; N.push(q[0] / l, q[1] / l, q[2] / l); for (const h of G) h.push(mix(h[i], h[j], t)); g[v] = L; seen.set(key, v); } return v; };
    for (let t = 0; t < I.length; t += 3) { const v = [I[t], I[t + 1], I[t + 2]], s = v.map(i => g[i] > L), k = s[0] + s[1] + s[2]; if (k === 0 || k === 3) { out.push(...v); continue; } const o = s.findIndex(x => x === (k === 1)), A = v[o], B = v[(o + 1) % 3], C = v[(o + 2) % 3], p = mid(A, B), q = mid(A, C); out.push(A, p, q, p, B, C, p, C, q); }
    I = out;
  } });
  const by = {}, w = new Array(G.length);
  for (let t = 0; t < I.length; t += 3) { for (let c = 0; c < G.length; c++) w[c] = (G[c][I[t]] + G[c][I[t + 1]] + G[c][I[t + 2]]) / 3; const k = paint(w); if (!k) continue; const b = by[k] ??= { p: [], n: [], i: [], at: new Map() }; for (let e = 0; e < 3; e++) { const i = I[t + e]; let v = b.at.get(i); if (v === undefined) { v = b.p.length / 3; b.at.set(i, v); b.p.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); b.n.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); } b.i.push(v); } }
  for (const [mat, up] of Object.entries(lift)) {
    const b = by[mat]; if (!b) continue; const e = new Map(), n = b.p.length / 3; for (let t = 0; t < b.i.length; t += 3) for (let k = 0; k < 3; k++) { const i = b.i[t + k], j = b.i[t + (k + 1) % 3], r = j * 1e6 + i; e.has(r) ? e.delete(r) : e.set(i * 1e6 + j, [i, j]); }
    const low = b.p.slice(); for (let i = 0; i < n * 3; i++) b.p[i] += b.n[i] * up;
    for (const [i, j] of e.values()) { const q = [0, 1, 2].map(k => low[j * 3 + k] - low[i * 3 + k]), w = [0, 1, 2].map(k => b.n[i * 3 + k]), c = [q[1] * w[2] - q[2] * w[1], q[2] * w[0] - q[0] * w[2], q[0] * w[1] - q[1] * w[0]], l = Math.hypot(...c) || 1, v = b.p.length / 3; for (const [src, o] of [[low, i], [low, j], [b.p, j], [b.p, i]]) for (let k = 0; k < 3; k++) { b.p.push(src[o * 3 + k]); b.n.push(c[k] / l); } b.i.push(v, v + 1, v + 2, v, v + 2, v + 3); }
  }
  for (const s of mirror ? [1, -1] : [1]) for (const [mat, b] of Object.entries(by)) { if (s < 0) { for (let i = 0; i < b.p.length; i += 3) { b.p[i] *= -1; b.n[i] *= -1; } for (let i = 0; i < b.i.length; i += 3) [b.i[i], b.i[i + 1]] = [b.i[i + 1], b.i[i]]; } a.raw(b.p, b.n, b.i, { mat }); }
}

/* ================= the pilot: joints in craft units (1 u = 1.17 m) ================= */
const LEAN = 38 * Math.PI / 180, UP = V(0, Math.cos(LEAN), -Math.sin(LEAN)), FR = V(0, Math.sin(LEAN), Math.cos(LEAN)), HIP = V(0, .445, .4);
/** a point of the torso: x to port, s up the spine from the hips, f towards the chest */
const tor = (x, s, f = 0) => V(x, HIP.y + UP.y * s + FR.y * f, HIP.z + UP.z * s + FR.z * f);
const SHO = tor(.15, .405), WRI = V(.142, .764, .54), ELB = V(.232, .656, .362);
const HJ = V(.078, .432, .405), KNE = V(.108, .575, .742), ANK = V(.092, .375, 1.04), TOE = V(0, .658, .753), INS = V(0, .753, -.658);
const HEAD = V(0, .9395, .0885), GRIP = V(.118, .775, .6), GA = V(-.12, .95, -.27).normalize();
/** a point of the port boot: x across, t along the sole towards the toe, h above the sole (origin under the ankle) */
const foot = (x, t, h) => ANK.clone().addScaledVector(INS, h - .078).addScaledVector(TOE, t).add(V(x, 0, 0));

const body = (() => {
  const trunk = new Bone(tor(0, -.045), tor(0, .425), FR, [[0, .118, .078, 0, 0], [.1, .142, .092], [.24, .132, .09, 0, .004], [.4, .118, .086, 0, .008], [.58, .133, .096, 0, .006], [.76, .15, .102, 0, .002], [.9, .15, .088, 0, -.004], [1, .12, .066, 0, -.01]], [[.34, .06, .0034, 1.25]]);
  const neck = new Bone(tor(0, .4), tor(0, .56, .03), FR, [[0, .088, .062], [.45, .056, .054], [1, .05, .054]]), clav = new Bone(tor(.02, .425, -.012), tor(.15, .412, -.004), FR, [[0, .05, .058], [.6, .047, .055], [1, .046, .056]]);
  const upper = new Bone(SHO, ELB, [0, 1, .3], [[0, .053, .054], [.2, .057, .058], [.5, .049, .052], [.8, .042, .043], [1, .041, .042]], [[.8, .05, .003, 1.1]]);
  const fore = new Bone(ELB, WRI, [0, 1, -.6], [[0, .041, .042], [.22, .045, .044], [.6, .037, .035], [1, .029, .026]], [[.2, .05, .0026, 1.1]]);
  const thigh = new Bone(HJ, KNE, [0, 1, -.3], [[0, .079, .086], [.25, .079, .084], [.55, .07, .076], [.82, .057, .062], [1, .052, .057]], [[.14, .06, .0036, 1.2], [.84, .05, .0026, 1.1]]);
  const shin = new Bone(KNE, ANK, [0, 1, .8], [[0, .051, .056], [.14, .05, .054, 0, 0], [.34, .054, .058, 0, -.01], [.6, .046, .049, 0, -.006], [1, .035, .038]], [[.2, .05, .0024, 1.1]]);
  const parts = (x, y, z) => [smin(smin(trunk.d(x, y, z), neck.d(x, y, z), .04), clav.d(x, y, z), .045), smin(upper.d(x, y, z), fore.d(x, y, z), .022), smin(thigh.d(x, y, z), shin.d(x, y, z), .026)];
  const core = (x, y, z) => (z > .62 ? 9 : y > .7 ? smin(smin(trunk.d(x, y, z), neck.d(x, y, z), .04), clav.d(x, y, z), .045) : trunk.d(x, y, z));
  const D = (x, y, z) => { x = Math.abs(x); const t = core(x, y, z), a = x > .06 && y > .57 && z < .62 ? smin(upper.d(x, y, z), fore.d(x, y, z), .022) : 9, l = y < .7 && z > .27 ? smin(thigh.d(x, y, z), shin.d(x, y, z), .026) : 9; return Math.min(smin(t, a, .034), smin(t, l, .05)); };
  /** > 0 on the blue panels: shoulders and sleeves, flanks, outside of the legs */
  const panel = (x, y, z) => { x = Math.abs(x); const [t, a, l] = parts(x, y, z), s = trunk.s - .045, up = upper.s, ut = upper.d(x, y, z) < fore.d(x, y, z), leg = thigh.d(x, y, z) < shin.d(x, y, z) ? thigh : shin;
    const gt = smax(x - mix(.098, .128, step(.05, .34, s)), (s - .352) + (x - .08) * .42, .03), gl = x - leg.a[0] - leg.m[6] * clamp(leg.s, 0, leg.L) - .024, ga = ut ? .125 - up : -.13; return mix(mix(gt, gl, step(-.03, .035, t - l)), ga, step(-.012, .016, Math.min(t, l) - a)); };
  const zip = (x, y, z) => { const [t, a, l] = parts(Math.abs(x), y, z); return t < a && t < l && trunk.f > 0 && trunk.s < .46 ? Math.abs(x) : .05; };
  const wrap = (x, y, z) => { x = Math.abs(x); return smin(core(x, y, z), thigh.d(x, y, z), .11); };
  return { D, panel, zip, wrap };
})();
/** put a point on the suit (or `off` above it) and give the normal there */
function onBody(p, off = 0, D = body.D, runs = 5) { const q = vec(p), g = V(0, 1, 0), e = .003; for (let k = 0; k <= runs; k++) { const d = D(q.x, q.y, q.z); g.set(D(q.x + e, q.y, q.z) - D(q.x - e, q.y, q.z), D(q.x, q.y + e, q.z) - D(q.x, q.y - e, q.z), D(q.x, q.y, q.z + e) - D(q.x, q.y, q.z - e)); const l = g.length(); g.divideScalar(l || 1); if (k < runs) q.addScaledVector(g, -(d - off) / Math.max(.5, l / (2 * e))); } return [q, g]; }
/** webbing that lies on the body: centre line, half width, thickness, height above the suit */
function strap(a, ctrl, w, t, { off = .001, mat = 'black', edge = 'slate', n = 34, D = body.wrap } = {}) {
  const c = new THREE.CatmullRomCurve3(ctrl.map(p => onBody(p, off, D)[0])), P = c.getSpacedPoints(n).map(p => onBody(p, off, D, 3)), cols = [-1, -.8, 0, .8, 1];
  const top = P.map(([p, g], i) => { const d = P[Math.min(n, i + 1)][0].clone().sub(P[Math.max(0, i - 1)][0]).normalize(), s = d.cross(g).normalize(); return cols.map(k => { const [q, m] = onBody(p.clone().addScaledVector(s, k * w), off, D, 2); return q.addScaledVector(m, t); }); });
  const flat = (from, to, m) => sheet(a, top.map(r => r.slice(from, to + 1)), { mat: m, t: t * 1.4 });
  flat(1, 3, mat); flat(0, 1, edge); flat(3, 4, edge); return P;
}

/** letters laid one by one on a curved body, from `o` along `dir` */
function lettering(a, text, D, o, dir, h, style, gap = .66) {
  let p = vec(o); const d = vec(dir).normalize(); for (const c of text) { const [q, n] = onBody(p, .0012, D, 4), u = d.clone().addScaledVector(n, -d.dot(n)).normalize(); a.decal(q, u, n.clone().cross(u), h, [c], { style }); p = q.addScaledVector(u, h * (c === 'I' ? .5 : gap)); }
}

function pilot(a) {
  const h = .0225 / (.55 + .45 * a.q);
  a.part('Pilot · race suit', '1.75 m, 82 kg with helmet. Three-layer fireproof suit, one piece.');
  painted(a, solid(body.D, [-.36, .28, .02], [.36, .92, 1.12], [0, .6, .28], h), [[body.panel, [-.0042, .0042]], [body.zip, [.0028]]], ([g, z]) => (g > .0042 ? 'blue' : g > -.0042 ? 'yellow' : z < .0028 ? 'slate' : 'white'));
  for (const s of [1, -1]) lettering(a, 'FEISAR', body.D, V(s * .19, s > 0 ? .535 : .475, s > 0 ? .69 : .5), V(0, -.39 * s, -.92 * s), .036, 'white');
  // ---- boots: shaft, foot and a flat sole
  a.part('Pilot · boots', 'Thin soles: the feet must feel the airbrakes.');
  const shaft = new Bone(mix3(KNE, ANK, .52), mix3(KNE, ANK, 1.03), [0, 1, .8], [[0, .057, .06, 0, -.007], [.08, .054, .057, 0, -.007], [.5, .046, .049, 0, -.004], [1, .042, .046]], [[.72, .022, .002, 1.1]]), sole = new Bone(foot(0, -.04, .038), foot(.004, .145, .03), INS, [[0, .036, .04], [.35, .035, .046], [.72, .043, .036], [1, .036, .03]]);
  const fh = (x, y, z) => (y - ANK.y) * INS.y + (z - ANK.z) * INS.z + .078, ft = (x, y, z) => (y - ANK.y) * TOE.y + (z - ANK.z) * TOE.z;
  const B = (x, y, z) => { const f = fh(x, y, z); const d = shaft.d(x, y, z); return smax(smin(d, sole.d(x, y, z), .03), -f, .006); };
  painted(a, solid(B, [.01, .25, .84], [.19, .52, 1.27], [.092, .37, 1.05], .0168 / (.55 + .45 * a.q)), [[fh, [.013]], [ft, [.098, .104, -.03]], [(x, y, z) => { shaft.d(x, y, z); return shaft.s; }, [.004, .012, .1, .116]]], ([f, t, s]) => (f < .013 ? 'dark' : t > .104 && f < .09 ? 'blue' : t > .098 && f < .09 ? 'yellow' : s < .004 ? null : s < .012 ? 'yellow' : s > .1 && s < .116 && t < .05 ? 'slate' : 'white'), { mirror: true, lift: { dark: .0032, slate: .002 } });
  // ---- gloves: palm, four fingers round the grip, thumb on the button
  a.part('Pilot · gloves', 'One hand on each horn; the thumbs work the buttons.');
  const O = V(1, 0, 0).addScaledVector(GA, -GA.x).normalize(), W = O.clone().cross(GA), hp = (o, f, u) => GRIP.clone().addScaledVector(O, o).addScaledVector(W, f).addScaledVector(GA, u), pol = (deg, r, u) => hp(Math.cos(deg * Math.PI / 180) * r, Math.sin(deg * Math.PI / 180) * r, u);
  const palm = new Bone(WRI, hp(.029, .026, -.002), O, [[0, .026, .024], [.35, .034, .021], [.8, .041, .0165], [1, .04, .0145]]), cuff = new Bone(mix3(ELB, WRI, .7), WRI, [0, 1, 0], [[0, .043, .041], [.16, .041, .039], [.7, .034, .031], [1, .029, .026]]), seg = (p, q, r0, r1) => new Bone(p, q, [.3, .2, .9], [[0, r0, r0], [1, r1, r1]]);
  const fingers = [0, 1, 2, 3].map(i => { const u = .031 - i * .0206, r = i === 3 ? .0098 : .0108, k = i === 1 ? 1.03 : 1, A = pol(48, .041 * k, u), J = pol(112, .037 * k, u - .001), C = pol(176, .0262, u - .001), T = pol(222, .0255, u); return [seg(A, J, r * 1.1, r), seg(J, C, r, r * .95), seg(C, T, r * .95, r * .86)]; }), thumb = [seg(hp(.018, -.036, .012), hp(-.012, -.034, .034), .0155, .0128), seg(hp(-.012, -.034, .034), hp(-.025, -.0135, .049), .0125, .0105)];
  const Hd = (x, y, z) => { let f = 9; for (const g of fingers) f = smin(f, smin(smin(g[0].d(x, y, z), g[1].d(x, y, z), .004), g[2].d(x, y, z), .004), .0025); const t = smin(thumb[0].d(x, y, z), thumb[1].d(x, y, z), .005); return smin(smin(smin(palm.d(x, y, z), cuff.d(x, y, z), .012), f, .011), t, .01); };
  painted(a, solid(Hd, [.06, .66, .43], [.24, .86, .67], [.15, .768, .56], .0082 / (.55 + .45 * a.q)), [[(x, y, z) => { cuff.d(x, y, z); return cuff.s; }, [.003, .009, .033, .037]], [(x, y, z) => (x - GRIP.x) * O.x + (y - GRIP.y) * O.y + (z - GRIP.z) * O.z, [.0385]]], ([s, o]) => (s < .003 ? null : s < .009 ? 'yellow' : s < .033 ? 'blue' : s < .037 ? 'yellow' : o > .0385 ? 'white' : 'blue'), { mirror: true });
  helmet(a);
}

const headShell = (() => {
  const el = (cx, cy, cz, rx, ry, rz) => (x, y, z) => { x = (x - cx); y -= cy; z -= cz; const a1 = x / rx, b = y / ry, c = z / rz, k0 = Math.hypot(a1, b, c), k1 = Math.hypot(a1 / rx, b / ry, c / rz); return k1 < 1e-6 ? -rx : k0 * (k0 - 1) / k1; };
  const skull = el(0, .01, -.008, .1075, .114, .131), chin = el(0, -.056, .05, .073, .052, .082), jaw = el(0, -.045, .005, .094, .07, .1), tail = el(0, .03, -.115, .06, .034, .04);
  const ang = (x, z) => Math.atan2(Math.abs(x), z + .02), visorG = (x, y, z) => { const u = Math.max(0, ang(x, z) * .115 - .118), w = Math.max(0, Math.abs(y - .012 - .012 * Math.cos(ang(x, z))) - .024 + ang(x, z) * .008); return Math.hypot(u, w) - .016; };
  const L = (x, y, z) => { const X = x, Y = y - HEAD.y, Z = z - HEAD.z; let d = smin(smin(smin(skull(X, Y, Z), chin(X, Y, Z), .045), jaw(X, Y, Z), .03), tail(X, Y, Z), .03); d = smax(d, -.098 - Y - .1 * Math.max(0, -Z - .02), .008); return d; };
  return { L, visorG };
})();
function helmet(a) {
  const { L, visorG } = headShell; a.part('Pilot · helmet', 'Carbon shell, 1.1 kg. The visor doubles as a display.');
  painted(a, solid(L, [-.14, .81, -.09], [.14, 1.09, .25], [0, .93, .09], .0148 / (.55 + .45 * a.q)), [[(x, y, z) => (z - HEAD.z > -.03 ? visorG(x, y - HEAD.y, z - HEAD.z) : .05), [0, .005]], [(x, y, z) => Math.abs(x), [.013, .0185, .034]], [(x, y, z) => (y - HEAD.y) + (z - HEAD.z) * .72, [-.076, -.07]], [(x, y) => y - HEAD.y, [-.09]]],
    ([v, x, b, y]) => (v < 0 ? 'lens' : v < .005 ? 'black' : y < -.09 ? 'black' : x < .013 && b > -.07 ? 'yellow' : x < .0185 && b > -.07 ? 'white' : x < .034 && b > -.07 ? 'blue' : b < -.076 ? 'blue' : b < -.07 ? 'yellow' : 'white'), { lift: { lens: .0022, black: .0045 } });
  const at = (x, y, z) => HEAD.clone().add(V(x, y, z));
  a.part('Helmet · visor pivots and vents'); for (const s of [-1, 1]) { a.cyl(at(s * .1, .012, .0), at(s * .1125, .012, .0), .0135, { mat: 'gun', seg: 18 }); hex(a, at(s * .1125, .012, .0), [s, 0, 0], .006); a.box(at(s * .044, .1005, .055), [.02, .008, .03], { mat: 'dark', dir: [0, -.45, 1], up: [s * .4, 1, .4] }); a.box(at(s * .03, -.062, .127), [.022, .011, .008], { mat: 'dark', dir: [s * .35, -.1, 1] }); }
  a.part('Pilot · helmet', 'Carbon shell, 1.1 kg. The visor doubles as a display.'); for (const s of [1, -1]) lettering(a, 'FEISAR', L, at(s * .1, -.036, s > 0 ? .07 : .012), V(0, -.06, s > 0 ? -1 : 1), .0175, 'stencil');
}

/* ================= the tub ================= */
const ZF = 1.478, ZR = -.172, FLOOR = .145, T = .028;                 // front and rear walls (outer faces), underside, wall thickness
/** outside of the tub at station z: half widths at the belt (y .48) and at the sill, sill height */
const hullAt = lin([[-.2, .398, .372, .612], [0, .398, .372, .612], [.4, .388, .35, .652], [.8, .37, .313, .722], [1.2, .345, .284, .775], [1.5, .322, .248, .792]]);
const wall = (z, inner = 0) => { const [bx, sx, sy] = hullAt(z), t = inner ? T : 0; return [[0, FLOOR + t], [.285 - t * .45, FLOOR + t], [.335 - t, .248 + t * .3], [bx - t, .48], [sx - t, sy]]; };
/** wall x at height y */
const wallX = (y, z, inner) => { const w = wall(z, inner); for (let i = 1; i < 4; i++) if (y <= w[i + 1][1]) return mix(w[i][0], w[i + 1][0], clamp((y - w[i][1]) / (w[i + 1][1] - w[i][1]), 0, 1)); return w[4][0]; };
/** the cut in the port wall: [z, y] */
const CUT = [[-.075, .65], [-.045, .47], [.0, .31], [.045, .285], [ZF + .001, .285]];
const cutY = z => (z < CUT[0][0] || z > ZF + .001 ? 9 : lin(CUT)(z)[0]);

function tub(a) {
  a.part('Survival cell · tub', 'Carbon-ceramic sandwich, 33 mm thick. It stays whole when the craft does not.');
  // both skins as fine grids, the port side clipped along the cut
  const zs = [ZR, -.12, -.075, -.045, -.02, 0, .02, .045, .1]; for (let z = .2; z < 1.3; z += .2) zs.push(z); zs.push(1.35, ZF);
  const side = (z, inner, n = 20) => { const p = a.route(wall(z, inner).map(([x, y]) => [x, y, 0]), .04), L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + p[i].distanceTo(p[i - 1])); return Array.from({ length: n + 1 }, (_, k) => { const s = L[L.length - 1] * k / n; let i = 1; while (i < p.length - 1 && L[i] < s) i++; const q = p[i - 1].clone().lerp(p[i], clamp((s - L[i - 1]) / (L[i] - L[i - 1]), 0, 1)); return [q.x, q.y]; }); };
  for (const inner of [0, 1]) for (const s of [-1, 1]) {
    const rows = zs.map(z => side(z, inner).map(([x, y]) => V(s * x, y, z))), P = [], N = [], I = [], C = rows[0].length;
    rows.forEach((r, i) => r.forEach((p, j) => { const n = rows[Math.min(zs.length - 1, i + 1)][j].clone().sub(rows[Math.max(0, i - 1)][j]).cross(r[Math.min(C - 1, j + 1)].clone().sub(r[Math.max(0, j - 1)])).normalize(); P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); if (i && j) { const q = i * C + j; I.push(q - C - 1, q - 1, q - C, q - C, q - 1, q); } }));
    painted(a, { P, N, I }, s > 0 ? [[(x, y, z) => y - cutY(z), [0]]] : [], ([g = -1]) => (g > 0 ? null : inner ? 'slate' : 'white'));
  }
  a.part('Survival cell · cut face', 'Cut open for the drawing. The real wall is as high as starboard.');
  const ribbon = (pts, m = 'blue') => sheet(a, pts, { mat: m }), line = []; for (let i = 0; i < CUT.length - 1; i++) for (let k = 0; k < 6; k++) line.push([0, 1].map(j => mix(CUT[i][j], CUT[i + 1][j], k / 6))); line.push(CUT[CUT.length - 1]);
  const top = z => hullAt(z)[2]; ribbon(line.filter(([z, y]) => y <= top(z) + .002).map(([z, y]) => [[wallX(y, z, 0), y, z], [wallX(y, z, 1), y, z]]));
  // end walls: plates inside the tub outline, the front one cut on the port side too
  a.part('Survival cell · rear wall', 'Carries the roll hoop, the harness reel and the seat load.');
  const outline = (z, k = T * .8) => { const w = wall(z); return [[-w[4][0] + k, w[4][1]], [-w[3][0] + k, .48], [-w[2][0] + k, .25], [-w[1][0] + k * .5, FLOOR + k], [w[1][0] - k * .5, FLOOR + k], [w[2][0] - k, .25], [w[3][0] - k, .48], [w[4][0] - k, w[4][1]]]; };
  a.plate([0, 0, ZR], [1, 0, 0], [0, 1, 0], outline(ZR), .024, { mat: 'shell' });
  a.part('Survival cell · front wall', 'Closes the foot well. Cables pass through sealed plugs.');
  const f = outline(ZF - .02), cutF = [f[0], f[1], f[2], f[3], f[4], f[5], [.3115, .2855], [.07, f[0][1] - .1], [-.02, f[0][1]]]; a.plate([0, 0, ZF - .024], [1, 0, 0], [0, 1, 0], cutF, .024, { mat: 'shell' });
  const c0 = V(cutF[6][0], cutF[6][1], ZF - .0245), c1 = V(cutF[7][0], cutF[7][1], ZF - .0245), c2 = V(cutF[8][0], cutF[8][1], ZF - .0245), th = V(0, 0, .025); ribbon([c0, c1, c2].map(p => [p.clone().add(V(.0006, .0006, 0)), p.clone().add(V(.0006, .0006, 0)).add(th)]));
}


/** half width, height of the sill's centre line */
const sillAt = z => { const [, sx, sy] = hullAt(z); return [sx - .02, sy + .01]; };
const wallN = (z, y) => { const d = .01, dx = (wallX(y + d, z, 1) - wallX(y - d, z, 1)) / (2 * d); return V(-1, dx, 0).normalize(); };   // into the cell, port side

function tubFittings(a) {
  a.part('Sill', 'Box section the canopy closes on. The pilot steps over it.');
  const box = Asm.rect(.054, .034, .008), run = (s, z0, z1, n, cap) => sheet(a, Array.from({ length: n + 1 }, (_, i) => { const z = mix(z0, z1, i / n), [x, y] = sillAt(z); return box.map(([u, v]) => V(s * (x + u), y + v, z)); }), { mat: 'white', rim: cap, closed: true, caps: true });
  run(-1, ZR - .004, ZF + .004, 14, 'white'); run(1, ZR - .004, -.073, 2, 'blue');
  for (const z of [-.0725]) { const [x, y] = sillAt(z), f = 1; a.box([x, y, z + f * .0004], [.034, .016, .002], { mat: 'black', r: .0005 }); }
  a.part('Sill seal land'); { const p = []; for (const z of [ZR, 0, .2, .4, .6, .8, 1, 1.2, 1.35, ZF]) { const [x, y] = sillAt(z); p.push([-x - .012, y + .0175, z]); } a.sweep(p.map(vec), .0045, { mat: 'rubber', sides: 6 }); for (let z = -.13; z < 1.46; z += .088) { const [x, y] = sillAt(z); hex(a, [-x + .013, y + .0165, z], [0, 1, 0], .0052, { mat: 'gun' }); } }
  a.part('Canopy latch strikers', 'Four hooks on the canopy frame pull down on these.');
  for (const [s, z] of [[-1, 1.04], [-1, .12]]) { const [x, y] = sillAt(z); a.box([s * (x - .034), y + .004, z], [.012, .03, .06], { mat: 'steel' }); for (const q of [-.018, .018]) { a.box([s * (x - .046), y + .012, z + q], [.022, .02, .006], { mat: 'steel' }); hex(a, [s * (x - .04), y - .004, z + q * 1.2], [-s, 0, 0], .0045); } a.cyl([s * (x - .05), y + .014, z - .024], [s * (x - .05), y + .014, z + .024], .0045, { mat: 'gun', seg: 10 }); }
  // ---- floor
  const fy = FLOOR + T;
  a.part('Floor ribs', 'They spread the seat load over the whole floor.');
  for (const z of [-.04, .16, .36, .56, .76, .96]) { a.box([0, fy + .008, z], [.54, .016, .02], { mat: 'grey', r: .003 }); for (const x of [-.24, .24]) hex(a, [x, fy + .016, z], [0, 1, 0], .0045, { mat: 'gun' }); for (const s of [-1, 1]) if (s < 0) { const y0 = .26, y1 = hullAt(z)[2] - .035, p = [y0, mix(y0, y1, .33), mix(y0, y1, .66), y1].map(y => V(s * (wallX(y, z, 1) - .006), y, z)); for (let i = 0; i < 3; i++) a.beam(p[i], p[i + 1], .014, .016, { mat: 'grey', up: [0, 0, 1], r: 0 }); a.beam([s * .262, fy + .008, z], p[0], .014, .016, { mat: 'grey', up: [0, 0, 1], r: 0 }); } }
  a.part('Seat rails', 'The seat slides 90 mm and locks on a pin.');
  for (const s of [-1, 1]) { for (const [w, h, y] of [[.034, .006, .02], [.008, .02, .032], [.03, .006, .044]]) a.box([s * .115, fy + y, .4], [w, h, .64], { mat: 'steel', r: 0 }); for (let z = .12; z < .7; z += .05) peg(a, [s * .115 + .004, fy + .032, z], [1, 0, 0], .0045, .001, 'black', 7); }
  a.part('Heel plate', 'Ribbed titanium. The heels stay put at six times their weight.');
  a.box([0, fy + .008, 1.1], [.3, .006, .24], { mat: 'titan' }); for (let i = 0; i < 9; i++) a.box([0, fy + .013, 1.0 + i * .025], [.28, .005, .007], { mat: 'steel', r: 0 }); for (const s of [-1, 1]) for (const z of [.99, 1.21]) hex(a, [s * .14, fy + .011, z], [0, 1, 0], .005, { mat: 'gun' });
  // ---- mounts
  a.part('Elastic mounts', 'Four rubber sandwiches hold the cell and take the buzz out of the hull.');
  for (const s of [-1, 1]) for (const [z, f, y] of [[ZF, 1, .32], [ZR, -1, .36]]) {
    const X = f > 0 ? .37 : .358, o = d => [s * X, y, z + f * d], ax = [0, 0, f], arm = [[X + .03, -.024], [X + .03, .024], [X + .018, .035], [X - .05, .058], [X - .135, .058], [X - .135, -.058], [X - .05, -.058], [X + .018, -.035]].map(([x, v]) => [s * x, y + v]);
    a.plate([0, 0, f > 0 ? z : z - .012], [1, 0, 0], [0, 1, 0], s > 0 ? arm : arm.reverse(), .012, { mat: 'steel', holes: [{ c: [s * (X - .085), y], r: .02 }] });
    for (const [x, v] of [[.12, .043], [.12, -.043], [.055, .043], [.055, -.043]]) hex(a, [s * (X - x), y + v, z + f * .012], ax, .0065, { mat: 'gun' });
    a.lathe(o(.012), ax, [[0, .028], [.004, .03], [.0125, .024], [.0175, .024], [.026, .03], [.03, .028]], { mat: 'rubber', seg: 16 }); a.lathe(o(.0245), ax, [[0, .023], [0, .0312], [.0035, .0312], [.0035, .023]], { mat: 'steel', seg: 16 });
    a.lathe(o(.042), ax, [[0, 0], [0, .0312], [.004, .0312], [.005, .019], [.01, .018], [.01, 0]], { mat: 'steel', seg: 16 }); peg(a, o(.05), ax, .0085, f > 0 ? .027 : .017, 'titan', 10); peg(a, o(.0515), ax, .0145, .008, 'gun', 6);
  }
  a.part('Maker’s plate · Lisbon'); { const n = V(.103, -.05, 0).normalize(), v = V(.05, .103, 0).normalize(), c = V(.31, .1965, .66); a.box(c.clone().addScaledVector(n, .0015), [.07, .003, .24], { mat: 'blue', dir: [0, 0, 1], up: n, r: .001 }); a.decal(c.clone().addScaledVector(n, .0032), [0, 0, -1], v, .056, ['PILOT CELL 04', 'LISBOA · FX350'], { style: 'blue' }); for (const [q, t] of [[.112, .027], [.112, -.027], [-.112, .027], [-.112, -.027]]) hex(a, c.clone().addScaledVector(n, .003).addScaledVector(v, t).add(V(0, 0, q)), n, .0035); }
  a.part('Floor bolts'); for (let z = -.1; z < 1.44; z += .11) if (Math.abs(z - .66) > .14) hex(a, [wallX(.17, z, 0), .17, z], [.9, -.43, 0], .0055, { mat: 'gun' });
  a.part('Service sockets', 'Ground power and radio, reached with the port flank off.'); { const n = V(.103, -.05, 0).normalize(); for (const z of [1.02, 1.09]) { const c = V(.314, .205, z); a.cyl(c, c.clone().addScaledVector(n, .009), .021, { mat: 'steel', seg: 20 }); a.cyl(c.clone().addScaledVector(n, .008), c.clone().addScaledVector(n, .015), .016, { mat: 'gun', seg: 20 }); a.cyl(c.clone().addScaledVector(n, .015), c.clone().addScaledVector(n, .0175), .0125, { mat: z > 1.05 ? 'yellow' : 'black', seg: 16 }); a.boltRing(c.clone().addScaledVector(n, .009), n, .0186, 4, .002); } }
  a.part('Placards'); const pl = (z, y, h, l, st) => { const x = -wallX(y, z, 1), n = wallN(z, y); n.x *= -1; const u = V(0, 0, 1), v = n.clone().cross(u).normalize(); a.decal([x, y, z].map((c, i) => c + n.getComponent(i) * .001), [0, 0, 1], v.y > 0 ? v : v.negate(), h, l, { style: st }); };
  pl(1.16, .62, .05, ['PEDALS', 'KEEP CLEAR'], 'warn'); pl(.86, .62, .045, ['FX350 · 2207', 'CELL Nº 0044'], 'plate'); pl(.26, .56, .045, ['MASS 74 kg', 'LOAD 6.3 g'], 'dark'); pl(.66, .58, .04, ['SEAT LOCK', 'PULL · SLIDE'], 'plate'); { const [x, y] = sillAt(.58); a.decal([-x + .001, y + .0174, .537], [0, 0, -1], [-1, 0, 0], .0125, ['NO STEP'], { style: 'stencil' }); const [x2, y2] = sillAt(.8); a.decal([-x2 + .001, y2 + .0174, .8], [0, 0, -1], [-1, 0, 0], .0125, ['CANOPY SEAL · KEEP CLEAN'], { style: 'stencil' }); }
}

/** what is on the two end walls: stiffening ribs, rows of bolts, plates */
function endWalls(a) {
  a.part('Front wall · ribs', 'Crash loads from the nose spread through these ribs into the tub.');
  const F = ZF + .0002, rib = (p, q, w = .012, d = .014) => a.beam([...p, F + d / 2 - .001], [...q, F + d / 2 - .001], w, d, { mat: 'shell', up: [0, 0, 1], r: .002 });
  rib([-.26, .5], [.17, .5]); rib([-.29, .245], [.29, .245]); for (const [x, y] of [[-.2, .76], [-.03, .775], [.055, .69]]) rib([x, .5], [x, y - .01]); for (const [x0, x1] of [[-.2, -.05], [-.05, -.2], [.05, .2], [.2, .05]]) rib([x0, .25], [x1, .495], .009, .009); rib([0, .25], [0, .495]); rib([0, .16], [0, .24]);
  for (const [x, y] of [[-.275, .5], [-.265, .6], [-.25, .7], [-.2, .775], [-.11, .775], [-.03, .77], [.035, .73], [.11, .63], [.17, .535], [.22, .45], [.265, .37], [.27, .17], [.18, .165], [.06, .165], [-.06, .165], [-.18, .165], [-.27, .17]]) hex(a, [x, y, F], [0, 0, 1], .0055, { mat: 'gun' });
  a.part('Front wall · plate'); a.box([-.115, .64, F + .001], [.12, .075, .003], { mat: 'blue', r: .001 }); a.decal([-.115, .64, F + .0027], [1, 0, 0], [0, 1, 0], .066, ['FEISAR', 'CELL 04'], { style: 'blue' }); for (const [x, t] of [[-.053, 'DATA'], [.053, 'POWER']]) a.decal([x, .2, F + .001], [1, 0, 0], [0, 1, 0], .02, [t], { style: 'stencil' });
  a.part('Rear wall · ribs', 'The harness pulls with four tonnes in a crash; it pulls on these.');
  const R = ZR - .0002, G = ZR + .0242, back = (p, q) => a.beam([...p, R - .006], [...q, R - .006], .012, .014, { mat: 'shell', up: [0, 0, 1], r: .002 }); for (const x of [-.26, -.09, .09, .26]) back([x, .2], [x, .59]); back([-.35, .47], [.35, .47]); back([-.3, .24], [.3, .24]);
  for (const x of [-.24, -.12, 0, .12, .24]) for (const y of [.175, .585]) { hex(a, [x, y, G], [0, 0, 1], .005, { mat: 'gun' }); hex(a, [x, y, R], [0, 0, -1], .005, { mat: 'gun' }); }
  for (const x of [-.29, .29]) a.beam([x, .19, G + .006], [x, .55, G + .006], .016, .014, { mat: 'grey', up: [0, 0, 1], r: .002 }); a.beam([-.29, .47, G + .006], [.29, .47, G + .006], .016, .014, { mat: 'grey', up: [0, 0, 1], r: .002 });
  a.part('Harness reel', 'Lets the pilot lean; locks in 4 ms when the craft brakes hard.');
  a.cyl([-.052, .545, G + .032], [.052, .545, G + .032], .024, { mat: 'gun', seg: 20 }); for (const s of [-1, 1]) { a.plate([s * .056 - .004, 0, 0], [0, 0, 1], [0, 1, 0], [[G, .505], [G + .058, .525], [G + .058, .565], [G + .03, .582], [G, .582]].map(([z, y]) => [z, y]), .008, { mat: 'steel' }); a.cyl([s * .06, .545, G + .032], [s * .07, .545, G + .032], .017, { mat: s > 0 ? 'dark' : 'steel', seg: 18 }); } a.decal([0, .545, G + .0565], [1, 0, 0], [0, 1, 0], .02, ['REEL'], { style: 'white' });
  a.part('Circuit breakers', 'Two rows of eight. Out means open.'); a.box([.205, .39, G + .009], [.12, .075, .018], { mat: 'dark' }); for (let i = 0; i < 16; i++) peg(a, [.158 + (i % 8) * .0135, i < 8 ? .405 : .378, G + .018], [0, 0, 1], .0042, i === 5 ? .012 : .006, i === 5 ? 'white' : 'steel', 7);
}

/* ================= seat ================= */
const TD = KNE.clone().sub(HJ).setX(0).normalize(), TN = V(0, -TD.z, TD.y), under = (s, d) => V(0, HJ.y, HJ.z).addScaledVector(TD, s).addScaledVector(TN, d);
const seatCurve = new THREE.CatmullRomCurve3([tor(0, .6, -.132), tor(0, .46, -.13), tor(0, .27, -.124), tor(0, .1, -.121), tor(0, -.035, -.118), tor(0, -.105, -.052), under(.085, .121), under(.17, .114), under(.25, .1), under(.3, .102)]);
const seatW = table([[0, .1, .016], [.16, .135, .03], [.3, .186, .062], [.45, .178, .085], [.6, .176, .1], [.75, .178, .095], [.88, .17, .066], [1, .156, .022]]);
/** a point of the seat shell: t along the seat from head to knee, v across (−1…1), up off its surface */
const seatAt = (t, v, up = 0, k = 1) => { const p = seatCurve.getPointAt(t), d = seatCurve.getTangentAt(t), n = V(0, d.z, -d.y), [w, b] = seatW(t); if (n.z < 0 && n.y < 0) n.negate(); const m = Math.abs(v), q = m < .6 ? 0 : (m - .6) / .4 * Math.PI / 2, x = m < .6 ? m / .6 * (w - .06) : w - .06 + Math.sin(q) * .06, h = (1 - Math.cos(q)) * b * k; const na = Math.sin(q); return V(Math.sign(v) * (x - na * up), 0, 0).add(p).addScaledVector(n, h + up * Math.cos(q)); };

function seat(a) {
  const V1 = [-1, -.93, -.85, -.77, -.69, -.6, 0, .6, .69, .77, .85, .93, 1];
  a.part('Seat shell', 'One carbon moulding, cast from the pilot’s own back.');
  const rows = (t0, t1, n, f) => Array.from({ length: n + 1 }, (_, i) => f(mix(t0, t1, i / n), i / n));
  sheet(a, rows(0, 1, 26, t => V1.map(v => seatAt(t, v))), { mat: 'carbon', back: 'dark', rim: 'steel', t: .009 });
  a.part('Seat cushions', 'Foam that hardens under load, so nothing sinks at 6.3 g.');
  for (const [t0, t1, n, q, vm] of [[.075, .37, 24, 5, .78], [.385, .585, 18, 4, .78], [.625, .955, 24, 5, .8]]) { const c = [-1, -.97, -.9, -.75, -.5, -.25, 0, .25, .5, .75, .9, .97, 1]; sheet(a, rows(t0, t1, n, (t, k) => c.map(v => seatAt(t, v * vm, .002 + .021 * Math.min(1, 4.5 * Math.sqrt(Math.max(0, (1 - Math.abs(v))))) * Math.min(1, 6 * Math.sqrt(Math.max(0, Math.min(k, 1 - k)))) - .004 * Math.pow(Math.abs(Math.cos(k * q * Math.PI)), 10)))), { mat: 'fabric' }); }
  a.part('Seat brackets', 'Eight bolts between the shell and the rails.');
  for (const s of [-1, 1]) {
    for (const [z0, z1, t] of [[.27, .4, .56], [.52, .64, .82]]) { const y = FLOOR + T + .05, p = seatAt(t, 0, -.009), q = seatAt(t + .05, 0, -.009); a.plate([s * .115 - .004, 0, 0], [0, 0, 1], [0, 1, 0].map(v => v), [[z0, y], [z1, y], [q.z + .01, q.y - .001], [p.z - .01, p.y - .001]].sort(() => 0), .008, { mat: 'titan', holes: [{ c: [(z0 + z1) / 2, (y + Math.min(p.y, q.y)) / 2 + .004], r: .014 }] }); a.box([s * .115, y - .003, (z0 + z1) / 2], [.044, .01, z1 - z0 + .012], { mat: 'gun' }); for (const z of [z0 + .012, z1 - .012]) for (const x of [-.015, .015]) hex(a, [s * .115 + x, y + .002, z], [0, 1, 0], .0042); }
    const top = seatAt(.3, 0, -.008); a.pipe([[s * .09, top.y, top.z], [s * .09, top.y - .06, ZR + .034]], .009, { mat: 'steel', ends: 1.7, endMat: 'gun' }); a.box([s * .09, top.y - .06, ZR + .03], [.04, .04, .014], { mat: 'gun' });
  }
  a.part('Seat adjuster', 'Screw and hand wheel: 90 mm of travel.'); a.cyl([0, FLOOR + T + .034, .2], [0, FLOOR + T + .034, .68], .006, { mat: 'steel', seg: 12 }); { const th = [[0, .006]]; for (let i = 0; i < 31; i++) th.push([i * .014 + .006, .0062], [i * .014 + .013, .0088]); a.lathe([0, FLOOR + T + .034, .22], [0, 0, 1], th, { mat: 'gun', seg: 8 }); } a.box([0, FLOOR + T + .034, .47], [.03, .03, .036], { mat: 'brass' }); a.cyl([0, FLOOR + T + .034, .68], [0, FLOOR + T + .034, .695], .022, { mat: 'dark', seg: 18 });
  for (const z of [.2, .66]) a.box([0, FLOOR + T + .02, z], [.026, .034, .012], { mat: 'gun' });
  a.part('Headrest', 'Holds the helmet still when the engine pushes.');
  const hc = V(0, HEAD.y - .008, HEAD.z - .006), pad = (r0, r1, h, c) => [[-h, r0 + c], [-h, r1 - c], [-h + c, r1], [h - c, r1], [h, r1 - c], [h, r0 + c], [h - c, r0], [-h + c, r0], [-h, r0 + c]], half = 1.02, arcs = [-Math.PI / 2 - half, -Math.PI / 2 + half];
  const [hu, hv] = frame([0, 1, 0]), back = Math.atan2(V(0, 0, -1).dot(hv), V(0, 0, -1).dot(hu)); a.lathe(hc, [0, 1, 0], pad(.139, .158, .05, .007), { mat: 'leather', seg: 24, arc: [back - half, back + half] }); a.lathe(hc, [0, 1, 0], pad(.1582, .164, .056, .002), { mat: 'carbon', seg: 24, arc: [back - half - .06, back + half + .06] });
  for (const q of [-.018, .018]) a.lathe(hc.clone().add(V(0, q, 0)), [0, 1, 0], [[-.0012, .1375], [-.0012, .1392], [.0012, .1392], [.0012, .1375], [-.0012, .1375]], { mat: 'slate', seg: 24, arc: [back - half + .06, back + half - .06] });
  a.box([0, hc.y, hc.z - .1665], [.08, .07, .008], { mat: 'gun' }); for (const s of [-1, 1]) for (const q of [-.025, .025]) hex(a, [s * .03, hc.y + q, hc.z - .1705], [0, 0, -1], .004);
  a.part('Roll hoop', 'Titanium tube. Upside down, the craft rests on this and not on the helmet.');
  const hz = -.112; a.pipe([[-.262, .6, hz - .02], [-.235, .8, hz], [-.128, 1.092, hz], [.128, 1.092, hz], [.235, .8, hz], [.262, .6, hz - .02]], .0135, { mat: 'titan', bend: .075, sides: 14 }); a.cyl([-.2, .93, hz - .001], [.2, .93, hz - .001], .009, { mat: 'titan', seg: 12 }); a.cyl([-.24, .76, hz], [.24, .76, hz], .009, { mat: 'titan', seg: 12 });
  for (const s of [-1, 1]) { a.box([s * .262, .6, ZR + .032], [.06, .07, .018], { mat: 'steel' }); for (const [x, y] of [[-.02, .024], [.02, .024], [-.02, -.024], [.02, -.024]]) hex(a, [s * .262 + x, .6 + y, ZR + .041], [0, 0, 1], .0048, { mat: 'gun' }); a.pipe([[s * .1, 1.09, hz], [s * .1, .93, hz]], .0065, { mat: 'titan' }); }
  a.decal([0, .76 + .0092, hz], [-1, 0, 0], [0, 0, 1], .014, ['LIFT HERE'], { style: 'warn' });
}

/** wire-wound hose: a smooth tube with a raised ring at every turn */
function ribbed(a, ctrl, r, { mat = 'slate', ring = 'dark', pitch = .0165 } = {}) {
  const c = new THREE.CatmullRomCurve3(ctrl.map(vec)), L = c.getLength(), n = Math.round(L / pitch); a.sweep(c.getSpacedPoints(Math.round(L / .025)), r, { mat, sides: 7 });
  for (let i = 0; i < n; i++) { const t = (i + .5) / n, o = c.getPointAt(t), d = c.getTangentAt(t); a.lathe(o.addScaledVector(d, -.003), d, [[0, r * .98], [.0035, r * 1.17], [.007, r * .98]], { mat: ring, seg: 9 }); }
}

/* ================= harness, collar, connections on the pilot ================= */
function harness(a) {
  const nb = 22, over = t => mix(.0125, .0012, step(.52, .66, t));
  a.part('Pilot · head and neck collar', 'Carbon yoke under the straps. Two tethers stop the helmet whipping forward.');
  for (const s of [-1, 1]) strap(a, [tor(s * .052, .452, -.085), tor(s * .064, .48, -.03), tor(s * .072, .465, .03), tor(s * .07, .405, .075), tor(s * .062, .315, .1)], .0245, .011, { mat: 'carbon', edge: 'carbon', n: 13 });
  const ring = (s, r, w) => Array.from({ length: 17 }, (_, i) => { const u = mix(-1.9, 1.9, i / 16), c = tor(0, s, -.004); return c.add(V(Math.sin(u) * r, 0, 0)).addScaledVector(FR, -Math.cos(u) * r * .92 * (Math.cos(u) < 0 ? .7 : 1)).addScaledVector(UP, -w * (1 - Math.cos(u)) * .5); });
  sheet(a, [ring(.452, .086, .0), ring(.475, .09, .008), ring(.5, .095, .022), ring(.527, .099, .042)], { mat: 'carbon', back: 'dark', rim: 'yellow', t: .006 });
  for (const s of [-1, 1]) { const p = tor(s * .097, .492, .012), q = HEAD.clone().add(V(s * .101, -.03, -.022)); a.cable([p, p.clone().lerp(q, .5).add(V(s * .012, -.004, .006)), q], .0036, { mat: 'yellow', sides: 6 }); a.cyl(q.clone().add(V(-s * .004, 0, 0)), q.clone().add(V(s * .007, 0, 0)), .008, { mat: 'steel', seg: 12 }); a.cyl(p.clone().add(V(-s * .006, 0, 0)), p.clone().add(V(s * .005, 0, 0)), .0075, { mat: 'steel', seg: 12 }); }
  a.part('Five-strap harness', 'Two over the shoulders, two over the hips, one between the legs.');
  const webs = []; for (const s of [-1, 1]) { webs.push(strap(a, [tor(s * .05, .445, -.085), tor(s * .062, .48, -.03), tor(s * .07, .465, .03), tor(s * .068, .405, .075), tor(s * .058, .305, .1), tor(s * .04, .2, .1), tor(s * .017, .135, .09)], .0185, .0034, { off: over(0), n: nb })); }
  for (const s of [-1, 1]) { const p = seatAt(.16, s * .3, .004), q = onBody(tor(s * .05, .447, -.085), .014)[0]; a.beam(q, p.add(V(0, .02, -.002)), .037, .0034, { mat: 'black', up: FR, r: .001 }); }
  const lap = []; for (const s of [-1, 1]) lap.push(strap(a, [tor(s * .168, -.035, -.02), tor(s * .158, .02, .03), tor(s * .11, .068, .07), tor(s * .055, .1, .088), tor(s * .022, .112, .09)], .018, .0034, { n: 15 })); strap(a, [tor(0, -.045, .1), tor(0, .02, .096), tor(0, .07, .09), tor(0, .1, .09)], .0165, .0034, { n: 7 });
  a.part('Harness adjusters'); const adj = ([p, g], [q], w) => { const d = q.clone().sub(p).normalize(), u = d.clone().cross(g).normalize(), c = p.clone().addScaledVector(g, .0065); for (const e of [-.009, .009]) a.box(c.clone().addScaledVector(d, e), [w * 2 + .012, .0045, .005], { mat: 'steel', dir: d, up: g, r: .0012 }); for (const e of [-1, 1]) a.box(c.clone().addScaledVector(u, e * (w + .003)), [.006, .0045, .022], { mat: 'steel', dir: d, up: g, r: .0012 }); a.box(c.clone().addScaledVector(g, .001), [w * 2 - .002, .003, .007], { mat: 'gun', dir: d, up: g, r: .001 }); };
  for (const w of webs) adj(w[15], w[16], .0185); for (const w of lap) adj(w[8], w[9], .018);
  a.part('Quick-release buckle', 'A quarter turn frees all five straps.');
  const [bp, bn] = onBody(tor(0, .118, .092), .003), bk = [[0, 0], [0, .03], [.004, .031], [.009, .029], [.0095, .023], [.014, .0215], [.0155, .019], [.0155, 0]]; a.lathe(bp, bn, bk, { mat: 'steel', seg: 30 }); a.box(bp.clone().addScaledVector(bn, .0175), [.034, .0045, .0095], { mat: 'yellow', dir: bn.clone().cross(V(1, 0, 0)), up: bn }); a.boltRing(bp.clone().addScaledVector(bn, .009), bn, .0262, 5, .0022, { mat: 'gun' });
  for (const [x, s] of [[.02, .15], [-.02, .15], [.036, .105], [-.036, .105], [0, .082]]) { const [p, n] = onBody(tor(x, s, .092), .0055); a.box(p, [.026, .0035, .026], { mat: 'steel', dir: bp.clone().sub(p), up: n, r: .001 }); }
  a.part('Suit connector', 'One twist joins air, cooling and radio.');
  const [cp, cn] = onBody(tor(.104, .262, .09), .001); a.lathe(cp, cn, [[0, 0], [0, .0215], [.004, .0215], [.006, .0175], [.014, .0175], [.016, .019], [.022, .019], [.024, .015], [.024, 0]], { mat: 'gun', seg: 24 }); a.boltRing(cp.clone().addScaledVector(cn, .004), cn, .0196, 6, .0018); const ce = cp.clone().addScaledVector(cn, .024);
  a.part('Air hose', 'Cooled breathing air from the bottle under the seat, 16 litres a minute.');
  ribbed(a, [ce, ce.clone().addScaledVector(cn, .03).add(V(.012, -.012, .012)), V(.176, .575, .452), V(.215, .5, .43), V(.227, .41, .36), V(.235, .315, .22), V(.25, .29, .122)], .0112, { mat: 'slate' });
  a.part('Radio lead'); a.cable([cp.clone().addScaledVector(cn, .012).add(V(-.006, .017, 0)), tor(.098, .34, .14), tor(.106, .43, .1), HEAD.clone().add(V(.086, -.088, .03))], .0028, { mat: 'black', sides: 6 });
  a.part('Name patch'); const [np, nn] = onBody(tor(-.1, .285, .095), .002), nu = V(-1, 0, 0).addScaledVector(nn, nn.x).normalize(), nv = nn.clone().cross(nu).normalize(); a.box(np, [.052, .02, .003], { mat: 'blue', dir: nn, up: nv, r: .001 }); a.decal(np.clone().addScaledVector(nn, .0016), nu.dot(V(-1, 0, 0)) > 0 ? nu : nu.negate(), nv, .017, ['FEISAR'], { style: 'blue' });
}

/* ================= controls ================= */
const HUB = V(0, .764, .616), AFT = V(0, .3, -.954).normalize(), DASH = V(0, .842, .958);
/** lit screen: dark glass, bezel and a drawing in light. kind picks what it shows */
function display(a, o, u, v, w, h, kind) {
  const n = vec(u).cross(vec(v)).normalize(), U = vec(u).normalize(), W = vec(v).normalize(), O = vec(o), p = (x, y, z = 0) => O.clone().addScaledVector(U, x).addScaledVector(W, y).addScaledVector(n, z), bar = (x, y, bw, bh, mat = 'cyan', z = .0016) => a.box(p(x, y, z), [bw, bh, .0012], { mat, dir: n, up: W, r: 0, fx: 4 });
  a.box(p(0, 0, -.005), [w + .014, h + .014, .01], { mat: 'black', dir: n, up: W, r: .003 }); a.box(p(0, 0, .0005), [w, h, .002], { mat: 'screen', dir: n, up: W, r: .0005, fx: 4 });
  for (let i = 0; i < 5; i++) a.box(p(mix(-.4, .4, i / 4) * w, -h / 2 - .0035, .001), [w * .09, .0035, .003], { mat: 'grey', dir: n, up: W, r: .0008 });
  const line = (pts, r = .0007, mat = 'cyan') => a.sweep(pts.map(([x, y]) => p(x * w, y * h, .0018)), r, { mat, sides: 5, fx: 4 });
  if (kind === 'speed') { for (const [r, m, q] of [[.4, 'cyan', 1], [.34, 'amber', .66]]) line(Array.from({ length: 22 }, (_, i) => { const t = mix(220, 220 - 260 * q, i / 21) * Math.PI / 180; return [Math.cos(t) * r * h / w, Math.sin(t) * r - .06]; }), .0011, m); for (let i = 0; i < 11; i++) { const t = (220 - 26 * i) * Math.PI / 180, r0 = .43 * h, r1 = .47 * h; a.beam(p(Math.cos(t) * r0, Math.sin(t) * r0 - .06 * h, .0018), p(Math.cos(t) * r1, Math.sin(t) * r1 - .06 * h, .0018), .0009, .0009, { mat: 'white', r: 0 }); } bar(0, -.004, .03, .012, 'white'); bar(0, -.018, .02, .003); bar(-w * .41, 0, .004, h * .7); bar(-w * .41, -h * .13, .0045, h * .42, 'amber', .002); bar(w * .41, 0, .004, h * .7); bar(w * .41, -h * .05, .0045, h * .56, 'white', .002); }
  if (kind === 'map') { line([[-.3, -.32], [-.38, -.05], [-.28, .28], [-.02, .34], [.08, .1], [.26, .12], [.36, -.08], [.24, -.34], [-.05, -.24], [-.3, -.32]], .0012, 'white'); a.box(p(-.02 * w, .34 * h, .0022), [.0055, .0055, .001], { mat: 'amber', dir: n, up: W, fx: 4, r: 0 }); for (let i = 0; i < 4; i++) bar(.36 * w, (.38 - i * .09) * h, w * (.16 - .02 * i), .002); for (const x of [-.25, 0, .25]) a.box(p(x * w, 0, .0012), [.0004, h * .94, .0006], { mat: 'teal', dir: n, up: W, r: 0, fx: 4 }); }
  if (kind === 'field') { for (let i = 0; i < 4; i++) { const x = (i % 2 ? .2 : -.2) * w, y = (i < 2 ? .17 : -.2) * h; line(Array.from({ length: 13 }, (_, k) => [x / w + Math.cos(k / 12 * TAU) * .11, y / h + Math.sin(k / 12 * TAU) * .13]), .0009); a.box(p(x, y, .0018), [.008, .004, .001], { mat: i === 1 ? 'amber' : 'white', dir: n, up: W, r: 0, fx: 4 }); } line([[0, .42], [.06, .2], [.06, -.3], [0, -.42], [-.06, -.3], [-.06, .2], [0, .42]], .0008, 'white'); for (let i = 0; i < 7; i++) bar((-.42 + i * .035) * w, -.42 * h, .0022, .004 + .0012 * ((i * 5) % 4), i > 4 ? 'amber' : 'cyan'); }
}
const toggle = (a, p, n, d, on) => { const O = vec(p), N = vec(n).normalize(), t = N.clone().addScaledVector(vec(d).normalize(), on ? .45 : -.45).normalize(); hex(a, O, N, .0054, { mat: 'gun' }); a.lathe(O.clone().addScaledVector(N, .003), t, [[0, .0016], [.0115, .0027], [.0125, 0]], { mat: 'steel', seg: 6 }); };
const knob = (a, p, n, r, h, mark = [1, 0, 0]) => { const O = vec(p), N = vec(n).normalize(); a.lathe(O, N, [[0, 0], [0, r * 1.3], [h * .15, r * 1.3], [h * .2, r], [h * .9, r * .92], [h, r * .8], [h, 0]], { mat: 'black', seg: 14 }); const m = vec(mark); m.addScaledVector(N, -m.dot(N)).normalize(); a.box(O.clone().addScaledVector(N, h).addScaledVector(m, r * .4), [r * .22, .0012, r * .85], { mat: 'white', dir: m, up: N, r: 0 }); };

function controls(a) {
  a.part('Control yoke', 'Twist for direction, push and pull for pitch.');
  const nub = d => HUB.clone().addScaledVector(AFT, d);
  loft(a, 4, () => Asm.rect(.112, .056, .016), (t, x, y) => nub(mix(-.018, .017, t)).add(V(x * (1 - .12 * Math.abs(t - .5)), y * .954, 0)).addScaledVector(V(0, 0, .3), y), { mat: 'dark' });
  for (const s of [-1, 1]) {
    const g = V(GA.x * s, GA.y, GA.z), G = V(GRIP.x * s, GRIP.y, GRIP.z), at = u => G.clone().addScaledVector(g, u);
    a.pipe([nub(.0).add(V(s * .048, -.014, 0)), at(-.079).add(V(-s * .02, .0, .004)), at(-.066)], .0105, { mat: 'titan', bend: .03 });
    a.lathe(at(-.07), g, [[0, 0], [0, .012], [.004, .0165], [.012, .0172], [.02, .0142], [.05, .0136], [.09, .0136], [.116, .0142], [.124, .0168], [.135, .0165], [.141, .012], [.141, 0]], { mat: 'black', seg: 16 }); a.lathe(at(-.0535), g, [[0, .0138], [.0004, .0156], [.0036, .0156], [.004, .0138]], { mat: 'yellow', seg: 16 });
    peg(a, at(.07), g, .0064, .0055, s > 0 ? 'yellow' : 'white', 12);
    a.part('Airbrake paddles', 'Trim only: the pedals do the real work.'); a.plate(at(-.03).add(V(-s * .026, 0, .034)), [s, 0, 0], g, Asm.rect(.03, .07, .01), .004, { mat: 'titan' }); a.pipe([nub(-.012).add(V(s * .04, .012, 0)), at(-.012).add(V(-s * .03, 0, .036))], .005, { mat: 'gun' }); a.part('Control yoke', 'Twist for direction, push and pull for pitch.');
  }
  const y0 = V(0, .954, .3), p = (x, y, z = 0) => nub(.0172 + z).add(V(x, 0, 0)).addScaledVector(y0, y); display(a, p(0, .008, .0012), [-1, 0, 0], y0, .046, .026, 'map'); for (const [x, y, m] of [[.04, .014, 'white'], [.04, -.002, 'yellow'], [-.04, .014, 'white'], [-.04, -.002, 'cyan'], [.02, -.02, 'white'], [0, -.02, 'white'], [-.02, -.02, 'white']]) { peg(a, p(x, y), AFT, .0058, .003, 'black', 10); peg(a, p(x, y, .003), AFT, .0042, .0026, m, 10, m === 'cyan' ? 4 : 0); } knob(a, p(.04, -.019), AFT, .0048, .008); knob(a, p(-.04, -.019), AFT, .0048, .008);
  a.part('Control column', 'Force sensors read the hands 4,000 times a second.');
  const cb = V(0, .8, .9); a.cyl(nub(-.018), cb, .0145, { mat: 'steel', seg: 18 }); a.cyl(nub(-.018), nub(-.03), .024, { mat: 'gun', seg: 22 }); a.boltRing(nub(-.018), AFT, .0205, 6, .0025); { const c0 = nub(-.018), g = [[0, .0145]]; for (let i = 0; i < 9; i++) g.push([i * .012 + .002, .018], [i * .012 + .008, .0255 + i * .0006]); g.push([.11, .03], [.112, 0]); a.lathe(c0.clone().lerp(cb, .6), cb.clone().sub(c0), g, { mat: 'rubber', seg: 18 }); } a.cyl(cb.clone().add(V(0, 0, -.012)), cb.clone().add(V(0, .002, .012)), .034, { mat: 'gun', seg: 24 });

  a.part('Instrument binnacle', 'Speed, course and field in one glance. Bolted to the dash bar.');
  const DN = AFT, DU = y0, D = (x, y, f = 0) => DASH.clone().add(V(x, 0, 0)).addScaledVector(DU, y).addScaledVector(DN, f), BN = [[-.122, .2, .074], [-.11, .235, .1], [-.05, .31, .122], [.02, .336, .13], [.042, .34, .132]];
  sheet(a, BN.map(([f, w, h]) => Asm.rect(w, h, .03).map(([x, y]) => D(x, y, f))), { mat: 'dark', closed: true, caps: true });
  for (const f of [-.05, .02]) { const [, w, h] = BN[f < 0 ? 2 : 3]; a.sweep([...Asm.rect(w + .001, h + .001, .03), Asm.rect(w + .001, h + .001, .03)[0]].map(([x, y]) => D(x, y, f)), .0014, { mat: 'black', sides: 5 }); }
  a.part('Glare hood', 'Keeps sun off the screens.'); { const st = [[-.052, .312, .124], [.02, .338, .132], [.044, .342, .134], [.09, .352, .142]], arc = ([f, w, h], g) => { const o = Asm.rect(w + g, h + g, .03 + g / 2), r = o.slice(6, 18); return [[o[6][0], -.012], ...r.filter(q => q[1] > 0), [-o[6][0], -.012]].map(([x, y]) => D(x, y, f)); }; sheet(a, st.map(q => arc(q, .006)), { mat: 'carbon', back: 'black', rim: 'yellow', t: .0035 }); for (const s of [-1, 1]) for (const f of [-.03, .03]) hex(a, D(s * (f < 0 ? .1625 : .1745), .012, f), [s, 0, 0], .004); a.decal(D(0, .0702, -.01), [1, 0, 0], V(0, .3, -.954).multiplyScalar(1).normalize(), .02, ['ARMACALL · GLASS COCKPIT'], { style: 'white' }); }
  a.part('Displays', 'Speed in the middle, track on the left, field on the right.');
  display(a, D(0, .012, .05), [-1, 0, 0], DU, .118, .078, 'speed'); for (const s of [-1, 1]) { const u = V(-1, 0, 0).applyAxisAngle(V(0, 1, 0), s * .42); display(a, D(s * .116, .012, .058), u, DU, .086, .07, s > 0 ? 'map' : 'field'); a.box(D(s * .116, .012, .042), [.09, .07, .024], { mat: 'black', dir: u.clone().cross(DU), up: DU }); }
  a.part('Master switches'); for (let i = 0; i < 9; i++) { const x = -.14 + i * .035; if (i === 4 || i > 6) continue; toggle(a, D(x, -.05, .042), DN, DU, i % 3); if (i % 2) a.cyl(D(x, -.033, .042), D(x, -.033, .0445), .0026, { mat: i === 3 ? 'amber' : 'cyan', seg: 8, fx: 4 }); }
  a.part('Fire handle', 'Pull: fuel off, bottle on. It works from outside too.'); { const o = D(.112, -.05, .042); a.box(o, [.05, .022, .003], { mat: 'yellow', dir: DN, up: DU }); a.cyl(o, o.clone().addScaledVector(DN, .02), .003, { mat: 'steel', seg: 8 }); a.cyl(o.clone().addScaledVector(DN, .022).add(V(-.022, 0, 0)), o.clone().addScaledVector(DN, .022).add(V(.022, 0, 0)), .0058, { mat: 'red', seg: 12 }); }
  a.part('Binnacle heat sink', 'Cools the screens without a fan.'); for (let i = 0; i < 11; i++) a.box(D((i - 5) * .0135 + .015, 0, -.13), [.003, .056, .022], { mat: 'gun', dir: DN, up: DU, r: 0 });
  a.part('Binnacle plate'); const pu = DN.clone().add(V(.186, 0, 0)).normalize(); a.box(D(.1625, -.026, -.014), [.056, .028, .003], { mat: 'blue', dir: pu.clone().cross(DU), up: DU, r: .0008 }); a.decal(D(.1642, -.026, -.0142), pu, DU, .022, ['FEISAR'], { style: 'blue' });
  // ---- dash bar and what carries it
  a.part('Dash bar', 'Ties both sills together. Cut short here so you can see past it.');
  const bz = 1.0, by = .768, bx = -(sillAt(bz)[0] - .024); a.cyl([bx, by, bz], [.205, by, bz], .0135, { mat: 'titan', seg: 20 }); a.lathe([.205, by, bz], [1, 0, 0], [[0, .0085], [0, .0135], [.0008, .0135], [.0008, .0085], [0, .0085]], { mat: 'blue', seg: 20 }); a.cyl([.2045, by, bz], [.2055, by, bz], .0085, { mat: 'black', seg: 16 }); a.flange([bx - .012, by, bz], [1, 0, 0], .03, .009, { n: 6, mat: 'steel' });
  for (const s of [-1, 1]) { a.clamp([s * .085, by, bz], [1, 0, 0], [0, 1, 0], .0135); a.box([s * .085, by + .026, bz], [.04, .014, .05], { mat: 'gun' }); }
  for (const [x0, x1, y1] of [[-.15, -.17, .66], [.1, .085, .52]]) { a.cyl([x0, by - .006, bz + .01], [x1, y1, ZF - .034], .0085, { mat: 'titan', seg: 14 }); a.sleeve([x0 - .014, by, bz], [x0 + .014, by, bz], .0135, .0195, { mat: 'gun', seg: 18 }); a.box([x1, y1, ZF - .031], [.044, .05, .013], { mat: 'gun' }); for (const q of [-.017, .017]) hex(a, [x1, y1 + q, ZF - .0375], [0, 0, -1], .0045); }

  a.part('Airbrake pedals', 'Left foot, left brake. Hinged at the heel.');
  for (const s of [-1, 1]) {
    const X = s * ANK.x, F = (t, h, x = 0) => foot(0, t, h).setX(X + x), hinge = F(.0, -.034);
    a.plate(F(.082, -.0135), [1, 0, 0], TOE, Asm.rect(.086, .15, .014), .008, { mat: 'titan', holes: [-.05, -.025, 0, .025, .05].map(y => Asm.rect(.05, .009, .004).map(([x, q]) => [x, q + y])) }); for (let i = 0; i < 6; i++) a.box(F(.02 + i * .025, -.0042), [.076, .0035, .006], { mat: 'black', dir: TOE, up: INS, r: .001 }); a.box(F(.158, -.003), [.086, .016, .006], { mat: 'yellow', dir: TOE, up: INS });
    for (const x of [-.026, .026]) { a.beam(hinge.clone().setX(X + x), F(.12, -.021, x), .008, .018, { mat: 'steel', up: INS }); } a.cyl(hinge.clone().setX(X - .046), hinge.clone().setX(X + .046), .0085, { mat: 'steel', seg: 14 }); a.box(F(-.066, .012), [.07, .034, .006], { mat: 'titan', dir: TOE, up: INS, r: .002 });
    const rod = F(.1, -.026), act = V(X, .33, 1.4); a.part('Pedal force cells', 'No cable to the brakes: the foot’s push is measured and sent as data.'); a.cyl(rod, rod.clone().lerp(act, .42), .005, { mat: 'steel', seg: 10 }); a.ball(rod, .0085, { mat: 'gun', seg: 12 }); a.cyl(rod.clone().lerp(act, .4), act, .0135, { mat: 'gun', seg: 18 }); a.lathe(rod.clone().lerp(act, .1), act.clone().sub(rod), [[0, .006], ...Array.from({ length: 6 }, (_, i) => [[i * .011 + .002, .0125], [i * .011 + .007, .0085]]).flat(), [.068, .012]], { mat: 'rubber', seg: 12 }); a.sleeve(rod.clone().lerp(act, .62), rod.clone().lerp(act, .68), .013, .016, { mat: 'yellow', seg: 16 }); a.box([X, .325, 1.42], [.05, .05, .07], { mat: 'gun' }); a.boltRing([X, .325, 1.386], [0, 0, -1], .02, 4, .0035, { phase: .78 });
    a.part('Pedal box', 'Machined from one block and bolted to the floor and the front wall.'); for (const x of [-.046, .046]) a.plate([X + x - .003, 0, 0], [0, 0, 1], [0, 1, 0], [[1.06, .176], [1.44, .176], [1.44, .27], [1.3, .235], [1.14, .305], [1.09, .305]].map(([z, y]) => [-z, y]).reverse().map(([z, y]) => [-z, y]), .006, { mat: 'grey', holes: [{ c: [1.2, .218], r: .017 }, { c: [1.135, .21], r: .013 }, { c: [1.27, .203], r: .013 }, { c: [1.39, .21], r: .019 }] }); a.part('Airbrake pedals', 'Left foot, left brake. Hinged at the heel.');
  }
}

/* ================= side consoles, bottles, lines ================= */
function consoles(a) {
  const top = .497, n = V(-.26, .966, 0).normalize();
  for (const s of [1, -1]) {
    const N = V(n.x * s, n.y, 0), z0 = .4, z1 = .87, w = .066, cx = s * .292, P = (x, z, h = 0) => V(cx + x * N.y, top + -x * N.x, z).addScaledVector(N, h);
    a.part(s > 0 ? 'Port console' : 'Starboard console', s > 0 ? 'Thrust, launch and field.' : 'Air, lamps, radio and weapons safety.');
    const sec = (d, k) => [[-w / 2, 0], [w / 2, 0], [w / 2, -d], [w / 2 - .02, -d - .02], [-w / 2 + .012, -d - .02], [-w / 2, -d]].map(([x, y]) => [x * k, y]); sheet(a, [[z0, .03, .96], [z0 + .012, .045, 1], [z1 - .1, .045, 1], [z1 - .008, .03, 1], [z1, .022, .96]].map(([z, d, k]) => sec(d, k).map(([x, y]) => P(x, z, y))), { mat: 'slate', closed: true, caps: true });
    a.box(P(0, (z0 + z1) / 2, .001), [w - .008, .004, z1 - z0 - .02], { mat: 'dark', up: N, dir: [0, 0, 1], r: .001 });
    for (const z of [z0 + .018, z1 - .018]) for (const x of [-.024, .024]) hex(a, P(x, z, .003), N, .0032);
    a.part(s > 0 ? 'Port switches' : 'Starboard switches', 'Two rows of five, wide enough apart for a glove.');
    for (let i = 0; i < 5; i++) for (const x of [-.014, .014]) { const z = z0 + .045 + i * .03; toggle(a, P(x, z, .003), N, [0, 0, 1], (i * 3 + (x > 0) + s) % 2); } for (let i = 0; i < 4; i++) a.box(P(0, z0 + .06 + i * .03, .0035), [w - .016, .001, .0016], { mat: 'grey', up: N, dir: [0, 0, 1], r: 0 });
    for (let i = 0; i < 3; i++) { knob(a, P(-.013, z0 + .212 + i * .03, .003), N, .0072, .011, [i - 1, 0, 1]); a.cyl(P(.016, z0 + .212 + i * .03, .003), P(.016, z0 + .212 + i * .03, .006), .0035, { mat: ['cyan', 'amber', 'cyan'][i], seg: 10, fx: 4 }); }
    a.decal(P(0, z0 + .3, .0032), [0, 0, s > 0 ? -1 : 1], V(-N.y, N.x, 0).multiplyScalar(s > 0 ? 1 : -1), .014, [s > 0 ? 'THRUST' : 'RADIO'], { style: 'white' });
    a.part(s > 0 ? 'Port console frame' : 'Starboard console frame'); for (const z of [z0 + .06, z1 - .07]) { const f = P(0, z, -.064), g = [s * .262, FLOOR + T + .004, z]; a.pipe([f, [f.x - s * .012, .3, z], g], .0075, { mat: 'titan', bend: .03 }); a.box([s * .258, FLOOR + T + .004, z], [.034, .008, .04], { mat: 'gun' }); for (const q of [-.012, .012]) hex(a, [s * .249, FLOOR + T + .008, z + q], [0, 1, 0], .0035); a.box(f, [.045, .008, .03], { mat: 'gun' }); }
    a.decal(V(s * (Math.abs(P(w / 2 * s, 0, -.026).x) + .0012), P(w / 2 * s, 0, -.026).y, .63), [0, 0, -s], [-n.x * -s * 0, 1, 0], .017, [s > 0 ? 'THRUST · LAUNCH · FIELD' : 'AIR · RADIO · ARMS'], { style: 'white' });
    if (s > 0) {
      a.part('Thrust lever', 'Full forward is 78 kN. A gate stops it going there by accident.'); const q = P(.002, .79, .002); a.box(q, [.036, .01, .1], { mat: 'gun', up: N, dir: [0, 0, 1] }); a.box(P(.002, .79, .0075), [.006, .002, .088], { mat: 'black', up: N, dir: [0, 0, 1], r: 0 }); const b = P(.002, .775, -.004), e = b.clone().addScaledVector(N, .068).add(V(0, 0, -.022)); a.beam(b, e, .005, .012, { mat: 'steel', up: [1, 0, 0] }); a.cyl(e.clone().add(V(-.021, .002, 0)), e.clone().add(V(.021, .002, 0)), .0105, { mat: 'black', seg: 18 }); a.cyl(e.clone().add(V(.0205, .002, 0)), e.clone().add(V(.0225, .002, 0)), .0095, { mat: 'yellow', seg: 18 }); for (let i = 0; i < 7; i++) a.box(P(.0235, .75 + i * .0135, .0035), [.007, .001, .0014], { mat: i > 5 ? 'yellow' : 'white', up: N, dir: [0, 0, 1], r: 0 });
    } else { a.part('Radio and air panel'); display(a, P(0, .785, .0045), [0, 0, 1], V(-N.y, N.x, 0).multiplyScalar(-1), .07, .036, 'field'); knob(a, P(0, .842, .003), N, .0085, .012); }
  }
}
function lifeSupport(a) {
  const y = .268, z = .115, r = .062;
  a.part('Air bottle', '4 litres at 300 bar: 75 minutes, as long as the fuel lasts.');
  a.lathe([-.2, y, z], [1, 0, 0], [[0, 0], [.004, .025], [.014, .042], [.032, .055], [.055, r], [.32, r], [.343, .055], [.361, .042], [.371, .026], [.374, .019], [.392, .019], [.392, 0]], { mat: 'white', seg: 30 }); a.lathe([-.128, y, z], [1, 0, 0], [[0, r], [.002, r + .0022], [.158, r + .0022], [.16, r]], { mat: 'carbon', seg: 30 }); for (const x of [.045, .062]) a.lathe([x, y, z], [1, 0, 0], [[0, r], [.001, r + .001], [.007, r + .001], [.008, r]], { mat: 'slate', seg: 30 });
  a.decal([-.045, y + .0645 * .5, z + .0645 * .866], [1, 0, 0], [0, .866, -.5], .03, ['AIR · 300 bar'], { style: 'plate' });
  a.part('Bottle cradle'); for (const x of [-.1, .02]) { a.torus([x, y, z], [1, 0, 0], r + .0045, .0032, { mat: 'steel', seg: 26, sides: 5 }); a.plate([x - .005, 0, 0], [0, 0, 1], [0, 1, 0], [[z - .075, FLOOR + T], [z + .075, FLOOR + T], [z + .062, FLOOR + T + .05], [z + .05, y - .032], [z, y - r - .003], [z - .05, y - .032], [z - .062, FLOOR + T + .05]], .01, { mat: 'gun' }); a.box([x, y + r + .006, z], [.018, .01, .02], { mat: 'gun' }); hex(a, [x, y + r + .011, z], [0, 1, 0], .004); }
  a.part('Regulator and gauge', 'Drops 300 bar to a pressure that lungs can take.'); a.box([.212, y, z], [.036, .04, .04], { mat: 'brass' }); a.cyl([.2, y, z], [.232, y, z], .0165, { mat: 'steel', seg: 6 }); a.cyl([.212, y + .018, z], [.212, y + .036, z], .0125, { mat: 'gun', seg: 16 }); knob(a, [.212, y + .036, z], [0, 1, 0], .013, .012);
  const g = V(.252, y - .012, z - .03); a.cyl([.218, y - .006, z - .012], g, .0055, { mat: 'steel', seg: 8 }); a.cyl(g.clone().add(V(-.01, 0, 0)), g.clone().add(V(.002, 0, 0)), .023, { mat: 'steel', seg: 26 }); a.cyl(g.clone().add(V(.002, 0, 0)), g.clone().add(V(.003, 0, 0)), .0195, { mat: 'white', seg: 26 }); for (let i = 0; i < 9; i++) { const t = (225 - i * 33.75) * Math.PI / 180, c = V(0, Math.sin(t), -Math.cos(t)); a.beam(g.clone().add(V(.0035, 0, 0)).addScaledVector(c, .0135), g.clone().add(V(.0035, 0, 0)).addScaledVector(c, .0175), .0012, .0012, { mat: i > 6 ? 'yellow' : 'black', r: 0 }); } a.beam(g.clone().add(V(.0045, -.003, .003)), g.clone().add(V(.0045, .0105, -.0095)), .0014, .0014, { mat: 'black', r: 0 }); a.cyl(g.clone().add(V(.003, 0, 0)), g.clone().add(V(.0062, 0, 0)), .003, { mat: 'gun', seg: 8 });
  a.cyl([.228, y + .008, z + .008], [.25, .29, z + .007], .0145, { mat: 'gun', seg: 14 });
  a.part('Air filling line', 'Filled between races from the compressor bay.'); a.pipe([[.206, y - .018, z], [.206, .213, z], [.206, .213, -.02], [-.2, .213, -.02], [-.2, .335, -.02], [-.2, .335, ZR - .02]], .0055, { mat: 'steel', bend: .025 }); for (const x of [.1, -.1]) a.clamp([x, .213, -.02], [1, 0, 0], [0, -1, 0], .0055); a.cyl([-.2, .335, ZR + .036], [-.2, .335, ZR + .024], .014, { mat: 'brass', seg: 6 }); a.flange([-.2, .335, ZR], [0, 0, -1], .021, .006, { n: 5 }); a.cyl([-.2, .335, ZR - .006], [-.2, .335, ZR - .03], .0125, { mat: 'steel', seg: 18 }); a.cyl([-.2, .335, ZR - .028], [-.2, .335, ZR - .06], .0095, { mat: 'brass', seg: 6 });
  a.part('Fire bottle', 'Floods the cell with mist in a tenth of a second.');
  const f = V(.196, .226, .5); a.lathe(f, [0, 0, 1], [[0, 0], [.003, .018], [.012, .03], [.028, .036], [.2, .036], [.216, .03], [.226, .016], [.244, .013], [.244, 0]], { mat: 'steel', seg: 22 }); a.lathe(f.clone().add(V(0, 0, .09)), [0, 0, 1], [[0, .036], [.001, .0372], [.05, .0372], [.051, .036]], { mat: 'red', seg: 22 }); a.box(f.clone().add(V(0, 0, .252)), [.026, .026, .026], { mat: 'brass' }); a.cyl(f.clone().add(V(0, .013, .252)), f.clone().add(V(0, .026, .252)), .008, { mat: 'red', seg: 6 }); for (const q of [.045, .18]) { a.sleeve(f.clone().add(V(0, 0, q)), f.clone().add(V(0, 0, q + .014)), .036, .039, { mat: 'gun', seg: 26 }); a.box(f.clone().add(V(0, -.044, q + .007)), [.05, .02, .018], { mat: 'gun' }); }
  a.decal(f.clone().add(V(.0374 * .82, .0374 * .572, .115)), [0, 0, -1], [-.572, .82, 0], .017, ['FIRE'], { style: 'red' });
  a.pipe([f.clone().add(V(0, 0, .265)), f.clone().add(V(0, 0, .3)), [.196, .2, .84], [.196, .2, 1.0]], .005, { mat: 'steel', bend: .02 }); a.cyl([.196, .2, 1.0], [.196, .21, 1.018], .009, { mat: 'brass', seg: 8 });
}
function wiring(a) {
  a.part('Data plug', 'The Armacall hears every switch through this one.');
  const plug = (x, mat) => { a.lathe([x, .2, ZF], [0, 0, 1], [[0, .03], [.006, .03], [.007, .029], [.007, .02]], { mat: 'steel', seg: 22 }); for (let i = 0; i < 6; i++) hex(a, [x + Math.cos(i * TAU / 6) * .0258, .2 + Math.sin(i * TAU / 6) * .0258, ZF + .007], [0, 0, 1], .0028, { mat: 'gun' }); a.lathe([x, .2, ZF + .006], [0, 0, 1], [[0, .0205], ...[.003, .010, .017].flatMap(q => [[q, .0205], [q + .001, .0232], [q + .004, .0232], [q + .005, .0205]]), [.027, .0205], [.029, .0185], [.029, 0]], { mat: 'gun', seg: 18 }); a.cyl([x, .2, ZF + .034], [x, .2, ZF + .062], .0155, { mat, seg: 20 }); a.cyl([x, .2, ZF + .06], [x, .2, ZF + .077], .011, { mat: 'rubber', seg: 16 }); a.cyl([x, .2, ZF - .022], [x, .2, ZF - .046], .019, { mat: 'gun', seg: 20 }); };
  plug(-.12, 'white'); a.part('Power plug', '270 volts for screens, lamps and air pumps, made from the main 900 in the breaker box.'); plug(.12, 'yellow');
  a.part('Data loom', 'Screens, switches, pedals and yoke, all on glass fibre.');
  const wx = (y, z) => -(wallX(y, z, 1) - .018); a.loom([[-.12, .2, ZF - .046], [-.13, .2, 1.4], [-.2, .2, 1.33], [-.25, .23, 1.26], [wx(.34, 1.2), .34, 1.2], [wx(.52, 1.15), .52, 1.15], [wx(.66, 1.09), .66, 1.09], [-.2, .74, 1.06], [-.12, .81, 1.09], [-.07, .826, 1.085]], 3, .0052, { mats: ['white', 'white', 'grey'], tie: .24, tieMat: 'black', fx: 6 }); a.cyl([-.075, .826, 1.086], [-.055, .828, 1.075], .014, { mat: 'gun', seg: 16 });
  a.cable([[wx(.34, 1.2), .33, 1.2], [-.27, .27, 1.12], [-.262, .22, 1.0], [-.262, .21, .88], [-.27, .3, .85], [-.285, .43, .84]], .0055, { mat: 'white', fx: 6 });
  a.part('Power loom'); a.cable([[.12, .2, ZF - .046], [.135, .2, 1.4], [.21, .196, 1.34], [.24, .194, 1.2], [.245, .194, 1.0], [.247, .2, .88], [.262, .3, .845], [.28, .43, .835]], .0068, { mat: 'yellow', fx: 2 }); for (const z of [1.25, 1.08, .93]) a.clamp([.243, .194, z], [0, 0, 1], [0, -1, 0], .0068);
}

export const PORTS = {
  cellData: [[-.12, .2, 1.555], [0, 0, 1]],
  cellPower: [[.12, .2, 1.555], [0, 0, 1]],
  cellAir: [[-.2, .335, -.232], [0, 0, -1]],
};

export function buildCell(a) {
  fine(a);
  tub(a); tubFittings(a); endWalls(a); strutBodies(a); seat(a); lifeSupport(a); consoles(a); controls(a); wiring(a); pilot(a); harness(a);
}

/* ================= canopy fittings =================
   The glass's inner edges, read from the model: the sill line and the upper longeron, both on the port side. */
const RAIL = lin([[-.093, .397, .651], [.259, .369, .702], [.614, .341, .75], [1.283, .276, .846]]), LONG = lin([[-.145, .128, 1.178], [.243, .129, 1.17], [.637, .13, 1.112], [1.372, .133, .961]]);
/** a point under the glass: f from the sill (0) to the longeron (1), `in` away from the pane; also gives the pane's frame */
function pane(z, f, d = 0, s = 1) { const A = V(...RAIL(z), z), B = V(...LONG(z), z), up = B.clone().sub(A).normalize(), n = V(-up.y, up.x, 0).normalize(), p = A.lerp(B, f).addScaledVector(n, d); return s > 0 ? p : p.setX(-p.x); }
const paneUp = (z, s = 1) => { const A = V(...RAIL(z), z), B = V(...LONG(z), z).sub(A).normalize(); return s > 0 ? B : B.setX(-B.x); }, paneIn = (z, s = 1) => { const u = paneUp(z, 1); return V(-u.y * s, u.x, 0); };
const STRUT = { cell: [.318, .668, .6], frame: [.314, .741, .2] };

function strutBodies(a) {
  a.part('Canopy struts · bodies', 'Gas springs. They lift the canopy and hold it up without a stay.');
  for (const s of [-1, 1]) { const p = V(STRUT.cell[0] * s, STRUT.cell[1], STRUT.cell[2]), q = V(STRUT.frame[0] * s, STRUT.frame[1], STRUT.frame[2]), at = t => p.clone().lerp(q, t), [sx, sy] = sillAt(p.z); a.box([s * sx, sy + .02, p.z], [.03, .007, .036], { mat: 'steel' }); a.cyl([s * (p.x - .012), p.y, p.z], [s * (p.x + .012), p.y, p.z], .0055, { mat: 'gun', seg: 10 }); for (const e of [-.0095, .0095]) a.box([p.x * s + e, sy + .034, p.z], [.004, .03, .016], { mat: 'steel' }); const L = q.distanceTo(p), d = q.clone().sub(p).normalize(), k = v => p.clone().addScaledVector(d, v);
    a.follow('canopy', p, q, 'foot', () => { a.cyl(p, k(.024), .006, { mat: 'steel', seg: 10 }); a.lathe(k(.02), d, [[0, 0], [0, .008], [.006, .0105], [.236, .0105], [.242, .0085], [.246, .0085], [.246, 0]], { mat: 'dark', seg: 18 }); a.sleeve(k(.2), k(.212), .0104, .0114, { mat: 'yellow', seg: 18 }); }); }
}

export function buildCanopy(a) {
  fine(a);
  const S = [-1, 1], at = (s, f, d, zs) => zs.map(z => pane(z, f, d, s));
  // ---- one closed gasket round the whole frame
  a.part('Canopy seal', 'One rubber loop with air inside. It swells when the canopy locks.');
  const low = s => [1.262, 1.05, .82, .614, .43, .259, .1, -.07].map(z => { const [x, y] = RAIL(z); return V(s * (x + .002), y - .0245, z); }), rear = s => [[.372, .636, -.084], [.306, .772, -.106], [.254, .855, -.119], [.13, 1.146, -.12]].map(([x, y, z]) => V(s * x, y, z)), front = s => [[.262, .834, 1.27], [.143, .934, 1.348]].map(([x, y, z]) => V(s * x, y, z));
  const loop = [...front(1).reverse(), ...low(1), ...rear(1), ...rear(-1).reverse(), ...low(-1).reverse(), ...front(-1)]; a.sweep(a.route([...loop, loop[0]], .03), .0085, { mat: 'rubber', sides: 7 });
  a.part('Seal retainer', 'Aluminium strip and screws; a new seal goes on in ten minutes.');
  for (const s of S) { const L = [1.24, .95, .66, .38, .1, -.07]; for (let i = 0; i < 5; i++) { const p = pane(L[i], .035, .026, s), q = pane(L[i + 1], .035, .026, s); a.beam(p, q, .018, .003, { mat: 'steel', up: paneIn(L[i], s), r: .001 }); } for (let z = -.03; z < 1.22; z += .078) hex(a, pane(z, .035, .0275, s), paneIn(z, s), .0036, { mat: 'gun' }); }
  // ---- demist air along the lower edge
  a.part('Demist tube', 'Warm dry air washes the glass from the sill up.');
  const dm = (z, s) => pane(z, .11, .031, s); for (const s of S) { a.pipe([dm(-.03, s), dm(.259, s), dm(.614, s), dm(1.2, s), V(s * .13, .915, 1.3)], .0048, { mat: 'grey', bend: .05, sides: 7 }); for (let z = .04; z < 1.2; z += .098) { const p = dm(z, s), u = paneUp(z, s); a.lathe(p.clone().addScaledVector(u, .003), u, [[0, .004], [.009, .0024], [.009, 0]], { mat: 'gun', seg: 7 }); } for (const z of [.09, .43, .79, 1.13]) { const p = dm(z, s), n = paneIn(z, s); a.sleeve(p.clone().add(V(0, 0, -.006)), p.clone().add(V(0, 0, .006)), .0048, .0072, { mat: 'gun', seg: 8 }); a.beam(p.clone().addScaledVector(n, -.007), pane(z, .08, .027, s), .012, .003, { mat: 'gun', up: n }); } }
  a.cyl([-.132, .915, 1.3], [.132, .915, 1.3], .0048, { mat: 'grey', seg: 8 }); for (let i = 0; i < 6; i++) a.cyl([-.1 + i * .04, .918, 1.301], [-.1 + i * .04, .928, 1.297], .004, { r1: .0026, mat: 'gun', seg: 8 }); for (const s of S) { a.ball([s * .13, .915, 1.3], .0095, { mat: 'gun', seg: 10 }); a.beam([s * .09, .915, 1.303], [s * .09, .928, 1.335], .012, .004, { mat: 'gun' }); }
  a.part('Demist coupling', 'Parts by itself when the canopy lifts.'); { const p = dm(-.03, -1); a.cyl(p, p.clone().add(V(0, 0, -.03)), .0095, { mat: 'steel', seg: 14 }); a.cyl(p.clone().add(V(0, 0, -.028)), p.clone().add(V(0, 0, -.04)), .012, { mat: 'gun', seg: 6 }); a.cyl(dm(-.03, 1), dm(-.03, 1).add(V(0, 0, -.01)), .0085, { mat: 'gun', seg: 10 }); }
  // ---- latches, their rods and the handle
  a.part('Canopy latches', 'Four over-centre hooks. All four must close or the field stays off.');
  for (const s of S) for (const z of [1.04, .12]) { const n = paneIn(z, s), u = paneUp(z, s), p = pane(z, .1, .041, s), [sx, sy] = sillAt(z), pin = V(s * (sx - .05), sy + .014, z); a.box(p, [.05, .046, .022], { mat: 'gun', dir: n, up: u, r: .003 }); for (const q of [-.018, .018]) for (const e of [-.015, .015]) hex(a, p.clone().addScaledVector(n, .011).addScaledVector(u, e).add(V(0, 0, q)), n, .0032); const o = p.clone().addScaledVector(n, .013).addScaledVector(u, -.008); a.cyl(o.clone().addScaledVector(n, -.004), o.clone().addScaledVector(n, .009), .0085, { mat: 'steel', seg: 14 }); const h = pin.clone(); a.beam(o.clone().addScaledVector(n, .003), h.clone().add(V(0, .004, 0)), .011, .006, { mat: 'steel', up: n }); a.torus(h, [0, 0, 1], .0075, .003, { mat: 'steel', seg: 12, sides: 6, arc: [s > 0 ? 2.2 : -.9, s > 0 ? 5.4 : 2.3] }); }
  a.part('Latch rods', 'One pull moves all four hooks.'); for (const s of S) { const r = z => pane(z, .175, .056, s); a.pipe([r(.12), r(.259), r(.62), r(1.04)], .0036, { mat: 'steel', bend: .04, sides: 8 }); for (const z of [.12, 1.04]) { a.cyl(r(z).add(V(0, 0, -.012)), r(z).add(V(0, 0, .012)), .0062, { mat: 'gun', seg: 6 }); a.beam(r(z), pane(z, .1, .054, s), .007, .004, { mat: 'steel', up: paneIn(z, s) }); }
    const b = f => pane(.627, f, .031, s); a.cable([r(.627).addScaledVector(paneIn(.627, s), 0), b(.32), b(.62), b(.93), V(s * .07, 1.083, .627), V(s * .024, 1.081, .627)], .0026, { mat: 'black', sides: 6 }); for (const f of [.45, .8]) a.box(b(f).addScaledVector(paneIn(.627, s), -.004), [.014, .007, .012], { mat: 'gun', dir: [0, 0, 1], up: paneIn(.627, s) }); hex(a, r(.627), paneIn(.627, s), .007); }
  a.part('Release handle', 'Pull and turn. The crew has the same handle outside.');
  a.box([0, 1.083, .627], [.06, .014, .034], { mat: 'yellow', r: .003 }); for (let i = -1; i < 2; i++) a.box([i * .018, 1.083, .627], [.006, .0146, .0346], { mat: 'black', r: .001 }); a.cyl([0, 1.076, .627], [0, 1.058, .62], .004, { mat: 'steel', seg: 10 }); a.pipe([[-.026, 1.044, .615], [-.026, 1.058, .62], [.026, 1.058, .62], [.026, 1.044, .615], [-.026, 1.044, .615]], .0042, { mat: 'yellow', bend: .009, sides: 8 });
  // ---- head-up film
  a.part('Head-up film', 'Track line and speed, drawn on a film the pilot looks through.');
  const film = (x, z, d = .022) => V(x, LONG(z)[1] - d, z), hz0 = .74, hz1 = 1.1, slope = film(0, hz1).sub(film(0, hz0)).normalize(), fn = V(1, 0, 0).cross(slope).normalize(); if (fn.y > 0) fn.negate();
  a.pipe([film(-.1, hz0), film(-.1, hz1), film(.1, hz1), film(.1, hz0), film(-.1, hz0)], .0036, { mat: 'dark', bend: .018, sides: 7 });
  const fl = (pts, r = .0009, mat = 'cyan') => { for (let i = 0; i < pts.length - 1; i++) a.beam(film(...pts[i]), film(...pts[i + 1]), r * 3.4, .0012, { mat, up: fn, r: 0 }); }; fl([[-.055, hz0 + .05], [-.018, hz1 - .06]]); fl([[.055, hz0 + .05], [.018, hz1 - .06]]); for (let i = 0; i < 4; i++) { const t = i / 3, w = mix(.047, .021, t), z = mix(hz0 + .09, hz1 - .075, t); fl([[-w, z], [-w * .55, z]], .0008); fl([[w * .55, z], [w, z]], .0008); } fl(Array.from({ length: 17 }, (_, i) => [Math.cos(i / 16 * TAU) * .012, .955 + Math.sin(i / 16 * TAU) * .018]), .0008, 'white'); for (const s of S) { fl([[s * .084, hz0 + .06], [s * .084, hz1 - .05]], .0008); for (let i = 0; i < 7; i++) fl([[s * .084, hz0 + .06 + i * .04], [s * (.084 - (i % 2 ? .006 : .011)), hz0 + .06 + i * .04]], .0007); }
  for (const s of S) for (const z of [hz0 + .02, hz1 - .02]) { const p = film(s * .1, z); a.beam(p, V(s * .112, LONG(z)[1] - .009, z), .012, .004, { mat: 'steel', up: [0, 0, 1] }); a.cyl(p.clone().add(V(0, 0, -.007)), p.clone().add(V(0, 0, .007)), .0058, { mat: 'steel', seg: 10 }); }
  a.part('Head-up projector'); { const c = V(0, 1.077, .676); a.box(c, [.07, .02, .04], { mat: 'dark', dir: slope, up: fn }); a.box(c.clone().addScaledVector(slope, .0205), [.054, .01, .002], { mat: 'lens', dir: slope, up: fn, fx: 4 }); for (let i = -2; i < 3; i++) a.box(c.clone().addScaledVector(fn, .0105).add(V(i * .011, 0, 0)), [.003, .002, .03], { mat: 'gun', dir: slope, up: fn, r: 0 }); a.cable([c.clone().addScaledVector(slope, -.02).add(V(.02, 0, 0)), V(.05, 1.083, .64), pane(.65, .9, .03, 1), pane(.65, .5, .03, 1), pane(.64, .2, .03, 1)], .0026, { mat: 'white', sides: 6, fx: 6 }); }
  // ---- mirrors
  a.part('Mirrors', 'Glass, because glass never drops out.');
  for (const s of S) { const m = V(s * .152, .968, .7), b = pane(.65, .62, .022, s), look = V(-s * .22, .02, -1).normalize(); a.ball(b, .008, { mat: 'gun', seg: 10 }); a.cyl(b, m.clone().add(V(0, 0, .008)), .0042, { mat: 'gun', seg: 10 }); const [mu, mv] = frame(look); a.plate(m.clone().addScaledVector(look, -.014), mu, mv, Asm.rect(.078, .036, .014), .014, { mat: 'white', ch: .003 }); a.plate(m.clone().addScaledVector(look, .0002), mu, mv, Asm.rect(.07, .028, .011), .0012, { mat: 'steel' }); }
  // ---- struts and hinges
  a.part('Canopy struts · rods'); for (const s of S) { const p = V(STRUT.cell[0] * s, STRUT.cell[1], STRUT.cell[2]), q = V(STRUT.frame[0] * s, STRUT.frame[1], STRUT.frame[2]), L = q.distanceTo(p), d = q.clone().sub(p).normalize(), t = v => p.clone().addScaledVector(d, v); a.follow('canopy', p, q, 'head', () => { a.cyl(t(.045), t(L - .012), .0046, { mat: 'steel', seg: 12 }); a.cyl(t(L - .03), t(L - .006), .0072, { mat: 'gun', seg: 6 }); a.ball(q, .0095, { mat: 'steel', seg: 12 }); }); const w = pane(q.z, .1, .024, s), n = paneIn(q.z, s); a.box(w, [.036, .034, .006], { mat: 'gun', dir: n, up: paneUp(q.z, s) }); a.cyl(w, q, .005, { mat: 'steel', seg: 10 }); for (const e of [-.012, .012]) hex(a, w.clone().addScaledVector(n, .003).add(V(0, 0, e)), n, .0036); }
  a.part('Rear hinges', 'The only two bolts to undo when the canopy comes off.'); for (const s of S) { for (const e of [-.013, .013]) a.plate([s * .08 + e - .003, 0, 0], [0, 0, 1], [0, 1, 0], [[-.128, 1.112], [-.128, 1.15], [-.158, 1.158], [-.168, 1.146], [-.158, 1.134]], .006, { mat: 'steel' }); a.cyl([s * .08 - .02, 1.146, -.157], [s * .08 + .02, 1.146, -.157], .0045, { mat: 'gun', seg: 10 }); a.box([s * .08, 1.131, -.124], [.044, .04, .008], { mat: 'steel' }); for (const e of [-.016, .016]) hex(a, [s * .08 + e, 1.131, -.12], [0, 0, 1], .0036); }
  a.part('Cabin lamp'); a.box([0, 1.1505, .11], [.014, .006, .14], { mat: 'gun' }); a.box([0, 1.147, .11], [.008, .002, .12], { mat: 'white', fx: 4 });
}
