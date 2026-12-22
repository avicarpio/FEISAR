/* Wing pods — port by Barcelona, starboard by Stuttgart. Airbrakes by Air-Flow Research.
   Root girder and triangular truss to the frame, five ribs cut to the true section of the skin, leading-edge and aft
   spars, tip skid, finned radiators, tail lamps, and the brake drive: well tray, hinge, two screw rams a side.
   The skin is sampled once (SKIN); ribs, rails and stringers all ask it how much room there is. */
import { Asm } from '../kit.js';
import { BYPASS, BYPASS_R } from './air.js';

const TAU = Math.PI * 2, FWD = [0, 0, 1], AFT = [0, 0, -1], UP = [0, 1, 0];
const GAP = .036, OFF = .0295;                                                  // from the outer skin to our metal: upright on the flat parts, and square to the skin
const XR = .886;                                                                // the root girder; the pod jets pass just inboard of it
const X0 = .914;                                                                // ribs start here, just past the kink in the roof
const RIBS = [-.93, -1.23, -2.05, -2.56, -2.88], ZS = -3.075;                   // five ribs and the aft spar; the emitter sits between two and three

const deep = z => .088 + .012 * Math.min(1, Math.max(0, (Math.abs(z + 1.64) - .25) / .2));      // the leading-edge spar runs where the pod is this deep; further out round the coil

/* ---------------- small vectors, batched hardware ---------------- */
const add = (p, d, k = 1) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];
const sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
const unit = p => { const l = Math.hypot(...p) || 1; return [p[0] / l, p[1] / l, p[2] / l]; };
const mir = (p, sd) => [p[0] * sd, p[1], p[2]];
const span = (s0, s1, n) => Array.from({ length: n + 1 }, (_, i) => s0 + (s1 - s0) * i / n);
/** triangles given on the port side; mirrored for starboard, winding set from the normals */
function emit(a, sd, pos, nor, idx, opt) {
  const p = pos.flatMap(q => [q[0] * sd, q[1], q[2]]), n = nor.flatMap(q => [q[0] * sd, q[1], q[2]]), out = [];
  for (let k = 0; k < idx.length; k += 3) { const [i, j, l] = [idx[k], idx[k + 1], idx[k + 2]], g = cross(sub(pos[j], pos[i]), sub(pos[l], pos[i])); (dot(g, nor[i]) + dot(g, nor[l])) * sd > 0 ? out.push(i, j, l) : out.push(i, l, j); }
  a.raw(p, n, out, opt);
}
/** many hexagon heads: list of [foot, direction] */
function heads(a, sd, list, r, h = r * .8, mat = 'gun') {
  const pos = [], nor = [], idx = [];
  for (const [p, w] of list) { const u = unit(cross(Math.abs(w[1]) > .9 ? [0, 0, 1] : UP, w)), v = cross(w, u), top = add(p, w, h), ring = [0, 1, 2, 3, 4, 5].map(k => add(u.map(c => c * Math.cos(k * TAU / 6)), v, Math.sin(k * TAU / 6)));
    for (let k = 0; k < 6; k++) { const A = ring[k], B = ring[(k + 1) % 6], n = unit(add(A, B)), b = pos.length; pos.push(add(p, A, r), add(p, B, r), add(top, A, r * .92), add(top, B, r * .92)); nor.push(n, n, n, n); idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
    const b = pos.length; for (const A of ring) { pos.push(add(top, A, r * .92)); nor.push(w); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3, b, b + 3, b + 4, b, b + 4, b + 5); }
  if (pos.length) emit(a, sd, pos, nor, idx, { mat });
}
/** a rectangular bar w wide and t thick along a polyline; ups gives the thin direction at each point */
function bar(a, sd, pts, ups, w, t, { mat = 'titan', fx = 0 } = {}) {
  const n = pts.length, U = Array.isArray(ups[0]) ? ups : pts.map(() => ups), C = pts.map((p, i) => { const T = unit(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])), u = unit(add(U[i], T, -dot(U[i], T))), s = cross(T, u); return { u, s, T, c: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => add(add(p, s, x * w / 2), u, y * t / 2)) }; });
  const pos = [], nor = [], idx = [];
  for (const [i, j, f] of [[0, 1, q => q.u.map(v => -v)], [1, 2, q => q.s], [2, 3, q => q.u], [3, 0, q => q.s.map(v => -v)]]) for (let k = 0; k < n; k++) { const b = pos.length, m = f(C[k]); pos.push(C[k].c[i], C[k].c[j]); nor.push(m, m); if (k) idx.push(b - 2, b - 1, b, b, b - 1, b + 1); }
  for (const [k, f] of [[0, -1], [n - 1, 1]]) { const b = pos.length, m = C[k].T.map(v => v * f); pos.push(...C[k].c); nor.push(m, m, m, m); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  emit(a, sd, pos, nor, idx, { mat, fx });
}
/** a truss tube: necked body, threaded steel ends with lock nuts, spherical eyes on pins */
function strut(a, sd, p, q, r, pin = [0, 0, 1]) {
  const M = v => mir(v, sd), d = unit(sub(q, p)), L = Math.hypot(...sub(q, p)), e = r * 2.4;
  a.lathe(M(add(p, d, e)), M(d), [[0, 0], [0, r * .62], [r * 1.3, r], [L - 2 * e - r * 1.3, r], [L - 2 * e, r * .62], [L - 2 * e, 0]], { mat: 'white', seg: 12 });
  for (const [o, w] of [[p, d], [q, d.map(v => -v)]]) { a.cyl(M(o), M(add(o, w, e + r * .2)), r * .52, { mat: 'steel', seg: 8, ch: 0 }); a.lathe(M(add(o, pin, -r * .7)), M(pin), [[0, r * .8], [r * .3, r * 1.2], [r * 1.1, r * 1.2], [r * 1.4, r * .8]], { mat: 'steel', seg: 12 }); heads(a, sd, [[add(o, w, e - r * .7), w]], r * .95, r * .7); heads(a, sd, [[add(o, pin, r * .66), pin], [add(o, pin, -r * .66), pin.map(v => -v)]], r * .72, r * .5); }
}
/** a round connector: shell, knurled ring, boot in the line's colour */
function plug(a, p, d, r, mat) { const e = k => add(p, d, k); a.cyl(p, e(r * .5), r * 1.25, { mat: 'gun', seg: 6 }); a.cyl(e(r * .5), e(r * 1.3), r, { mat: 'steel', seg: 16 }); a.cyl(e(r * 1.3), e(r * 2), r * .82, { mat, seg: 14 }); }

