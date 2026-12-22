/* Intakes and plasma compressor — Syrus, Toulouse.
   Two mouths behind the cockpit, two S-ducts over the capacitor bank and round the Tru-Fly, a trouser-piece plenum,
   the starter fan and the five-coil magnetic compressor the Syrus chamber bolts on to.
   The ducts are lofts: rounded sections carried along a path, sampled once into a table of points and normals.
   Every hoop, stringer, flange and cut face is then laid on that table, so they all follow the same wall. */
import { Asm } from '../kit.js';

const TAU = Math.PI * 2, RAD = Math.PI / 180, AFT = [0, 0, -1], AX = .41;       // AX: height of the engine axis
const Z0 = -1.15, Z1 = -1.5;                                                    // compressor, front and rear faces
const WALL = .011;                                                              // duct skin

/* ---------------- small vectors (plain arrays: thousands of them) ---------------- */
const add = (p, d, k = 1) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];
const sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
const unit = p => { const l = Math.hypot(...p) || 1; return [p[0] / l, p[1] / l, p[2] / l]; };
const mir = (p, sd) => [p[0] * sd, p[1], p[2]];

/* ---------------- the duct loft ---------------- */
/** stations of the port duct: c centre · h heading in degrees from aft towards the centreline · p section corners, outboard and up from c · r corner radius */
const abs = (c, h, pts, r) => ({ c, h, r, p: pts.map(([x, y]) => [x - c[0], y - c[1]]) });
const half = (c, R) => { const p = []; for (let k = 0; k <= 16; k++) { const a = -Math.PI / 2 + Math.PI * k / 16; p.push([Math.max(.007, Math.cos(a) * R) - c[0], Math.sin(a) * R + AX - c[1]]); } return { c, h: 0, r: 0, p }; };
const KEYS = [
  abs([.55, .60, -.315], 0, [[.432, .478], [.690, .478], [.664, .582], [.532, .735], [.432, .735]], .026),   // the mouth
  abs([.528, .53, -.50], 0, [[.386, .385], [.682, .385], [.652, .515], [.520, .672], [.386, .672]], .045),
  abs([.50, .46, -.71], 0, [[.376, .338], [.656, .338], [.592, .450], [.452, .612], [.376, .612]], .05),        // under the brake well
  abs([.488, .445, -.86], 12, [[.374, .336], [.650, .336], [.588, .450], [.452, .604], [.374, .604]], .05),
  { c: [.425, .43, -.965], h: 50, r: .05, p: [[-.098, -.12], [.112, -.12], [.112, .05], [.05, .155], [-.098, .155]] },
  { c: [.325, .42, -1.022], h: 70, r: .05, p: [[-.086, -.145], [.086, -.145], [.086, .145], [-.086, .145]] },   // joint with the plenum
  { c: [.18, .413, -1.083], h: 42, r: .075, p: [[-.108, -.172], [.08, -.172], [.08, .172], [-.108, .172]] },
  half([.085, .41, -1.135], .19),                                                                            // half of the compressor face
];
const NS = 132, NT = 96, CUT = 42 * RAD;                                        // table size; t = 0 looks up and outboard

/** smooth interpolation that never overshoots its stations */
function pchip(x, y) {
  const n = x.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]));
  return q => { let i = 0; while (i < n - 2 && q > x[i + 1]) i++; const h = x[i + 1] - x[i], t = (q - x[i]) / h, t2 = t * t, t3 = t2 * t; return y[i] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t) + y[i + 1] * (3 * t2 - 2 * t3) + m[i + 1] * h * (t3 - t2); };
}
/** distance from the centre to the rounded section along NT rays */
function rays({ p, r }) {
  let q = p; if (r) { q = []; for (let i = 0; i < p.length; i++) { const b = p[i], a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length], ua = unit([a[0] - b[0], a[1] - b[1], 0]), uc = unit([c[0] - b[0], c[1] - b[1], 0]), th = Math.acos(ua[0] * uc[0] + ua[1] * uc[1]), d = r / Math.tan(th / 2), o = [b[0] + (ua[0] + uc[0]) * d / (1 + Math.cos(th)) , b[1] + (ua[1] + uc[1]) * d / (1 + Math.cos(th))], s = Math.atan2(b[1] + ua[1] * d - o[1], b[0] + ua[0] * d - o[0]); for (let k = 0; k <= 8; k++) { const e = s + (Math.PI - th) * k / 8; q.push([o[0] + Math.cos(e) * r, o[1] + Math.sin(e) * r]); } } }
  return Array.from({ length: NT }, (_, j) => { const a = CUT + j / NT * TAU, dx = Math.cos(a), dy = Math.sin(a); let best = 0; for (let i = 0; i < q.length; i++) { const A = q[i], B = q[(i + 1) % q.length], ex = B[0] - A[0], ey = B[1] - A[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-12) continue; const s = (A[0] * ey - A[1] * ex) / den, u = (A[0] * dy - A[1] * dx) / den; if (s > 0 && u >= -1e-6 && u <= 1.000001) best = Math.max(best, s); } return best; });
}
function loft() {
  const S = [0]; for (let i = 1; i < KEYS.length; i++) S.push(S[i - 1] + Math.hypot(...sub(KEYS[i].c, KEYS[i - 1].c)));
  const L = S[S.length - 1], C = [0, 1, 2].map(k => pchip(S, KEYS.map(q => q.c[k]))), H = pchip(S, KEYS.map(q => q.h * RAD)), R0 = KEYS.map(rays), R = Array.from({ length: NT }, (_, j) => pchip(S, R0.map(r => r[j])));
  const row = [], P = [], N = [];
  for (let i = 0; i <= NS; i++) { const s = L * i / NS, c = C.map(f => f(s)), h = H(s), u = [Math.cos(h), 0, -Math.sin(h)], d = [-Math.sin(h), 0, -Math.cos(h)]; row.push({ c, u, d }); const line = []; for (let j = 0; j < NT; j++) { const a = CUT + j / NT * TAU, r = R[j](s), x = Math.cos(a) * r, y = Math.sin(a) * r; line.push([c[0] + u[0] * x, c[1] + y, c[2] + u[2] * x]); } P.push(line); }
  for (let i = 0; i <= NS; i++) N.push(P[i].map((p, j) => { const ds = sub(P[Math.min(NS, i + 1)][j], P[Math.max(0, i - 1)][j]), dt = sub(P[i][(j + 1) % NT], P[i][(j + NT - 1) % NT]), n = unit(cross(dt, ds)); return dot(n, sub(p, row[i].c)) < 0 ? n.map(v => -v) : n; }));
  const frac = s => { const f = Math.max(0, Math.min(NS - 1e-6, s / L * NS)), i = Math.floor(f); return [i, f - i]; };
  /** point on the wall at length s and turn t (0..1), `o` outside the inner face; and the wall's normal there */
  const at = (s, t, o = 0) => {
    const [i, f] = frac(s), g = (t - Math.floor(t)) * NT, j = Math.floor(g) % NT, k = (j + 1) % NT, e = g - Math.floor(g), w = [(1 - f) * (1 - e), (1 - f) * e, f * (1 - e), f * e], A = [P[i][j], P[i][k], P[i + 1][j], P[i + 1][k]], B = [N[i][j], N[i][k], N[i + 1][j], N[i + 1][k]], p = [0, 0, 0], n = [0, 0, 0];
    for (let q = 0; q < 4; q++) for (let v = 0; v < 3; v++) { p[v] += A[q][v] * w[q]; n[v] += B[q][v] * w[q]; }
    const m = unit(n); return [add(p, m, o), m];
  };
  const sec = s => { const [i, f] = frac(s), a = row[i], b = row[i + 1], m = (p, q) => p.map((v, k) => v + (q[k] - v) * f); return { c: m(a.c, b.c), u: unit(m(a.u, b.u)), d: unit(m(a.d, b.d)) }; };
  /** the section at s as [outboard, up] pairs from its centre */
  const poly = s => { const { c, u } = sec(s); return Array.from({ length: NT }, (_, j) => { const p = sub(at(s, j / NT)[0], c); return [dot(p, u), p[1]]; }); };
  const cut = (s, k, v) => { const q = poly(s), o = []; for (let j = 0; j < NT; j++) { const a = q[j], b = q[(j + 1) % NT]; if ((a[k] - v) * (b[k] - v) <= 0 && a[k] !== b[k]) o.push(a[1 - k] + (b[1 - k] - a[1 - k]) * (v - a[k]) / (b[k] - a[k])); } return [Math.min(...o), Math.max(...o)]; };
  const local = (s, u, v) => { const f = sec(s); return add(add(f.c, f.u, u), [0, 1, 0], v); };
  const sOf = z => { let i = 0; while (i < NS && row[i].c[2] > z) i++; return i / NS * L; };
  return { L, S, at, sec, across: (s, v) => cut(s, 1, v), upright: (s, u) => cut(s, 0, u), local, sOf };
}