/* ---------------- how much room there is inside the pod ---------------- */
function skinOf(env) {
  const slot = z => Math.floor((z + 3.4) / .12), T = [[], []], t = env.t, memo = new Map();
  for (let k = 0; k < t.length; k += 9) {
    const x = [t[k], t[k + 3], t[k + 6]], z = [t[k + 2], t[k + 5], t[k + 8]], y = [t[k + 1], t[k + 4], t[k + 7]], x0 = Math.min(...x), x1 = Math.max(...x), z0 = Math.min(...z), z1 = Math.max(...z); if (z0 > -.4 || Math.max(x1, -x0) < .45) continue;
    const d = (z[1] - z[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (z[0] - z[2]); if (Math.abs(d) < 1e-9) continue;
    // each triangle as y = A x + B z + C, with the two inside tests kept as planes too
    const pl = v => { const A = ((v[0] - v[2]) * (z[1] - z[2]) - (v[1] - v[2]) * (z[0] - z[2])) / d, B = ((v[1] - v[2]) * (x[0] - x[2]) - (v[0] - v[2]) * (x[1] - x[2])) / d; return [A, B, v[2] - A * x[2] - B * z[2]]; };
    const e = [x0, x1, z0, z1, ...pl(y), ...pl([1, 0, 0]), ...pl([0, 1, 0])], S = T[x0 + x1 > 0 ? 0 : 1]; for (let q = slot(z0); q <= slot(z1); q++) (S[q] ??= []).push(e);
  }
  /** [lowest, highest] skin over (±x, z), the tighter of the two sides */
  return (x, z) => {
    const key = Math.round(x * 1e4) * 1e5 + Math.round(-z * 1e4); if (memo.has(key)) return memo.get(key);
    let lo = -9, hi = 9; for (let i = 0; i < 2; i++) { let l = 9, h = -9; const q = i ? -x : x; for (const e of T[i][slot(z)] || []) { if (q < e[0] || q > e[1] || z < e[2] || z > e[3]) continue; const u = e[7] * q + e[8] * z + e[9], v = e[10] * q + e[11] * z + e[12]; if (u < -1e-6 || v < -1e-6 || u + v > 1.000001) continue; const y = e[4] * q + e[5] * z + e[6]; if (y < l) l = y; if (y > h) h = y; } if (l > h) { lo = 9; hi = -9; break; } lo = Math.max(lo, l); hi = Math.min(hi, h); }
    const r = lo > hi ? null : [lo, hi]; memo.set(key, r); return r;
  };
}

export const PORTS = {};

/* ================================================================ */
export function buildPods(a, { env }) {
  const skin = skinOf(env), room = (x, z) => { const s = skin(x, z); return s ? s[1] - s[0] : 0; };
  /** how far outboard the pod is still `h` deep at station z */
  const edge = (z, h) => { let a0 = .9, a1 = 1.75; for (let i = 0; i < 14; i++) { const m = (a0 + a1) / 2; room(m, z) > h ? a0 = m : a1 = m; } return a0; };
  // the gap is held square to the skin, so steep walls push our metal further away
  const lean = (x, z, k) => { const c = skin(x, z)[k], d = (u, w) => { const p = skin(x + u, z + w), q = skin(x - u, z - w); return Math.max(p ? Math.abs(p[k] - c) : 0, q ? Math.abs(q[k] - c) : 0) / Math.hypot(u, w); }; return Math.max(GAP, OFF * Math.hypot(1, Math.min(2.2, d(.012, 0)), Math.min(1.2, d(0, .012)))); };
  const top = (x, z) => skin(x, z)[1] - lean(x, z, 1), bot = (x, z) => skin(x, z)[0] + lean(x, z, 0), G = { skin, room, edge, top, bot };
  for (const sd of [1, -1]) { const S = sd > 0 ? 'Port' : 'Starboard'; girder(a, G, sd, S); truss(a, G, sd, S); ribs(a, G, sd, S); spars(a, G, sd, S); brake(a, G, sd, S); radiator(a, G, sd, S); tail(a, G, sd, S); conduits(a, G, sd, S); }
}

/* ---------------- root girder ---------------- */
const RAIL = .020;
const yU = (G, z) => G.top(XR, z) - RAIL / 2, yL = (G, z) => G.bot(XR, z) + RAIL / 2;
function girder(a, G, sd, S) {
  const M = p => mir(p, sd), line = (f, z0, z1) => span(z0, z1, Math.max(2, Math.round((z0 - z1) / .12))).map(z => [XR, f(G, z), z]);
  a.part(`${S} pod · root girder`, 'Two box rails with a web between. The whole pod hangs on it.');
  bar(a, sd, line(yU, RIBS[0] + .014, ZS - .01), UP, RAIL, RAIL); bar(a, sd, line(yL, RIBS[0] + .014, -1.36), UP, RAIL, RAIL); bar(a, sd, line(yL, -2.075, ZS - .01), UP, RAIL, RAIL);
  // zigzag web, front and rear of the emitter bay
  const web = z => z.slice(1).forEach((q, i) => { const p = z[i], f = i % 2 ? [yU, yL] : [yL, yU]; bar(a, sd, [[XR, f[0](G, p), p], [XR, f[1](G, q), q]], [1, 0, 0], .012, .007, { mat: 'grey' }); });
  web([-.935, -1.03, -1.13, -1.23, -1.33]); web([-2.09, -2.20, -2.32, -2.44, -2.56, -2.66, -2.77, -2.88, -2.98, -3.07]);
  // posts and gussets at every rib
  for (const z of [...RIBS, ZS]) { const u = yU(G, z), l = yL(G, z); if (z !== RIBS[2]) bar(a, sd, [[XR, l, z], [XR, u, z]], [1, 0, 0], .016, .012); }
  a.part(`${S} pod · gussets`, 'Riveted plates where web, rib and rail meet.');
  for (const [z, f, k] of [[-1.03, yU, -1], [-1.23, yU, -1], [-1.13, yL, 1], [-1.33, yL, 1], [-2.20, yU, -1], [-2.44, yU, -1], [-2.66, yU, -1], [-2.88, yU, -1], [-2.09, yL, 1], [-2.32, yL, 1], [-2.56, yL, 1], [-2.77, yL, 1], [-2.98, yL, 1]]) { const y = f(G, z), t = .0035, o = [XR + .0105, y, z]; a.plate(M(sd > 0 ? o : add(o, [t, 0, 0])), [0, 0, -1], UP, [[-.030, k * -.001], [.030, k * -.001], [.030, k * .010], [.013, k * .038], [-.013, k * .038], [-.030, k * .010]], t, { mat: 'titan' }); heads(a, sd, [[-.022, .005], [0, .005], [.022, .005], [-.008, .026], [.008, .026]].map(([q, h]) => [[XR + .014, y + k * h, z - q], [1, 0, 0]]), .0036, .0025); }
  // pads for the pod jet: its two mounts bolt to ribs three and five
  a.part(`${S} pod · jet mount pads`, 'The pod jet bolts here: twelve kilonewtons, straight into the girder.');
  for (const z of [-2.14, -2.83]) { const y = (yU(G, z) + yL(G, z)) / 2, h = yU(G, z) - yL(G, z) + RAIL; a.box(M([XR - .012, y, z]), [.006, h, .046], { mat: 'gun' }); heads(a, sd, [-1, 1].flatMap(p => [-.014, .014].map(q => [[XR - .015, y + p * (h / 2 - .012), z + q], [-1, 0, 0]])), .0055, .004, 'steel'); }
}

/* ---------------- triangular truss to the frame ---------------- */
const ROOT = [-1.045, -1.39, -1.905];                                            // root fittings on the chine longeron, behind the bank
function truss(a, G, sd, S) {
  const M = p => mir(p, sd), x = .635, P = ROOT.map(z => [x, Math.max(...[-.05, .05].flatMap(u => [-.05, 0, .05].map(w => G.skin(x + u, z + w)[0]))) + .075, z]);
  a.part(`${S} pod · root fittings`, 'Three forged feet, two bolts each. Undo six bolts and the pod comes off.');
  P.forEach((p, i) => {
    const y0 = p[1] - .054, z = p[2]; a.plate(M([x, y0, z]), [1, 0, 0], AFT, Asm.rect(.10, .10, .018), .010, { mat: 'titan' });
    for (const q of [-.017, .017]) a.plate(M([x, y0 + .009, z + q - .004]), [1, 0, 0], UP, [[-.036, 0], [.036, 0], [.020, .036], [.012, .058], [-.012, .058], [-.020, .036]].map(([u, v]) => [u * sd, v]), .008, { mat: 'gun' });
    for (const u of [-.034, .034]) { a.cyl(M([x + u, y0 + .010, z + (u > 0 ? .036 : -.036)]), M([x + u, y0 + .014, z + (u > 0 ? .036 : -.036)]), .013, { mat: 'steel', seg: 18 }); heads(a, sd, [[[x + u, y0 + .014, z + (u > 0 ? .036 : -.036)], UP]], .0098, .009, 'steel'); }
  });
  a.part(`${S} pod · truss tubes`, 'Triangles do not bend: every tube is only pushed or pulled.');
  const U = z => [XR - .013, yU(G, z), z], L = z => [XR - .013, yL(G, z), z], up = (p, k = 0) => add(p, [.012, 0, k]);
  strut(a, sd, up(P[0], .008), U(-1.03), .0105); strut(a, sd, up(P[0], -.008), L(-1.045), .0095); strut(a, sd, up(P[0], -.024), L(-1.150), .0095);
  strut(a, sd, up(P[1], .008), U(-1.23), .0105); strut(a, sd, up(P[1], -.008), U(-1.47), .0095);
  strut(a, sd, up(P[2], .008), U(-1.80), .0105); strut(a, sd, up(P[2], -.008), L(-2.085), .0095);
  for (const z of [-1.03, -1.23, -1.47, -1.80]) lug(a, sd, U(z)); for (const z of [-1.045, -1.150, -2.085]) lug(a, sd, L(z));
}
const lug = (a, sd, p) => { for (const q of [-.0095, .0095]) a.box(mir([p[0] + .001, p[1], p[2] + q], sd), [.026, .020, .005], { mat: 'gun', r: .002 }); };

/* ---------------- ribs ---------------- */
function ribs(a, G, sd, S) {
  const M = p => mir(p, sd), x0 = X0;
  RIBS.forEach((z, k) => {
    a.part(`${S} pod · rib ${k + 1}`, ['Front rib. Takes the first hit when a craft leans on another.', 'Carries the front edge of the lift coil.', 'Carries the rear edge of the coil and the front of the jet.', 'Closes the radiator bay.', 'Holds the rear of the jet and the tail.'][k]);
    const x1 = G.edge(z, deep(z)) - .013, n = 12, xs = span(x0, x1, n), up = xs.map(x => [x, G.top(x, z)]), dn = xs.map(x => [x, G.bot(x, z)]), h = x => G.top(x, z) - G.bot(x, z), t = .009;
    // lightening holes, as large as the depth allows; rib three keeps a solid root for the pipes
    const holes = []; let x = x0 + (k === 2 ? .125 : .030); for (let i = 0; i < 7; i++) { let r = .06; for (let q = 0; q < 6; q++) r = Math.min(r, h(x + 2 * r) / 2 - .015, h(x) / 2 - .015); if (r < .011 || x + 2 * r > x1 - .02) break; const cx = x + r; holes.push({ c: [cx * sd, (G.top(cx, z) + G.bot(cx, z)) / 2], r }); x += 2 * r + .022; }
    a.plate([0, 0, z - t / 2], [1, 0, 0], UP, [...dn, ...up.slice().reverse()].map(([u, v]) => [u * sd, v]), t, { mat: 'white', holes });
    for (const q of holes) a.lathe([q.c[0], q.c[1], z - .0105], FWD, [[0, q.r - .001], [0, q.r + .0045], [.021, q.r + .0045], [.021, q.r - .001], [0, q.r - .001]], { mat: 'grey', seg: 28 });
    // caps: the flanges the skin panels bolt to
    a.part(`${S} pod · rib ${k + 1} caps`, 'Flanges for the skin panels, with captive nuts.');
    bar(a, sd, up.map(([u, v]) => [u, v - .002, z]), UP, .030, .004, { mat: 'titan' }); bar(a, sd, dn.map(([u, v]) => [u, v + .002, z]), UP, .030, .004, { mat: 'titan' });
    const nuts = [], cap = (L, f) => { for (let i = 0; i < L.length - 1; i++) { const p = [(L[i][0] + L[i + 1][0]) / 2, (L[i][1] + L[i + 1][1]) / 2], e = unit([L[i + 1][0] - L[i][0], L[i + 1][1] - L[i][1], 0]), w = [-e[1] * f, e[0] * f, 0]; for (const q of [-.0105, .0105]) nuts.push([[p[0], p[1] - f * .0, z + q], w]); } }; cap(up, 1); cap(dn, -1); heads(a, sd, nuts, .0030, .0016, 'gun');
    // root angle: rib to girder
    { const yb = Math.max(G.bot(x0 + .01, z), G.bot(XR, z)), yt = Math.min(G.top(x0 + .01, z), G.top(XR, z)); for (const f of [-1, 1]) { a.box(M([XR + .021, (yb + yt) / 2, z + f * .0065]), [.024, yt - yb - .012, .004], { mat: 'gun', r: .001 }); heads(a, sd, span(yb + .016, yt - .016, k === 2 ? 2 : 3).map(y => [[XR + .0225, y, z + f * .0085], [0, 0, f]]), .0042, .003, 'steel'); } }
    // web stiffeners between holes
    for (let i = 0; i < holes.length - 1; i++) { const u = Math.abs(holes[i].c[0]) + holes[i].r + .011; if (h(u) > .05) for (const f of [-1, 1]) a.box(M([u, (G.top(u, z) + G.bot(u, z)) / 2, z + f * .008]), [.005, h(u) - .010, .008], { mat: 'grey', r: .001 }); }
    a.decal(M([x0 + (k === 2 ? .075 : .012), G.top(x0 + .05, z) - .016, z + t / 2 + .0005]), [1, 0, 0], UP, .011, [`R${k + 1} ${sd > 0 ? 'P' : 'S'}`], { style: 'stencil' });
  });
}

/* ---------------- leading-edge spar, aft spar, stringers, tip skid ---------------- */
function spars(a, G, sd, S) {
  const M = p => mir(p, sd), zs = [-.70, -.76, -.83, -.93, -1.05, -1.14, -1.23, -1.35, -1.5, -1.65, -1.8, -1.95, -2.05, -2.2, -2.35, -2.5, -2.56, -2.7, -2.8, -2.88, -2.915];
  const at = z => { const x = G.edge(z, deep(z)), s = G.skin(x, z), q = G.skin(x - .05, z), m = ((s[0] + s[1]) - (q[0] + q[1])) / .1, u = unit([-m, 1, 0]); return { p: [x, (s[0] + s[1]) / 2, z], u, e: [u[1], -u[0], 0] }; }, L = zs.map(at);
  a.part(`${S} pod · leading-edge spar`, 'Forged titanium. It takes the knock when the pod clips a wall.');
  bar(a, sd, L.map(q => q.p), L.map(q => q.u), .028, .009, { mat: 'titan' }); bar(a, sd, L.map(q => add(add(q.p, q.e, -.0155), q.u, .0)), L.map(q => q.u), .005, .015, { mat: 'steel' });
  const bolts = []; for (let i = 0; i < L.length - 1; i++) { const n = Math.max(1, Math.round((zs[i] - zs[i + 1]) / .045)); for (let k = 0; k < n; k++) { const f = (k + .5) / n, p = add(L[i].p, sub(L[i + 1].p, L[i].p), f); bolts.push([add(add(p, L[i].u, .0045), L[i].e, .005), L[i].u]); } } heads(a, sd, bolts, .0045, .003, 'gun');
  a.part(`${S} pod · nose link`, 'Holds the front end of the leading edge to the girder.');
  const tip = add(L[0].p, FWD, -.020), gu = [XR + .004, yU(G, RIBS[0]), RIBS[0] + .020], gl = [XR + .004, yL(G, RIBS[0]), RIBS[0] + .020]; strut(a, sd, gu, add(tip, L[0].u, .010), .0078, [1, 0, 0]); strut(a, sd, gl, add(tip, FWD, -.045), .0070, [1, 0, 0]); a.box(M(add(tip, FWD, -.022)), [.034, .013, .075], { mat: 'gun', dir: FWD, up: M(L[0].u) });
  // shoes that join each rib to the spar
  a.part(`${S} pod · spar shoes`, 'Four bolts tie each rib to the leading edge.');
  for (const z of RIBS) { const q = at(z), o = add(q.p, q.e, -.030); a.box(M(add(o, q.u, .0060)), [.046, .003, .036], { mat: 'gun', dir: FWD, up: M(q.u) }); heads(a, sd, [-.014, .010].flatMap(e => [-.011, .011].map(f => [add(add(add(o, q.u, .0075), q.e, e), FWD, f), q.u])), .0042, .0026, 'steel'); }
  // aft spar: a deep web across the tail
  a.part(`${S} pod · aft spar`, 'Closes the pod and carries the tail lamps.');
  const x0 = X0, x1 = G.edge(ZS, GAP * 2 + .012), xs = span(x0, x1, 8), up = xs.map(x => [x, G.top(x, ZS)]), dn = xs.map(x => [x, G.bot(x, ZS)]), holes = [.960, 1.035].map(x => ({ c: [x * sd, (G.top(x, ZS) + G.bot(x, ZS)) / 2], r: Math.min(.03, (G.top(x + .02, ZS) - G.bot(x + .02, ZS)) / 2 - .012) })).filter(h => h.r > .008);
  a.plate([0, 0, ZS - .005], [1, 0, 0], UP, [...dn, ...up.slice().reverse()].map(([u, v]) => [u * sd, v]), .010, { mat: 'shell', holes }); for (const h of holes) a.lathe([h.c[0], h.c[1], ZS - .010], FWD, [[0, h.r - .001], [0, h.r + .004], [.020, h.r + .004], [.020, h.r - .001], [0, h.r - .001]], { mat: 'grey', seg: 24 });
  bar(a, sd, up.map(([u, v]) => [u, v - .002, ZS]), UP, .018, .004); bar(a, sd, dn.map(([u, v]) => [u, v + .002, ZS]), UP, .018, .004);
  // stringers under the skin, front bay and tail bay
  a.part(`${S} pod · stringers`, 'Keep the thin skin from rippling between ribs.');
  for (const [z0, z1, list] of [[RIBS[0], RIBS[1], [.99, 1.07, 1.15]], [RIBS[3], ZS, [1.0, 1.12, 1.24]]]) for (const x of list) for (const [f, s] of [[G.top, -1], [G.bot, 1]]) { const p = [z0 - .016, z1 + .016].map(z => [x, f(x, z) + s * .008, z]); if ([z0, z1].every(z => G.room(x, z) > .1)) bar(a, sd, p, UP, .007, .012, { mat: 'grey' }); }
  // tip skid: a carbide shoe on a leaf spring, folded inside the skin
  a.part(`${S} pod · tip skid`, 'Carbide shoe on a leaf spring. Drops 40 mm if the field ever fails.');
  const sk = z => { const x = 1.385, s = G.skin(x, z); return [x, (s[0] + s[1]) / 2 - .008, z]; }, zk = span(-2.085, -2.255, 6), tilt = unit([.44, 1, 0]);
  bar(a, sd, zk.map(sk), tilt, .030, .007, { mat: 'dark' }); bar(a, sd, zk.map((z, i) => add(sk(z), tilt, .007 + .0045 * Math.sin(Math.PI * i / 6))), tilt, .016, .0025, { mat: 'steel' }); heads(a, sd, [-2.10, -2.24].map(z => [add(sk(z), tilt, .008), tilt]), .005, .003, 'gun');
  bar(a, sd, [add(sk(-2.10), tilt, .0065), [1.30, G.bot(1.30, -2.10) + .008, -2.10], [1.22, G.bot(1.22, -2.075) + .008, -2.068]], tilt, .012, .005, { mat: 'titan' });
}

/* ---------------- airbrake drive ---------------- */
// the closed brake plate: p runs down the slope from its middle, q goes in from its outer face
const PO = [.665, .645, 0], PE = unit([.27, -.33, 0]), PN = [-PE[1], PE[0], 0];
const B = (p, q, z) => { const v = add(add(PO, PE, p), PN, -q); return [v[0], v[1], z]; };
function brake(a, G, sd, S) {
  const M = p => mir(p, sd), port = sd > 0, IN = PN.map(v => -v), Q = .106, u = M(PE), z0 = -.845, z1 = -1.575, p0 = -.172, p1 = .188;
  // the whole well is bolted to the skin: on port it leaves with the flank
  const well = () => {
  // the tray: floor, rim, cross ribs. On port the floor is cut out so the duct below stays in sight
  a.part(`${S} brake · well tray`, port ? 'Floor of the brake well, cut away here to show the duct below.' : 'Floor of the brake well. Everything the brake pushes on ends here.');
  const cz = [-1.005, -1.17, -1.335], bays = [z0, ...cz, z1], rect = (za, zb, m, r) => { const w = p1 - p0 - 2 * m, h = za - zb - 2 * m; return Asm.rect(w, h, r).map(([x, y]) => [x + (p0 + p1) / 2, y - (za + zb) / 2]); };
  const win = port ? [1, 2, 3].map(i => rect(bays[i], bays[i + 1], .016, .022)) : []; if (port) win.unshift(Asm.rect(.096, .110, .018).map(([x, y]) => [x + .008, y + .925]));
  // plate axes: along the slope and aft, so its thickness lies along ±PN; the outline is given as (p, −z)
  const o = M(B(0, Q + .003, 0)), slab = (out, hs, t, q, mat) => { const at = M(B(0, q, 0)), n = cross(u, AFT); a.plate(dot(n, M(PN)) > 0 ? at : add(at, M(PN), t), u, AFT, out, t, { mat, holes: hs }); };
  slab([[p0, -z0], [p1, -z0], [p1, -z1], [p0, -z1]], win, .005, Q, 'grey');
  for (const w of win) { const pos = [], nor = [], idx = [], c = [(p0 + p1) / 2, w.reduce((s, v) => s + v[1], 0) / w.length]; w.forEach(([p, z], i) => { const [p2, y2] = w[(i + 1) % w.length], b = pos.length, m = unit([y2 - z, -(p2 - p), 0]), f = (c[0] - p) * m[0] + (c[1] - z) * m[1] > 0 ? 1 : -1, n = add(PE.map(v => v * m[0] * f), AFT, m[1] * f); pos.push(B(p, Q + .0004, -z), B(p, Q - .0054, -z), B(p2, Q + .0004, -y2), B(p2, Q - .0054, -y2)); nor.push(n, n, n, n); idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }); emit(a, sd, pos, nor, idx, { mat: 'blue' }); }
  // sloping ends and side walls
  a.part(`${S} brake · well frame`, 'Machined rim that takes the hinge and ram loads round the hole.');
  const wall = (A, B2, C, D) => { const n = unit(cross(sub(B2, A), sub(C, A))), k = .0045; for (const f of [0, 1]) { const q = [A, B2, C, D].map(v => add(v, n, f ? k : 0)), m = n.map(v => (f ? v : -v)); emit(a, sd, q, [m, m, m, m], [0, 1, 2, 0, 2, 3], { mat: 'slate' }); } const e = [A, B2, C, D]; e.forEach((v, i) => { const w = e[(i + 1) % 4], m = unit(cross(sub(w, v), n)); emit(a, sd, [v, w, add(w, n, k), add(v, n, k)], [m, m, m, m], [0, 1, 2, 0, 2, 3], { mat: 'slate' }); }); };
  wall(B(p0, Q, z0), B(p1, Q, z0), B(p1 - .002, .036, z0 + .085), B(p0 - .020, .036, z0 + .085)); wall(B(p0, Q, z1), B(p1, Q, z1), B(p1 - .002, .036, z1 - .075), B(p0 - .020, .036, z1 - .075));
  wall(B(p0, Q, z0), B(p0, Q, z1), B(p0 - .020, .036, z1 - .075), B(p0 - .020, .036, z0 + .085)); wall(B(p1, Q, z0), B(p1, Q, z1), B(p1 - .002, .036, z1 - .075), B(p1 - .002, .036, z0 + .085));
  const rim = [[p0 - .020, z0 + .085], [p1 - .002, z0 + .085], [p1 - .002, z1 - .075], [p0 - .020, z1 - .075]]; rim.forEach(([p, z], i) => { const [p2, y2] = rim[(i + 1) % 4], n = Math.round(Math.hypot(p2 - p, y2 - z) / .06); bar(a, sd, [B(p, .034, z), B(p2, .034, y2)], IN, .014, .006, { mat: 'titan' }); heads(a, sd, Array.from({ length: n }, (_, k) => [B(p + (p2 - p) * (k + .5) / n, .031, z + (y2 - z) * (k + .5) / n), PN]), .0036, .0022, 'gun'); });
  for (const z of cz) { bar(a, sd, [B(p0, Q - .010, z), B(p1, Q - .010, z)], IN, .012, .018, { mat: 'titan' }); heads(a, sd, span(p0 + .03, p1 - .03, 5).map(p => [B(p, Q - .019, z), PN]), .0034, .0022); }
  for (const p of [p0 + .004, p1 - .004]) bar(a, sd, [B(p, Q - .006, z0), B(p, Q - .006, z1)], IN, .010, .010, { mat: 'titan' });
  a.part(`${S} brake · tray stiffeners`, 'Hat sections on the back of the tray, and two drains for rain.');
  for (const z of cz) { bar(a, sd, [B(p0 + .012, Q + .0090, z), B(p1 - .012, Q + .0090, z)], PN, .016, .008, { mat: 'titan' }); bar(a, sd, [B(p0 + .012, Q + .0060, z), B(p1 - .012, Q + .0060, z)], PN, .034, .002, { mat: 'titan' }); heads(a, sd, span(p0 + .04, p1 - .04, 5).flatMap(p => [-.0125, .0125].map(k => [B(p, Q + .007, z + k), IN])), .0032, .002, 'steel'); }
  for (const p of port ? [p0 + .008, p1 - .008] : [p0 + .008, -.05, .07, p1 - .008]) bar(a, sd, [B(p, Q + .0080, z0 - .050), B(p, Q + .0080, z1 + .040)], PN, .010, .006, { mat: 'titan' });
  for (const z of [z0 - .030, z1 + .030]) { const p = p1 - .026, o = B(p, Q + .005, z); a.cyl(M(o), M(add(o, IN, .005)), .0095, { mat: 'gun', seg: 6 }); a.cyl(M(add(o, IN, .005)), M(add(o, IN, .013)), .0060, { mat: 'steel', seg: 14 }); }
  if (!port) a.decal(M(B(.0, Q - .0056, -1.455)), [0, 0, 1], M(PE).map(v => -v), .05, ['AIR-FLOW RESEARCH', 'KEEP CLEAR · 55°'], { style: 'warn' });
  // three hinge knuckles at the front edge
  a.part(`${S} brake · hinge`, 'Three knuckles, one pin. The plate opens against the wind like a door.');
  for (const p of [-.135, .000, .135]) {
    const qh = .034, zh = -.772; for (let k = 0; k < 5; k++) a.cyl(M(B(p - .032 + k * .0130, qh, zh)), M(B(p - .032 + k * .0130 + .0122, qh, zh)), .0105, { mat: k % 2 ? 'steel' : 'gun', seg: 12 });
    a.cyl(M(B(p - .038, qh, zh)), M(B(p + .038, qh, zh)), .0048, { mat: 'steel', seg: 10 }); heads(a, sd, [[B(p + .033, qh, zh), PE], [B(p - .033, qh, zh), PE.map(v => -v)]], .0075, .005, 'gun');
    a.box(M(B(p, .027, zh - .043)), [.060, .005, .066], { mat: 'steel', dir: AFT, up: M(PN) }); heads(a, sd, [-.02, 0, .02].flatMap(d => [-.034, -.058].map(e => [B(p + d, .0245, zh + e), PN])), .0044, .0025, 'gun');
    bar(a, sd, [B(p, qh + .006, zh), B(p, qh + .013, zh - .004)], AFT, .052, .009, { mat: 'gun' });
  }
  // two screw rams a side, from the front of the tray to pads on the plate
  for (const [i, p] of [[1, -.098], [2, .114]]) {
    const b = B(p, .080, -.885), e = B(p, .040, -1.285), d = unit(sub(e, b)), L = Math.hypot(...sub(e, b)), k = s => add(b, d, s);
    a.part(`${S} brake · ram ${i}`, 'Roller-screw ram: throws the brake open in a tenth of a second.');
    for (const f of [-.0165, .0165]) a.box(M(add(add(b, PE, f), PN, -.004)), [.006, .030, .032], { mat: 'titan', dir: FWD, up: M(PN) }); a.box(M(B(p, Q - .008, -.879)), [.060, .006, .046], { mat: 'titan', dir: FWD, up: M(PN) }); heads(a, sd, [-.024, .024].flatMap(f => [-.016, .016].map(g => [B(p + f, Q - .011, -.879 + g), PN])), .0046, .0035, 'gun');
    const on = port ? 'brakeR' : 'brakeL', foot = M(b), head = M(e);
    a.follow(on, foot, head, 'foot', () => {
    a.cyl(M(add(b, PE, -.022)), M(add(b, PE, .022)), .0062, { mat: 'steel', seg: 10 }); a.cyl(M(add(b, PE, -.0125)), M(add(b, PE, .0125)), .0125, { mat: 'steel', seg: 16 });
    a.lathe(M(b), M(d), [[.004, 0], [.004, .008], [.016, .0085], [.018, .0165], [.022, .0175], [.070, .0175], [.074, .0165], [.074, 0]], { mat: 'dark', seg: 22 }); a.lathe(M(k(.028)), M(d), Array.from({ length: 19 }, (_, f) => [f * .0022, f % 3 === 0 ? .0172 : .0190]), { mat: 'gun', seg: 18 });
    a.lathe(M(b), M(d), [[.074, 0], [.074, .0150], [.078, .0155], [.214, .0155], [.218, .0145], [.218, 0]], { mat: 'white', seg: 20 }); for (const s of [.082, .204]) a.cyl(M(k(s)), M(k(s + .006)), .0168, { mat: 'steel', seg: 18, ch: 0 }); for (let f = 0; f < 4; f++) { const w = f * TAU / 4 + .78, v = add(PE.map(c => c * Math.cos(w)), cross(d, PE), Math.sin(w)); a.cyl(M(add(k(.076), v, .0172)), M(add(k(.216), v, .0172)), .0018, { mat: 'steel', seg: 6, ch: 0 }); }
    a.cyl(M(k(.218)), M(k(.226)), .0105, { mat: 'gold', seg: 16 });
    });
    a.follow(on, foot, head, 'head', () => { a.cyl(M(k(.095)), M(k(L - .020)), .0078, { mat: 'steel', seg: 16 });
    // rod end, clevis and the pad that bolts to the brake plate
    a.cyl(M(k(L - .034)), M(k(L - .022)), .0110, { mat: 'gun', seg: 6 }); a.cyl(M(add(e, PE, -.0075)), M(add(e, PE, .0075)), .0118, { mat: 'steel', seg: 16 }); a.cyl(M(add(e, PE, -.020)), M(add(e, PE, .020)), .0052, { mat: 'steel', seg: 10 }); });
    a.part(`${S} brake · plate clevis ${i}`, 'Bolts to the inside of the yellow hatch.'); a.follow(on, foot, head, 'ride', () => { for (const f of [-.0130, .0130]) a.box(M(add(add(e, PE, f), PN, .003)), [.007, .024, .026], { mat: 'gun', dir: FWD, up: M(PN) }); a.box(M(B(p, .0245, -1.285)), [.066, .005, .074], { mat: 'titan', dir: FWD, up: M(PN) }); heads(a, sd, [-.026, .026].flatMap(f => [-.028, 0, .028].map(g => [B(p + f, .027, -1.285 + g), IN])), .0044, .003, 'gun'); heads(a, sd, [[add(e, PE, .020), PE], [add(e, PE, -.020), PE.map(v => -v)]], .0075, .004, 'gun'); });
  }
  // legs from the tray to the root girder
  a.part(`${S} brake · tray struts`, 'Send the brake load down to the root girder: 1.7 g at 600 km/h.');
  for (const [z, y] of [[-.99, -1.03], [-1.335, -1.32], [-1.56, -1.60]]) { const p = B(p1 + .006, Q - .010, z), q = [XR - .006, yU(G, y) + .017, y]; strut(a, sd, p, q, .0085); a.box(M(add(q, UP, -.012)), [.022, .012, .026], { mat: 'gun' }); }
  };
  port ? a.aboard('sideR', well) : well();

  // brake controller, bolted to the girder's upper rail
  const c = [.768, .278, -1.125]; a.part(`${S} brake · controller`, 'Two motors, one brain: both rams always move the same distance.');
  a.box(M(c), [.088, .056, .150], { mat: 'dark', r: .005 }); a.fins(M([c[0], c[1] + .033, c[2] - .012]), [.080, .012, .0028], 12, [0, 0, .0096], { mat: 'gun' }); a.box(M([c[0] + .0455, c[1], c[2]]), [.004, .046, .138], { mat: 'gun' }); heads(a, sd, [-.018, .018].flatMap(y => [-.06, 0, .06].map(z => [[c[0] + .0475, c[1] + y, c[2] + z], [1, 0, 0]])), .0036, .0025, 'steel');
  a.decal(M([c[0] + .0478, c[1], c[2]]), [0, 0, -sd], UP, .026, ['AFR BRAKE CONTROL', port ? 'PORT' : 'STARBOARD'], { style: 'plate' });
  for (const z of [-.045, .045]) { bar(a, sd, [[c[0] - .036, c[1] - .031, c[2] + z], [c[0] + .040, c[1] - .031, c[2] + z], [XR - .004, yU(G, c[2] + z) + .013, c[2] + z]], UP, .018, .005, { mat: 'titan' }); heads(a, sd, [[[XR - .010, yU(G, c[2] + z) + .0165, c[2] + z], UP], [[c[0] - .02, c[1] - .0335, c[2] + z], [0, -1, 0]]], .0046, .0035, 'steel'); }
  const pw = [c[0] + .016, c[1] + .006, c[2] + .075], da = [c[0] - .020, c[1] + .006, c[2] + .075]; plug(a, M(pw), FWD, .0105, 'yellow'); plug(a, M(da), FWD, .0095, 'white');
  PORTS[port ? 'brakeDataP' : 'brakeDataS'] = [M(add(da, FWD, .019)), FWD]; PORTS[port ? 'brakePowerP' : 'brakePowerS'] = [M(add(pw, FWD, .021)), FWD];
  a.part(`${S} brake · motor leads`, 'Power and position for each ram.');
  const leads = () => {
  for (const [i, p] of [[0, -.098], [1, .114]]) { const s = B(p + .0175, .078, -.930), f = [c[0] - .030 + i * .05, c[1] + .026, c[2] + .062]; a.pipe([f, [f[0], f[1] + .035, f[2]], B(p1 - .012, Q + .022 - i * .004, -1.02 + i * .02), B(p1 - .012, Q - .020, -.962 + i * .02), B(p + .034, Q - .016, -.940), s].map(M), .0040, { mat: 'yellow', fx: 2, bend: .012, sides: 8 }); a.cyl(M(s), M(add(s, PE, .010)), .0062, { mat: 'gun', seg: 6 }); }
  };
  port ? a.aboard('sideR', leads) : leads(); if (port) for (const i of [0, 1]) a.cyl(M([c[0] - .030 + i * .05, c[1] + .026, c[2] + .062]), M([c[0] - .030 + i * .05, c[1] + .040, c[2] + .062]), .0062, { mat: 'gun', seg: 6 });
}

/* ---------------- radiators ---------------- */
function radiator(a, G, sd, S) {
  const M = p => mir(p, sd), za = -2.105, zb = -2.505, zm = (za + zb) / 2, xi = .952, xo = 1.232, mid = x => { const p = G.skin(x, zm), q = G.skin(x, za), r = G.skin(x, zb); return (Math.max(p[0], q[0], r[0]) + Math.min(p[1], q[1], r[1])) / 2; }, y0 = mid(xi) - .012, y1 = mid(xo);
  const E = unit([xo - xi, y1 - y0, 0]), N = [-E[1], E[0], 0], W = Math.hypot(xo - xi, y1 - y0), K = (e, n, z) => { const v = add(add([xi, y0, 0], E, e), N, n); return [v[0], v[1], z]; };
  a.part(`${S} radiator · core`, 'Forty-six fins on fourteen tubes throw engine heat into the wake.');
  const list = []; for (let i = 0; i < 14; i++) list.push(za - .014 - i * (za - zb - .028) / 13);
  for (const z of list) a.box(M(K(W / 2, 0, z)), [W - .034, .018, .0062], { mat: 'copper', dir: FWD, up: M(N), r: .0028 });
  const pos = [], nor = [], idx = []; for (let i = 0; i < 46; i++) { const e = .024 + i * (W - .048) / 45, b = pos.length, q = [[-.013, za - .005], [.013, za - .005], [.013, zb + .005], [-.013, zb + .005]]; for (const f of [-.0006, .0006]) for (const [n, z] of q) { pos.push(K(e + f, n, z)); nor.push(E.map(v => v * Math.sign(f))); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3, b + 4, b + 5, b + 6, b + 4, b + 6, b + 7); for (const [j, k, m] of [[1, 2, N], [0, 3, N.map(v => -v)]]) { const c = pos.length; pos.push(pos[b + j], pos[b + k], pos[b + k + 4], pos[b + j + 4]); nor.push(m, m, m, m); idx.push(c, c + 1, c + 2, c, c + 2, c + 3); } } emit(a, sd, pos, nor, idx, { mat: 'grey' });
  a.part(`${S} radiator · frame`, 'Side channels. They let the core grow three millimetres when hot.');
  for (const z of [za, zb]) { bar(a, sd, [K(.012, 0, z), K(W - .010, 0, z)], N, .008, .034, { mat: 'gun' }); heads(a, sd, span(.05, W - .05, 4).map(e => [K(e, .017, z), N]), .0036, .0025, 'steel'); }
  // header tanks
  a.part(`${S} radiator · header tanks`, 'Coolant arrives hot at the root, crosses to the tip, comes back cool.');
  const tank = (e, r) => { const o = K(e, 0, za + .012), L = za - zb + .024; a.lathe(M(o), AFT, [[0, 0], [.001, r * .55], [.005, r * .86], [.012, r], [L - .012, r], [L - .005, r * .86], [L - .001, r * .55], [L, 0]], { mat: 'orange', seg: 24 }); for (const s of [.05, L / 2, L - .05]) a.lathe(M(add(o, AFT, s - .006)), AFT, [[0, r], [0, r + .0028], [.012, r + .0028], [.012, r], [0, r]], { mat: 'steel', seg: 24 }); a.box(M(K(e + (e < .1 ? r + .004 : -r - .004), 0, zm)), [.010, .022, za - zb - .012], { mat: 'orange', dir: FWD, up: M(N) }); };
  tank(0, .0190); tank(W, .0150);
  const cap = K(0, .019, zm - .10); a.cyl(M(add(cap, N, -.004)), M(add(cap, N, .004)), .0080, { mat: 'steel', seg: 14 }); a.cyl(M(add(cap, N, .004)), M(add(cap, N, .009)), .0100, { mat: 'gun', seg: 8 });
  // mounts to the ribs in front and behind
  a.part(`${S} radiator · mounts`, 'Rubber-bushed links to the ribs before and behind.');
  for (const [z, r] of [[za, RIBS[2]], [zb, RIBS[3]]]) for (const e of [.05, W - .05]) { const p = K(e, .0, z), q = [p[0], p[1], r + (r > z ? -.005 : .005)]; bar(a, sd, [add(p, FWD, r > z ? .004 : -.004), q], N, .022, .005, { mat: 'titan' }); a.cyl(M(add(add(p, FWD, (r - z) / 2), N, -.007)), M(add(add(p, FWD, (r - z) / 2), N, .007)), .0085, { mat: 'rubber', seg: 14 }); heads(a, sd, [[add(add(p, FWD, (r - z) / 2), N, .007), N]], .005, .003, 'steel'); }
  // pipes through rib three to the two couplings
  a.part(`${S} radiator · pipes`, 'In at the top, out at the bottom, both through the rib in grommets.');
  const zp = RIBS[2] + .078, pi = [.940, Math.min(G.top(.940, zp), G.top(.940, za)) - .024, zp], po = [.940, pi[1] - .036, zp], R = .0092, hi = K(0, 0, za + .010), ho = K(W, 0, za + .010);
  a.pipe([pi, [pi[0], pi[1], za + .034], [hi[0], hi[1] + .014, za + .034], hi].map(M), R, { mat: 'orange', fx: 2, bend: .012 });
  const zr = za + .024, yr = x => (G.top(x, zr) + G.bot(x, zr)) / 2; a.pipe([po, [po[0] + .006, po[1], za + .046], [1.02, yr(1.02) + .004, za + .042], [1.15, yr(1.15), za + .032], [ho[0] - .004, ho[1], za + .024], ho].map(M), R * .86, { mat: 'orange', fx: 2, bend: .014 });
  for (const [p, n] of [[pi, 'in'], [po, 'out']]) { a.lathe(M([p[0], p[1], RIBS[2] - .009]), FWD, [[0, R], [0, R + .0065], [.018, R + .0065], [.018, R], [0, R]], { mat: 'rubber', seg: 18 }); a.cyl(M(add(p, FWD, -.030)), M(add(p, FWD, -.018)), .0142, { mat: 'steel', seg: 6 }); a.cyl(M(add(p, FWD, -.018)), M(p), .0128, { mat: 'steel', seg: 20 }); a.cyl(M(add(p, FWD, -.012)), M(add(p, FWD, -.007)), .0146, { mat: 'gun', seg: 20 }); PORTS[`rad${sd > 0 ? 'P' : 'S'}_${n}`] = [M(p), FWD]; }
  // cooling air: a flat box under the core, fed from the bypass duct through the girder
  a.part(`${S} radiator · air inlet`, 'Bypass air from the plenum is blown up through the fins.');
  const ya = .044, zi = RIBS[2] + .046, A = [XR - .024, ya, zi], yg = G.bot(1.0, RIBS[2]) + .032; a.pipe([A, [.925, ya, zi], [1.0, yg, zi], [1.0, yg, za - .030]].map(M), .0215, { mat: 'white', bend: .032, sides: 16 }); a.sleeve(M(add(A, [-.002, 0, 0])), M(add(A, [.006, 0, 0])), .019, .0315, { mat: 'steel', seg: 24 }); heads(a, sd, Array.from({ length: 8 }, (_, k) => [[A[0] - .002, ya + Math.cos(k * TAU / 8) * .0268, zi + Math.sin(k * TAU / 8) * .0268], [-1, 0, 0]]), .0032, .0025, 'gun'); a.cyl(M(add(A, [.003, 0, 0])), M(add(A, [.006, 0, 0])), .0185, { mat: 'black', seg: 20 });
  a.lathe(M([1.0, yg, RIBS[2] - .009]), FWD, [[0, .0215], [0, .028], [.018, .028], [.018, .0215], [0, .0215]], { mat: 'rubber', seg: 22 });
  a.part(`${S} radiator · bypass hose`, 'Cold air from ahead of the compressor, over the hot line, through the truss.');
  const h0 = add(BYPASS, AFT, .004), hose = [h0, add(h0, AFT, .07), [.520, .160, -1.640], [.660, .174, -1.835], [.752, .176, -1.912], [.803, .122, -1.985], [.836, .056, zi], [A[0] - .010, ya, zi], add(A, [-.003, 0, 0])]; a.cable(hose.map(M), BYPASS_R - .003, { mat: 'white', sides: 16 });
  a.sleeve(M(h0), M(add(h0, AFT, .006)), BYPASS_R * .8, BYPASS_R + .013, { mat: 'steel', seg: 24 }); a.sleeve(M(add(h0, AFT, .010)), M(add(h0, AFT, .022)), BYPASS_R - .004, BYPASS_R + .002, { mat: 'gun', seg: 24 }); a.sleeve(M(add(A, [-.004, 0, 0])), M(add(A, [-.014, 0, 0])), BYPASS_R - .004, BYPASS_R + .002, { mat: 'gun', seg: 24 });
  PORTS[sd > 0 ? 'airP' : 'airS'] = [M(add(A, [-.002, 0, 0])), [-sd, 0, 0]];
  const tray = [.975, 1.03, 1.09, 1.15].map(x => [x, Math.max(G.bot(x, za), G.bot(x, zb)) + .004, 0]); for (let i = 0; i < 3; i++) { const p = tray[i], q = tray[i + 1]; bar(a, sd, [[...p.slice(0, 2), zm], [...q.slice(0, 2), zm]], unit([-(q[1] - p[1]), q[0] - p[0], 0]), za - zb - .02, .003, { mat: 'slate' }); }
}

/* ---------------- tail lamps ---------------- */
const LAMPS = [[1.03, .0135], [1.115, .0105]], lampAt = (G, x) => [x, (G.top(x, -3.13) + G.bot(x, -3.13)) / 2, ZS - .005];
function tail(a, G, sd, S) {
  const M = p => mir(p, sd), mat = sd > 0 ? 'red' : 'teal'; a.part(`${S} tail lamps`, sd > 0 ? 'Red: you are looking at the port side.' : 'Green: you are looking at the starboard side.');
  for (const [x, r] of LAMPS) {
    const o = lampAt(G, x), k = s => add(o, AFT, s), n = 5; a.cyl(M(o), M(k(.004)), r * 1.45, { mat: 'steel', seg: 6 });
    a.lathe(M(o), AFT, [[.004, r * .8], ...Array.from({ length: n * 4 }, (_, i) => [.007 + i * .0021, i % 4 < 2 ? r : r * .74]), [.052, r], [.066, r], [.068, r * .88], [.068, 0]], { mat: 'gun', seg: 18 });
    a.lathe(M(k(.067)), AFT, [[0, r * .84], [.005, r * .8], [.010, r * .52], [.012, 0]], sd > 0 ? { mat, seg: 18 } : { mat: 'lens7', seg: 18, fx: 7 }); a.cyl(M(add(o, FWD, .022)), M(add(o, FWD, .009)), r * .62, { mat: 'steel', seg: 10 });
  }
}

/* ---------------- service conduits along girder and ribs ---------------- */
function conduits(a, G, sd, S) {
  const M = p => mir(p, sd), z5 = RIBS[4], yc = (x, z) => G.top(x, z) - .017, k = .0052, XC = XR + .022, DY = .0125, yr = z => G.top(XC, z) + .001;   // one above the other beside the upper rail; the coolant lines cross below
  const run = (dx, dy, mat, fx, tx, ty) => { const X = XC, z0 = -1.245; const pts = [[.790 + dx * 2, .272 + dy, -1.200], [.806 + dx * 2, .270 + dy, z0], [.846, yr(z0 - .05) + dy, z0 - .042], [X, yr(z0 - .06) + dy, z0 - .062], ...[-1.5, -1.8, -2.05, -2.3, -2.6].map(z => [X, yr(z) + dy, z]), [X, yr(z5) + dy, z5 + .040 + dx], [1.0, yc(1.0, z5) - .009 + dy, z5 + .036 + dx], [tx, yc(tx, z5) - .009 + dy, z5 + .034 + dx]]; const end = [[tx, ty, z5 + .010], [tx, ty, ZS + .024]]; a.pipe([...pts.slice(0, -1), [tx, Math.max(yc(tx, z5) - .009 + dy, ty), z5 + .036 + dx], ...end].map(M), k, { mat, fx, bend: .018, sides: 8 }); };
  a.part(`${S} pod · service conduits`, 'Yellow for power, white for orders, clipped to the girder.');
  const [l1, l2] = LAMPS.map(([x]) => lampAt(G, x)); run(0, 0, 'yellow', 2, l1[0], l1[1]); run(.013, -DY, 'white', 6, l2[0], l2[1]);
  a.part(`${S} pod · clips and grommets`, 'One every twenty centimetres; a rubber ring at every rib.');
  for (const z of [-1.40, -1.60, -1.78, -1.93, -2.18, -2.38, -2.70]) { const y = yr(z); a.box(M([XC + .0066, y - DY / 2, z]), [.0028, .030, .014], { mat: 'gun' }); for (const h of [.0075, -DY - .0075]) a.box(M([XC - .003, y + h, z]), [.022, .003, .014], { mat: 'gun' }); heads(a, sd, [[[XC + .0080, y - DY / 2, z], [1, 0, 0]]], .0034, .0026, 'steel'); }
  for (const z of [RIBS[1], RIBS[2], RIBS[3]]) if (z < -1.3) for (const h of [0, DY]) { a.lathe(M([XC, yr(z) - h, z - .008]), FWD, [[0, k], [0, k + .0034], [.016, k + .0034], [.016, k], [0, k]], { mat: 'rubber', seg: 12 }); }
  for (const l of [l1, l2]) a.lathe(M([l[0], l[1], z5 - .008]), FWD, [[0, k], [0, k + .0034], [.016, k + .0034], [.016, k], [0, k]], { mat: 'rubber', seg: 12 });
}