/* ---------------- laying metal on the loft ---------------- */
/** triangles given on the port side; mirrored for starboard, winding set from the normals */
function emit(a, sd, pos, nor, idx, opt) {
  const p = pos.flatMap(q => [q[0] * sd, q[1], q[2]]), n = nor.flatMap(q => [q[0] * sd, q[1], q[2]]), out = [];
  for (let k = 0; k < idx.length; k += 3) { const [i, j, l] = [idx[k], idx[k + 1], idx[k + 2]], g = cross(sub(pos[j], pos[i]), sub(pos[l], pos[i])), m = nor[i], q = nor[l]; (g[0] * (m[0] + q[0]) + g[1] * (m[1] + q[1]) + g[2] * (m[2] + q[2])) * sd > 0 ? out.push(i, j, l) : out.push(i, l, j); }
  a.raw(p, n, out, opt);
}
const quads = (rows, cols, base = 0) => { const o = []; for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const A = base + i * (cols + 1) + j, B = A + cols + 1; o.push(A, A + 1, B, B, A + 1, B + 1); } return o; };
/** a slab of wall between offsets o0 and o1, over the lengths in `rows` and the turn range t(s) = [t0, t1] */
function slab(a, sd, D, rows, t, nt, [o0, o1], { mat = 'white', inner = null, rim = mat, ends = true, sides = true } = {}) {
  const T = typeof t === 'function' ? t : () => t, grid = o => { const pos = [], nor = []; for (const s of rows) { const [t0, t1] = T(s); for (let j = 0; j <= nt; j++) { const [p, n] = D.at(s, t0 + (t1 - t0) * j / nt, o); pos.push(p); nor.push(n); } } return [pos, nor]; };
  const [po, no] = grid(o1), [pi, ni] = grid(o0), w = nt + 1, m = rows.length - 1;
  emit(a, sd, po, no, quads(m, nt), { mat });
  if (inner) emit(a, sd, pi, ni.map(n => n.map(v => -v)), quads(m, nt), { mat: inner });
  if (!rim) return;
  const wall = (ids, toward) => { const pos = [], nor = []; for (const [k, q] of ids) { const n = unit(sub(po[k], po[q])); pos.push(pi[k], po[k]); nor.push(n, n); } emit(a, sd, pos, nor, quads(ids.length - 1, 1), { mat: rim }); };
  if (sides) { const L = rows.map((_, i) => [i * w, i * w + 1]), R = rows.map((_, i) => [i * w + nt, i * w + nt - 1]); wall(L); wall(R); }
  if (ends) { const c = [...Array(w).keys()]; wall(c.map(j => [j, j + w])); wall(c.map(j => [m * w + j, (m - 1) * w + j])); }
}
/** a stringer: a rail `width` wide laid along the wall at turn t */
const rail = (a, sd, D, s0, s1, t, width, h, opt) => { const n = Math.max(2, Math.round((s1 - s0) / .03)), dt = s => width / 2 / (Math.hypot(...sub(D.at(s, t + .01)[0], D.at(s, t - .01)[0])) / .02); slab(a, sd, D, Array.from({ length: n + 1 }, (_, i) => s0 + (s1 - s0) * i / n), s => [t - dt(s), t + dt(s)], 1, [WALL - .001, WALL + h], opt); };
/** many small hexagon heads in one go: list of [foot, direction], across-corner radius r, height h */
function heads(a, sd, list, r, h, mat = 'gun') {
  const pos = [], nor = [], idx = [];
  for (const [p, w] of list) { const u = unit(cross(Math.abs(w[1]) > .9 ? [0, 0, 1] : [0, 1, 0], w)), v = cross(w, u), ring = [0, 1, 2, 3, 4, 5].map(k => { const c = Math.cos(k * TAU / 6), q = Math.sin(k * TAU / 6); return [u[0] * c + v[0] * q, u[1] * c + v[1] * q, u[2] * c + v[2] * q]; }), top = add(p, w, h);
    for (let k = 0; k < 6; k++) { const A = ring[k], B = ring[(k + 1) % 6], n = unit(add(A, B)), b = pos.length; pos.push(add(p, A, r), add(p, B, r), add(top, A, r * .92), add(top, B, r * .92)); nor.push(n, n, n, n); idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
    const b = pos.length; for (const A of ring) { pos.push(add(top, A, r * .92)); nor.push(w); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3, b, b + 3, b + 4, b, b + 4, b + 5); }
  if (pos.length) emit(a, sd, pos, nor, idx, { mat });
}
/** many thin round bars in one go: list of [from, to], n-sided */
function rods(a, sd, list, r, { mat = 'steel', n = 6, fx = 0 } = {}) {
  const pos = [], nor = [], idx = [];
  for (const [p, q] of list) { const w = unit(sub(q, p)), u = unit(cross(Math.abs(w[1]) > .9 ? [0, 0, 1] : [0, 1, 0], w)), v = cross(w, u), b = pos.length;
    for (let k = 0; k <= n; k++) { const c = Math.cos(k * TAU / n), t = Math.sin(k * TAU / n), m = [u[0] * c + v[0] * t, u[1] * c + v[1] * t, u[2] * c + v[2] * t]; pos.push(add(p, m, r), add(q, m, r)); nor.push(m, m); if (k) idx.push(b + k * 2 - 2, b + k * 2, b + k * 2 - 1, b + k * 2 - 1, b + k * 2, b + k * 2 + 1); }
    for (const [e, d] of [[0, -1], [1, 1]]) { const c = pos.length; for (let k = 0; k < n; k++) { pos.push(pos[b + k * 2 + e]); nor.push(w.map(x => x * d)); } for (let k = 1; k < n - 1; k++) idx.push(c, c + k, c + k + 1); } }
  if (pos.length) emit(a, sd, pos, nor, idx, { mat, fx });
}
/** an opening in the wall between lengths sa and sb and turns lo and hi, with rounded corners (r in turns, rs in length) */
const opening = (sa, sb, lo, hi, r, rs) => ({ sa, sb, rs, lo, hi, r, at: s => { if (s < sa || s > sb) return null; const d = Math.min(1, Math.min(s - sa, sb - s) / rs), q = r * (1 - Math.sqrt(Math.max(0, 1 - (1 - d) ** 2))); return [lo + q, hi - q]; } });
const span = (s0, s1, n) => Array.from({ length: n + 1 }, (_, i) => s0 + (s1 - s0) * i / n);
/** the wall from s0 to s1 with one opening in it; `face` runs before the blue cut faces are laid, to name them */
function wall(a, sd, D, s0, s1, op, step, nt, face) {
  const O = { inner: 'grey', rim: null }, n = (p, q) => Math.max(2, Math.round((q - p) / step));
  if (!op) return slab(a, sd, D, span(s0, s1, n(s0, s1)), [0, 1], nt, [0, WALL], O);
  const { sa, sb, rs, lo, hi, r } = op, cs = [0, .1, .28, .55, 1].map(k => k * rs), mid = [...cs.map(d => sa + d + 1e-6), ...span(sa + rs, sb - rs, n(sa + rs, sb - rs)).slice(1, -1), ...cs.map(d => sb - d - 1e-6).reverse()];
  slab(a, sd, D, span(s0, sa, n(s0, sa)), [0, 1], nt, [0, WALL], O); slab(a, sd, D, mid, s => { const g = op.at(s); return [g[1], 1 + g[0]]; }, nt - 8, [0, WALL], O); slab(a, sd, D, span(sb, s1, n(sb, s1)), [0, 1], nt, [0, WALL], O);
  face(); const e = [-.0006, WALL + .0006], strip = (q, m) => emit(a, sd, q, m, quads(q.length / 2 - 1, 1), { mat: 'blue' });
  for (const k of [0, 1]) { const q = [], m = [], f = k ? 1 : -1; for (const s of mid) { const t = op.at(s)[k], d = unit(sub(D.at(s, t)[0], D.at(s, t + f * .01)[0])); for (const o of e) { q.push(D.at(s, t, o)[0]); m.push(d); } } strip(q, m); }
  for (const [s, f] of [[sa, 1], [sb, -1]]) { const q = [], m = []; for (let j = 0; j <= 14; j++) for (const o of e) { q.push(D.at(s, lo + r + (hi - lo - 2 * r) * j / 14, o)[0]); m.push(D.sec(s).d.map(v => v * f)); } strip(q, m); }
}
/** a turned profile [[forward, outward], …] carried round the section at s: lips and flanges */
function bead(a, sd, D, s, prof, { mat = 'steel', nt = 72, t = [0, 1] } = {}) {
  const { d } = D.sec(s), n = prof.length, col = Array.from({ length: nt + 1 }, (_, j) => { const [p, m] = D.at(s, t[0] + (t[1] - t[0]) * j / nt); return [p, unit(add(m, d, -dot(m, d)))]; });
  let A = 0; for (let k = 0; k < n; k++) { const [x, y] = prof[k], [X, Y] = prof[(k + 1) % n]; A += x * Y - X * y; } const f = A > 0 ? 1 : -1;
  const sn = prof.map(([x, y], k) => { const [X, Y] = prof[(k + 1) % n], l = Math.hypot(X - x, Y - y) || 1; return [f * (Y - y) / l, -f * (X - x) / l]; });
  const mix = (p, q) => (p[0] * q[0] + p[1] * q[1] < .6 ? p : [p[0] + q[0], p[1] + q[1]]), pos = [], nor = [], idx = [];
  for (let k = 0; k < n; k++) { const e = [[prof[k], mix(sn[k], sn[(k + n - 1) % n])], [prof[(k + 1) % n], mix(sn[k], sn[(k + 1) % n])]], base = pos.length; for (const [[x, y], [q, w]] of e) for (const [p, m] of col) { pos.push(add(add(p, d, -x), m, y)); nor.push(unit(add(m.map(v => v * w), d, -q))); } idx.push(...quads(1, nt, base)); }
  emit(a, sd, pos, nor, idx, { mat });
}
/** n equally spaced points round the section at s, `o` outside the wall: [point, outward, turn] */
function around(D, s, o, n, { from = 0, to = 1 } = {}) {
  const { d } = D.sec(s), M = 160, pts = Array.from({ length: M + 1 }, (_, j) => { const t = from + (to - from) * j / M, [p, m] = D.at(s, t), q = unit(add(m, d, -dot(m, d))); return [add(p, q, o), q, t]; }), len = [0]; for (let j = 1; j <= M; j++) len.push(len[j - 1] + Math.hypot(...sub(pts[j][0], pts[j - 1][0])));
  const full = to - from > .999, out = []; let j = 0; for (let k = 0; k < n; k++) { const q = len[M] * (full ? (k + .5) / n : n === 1 ? .5 : k / (n - 1)); while (j < M && len[j] < q) j++; out.push(pts[j]); } return out;
}

/* ================================================================ */
export const PORTS = {};
/** where the bypass ducts end (port side; mirrored to starboard): the hoses in pods.js start here */
export const BYPASS = [.47, .15, -1.43], BYPASS_R = .031;

export function buildIntake(a, { env }) {
  const D = loft(), Sj = D.S[5], pan = (x, z) => Math.max(env.span(x, .2, z)[0], env.span(-x, .2, z)[0]) + .021;   // pan: inner face of the keel pan                                                // Sj: the joint between duct and plenum
  for (const sd of [1, -1]) duct(a, D, Sj, sd);
  plenum(a, D, Sj, pan);
  compressor(a);
  harness(a, D, pan);
}

/* ---------------- one duct, mouth to joint ---------------- */
const CA = -.405, CB = -.925;                                                   // the port duct is cut open between these stations
function duct(a, D, Sj, sd) {
  const side = sd > 0 ? 'Port intake' : 'Starboard intake', op = sd > 0 ? opening(D.sOf(CA), D.sOf(CB), -.112, .195, .04, .05) : null, M = p => mir(p, sd), gap = s => op?.at(s);
  a.part(`${side} · S-duct`, op ? 'White composite skin, cut open here so you can follow the air.' : 'Carries four kilograms of air a second round the gyro housing.');
  wall(a, sd, D, 0, Sj, op, op ? .032 : .045, op ? 48 : 36, () => a.part(`${side} · cut face`, 'Where the drawing cuts the duct: eleven plies of ceramic-carbon.'));

  // hoops: they keep the thin wall from drumming; riveted through
  const hoops = D.hoops = [.075, .215, .345, .475, .60].map(k => k * Sj / .72), H = op ? 44 : 30;
  a.part(`${side} · hoops`, 'Stop the thin wall from drumming when the throttle snaps shut.');
  for (const s of hoops) {
    const g = gap(s), t = g ? [g[1] + .012, 1 + g[0] - .012] : [0, 1];
    slab(a, sd, D, [s - .010, s + .010], t, H, [WALL - .001, WALL + .003], { mat: 'grey', sides: !!g });
    slab(a, sd, D, [s - .003, s + .003], t, H, [WALL, WALL + .011], { mat: 'grey', sides: !!g });
    heads(a, sd, [-.0065, .0065].flatMap(o => around(D, s + o, WALL + .003, g ? 11 : op ? 16 : 11, g ? { from: t[0] + .012, to: t[1] - .012 } : {})), .0026, .0022);
  }
  // stringers between the hoops
  a.part(`${side} · stringers`, 'Bonded rails that carry bending from hoop to hoop.');
  const runs = [0, ...hoops, Sj].map((s, i, l) => [s + (i ? .011 : .031), (l[i + 1] ?? 0) - (i === l.length - 2 ? .012 : .011)]).slice(0, -1);
  for (const t of [.05, .19, .245, .33, .44, .52, .60, .70, .775, .83, .95]) for (const [s0, s1] of runs) { if (op ? t === .83 && s0 > hoops[2] && s1 < hoops[3] : t === .44 && s0 > hoops[0] && s1 < hoops[3]) continue; const clear = [s0, (s0 + s1) / 2, s1].every(s => { const g = gap(s); return !g || (t > g[1] + .018 && t < 1 + g[0] - .018); }); if (clear) rail(a, sd, D, s0, s1, t, .0075, .0075, { mat: 'shell' }); }

  // the machined lip, bolted to frame F5
  a.part(`${side} · machined lip`, 'One ring of titanium. Its round edge keeps the air attached at any angle.');
  bead(a, sd, D, 0, [[-.03, 0], [0, 0], [.008, .002], [.0125, .006], [.014, .011], [.0125, .016], [.007, .0195], [-.003, .0205], [-.003, .029], [-.010, .029], [-.010, .0135], [-.03, .0135]], { mat: 'steel', nt: op ? 72 : 60 });
  heads(a, sd, around(D, 0, .0248, 26).map(([p]) => [add(p, AFT, .003), [0, 0, 1]]), .0036, .003);
  a.part(`${side} · frame feet`, 'Tie the lip to the ring frame behind the cockpit.');
  for (const [p, m] of around(D, 0, .022, 5, { from: .40, to: .955 })) { a.box(M(add(p, [0, 0, 1], .016)), [.024, .012, .044], { mat: 'titan', dir: [0, 0, 1], up: M(m) }); a.bolt(M(add(add(p, m, .006), [0, 0, 1], .027)), M(m), .0045, { mat: 'gun' }); }

  // the seven-bar grille
  a.part(`${side} · grille`, 'Seven bars stop birds, bolts and other pilots’ mirrors.');
  for (let k = 0; k < 7; k++) { const y = .502 + k * .0345 - .6, [u0, u1] = D.across(.004, y); a.box(M(D.local(.006, (u0 + u1) / 2, y)), [u1 - u0 + .008, .0065, .026], { mat: 'gun', r: .0022, dir: [0, -.16, -1], up: [0, 1, 0] }); }
  for (const u of [-.055, .035]) { const [v0, v1] = D.upright(.02, u); a.cyl(M(D.local(.021, u, v0 - .004)), M(D.local(.021, u, v1 + .004)), .0038, { mat: 'steel', seg: 8 }); }

  ramp(a, D, sd, side);
  ioniser(a, D, sd, side);

  // joint flange, plenum side of the duct
  a.part(`${side} · joint flange`, 'Twenty bolts and a gold seal. The duct comes off without touching the engine.');
  bead(a, sd, D, Sj, [[-.011, 0], [-.011, .034], [-.0012, .034], [-.0012, 0]], { mat: 'steel', nt: 52 });
  bead(a, sd, D, Sj, [[-.0012, .002], [-.0012, .031], [.0012, .031], [.0012, .002]], { mat: 'gold', nt: 52 });
  bead(a, sd, D, Sj, [[.0012, 0], [.0012, .034], [.011, .034], [.011, 0]], { mat: 'titan', nt: 52 });
  const d = D.sec(Sj).d, ring = around(D, Sj, .0235, 20); heads(a, sd, ring.map(([p]) => [add(p, d, -.011), d.map(v => -v)]), .0048, .0042); heads(a, sd, ring.map(([p]) => [add(p, d, .011), d]), .0048, .0042, 'steel');

  // small honest things on the outside: a service door, bleed louvres, pressure taps
  const sB = D.sOf(-.372);
  a.part(`${side} · bleed louvres`, 'Spill the slow air that crawls along the wall.');
  for (let k = 0; k < 5; k++) slab(a, sd, D, [sB + k * .0085 - .0025, sB + k * .0085 + .0025], [.885, .955], 5, [WALL, WALL + .0055], { mat: 'dark' });
  a.part(`${side} · pressure taps`, 'Tell the computer how hard the air is pushing.');
  const tt = op ? .262 : .42, zt = [-.46, -.62, -.80], on = (z, t, o) => D.at(D.sOf(z), t, WALL + o)[0];
  for (const z of zt) { const [p, m] = D.at(D.sOf(z), tt, WALL); a.cyl(M(p), M(add(p, m, .005)), .0085, { mat: 'gun', seg: 6 }); a.cyl(M(add(p, m, .005)), M(add(p, m, .015)), .0052, { mat: 'steel', seg: 10 }); }
  a.cable([...[-.455, -.54, -.62, -.71, -.805].map(z => on(z, tt, .0125))].map(M), .0026, { mat: 'white', sides: 6, fx: 6 }); a.cable(span(tt, .765, 9).map((t, i, l) => M(on(-.565, t, i ? .0145 : .0125))), .0026, { mat: 'white', sides: 6, fx: 6 });
}

/* ---------------- variable ramp: two plates, a torque shaft and a ram outside the wall ---------------- */
function ramp(a, D, sd, side) {
  const M = p => mir(p, sd), z0 = -.345, y0 = .4835, z1 = -.475, y1 = .468, z2 = -.60, xi = .402, xo = .668;
  const y2 = D.at(D.sOf(z2), .72)[0][1] + .009;
  a.part(`${side} · movable ramp`, 'Two hinged plates. At top speed they close the throat to a tenth.');
  const leaf = (A, B, t, name) => { const [zA, yA] = A, [zB, yB] = B, d = unit([0, yB - yA, zB - zA]), n = [0, d[2] < 0 ? -d[2] : d[2], d[1]], c = [(xi + xo) / 2, (yA + yB) / 2, (zA + zB) / 2], len = Math.hypot(yB - yA, zB - zA); a.box(M(add(c, n, -t / 2)), [xo - xi - .012, t, len - .008], { mat: 'steel', dir: d, up: n, r: .0015 }); for (let k = 0; k < 6; k++) a.box(M(add([xi + .03 + k * .041, c[1], c[2]], n, -t - .005)), [.005, .010, len - .026], { mat: 'titan', dir: d, up: n }); heads(a, sd, [.12, .88].flatMap(q => Array.from({ length: 9 }, (_, k) => [[xi + .018 + k * .0288, yA + (yB - yA) * q, zA + (zB - zA) * q], n])), .0028, .0018); };
  leaf([z0, y0], [z1, y1], .005); leaf([z1, y1], [z2, y2], .005);
  a.part(`${side} · ramp hinges`, 'Piano hinges, so the plates leave no gap for the air.'); for (const [z, y] of [[z0, y0 - .003], [z1, y1 - .003]]) for (let k = 0; k < 7; k++) a.cyl(M([xi + .01 + k * .0365, y, z]), M([xi + .0425 + k * .0365, y, z]), .0055, { mat: k % 2 ? 'gun' : 'steel', seg: 8 });
  // torque shaft through the outer wall, lever and ram
  const yS = y0 - .003, sx = .752, L = [sx - .012, yS - .052, z0 + .004], B = [sx - .012, .408, -.628];
  a.part(`${side} · torque shaft`, 'Turns the ramp from outside, where a mechanic can reach it.');
  a.cyl(M([.66, yS, z0]), M([sx, yS, z0]), .0075, { mat: 'steel', seg: 14 }); a.cyl(M([.694, yS, z0]), M([.712, yS, z0]), .017, { mat: 'gun', seg: 20 }); a.boltRing(M([.712, yS, z0]), M([1, 0, 0]), .0128, 6, .0025);
  a.cyl(M([sx - .021, yS, z0]), M([sx - .003, yS, z0]), .0135, { mat: 'titan', seg: 18 }); a.beam(M([sx - .012, yS, z0]), M(L), .011, .017, { mat: 'titan', up: [0, 0, 1] }); a.cyl(M(add(L, [1, 0, 0], -.011)), M(add(L, [1, 0, 0], .011)), .0095, { mat: 'titan', seg: 14 }); a.bolt(M([sx, yS, z0]), M([1, 0, 0]), .007, { mat: 'gun' });
  a.part(`${side} · ramp ram`, 'Electric screw jack: full stroke in a fifth of a second.');
  const u = unit(sub(B, L)), at = k => add(L, u, k), len = Math.hypot(...sub(B, L));
  a.box(M(at(.004)), [.022, .015, .020], { mat: 'gun', dir: M(u) }); a.cyl(M(add(L, [1, 0, 0], -.014)), M(add(L, [1, 0, 0], .014)), .0042, { mat: 'steel', seg: 8 });
  a.cyl(M(at(.012)), M(at(.105)), .0062, { mat: 'steel', seg: 14 }); a.cyl(M(at(.098)), M(at(.108)), .0135, { mat: 'gun', seg: 18 }); a.cyl(M(at(.106)), M(at(len - .055)), .0115, { mat: 'white', seg: 20 }); a.cyl(M(at(len - .058)), M(at(len - .016)), .0145, { mat: 'dark', seg: 20 }); for (const k of [.118, len - .068]) a.cyl(M(at(k)), M(at(k + .005)), .013, { mat: 'steel', seg: 20 });
  a.boltRing(M(at(.098)), M(u.map(v => -v)), .0102, 6, .0021); a.cyl(M(at(len - .018)), M(at(len + .006)), .0065, { mat: 'steel', seg: 12 }); a.cyl(M(add(B, [1, 0, 0], -.012)), M(add(B, [1, 0, 0], .012)), .0045, { mat: 'gun', seg: 8 });
  // the bracket that takes the ram's push back into a hoop
  a.part(`${side} · ram bracket`, 'Takes the push of the ram back into the duct wall.'); const wx = D.at(D.sOf(B[2]), .905, WALL)[0][0];
  for (const q of [-.0105, .0105]) a.plate(M([sx - .012 + q - .0015, B[1], B[2]]), [0, 0, -1], [0, 1, 0], [[-.012, -.010], [.012, -.010], [.012, .008], [.005, .014], [-.005, .014], [-.012, .008]], .003 * sd, { mat: 'titan' });
  a.beam(M([wx - .004, B[1] - .012, B[2]]), M([sx + .003, B[1] - .012, B[2]]), .026, .007, { mat: 'titan' }); a.box(M([wx + .003, B[1] - .012, B[2]]), [.008, .036, .044], { mat: 'titan' }); for (const y of [-.024, 0]) for (const z of [-.015, .015]) a.bolt(M([wx + .007, B[1] + y, B[2] + z]), M([1, 0, 0]), .0032, { mat: 'gun' });
}

const ZI = -.655, TB = .845;                                                    // ioniser station; turn of its bushing
/* ---------------- ioniser: a frame of ceramic combs strung with copper wire ---------------- */
function ioniser(a, D, sd, side) {
  const M = p => mir(p, sd), sI = D.sOf(ZI), row = (d, n, f) => Array.from({ length: n }, (_, k) => { const u = -.121 + (k + f) * .0245, [v0, v1] = D.upright(sI + d, u); return v1 - v0 < .06 ? null : [u, v0, v1, d]; }).filter(Boolean), W = [row(-.008, 12, 0), row(.008, 11, .5)], P = (w, v) => D.local(sI + w[3], w[0], v);
  a.part(`${side} · ioniser frame`, 'Holds the wires a finger’s width apart, on ceramic combs.');
  slab(a, sd, D, [sI - .017, sI + .017], [0, 1], 48, [-.009, .0005], { mat: 'gun', inner: 'gun' }); slab(a, sd, D, [sI - .012, sI + .012], [0, 1], 48, [-.0125, -.008], { mat: 'ceramic', inner: 'ceramic' });
  if (sd > 0) { slab(a, sd, D, [sI - .017, sI + .017], [-.1, .185], 20, [0, WALL], { mat: 'gun' }); heads(a, sd, [-.011, .011].flatMap(o => around(D, sI + o, WALL, 9, { from: -.09, to: .175 })), .0032, .0025, 'steel'); }
  a.part(`${side} · ioniser grid`, 'Eleven thousand volts strip electrons off the air. After this, magnets can grip it.');
  for (const w of W) { rods(a, sd, w.map(q => [P(q, q[1] + .009), P(q, q[2] - .009)]), .0017, { mat: 'copper', n: 5, fx: 1 }); rods(a, sd, w.flatMap(q => [[P(q, q[1] + .008), P(q, q[1] + .02)], [P(q, q[2] - .02), P(q, q[2] - .008)]]), .0042, { mat: 'ceramic', n: 8 }); }
  rods(a, sd, [-.075, .005, .075].map(v => { const [u0, u1] = D.across(sI, v); return [D.local(sI, u0 + .006, v), D.local(sI, u1 - .006, v)]; }), .003, { mat: 'ceramic', n: 8 });
  // high-voltage feed-through in the outer wall, below the cut
  a.part(`${side} · high-voltage bushing`, 'Ribbed ceramic: the longer the path, the less it leaks.');
  const [p, m] = D.at(sI, TB, WALL); a.lathe(M(p), M(m), [[-.02, 0], [-.02, .005], [0, .005], [0, .013], [.004, .013], [.005, .0075], [.008, .0115], [.010, .0115], [.012, .007], [.015, .0105], [.017, .0105], [.019, .0062], [.021, .0062], [.021, 0]], { mat: 'ceramic', seg: 18 }); a.cyl(M(add(p, m, .020)), M(add(p, m, .028)), .0062, { mat: 'brass', seg: 6 });
}

/* ---------------- the trouser-piece plenum ---------------- */
function plenum(a, D, Sj, pan) {
  const L = D.L, op = opening(Sj + .034, L - .048, .015, .235, .045, .035);
  for (const sd of [1, -1]) {
    const M = p => mir(p, sd), S = sd > 0 ? 'Port' : 'Starboard', w = sd > 0 ? op : null;   // a window in the top of the port leg
    a.part(`Joining plenum · ${S.toLowerCase()} leg`, 'Turns the air to face the compressor and lets both streams settle.');
    wall(a, sd, D, Sj, L, w, w ? .022 : .035, w ? 48 : 36, () => a.part('Joining plenum · cut face', 'The window shows the turning vanes and the fan behind them.'));
    a.part(`Joining plenum · ${S.toLowerCase()} ribs`, 'Cast webs: at top speed the air here is already at three times outside pressure.');
    for (const s of [Sj + .028, Sj + .075, Sj + .125]) { const g = w?.at(s), c = g ? [g[1] + .012, 1 + g[0] - .012] : [0, 1]; slab(a, sd, D, [s - .0035, s + .0035], c, 40, [WALL - .001, WALL + .012], { mat: 'shell', sides: !!g }); }
    for (const t of [.30, .40, .52, .62, .72, .88, .95]) rail(a, sd, D, Sj + .014, L - .02, t, .006, .010, { mat: 'shell' });
    a.part(`Joining plenum · ${S.toLowerCase()} turning vanes`, 'Bend the air round the corner without letting it tumble.');
    for (const f of [-.045, .0, .042]) { const n = 9, rows = span(Sj - .015, L - .055, n), pos = [], nor = []; for (const s of rows) { const u = f * (1 - .15 * (s - Sj) / (L - Sj)), [v0, v1] = D.upright(s, u), k = D.sec(s).u; for (const v of [v0, v1]) { pos.push(D.local(s, u, v)); nor.push(k); } } for (const o of [.002, -.002]) emit(a, sd, pos.map((p, i) => add(p, nor[i], o)), nor.map(q => q.map(v => v * Math.sign(o))), quads(n, 1), { mat: 'titan' }); const e = (i, w) => a.cyl(M(pos[i * 2]), M(pos[i * 2 + 1]), .0034, { mat: 'steel', seg: 8 }); e(0); e(n); }
  }
  // the splitter: the two streams meet here, not before
  a.part('Splitter', 'A blade between the two streams, so one blocked mouth cannot stall both.');
  const zs = -1.012; a.plate([-.004, AX, zs], [0, 0, -1], [0, 1, 0], [[0, -.10], [.02, -.142], [.12, -.182], [.12, .182], [.02, .142], [0, .10]], -.008, { mat: 'titan', holes: [{ c: [.034, .085], r: .017 }, { c: [.034, 0], r: .021 }, { c: [.034, -.085], r: .017 }] });
  a.box([0, AX, zs + .002], [.030, .204, .005], { mat: 'titan' }); heads(a, 1, [-.085, -.051, -.017, .017, .051, .085].flatMap(y => [-.0095, .0095].map(x => [[x, AX + y, zs + .0045], [0, 0, 1]])), .0034, .003);
  // feet to the keel
  a.part('Plenum feet', 'Carry the plenum and the front of the engine to the keel pan.');
  for (const sd of [1, -1]) {
    const M = p => mir(p, sd), t = [.15, .232, -1.10], x = .20, z = -1.10, y = Math.max(...[-.055, .055].flatMap(p => [-.043, .043].map(q => pan(x + p, z + q)))), f = [x, y + .024, z];
    a.box(M([.15, .236, z]), [.07, .018, .05], { mat: 'gun' }); for (const q of [-.026, .026]) a.pipe([M(add(t, [q, -.008, 0])), M(add(f, [q * .5, .012, 0]))], .0085, { mat: 'steel' });
    a.cyl(M(add(f, [-.02, .014, 0])), M(add(f, [.02, .014, 0])), .010, { mat: 'gun', seg: 14 }); a.lathe(M([x, y + .008, z]), [0, 1, 0], [[0, 0], [0, .034], [.006, .034], [.010, .026], [.016, .026], [.02, .018], [.024, 0]], { mat: 'rubber', seg: 24 });
    a.plate(M([x, y, z]), [1, 0, 0], [0, 0, -1], Asm.rect(.11, .085, .014), .008, { mat: 'titan' }); heads(a, sd, [-.042, .042].flatMap(p => [-.03, .03].map(q => [[x + p, y + .008, z + q], [0, 1, 0]])), .0062, .005, 'steel');
  }
}

/* ---------------- starter fan and five-coil compressor ---------------- */
const polar = (an, r, s) => [-Math.cos(an * RAD) * r, AX + Math.sin(an * RAD) * r, Z0 - s];   // angle as the kit's lathe sees it looking aft: 90 up, 180 port
function compressor(a) {
  const o = [0, AX, Z0], H = Z0 - Z1, C0 = 88, C1 = 186, arc = [C1 * RAD, (C0 + 360) * RAD];   // casing cut from straight up to just below port
  a.part('Compressor · front flange', 'Twenty-four bolts join plenum and compressor.');
  a.lathe([0, AX, -1.128], AFT, [[0, .192], [0, .246], [.003, .249], [.0095, .249], [.0095, .192], [0, .192]], { mat: 'titan', seg: 64 }); a.lathe([0, AX, -1.1375], AFT, [[0, .196], [0, .243], [.002, .243], [.002, .196], [0, .196]], { mat: 'gold', seg: 56 }); a.lathe([0, AX, -1.1395], AFT, [[0, .194], [0, .249], [.0125, .249], [.0155, .246], [.0155, .194], [0, .194]], { mat: 'steel', seg: 64 });
  ringHeads(a, .229, -1.128, 1, 24, .0056); ringHeads(a, .2375, -1.155, -1, 24, .0045);
  a.part('Compressor · casing', 'Titanium barrel, cut open between the coils to show the stages.');
  a.lathe(o, AFT, [[0, .198], [0, .21], [H - .012, .21], [H - .012, .198], [0, .198]], { mat: 'titan', seg: 56, arc });
  a.part('Compressor · cut face', 'A quarter of the barrel is left out so the fan can be seen.'); for (const [x, y] of [[C0 - .35, C0 + .15], [C1 - .15, C1 + .35]]) a.lathe(o, AFT, [[.0005, .1975], [.0005, .2105], [H - .013, .2105], [H - .013, .1975], [.0005, .1975]], { mat: 'blue', arc: [x * RAD, y * RAD], seg: 1 });
  a.part('Compressor · liner', 'Ceramic sleeve: the air is a plasma from here on.'); a.lathe(o, AFT, [[.002, .1935], [.002, .1978], [H - .004, .1978], [H - .004, .1935], [.002, .1935]], { mat: 'ceramic', seg: 56, arc: [(C1 + 3) * RAD, (C0 + 357) * RAD] });
  // five ring coils, wound three wide and two deep in steel channels
  const at = i => .086 + i * .0515;
  const bump = Array.from({ length: 3 }, (_, k) => Array.from({ length: 5 }, (_, j) => { const e = Math.PI * (1 - j / 4); return [.0053 + k * .0105 + Math.cos(e) * .0052, .2325 + Math.sin(e) * .0052]; })).flat();
  for (let i = 0; i < 5; i++) {
    const s = at(i), cutaway = i < 2, A = cutaway ? arc : null, oc = [0, AX, Z0 - s];
    a.part(`Compressor · coil ${i + 1}`, ['First squeeze: 1.6 to 1. The coils fire front to back.', 'Pulls the ionised air inwards, 1,200 times a second.', 'Same winding, half the turns: the air is now dense.', 'Hollow copper, cooled by a little of the air it has just squeezed.', 'Last squeeze before the chamber: nine to one in all.'][i]);
    a.lathe(oc, AFT, [[.0001, .2115], [.0001, .2325], ...bump, [.0315, .2325], [.0315, .2115], [.0001, .2115]], { mat: 'copper', seg: 56, fx: 1, arc: A });
    a.part(`Compressor · coil ${i + 1} channel`, 'Steel channel that keeps the winding from bursting outwards.');
    for (const q of [-.0045, .0325]) a.lathe([0, AX, Z0 - s - q + .0015], AFT, [[0, .2105], [0, .2415], [.003, .2415], [.003, .2105], [0, .2105]], { mat: 'gun', seg: 48, arc: A });
    const an = Array.from({ length: 12 }, (_, k) => k * 30 + 15).filter(q => !cutaway || q < C0 - 4 || q > C1 + 4);
    for (const q of an) { const p = polar(q, .2395, s + .0155); a.box(p, [.016, .0055, .043], { mat: 'dark', dir: AFT, up: sub(p, [0, AX, p[2]]) }); }
    heads(a, 1, an.flatMap(q => [-.0095, .0095].map(z => { const p = polar(q, .242, s + .0155 + z); return [p, unit(sub(p, [0, AX, p[2]]))]; })), .0032, .003, 'steel');
    // where the drawing cuts a coil you see its six hollow conductors, each with helium in the bore
    if (cutaway) { a.part(`Compressor · coil ${i + 1} section`, 'Six hollow copper bars. Cold air blown through them carries their heat away.'); for (const [q, f] of [[C0, 1], [C1, -1]]) for (let k = 0; k < 3; k++) for (const r of [.2185, .2305]) { const p = polar(q, r, s + .0053 + k * .0105), t = [Math.sin(q * RAD) * f, Math.cos(q * RAD) * f, 0]; rods(a, 1, [[p, add(p, t, .0014)]], .0047, { mat: 'copper', n: 12, fx: 1 }); rods(a, 1, [[p, add(p, t, .0020)]], .0021, { mat: 'cyan', n: 8 }); } }
  }
  // spacers carry coil thrust to the next channel
  a.part('Compressor · spacers', 'The coils push on each other with two tonnes. These hold them apart.');
  for (let i = 0; i < 4; i++) rods(a, 1, Array.from({ length: 12 }, (_, k) => k * 30).filter(q => i > 1 || q < C0 - 2 || q > C1 + 2).map(q => [polar(q, .226, at(i) + .0345), polar(q, .226, at(i + 1) - .0045)]), .0058, { n: 8 });
  // four electrodes through the gap between coils three and four
  a.part('Compressor · electrodes', 'Four tungsten pins strike the plasma, then leave it to the magnets.');
  for (const an of [72, 200, 252, 342]) { const s = at(2) + .0425, p = polar(an, .19, s), d = unit(sub(p, [0, AX, p[2]])); a.lathe(p, d, [[-.055, 0], [-.048, .0028], [0, .0028], [0, .0052], [.022, .0052], [.022, .0082], [.026, .0082], [.028, .0052], [.032, .0082], [.036, .0082], [.038, .0052], [.042, .0082], [.046, .0082], [.048, .004], [.056, .004], [.056, 0]], { mat: 'ceramic', seg: 10 }); a.cyl(add(p, d, .050), add(p, d, .060), .0062, { mat: 'brass', seg: 6 }); }
  // the core the air runs along
  a.part('Compressor · centre body', 'Hollow. It narrows the passage as the pressure climbs.');
  a.lathe(o, AFT, [[.076, 0], [.076, .07], [.09, .0735], [.16, .092], [.25, .108], [.33, .112], [.346, .108], [.346, .096], [.33, .096], [.33, 0]], { mat: 'ceramic', seg: 40 });
  for (let i = 0; i < 5; i++) { const s = at(i) + .0155, r = [.080, .0945, .1045, .1105, .1125][i]; a.lathe([0, AX, Z0 - s], AFT, [[-.009, r - .006], [-.009, r + .0025], [.009, r + .0025], [.009, r - .006]], { mat: 'copper', seg: 40, fx: 1 }); }
  a.part('Compressor · guide vanes', 'Take the spin out of the air and hold the centre body.');
  a.blades([0, AX, Z0 - .108], AFT, .07, .195, 13, { chord: .038, twist: -.15, pitch: -.42, thick: .004, mat: 'gun' }); a.blades([0, AX, Z0 - .318], AFT, .106, .195, 13, { chord: .034, twist: 0, pitch: -.12, thick: .004, mat: 'gun' });
  a.spin([0, AX, Z0 - .04], AFT, { drive: 'fan', rate: 1.2 }, () => {
    a.part('Starter fan', 'Eighteen blades for standing starts. Above 300 km/h it stops, blades edge-on to the wind.');
    a.blades([0, AX, Z0 - .044], AFT, .062, .192, 18, { chord: .054, twist: .5, pitch: .5, thick: .005, mat: 'steel' });
    a.lathe(o, AFT, [[.004, 0], [.0045, .008], [.012, .03], [.022, .05], [.03, .061], [.036, .064], [.066, .068], [.072, .064], [.072, 0]], { mat: 'dark', seg: 36 });
    a.lathe(o, AFT, [[.0112, .0305], [.0165, .0415], [.018, .0405], [.0125, .0295]], { mat: 'white', seg: 32 }); a.boltRing([0, AX, Z0 - .031], [0, 0, 1], .0565, 9, .0035, { mat: 'steel' });
  });
  // rear flange: the Syrus chamber bolts on here
  a.part('Compressor · rear flange', 'The Syrus chamber bolts on here: two dowels, twenty-four bolts.');
  a.lathe([0, AX, Z1 + .016], AFT, [[0, .2], [0, .222], [.003, .247], [.0055, .25], [.016, .25], [.016, .2], [0, .2]], { mat: 'steel', seg: 64 }); ringHeads(a, .2365, Z1 + .0132, 1, 24, .005); for (const an of [97, 277]) a.cyl(polar(an, .2365, .333), polar(an, .2365, .35), .0045, { mat: 'gold', seg: 10 });
}

/** a circle of n bolt heads round the engine axis on the plane z, facing along f */
const ringHeads = (a, R, z, f, n, r) => heads(a, 1, Array.from({ length: n }, (_, k) => [[Math.cos((k + .5) / n * TAU) * R, AX + Math.sin((k + .5) / n * TAU) * R, z], [0, 0, f]]), r, r * .85);

/* ---------------- power, data and bypass air ---------------- */
function harness(a, D, pan) {
  // contactor box under the port shoulder of the compressor: one yellow bar feeds the five coils
  const an = 214, c = polar(an, .281, .188), out = unit(sub(c, [0, AX, c[2]])), tan = [out[1], -out[0], 0];
  a.part('Coil contactor', 'Switches 2.4 megawatts from coil to coil without a spark.');
  a.box(c, [.082, .05, .17], { mat: 'dark', dir: AFT, up: out, r: .006 }); a.box(add(c, out, .027), [.070, .005, .156], { mat: 'gun', dir: AFT, up: out }); for (const x of [-.03, .03]) for (const z of [-.07, 0, .07]) a.bolt(add(add(add(c, out, .0295), tan, x), AFT, z), out, .0036, { mat: 'steel' });
  a.fins(add(c, tan, -.046), [.008, .044, .003], 15, [0, 0, .0105], { mat: 'gun' });
  for (const z of [-.07, .07]) a.box(add(add(c, out, -.036), AFT, z), [.055, .028, .012], { mat: 'titan', dir: AFT, up: out });
  a.decal(add(add(c, out, .0302), tan, 0), [0, 0, -1], cross(out, [0, 0, -1]), .03, ['2.4 MW', 'DISCHARGE FIRST'], { style: 'warn' });
  a.part('Coil bus bar', 'One yellow bar, five taps.');
  const by = polar(an - 24, .254, 0), b0 = add(by, AFT, .078), b1 = add(by, AFT, .312), bo = unit(sub(by, [0, AX, Z0])); a.beam(b0, b1, .016, .005, { mat: 'yellow', up: bo });
  for (let i = 0; i < 5; i++) { const p = add(by, AFT, .1015 + i * .0515); a.box(add(p, bo, -.006), [.012, .011, .015], { mat: 'copper', dir: AFT, up: bo }); a.bolt(add(p, bo, .0025), bo, .0048, { mat: 'steel' }); }
  const f0 = add(add(by, AFT, .188), bo, .001), f1 = add(add(c, tan, .0), out, .0); a.pipe([f0, add(f0, [.022, -.018, 0]), add(c, tan, .038)], .0062, { mat: 'yellow', bend: .012 });
  const pw = add(add(c, tan, 0), [0, 0, 1], .085); plug(a, pw, [0, 0, 1], .017, 'yellow'); PORTS.compPower = port(pw, [0, 0, 1], .034);

  // junction box under the ramp ram, hung on the duct wall just ahead of the brake well
  const jc = [.713, .362, -.545];
  a.part('Intake junction box', 'Power and orders for both ramps and both ionisers.');
  a.box(jc, [.034, .05, .088], { mat: 'gun', r: .004 }); a.box([jc[0] + .019, jc[1], jc[2]], [.004, .044, .082], { mat: 'dark' }); heads(a, 1, [-.018, .018].flatMap(y => [-.036, .036].map(z => [[jc[0] + .021, jc[1] + y, jc[2] + z], [1, 0, 0]])), .0034, .0025, 'steel');
  a.plate([.6925, .372, jc[2] - .028], [0, 0, 1], [0, 1, 0], [[0, -.03], [.056, -.03], [.056, .024], [.046, .034], [.010, .034], [0, .024]], .004, { mat: 'titan' }); heads(a, 1, [.012, .044].map(z => [[.6965, .398, jc[2] - .028 + z], [1, 0, 0]]), .004, .003);
  a.decal([jc[0] + .0212, jc[1], jc[2]], [0, 0, -1], [0, 1, 0], .02, ['11 kV'], { style: 'warn' });
  for (const [n, y, mat] of [['ductPower', .011, 'yellow'], ['ductData', -.013, 'white']]) { const p = [jc[0] + .002, jc[1] + y, jc[2] + .044]; plug(a, p, [0, 0, 1], .0095, mat); PORTS[n] = port(p, [0, 0, 1], .019); }
  a.part('Ioniser lead', 'Eleven kilovolts, screened.');
  const hv = sd => { const [p, n] = D.at(D.sOf(ZI), TB, WALL); return [mir(add(p, n, .027), sd), mir(n, sd)]; }, [h, hn] = hv(1), [hs, hsn] = hv(-1), back = [jc[0] + .004, jc[1] - .002, jc[2] - .044];
  a.pipe([back, add(back, [0, 0, -.092]), add(add(h, hn, .020), [0, -.03, 0]), add(h, hn, .020), h], .0048, { mat: 'yellow', fx: 2, bend: .02 }); a.cyl(back, add(back, [0, 0, -.012]), .008, { mat: 'gun', seg: 12 });
  a.part('Ramp drive lead', 'Tells the screw jack how far to close the throat.'); a.cable([[jc[0] + .006, jc[1] + .024, jc[2] - .02], [jc[0] + .02, jc[1] + .034, jc[2] - .024], [.738, .402, -.585]], .0034, { mat: 'white', fx: 6 });
  // cross-tie: the starboard duct is fed from the same box
  a.part('Cross-tie loom', 'Feeds the starboard duct, clipped under the plenum.');
  const under = sd => [[.690, .324, -.66], [.688, .318, -.78], [.672, .314, -.90], [.560, .286, -1.03], [.40, .238, -1.075], [.27, .218, -1.05]].map(p => mir(p, sd));
  a.loom([[jc[0] - .008, jc[1] - .014, jc[2] - .040], [jc[0] - .014, jc[1] - .024, jc[2] - .072], ...under(1), [0, .206, -1.045], ...under(-1).reverse(), [-.700, .345, -.625]], 2, .0045, { mats: ['yellow', 'white'], tie: .27, tieMat: 'dark' });
  a.part('Starboard splice box', 'Splits the loom between the starboard ramp and its ioniser.');
  const js = [-.712, .366, -.585]; a.box(js, [.028, .04, .06], { mat: 'gun', r: .004 }); a.box([js[0] - .0155, js[1], js[2]], [.003, .034, .054], { mat: 'dark' }); a.plate([-.6965, .372, js[2] - .02], [0, 0, 1], [0, 1, 0], [[0, -.02], [.04, -.02], [.04, .034], [0, .034]], .004, { mat: 'titan' });
  a.pipe([[js[0], js[1] + .008, js[2] - .03], [js[0], js[1] + .008, js[2] - .06], add(add(hs, hsn, .020), [0, -.03, 0]), add(hs, hsn, .020), hs], .0046, { mat: 'yellow', fx: 2, bend: .02 }); a.cable([[js[0] - .004, js[1] + .018, js[2] + .01], [-.735, .392, js[2] + .008], [-.738, .402, -.585]], .0034, { mat: 'white', fx: 6 });

  // bypass air: a tenth of the flow goes round the engine to cool the pod radiators
  for (const sd of [1, -1]) {
    const M = p => mir(p, sd), S = sd > 0 ? 'Port' : 'Starboard', R = BYPASS_R, sB = D.S[5] + .052, tB = .815, [p0, n0] = D.at(sB, tB, WALL), [xe, ye, ze] = BYPASS;
    a.part(`${S} bypass duct`, 'A tenth of the air skips the engine and cools the pod radiators.');
    a.lathe(M(p0), M(n0), [[-.006, 0], [-.006, .052], [.004, .052], [.007, .049], [.014, .040], [.020, .036], [.024, .036], [.024, 0]], { mat: 'white', seg: 32 }); heads(a, sd, Array.from({ length: 8 }, (_, k) => { const u = unit(cross([0, 1, 0], n0)), v = cross(n0, u), e = (k + .5) / 8 * TAU; return [add(add(add(p0, u, Math.cos(e) * .0455), v, Math.sin(e) * .0455), n0, .0055), n0]; }), .0035, .003);
    const run = [p0, add(p0, n0, .03), [.418, .245, -1.215], [.462, .165, -1.275], [xe, ye, -1.31]]; a.cable([...run, [xe, ye, ze + .004]].map(M), R, { mat: 'white', sides: 20 });
    for (const [q, d] of [[add(p0, n0, .024), n0], [[xe, ye, -1.300], [0, 0, -1]], [[xe, ye, -1.392], [0, 0, -1]]]) { a.sleeve(M(add(q, d, -.004)), M(add(q, d, .005)), R - .002, R + .0035, { mat: 'steel', seg: 20 }); a.box(M(add(q, [0, R + .006, 0])), [.012, .008, .009], { mat: 'gun' }); }
    a.sleeve(M([xe, ye, ze + .008]), M([xe, ye, ze - .003]), R * .8, R + .013, { mat: 'steel', seg: 24 }); heads(a, sd, Array.from({ length: 10 }, (_, k) => [[xe + Math.cos(k * TAU / 10) * (R + .0068), ye + Math.sin(k * TAU / 10) * (R + .0068), ze - .003], AFT]), .0036, .003); a.cyl(M([xe, ye, ze - .0005]), M([xe, ye, ze + .003]), R * .82, { mat: 'black', seg: 24 });
    PORTS[sd > 0 ? 'bypassP' : 'bypassS'] = [M([xe, ye, ze - .003]), [0, 0, -1]];
    a.part(`${S} bypass valve`, 'A butterfly plate. The computer opens it when the radiators run hot.');
    const z = -1.335; a.cyl(M([xe, ye + .026, z]), M([xe, ye + .05, z]), .012, { mat: 'gun', seg: 18 }); a.box(M([xe, ye + .064, z]), [.034, .03, .05], { mat: 'dark' }); a.box(M([xe, ye + .081, z]), [.026, .005, .042], { mat: 'gun' }); a.cyl(M([xe, ye + .064, z + .025]), M([xe, ye + .064, z + .037]), .0065, { mat: 'white', seg: 12 }); a.cyl(M([xe, ye - .040, z]), M([xe, ye - .028, z]), .009, { mat: 'gun', seg: 14 });
    a.part(`${S} bypass hanger`, 'Stands on the floor pan; the ring lets the duct grow with heat.');
    const zh = -1.372; a.sleeve(M([xe, ye, zh + .007]), M([xe, ye, zh - .007]), R, R + .007, { mat: 'titan', seg: 20 }); const xf = .447, y0 = Math.max(...[-.022, .022].flatMap(p => [-.018, .018].map(q => pan(xf + p, zh + q))));   // the foot stands inboard of the chine longeron a.beam(M([xe, ye - R - .003, zh]), M([xf, y0 + .006, zh]), .014, .01, { mat: 'titan', up: [0, 0, 1] }); a.box(M([xf, y0 + .005, zh]), [.044, .01, .036], { mat: 'gun' }); heads(a, sd, [-.015, .015].flatMap(x => [-.01, .01].map(q => [[xf + x, y0 + .01, zh + q], [0, 1, 0]])), .0042, .0035, 'steel');
  }

  // makers’ plates and stencils
  const lab = (s, t, h, lines, style, sd = 1) => { const [p, n] = D.at(s, t, WALL + .0034), N = mir(n, sd), F = [0, 0, N[0] > 0 ? -1 : 1], u = unit(add(F, N, -dot(F, N))); a.decal(mir(p, sd), u, cross(N, u), h, lines, { style }); }, H = D.hoops, bay = i => (H[i] + H[i + 1]) / 2;
  a.part('Maker’s plate', 'Syrus, Toulouse. Ducts and compressor are one contract.'); lab(bay(2), .855, .026, ['SYRUS · TOULOUSE', 'S-DUCT · 4.05 kg/s'], 'blue');
  lab(bay(0), .475, .030, ['STBD S-DUCT', 'FX350 · 58 kg'], 'plate', -1); lab(bay(1), .475, .024, ['11 kV'], 'warn', -1); lab(bay(2), .475, .024, ['NO STEP'], 'stencil', -1);
}
/** a round connector: shell, knurled ring, boot in the line's colour */
function plug(a, p, d, r, mat) { const e = k => add(p, d, k); a.cyl(p, e(r * .5), r * 1.25, { mat: 'gun', seg: 6 }); a.cyl(e(r * .5), e(r * 1.3), r, { mat: 'steel', seg: 18 }); a.cyl(e(r * 1.3), e(r * 2), r * .82, { mat, seg: 16 }); }
const port = (p, d, k) => [add(p, d, k), d];
