/* Lift — field law from Amsterdam, emitters built in Delft, capacitor bank from Brussels.
   Two long keel emitters lie on the belly pan, six racetrack coils each, hung from a light truss; four inverters
   ahead of them shape the current into a travelling wave; two pancake emitters fill the wing pods; four graphene
   capacitor cells behind the cockpit hold 18.6 kWh. */
import { Asm, V, vec, frame, X, Y, Z } from '../kit.js';

const PI = Math.PI, TAU = PI * 2, UP = [0, 1, 0], FWD = [0, 0, 1], AFT = [0, 0, -1], SIDES = [1, -1];

export const PORTS = {};
const port = (name, p, d) => { PORTS[name] = [vec(p).toArray().map(v => +v.toFixed(4)), vec(d).normalize().toArray().map(v => +v.toFixed(3))]; };

/* ---------------- small helpers of this file ---------------- */
/** hex nut or bolt head standing on a face: flat sides, a chamfer when it is large enough to be seen */
function hex(a, p, axis, r = .0045, h = r * .8, mat = 'steel') {
  if (a.q < .6 && r < .0045) return a;                      // phones do without the smallest screws
  const [u, v, w] = frame(axis), O = vec(p), big = r >= .0052 && a.q > .6, pos = [], nor = [], idx = [], k = big ? h * .72 : h, r1 = big ? r * .8 : r; let b = 0;
  const put = (c, t, q, s, n) => { pos.push(O.x + (u.x * c + v.x * t) * q + w.x * s, O.y + (u.y * c + v.y * t) * q + w.y * s, O.z + (u.z * c + v.z * t) * q + w.z * s); nor.push(n.x, n.y, n.z); b++; };
  for (let i = 0; i < 6; i++) { const A = i / 6 * TAU, B = A + TAU / 6, M = A + TAU / 12, cs = [[Math.cos(A), Math.sin(A)], [Math.cos(B), Math.sin(B)]], n = V(0, 0, 0).addScaledVector(u, Math.cos(M)).addScaledVector(v, Math.sin(M)); for (const [s0, r0, s1, q1, m] of big ? [[0, r, k, r, n], [k, r, h, r1, n.clone().add(w).normalize()]] : [[0, r, h, r, n]]) { const f = b; put(...cs[0], r0, s0, m); put(...cs[1], r0, s0, m); put(...cs[1], q1, s1, m); put(...cs[0], q1, s1, m); idx.push(f, f + 1, f + 2, f, f + 2, f + 3); } }
  const f = b; for (let i = 0; i < 6; i++) put(Math.cos(i / 6 * TAU), Math.sin(i / 6 * TAU), r1, h, w); for (let i = 1; i < 5; i++) idx.push(f, f + i, f + i + 1);
  return a.raw(pos, nor, idx, { mat });
}
/** plain round post, open at the foot */
const post = (a, p, axis, r, h, mat = 'steel', seg = 10) => a.lathe(p, axis, [[0, r], [h - r * .15, r], [h, r * .85], [h, 0]], { mat, seg });
/** straight tube */
const rod = (a, p, q, r, mat = 'steel', sides = 8, fx = 0, caps = false) => a.sweep([vec(p), vec(q)], r, { mat, sides, fx, caps });
/** rectangular bar that knows its own length, so current pulses can run along it; w across, h along `up` */
function bar(a, p0, p1, w, h, { mat = 'yellow', fx = 0, up = UP } = {}) {
  const p = vec(p0), q = vec(p1), [u, v, d] = frame(q.clone().sub(p), up), L = p.distanceTo(q), pos = [], nor = [], idx = [], co = [];
  const face = (c, n) => { const b = pos.length / 3, g = c[1][0].clone().sub(c[0][0]).cross(c[2][0].clone().sub(c[0][0])).dot(n); for (const [k, l] of c) { pos.push(k.x, k.y, k.z); nor.push(n.x, n.y, n.z); co.push(l); } g > 0 ? idx.push(b, b + 1, b + 2, b, b + 2, b + 3) : idx.push(b, b + 2, b + 1, b, b + 3, b + 2); };
  const at = (i, j, e) => [(e ? q : p).clone().addScaledVector(u, i * w / 2).addScaledVector(v, j * h / 2), e * L];
  for (const s of [1, -1]) { face([at(s, -1, 0), at(s, -1, 1), at(s, 1, 1), at(s, 1, 0)], u.clone().multiplyScalar(s)); face([at(-1, s, 0), at(-1, s, 1), at(1, s, 1), at(1, s, 0)], v.clone().multiplyScalar(s)); }
  for (const e of [0, 1]) face([at(-1, -1, e), at(1, -1, e), at(1, 1, e), at(-1, 1, e)], d.clone().multiplyScalar(e ? 1 : -1));
  return a.raw(pos, nor, idx, { mat, fx, coord: co });
}
/** laminated bus bar: conductor, insulation, conductor, stacked along `up` */
function lam(a, p0, p1, w, h, { up = UP, fx = 2 } = {}) {
  const v = frame(vec(p1).sub(vec(p0)), up)[1], o = (p, k) => vec(p).addScaledVector(v, k * h);
  bar(a, o(p0, .32), o(p1, .32), w, h * .36, { fx, up }); bar(a, p0, p1, w * 1.14, h * .3, { mat: 'dark', up }); bar(a, o(p0, -.32), o(p1, -.32), w, h * .36, { fx, up });
}
/** sweep a section [[out, up]…] (anticlockwise) round a racetrack lying flat: straight half-length A along x, end radius R */
function track(a, [x, y, z], A, R, sec, { mat = 'grey', fx = 0, n = 9 } = {}) {
  const N = Math.max(4, Math.round(n * (.4 + .6 * a.q))), path = []; let l = 0;
  for (const e of [1, -1]) for (let i = 0; i <= N; i++) { const t = (i / N - .5 + (e < 0 ? 1 : 0)) * PI; path.push([e * A, Math.cos(t), Math.sin(t), l]); l += i < N ? PI * R / N : 2 * A; }
  path.push([...path[0].slice(0, 3), l]);
  const seg = []; for (let k = 0; k < sec.length - 1; k++) { const d = sec[k + 1][0] - sec[k][0], u = sec[k + 1][1] - sec[k][1], q = Math.hypot(d, u); if (q > 1e-6) seg.push([sec[k], sec[k + 1], [u / q, -d / q]]); }
  const mixN = (p, q) => { if (!q || p[0] * q[0] + p[1] * q[1] < .45) return p; const k = Math.hypot(p[0] + q[0], p[1] + q[1]); return [(p[0] + q[0]) / k, (p[1] + q[1]) / k]; };
  const pos = [], nor = [], idx = [], co = [], W = path.length;
  seg.forEach(([p, q, m], k) => {
    const b = pos.length / 3;
    for (const [r, g] of [[p, mixN(m, seg[k - 1]?.[2])], [q, mixN(m, seg[k + 1]?.[2])]]) for (const [cx, c, s, d] of path) { pos.push(x + cx + c * (R + r[0]), y + r[1], z + s * (R + r[0])); nor.push(c * g[0], g[1], s * g[0]); co.push(d); }
    for (let i = 0; i < W - 1; i++) idx.push(b + i, b + W + i, b + i + 1, b + i + 1, b + W + i, b + W + i + 1);
  });
  return a.raw(pos, nor, idx, { mat, fx, coord: co });
}
/** section of a winding: nx turns across, ny turns deep, wire radius r: underside, outer side, top; the inner side lies against the pole */
function turns(nx, ny, r, q = 3) {
  const p = [], arc = (x, y, a0, a1, k) => { for (let i = 0; i <= k; i++) { const t = (a0 + (a1 - a0) * i / k) * PI / 180; p.push([x + Math.cos(t) * r, y + Math.sin(t) * r]); } };
  for (let i = nx - 1; i > 0; i--) arc(-r * (1 + 2 * i), r, -180, 0, q);
  for (let j = 0; j < ny - 1; j++) arc(-r, r * (1 + 2 * j), j ? -90 : -180, 90, j ? q : q + 2);
  arc(-r, r * (2 * ny - 1), -90, 180, q + 2); for (let i = 1; i < nx; i++) arc(-r * (1 + 2 * i), r * (2 * ny - 1), 0, 180, q);
  p.push([-2 * r * nx, 0]); return p;
}
/** cable gland: insulated boot, ribs, gland nut; returns the tip where the cable leaves */
function gland(a, p, dir, r, L, { mat = 'yellow' } = {}) {
  a.lathe(p, dir, [[0, r * 1.35], [L * .16, r * 1.35], [L * .2, r * 1.12], [L * .3, r * 1.12], [L * .32, r], [L * .4, r], [L * .42, r * 1.12], [L * .5, r * 1.12], [L * .52, r], [L * .62, r], [L * .62, r * .5]], { mat, seg: 18 });
  const q = vec(p).addScaledVector(vec(dir).normalize(), L * .62); a.lathe(q, dir, [[0, r * .6], [0, r * 1.05], [L * .3, r * 1.05], [L * .36, r * .85], [L * .38, r * .55]], { mat: 'gun', seg: 6 });
  return vec(p).addScaledVector(vec(dir).normalize(), L);
}

/* ============================================================
   07 — field emitters
   ============================================================ */
const PITCH = .256;                                        // one coil, one sixth of a pole pair of the travelling wave
const KEELS = [{ name: 'Forward keel emitter', z0: 2.344 }, { name: 'Aft keel emitter', z0: .764 }];   // front edge; frame F4 passes behind coil 3, frame F5 behind coil 10
const BED = [[.008, .008, .008, .008, .008, .008], [.008, .008, .008, .014, .0235, .0325]];             // the pan rises towards the tail, so the last coils sit on taller beds
const A0 = .18, RO = .11;                                  // racetrack: straight half-length, outer end radius
const CH = .15, BUS = .205, BUSY = .1135, MAN = .275, MANY = .0785;   // chord, bus bar and manifold positions
const panY = z => z > 0 ? .003 : .003 - z * .0345;
const HEADS = [2.15, 1.72];

function keelEmitters(a) {
  const mods = KEELS.flatMap((K, e) => BED[e].map((b, i) => ({ e, i, b, z: K.z0 - (i + .5) * PITCH, n: e * 6 + i + 1 })));
  const ribs = KEELS.flatMap((K, e) => [0, 1, 2, 3, 4, 5, 6].map(k => ({ e, k, z: K.z0 - k * PITCH })));

  // the glass itself is clear and is not drawn: from below you look straight at the windings
  a.part('Belly window', 'Clear glass-ceramic in white frames. The field gets through; heat and stones do not.');
  const oval = Array.from({ length: 20 }, (_, i) => { const e = i < 10 ? 1 : -1, t = ((i % 10) / 9 - .5 + (e < 0 ? 1 : 0)) * PI; return [Math.sin(t) * (RO - .005), e * A0 + Math.cos(t) * (RO - .005)]; });
  for (const { b, z } of mods) a.plate([0, b, z], [0, 0, 1], [1, 0, 0], Asm.rect(.236, .568, .012, true), .007, { mat: 'ceramic', fx: 1, holes: [oval] });
  a.part('Window rails', 'Clamp each pane, so one can be changed without lifting the coils.');
  for (const { b, z } of mods) for (const s of SIDES) { bar(a, [s * .2805, b + .0042, z - .113], [s * .2805, b + .0042, z + .113], .011, .0084, { mat: 'steel' }); for (const q of [-.088, .088]) hex(a, [s * .2805, b + .0084, z + q], UP, .004, .003, 'gun'); }

  // windings: five turns across, three deep; the inner layers are potted and cannot be seen
  const wind = turns(5, 3, .0046);
  for (const { b, z, n } of mods) { a.part(`Keel coil ${n} of 12`, 'Superconducting tape in a copper jacket. Below 40 K it carries 2.4 kA with no loss.'); track(a, [0, b + .0085, z], A0, RO, wind, { mat: 'copper', fx: 1 }); }

  a.part('Iron yokes', 'Laminated iron turns the field downwards, towards the magnets in the track.');
  for (const { b, z } of mods) {
    track(a, [0, b + .007, z], A0, .061, [[-.061, .002], [-.004, .002], [0, .006], [0, .031], [-.003, .034], [-.02, .034]], { mat: 'dark', n: 7 });
    for (const q of [-.034, -.017, 0, .017, .034]) bar(a, [-A0 - .02, b + .0085, z + q], [A0 + .02, b + .0085, z + q], .009, .003, { mat: 'gun' });          // laminations of the pole face, seen from the track
    // claws: from the pole over the straight sides and down to the pane
    for (const x of [-.15, -.09, -.03, .03, .09, .15]) for (const s of SIDES) a.plate([x - s * .0045, b, z], [0, 0, s], UP, [[.05, .037], [.1105, .037], [.1105, .012], [.115, .012], [.115, .042], [.112, .045], [.05, .045]], .009, { mat: 'gun' });
  }
  a.part('Cold plates', 'Twelve, one on each pole. They hold the windings at 40 K.');
  for (const { b, z } of mods) {
    track(a, [0, b + .041, z], .152, .045, [[0, 0], [0, .0045], [-.0015, .006], [-.045, .006]], { mat: 'shell', n: 6 });
    for (const x of [-.1, .1]) { a.box([x, b + .0525, z], [.013, .003, .082], { mat: 'steel', r: 0 }); for (const q of [-.036, .036]) hex(a, [x, b + .054, z + q], UP, .0038, .003, 'gun'); }
    for (const x of [-.178, .178]) hex(a, [x, b + .047, z], UP, .005, .004, 'gun');
  }
  a.part('Coolant serpentines', 'Helium crosses each plate three times on its way from port to starboard.');
  for (const { b, z } of mods) {
    const y = b + .0485, h = .028, r = h / 2, p = [V(MAN, MANY, z + h), V(.232, MANY, z + h), V(.212, (MANY + y) / 2, z + h), V(.194, y, z + h)];
    for (const [cx, cz, s] of [[-.148, z + r, -1], [.148, z - r, 1]]) for (let i = 0; i <= 5; i++) { const t = i / 5 * PI; p.push(V(cx + s * Math.sin(t) * r, y, cz + Math.cos(t) * r)); }
    p.push(V(-.194, y, z - h), V(-.212, (MANY + y) / 2, z - h), V(-.232, MANY, z - h), V(-MAN, MANY, z - h));
    a.sweep(p, .0039, { mat: 'cyan', sides: 6, caps: false, fx: 5 });
    for (const s of SIDES) { a.lathe([s * .262, MANY, z + s * h], [-s, 0, 0], [[0, .0058], [.013, .0058], [.013, .0044], [.017, .0044]], { mat: 'steel', seg: 6 }); a.lathe([s * .243, MANY, z + s * h], [-s, 0, 0], [[0, .0066], [.007, .0066], [.007, .003]], { mat: 'brass', seg: 6 }); }
  }
  a.part('Coolant manifolds', 'Supply along port, return along starboard, one tee for each coil.');
  for (const s of SIDES) {
    rod(a, [s * MAN, MANY, 2.332], [s * MAN, MANY, .802], .007, 'cyan', 12, 5); rod(a, [s * MAN, MANY, .77], [s * MAN, MANY, -.752], .007, 'cyan', 12, 5);
    for (const { z } of mods) a.lathe([s * MAN, MANY, z + s * .028 - .01], FWD, [[0, .007], [0, .0095], [.02, .0095], [.02, .007]], { mat: 'steel', seg: 12 });
    for (const [z, d] of [[2.33, FWD], [-.75, AFT]]) a.lathe([s * MAN, MANY, z], d, [[0, .0095], [.01, .0095], [.013, .006], [.013, 0]], { mat: 'steel', seg: 6 });
    // quick coupling between the two emitters
    a.lathe([s * MAN, MANY, .762], FWD, [[0, .007], [0, .0105], [.012, .0105], [.012, .0128], [.022, .0128], [.022, .0112], [.032, .0112], [.032, .0128], [.042, .0128], [.042, .0105], [.05, .0105], [.05, .007]], { mat: 'steel', seg: 16 });
  }

  a.part('Backing truss', 'Takes the lift of twelve coils, 6.2 kN, and spreads it along the keel pan.');
  for (const { k, z, e } of ribs) {
    const E = k % 2 || (e && k === 4) ? .29 : .328, slot = (x, w) => [[x - w, .08], [x + w, .08], [x + w - .006, .0935], [x - w + .006, .0935]];
    a.plate([0, 0, z - .004], [1, 0, 0], UP, [[-.215, .073], [.215, .073], [.238, .088], [E, .088], [E, .1], [-E, .1], [-E, .088], [-.238, .088]], .008, { mat: 'titan', holes: [-.176, -.055, .055, .176].map(x => slot(x, .034).reverse()) });
    bar(a, [-E, .1005, z], [E, .1005, z], .019, .003, { mat: 'titan' });
    if (k === 3 + e) for (const x of [-.19, -.07, .07, .19]) a.box([x, .064 + e * .003, z], [.022, .021, .026], { mat: 'gun', r: .002 });   // saddles on frames F4 and F5
  }
  for (const K of KEELS) a.decal([0, .0868, K.z0 + .004], [1, 0, 0], UP, .0135, ['AG-K · DELFT'], { style: 'blue' });
  for (const K of KEELS) {
    const z1 = K.z0 - 6 * PITCH;
    for (const s of SIDES) { bar(a, [s * CH, .091, K.z0 + .008], [s * CH, .091, z1 - .008], .014, .013, { mat: 'titan' }); bar(a, [s * CH, .0985, K.z0 + .008], [s * CH, .0985, z1 - .008], .021, .002, { mat: 'titan' }); }
    for (let k = 0; k < 6; k++) { const s = k % 2 ? -1 : 1, za = K.z0 - k * PITCH; rod(a, [s * CH, .0925, za - .012], [-s * CH, .0925, za - PITCH + .012], .0058, 'steel', 9); }
    for (let k = 0; k <= 6; k++) for (const s of SIDES) { const z = K.z0 - k * PITCH; a.box([s * CH, .1022, z], [.034, .0026, .044], { mat: 'gun', r: 0 }); for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) hex(a, [s * CH + i * .0105, .1035, z + j * .0145], UP, .0036, .003); }
  }
  a.part('Levelling screws', 'Four per coil. They set every pole face to the same height within 0.1 mm.');
  for (const { b, z } of mods) for (const s of SIDES) for (const q of [-.08, .08]) { rod(a, [s * CH, b + .044, z + q], [s * CH, .085, z + q], .0034, 'steel', 6); hex(a, [s * CH, b + .045, z + q], UP, .0065, .005, 'brass'); hex(a, [s * CH, .0995, z + q], UP, .0055, .005); }

  a.part('Hangers', 'Fourteen rubber-bonded mounts between the truss and the keel pan. Frames F4 and F5 carry the middle.');
  for (const { k, z, e } of ribs) if (k % 2 === 0 && !(e && k === 4)) for (const s of SIDES) {
    const f = panY(z), x = s * .313, h = .088 - f - .007;
    a.box([x, f + .0035, z], [.034, .007, .06], { mat: 'gun', r: .0018 }); for (const q of [-1, 1]) if (!((e === 0 && k === 6 && q < 0) || (e === 1 && k === 0 && q > 0))) hex(a, [x, f + .007, z + q * .0225], UP, .0055, .0045);
    a.lathe([x, f + .007, z], UP, [[0, .0135], [.004, .0135], [.0045, .0115]], { mat: 'steel', seg: 12 }); a.lathe([x, .088, z], [0, -1, 0], [[0, .0135], [.004, .0135]], { mat: 'steel', seg: 12 });
    a.lathe([x, f + .0115, z], UP, [[0, .0115], [h * .2, .0086], [h * .42, .0118], [h * .64, .0086], [h - .009, .0115]], { mat: 'rubber', seg: 12 });
    hex(a, [x, .104, z], UP, .0082, .0065); hex(a, [x, .11, z], UP, .0038, .005);
  }

  // power: a supply bar along port, the return bar along starboard, a second feeder for the aft emitter
  const runs = [[2.548, .802], [.77, -.768]];
  a.part('Supply bar', 'Laminated copper in yellow insulation, one layer for each inverter. Carries 2.4 kA to every coil.');
  for (const [z0, z1] of runs) lam(a, [BUS, BUSY, z0], [BUS, BUSY, z1], .019, .0105);
  lam(a, [CH + .026, BUSY, 1.69], [CH + .026, BUSY, .73], .017, .0105);
  lam(a, [.24, .1215, 1.735], [CH + .018, .1215, 1.735], .024, .005); bar(a, [CH + .018, .1215, .742], [BUS + .009, .1215, .742], .02, .004, { fx: 2 });
  for (const x of [CH + .026, BUS]) hex(a, [x, .1235, .742], UP, .0052, .003);
  a.part('Return bar', 'Carries the current back. Laid parallel, so the two bars cancel each other’s field.');
  for (const [z0, z1] of runs) lam(a, [-BUS, BUSY, z0], [-BUS, BUSY, z1], .019, .0105);
  lam(a, [-BUS - .009, .1215, 2.112], [.24, .1215, 2.112], .022, .005); lam(a, [-BUS - .009, .1215, .715], [CH + .034, .1215, .715], .022, .005);
  for (const [x, z] of [[-BUS, 2.112], [-BUS, .715], [CH + .026, .715]]) hex(a, [x, .124, z], UP, .0052, .003);
  a.part('Bar insulators', 'Ceramic stand-offs between the bars and the truss.');
  for (const { z, e, k } of ribs) { for (const s of SIDES) a.lathe([s * BUS, .102, z], UP, [[0, .0095], [.0025, .0095], [.003, .0075], [.0062, .0075]], { mat: 'ceramic', seg: 10 }); if (!e && k > 2) a.lathe([CH + .026, .1035, z], UP, [[0, .0075], [.0045, .0075]], { mat: 'ceramic', seg: 10 }); }
  a.part('Braided links', 'Flexible copper: the emitters can move apart as they cool.');
  for (const x of [BUS, -BUS]) for (const q of [-.0055, 0, .0055]) a.sweep([V(x + q, .121, .815), V(x + q, .1235, .802), V(x + q, .1255, .786), V(x + q, .1235, .77), V(x + q, .121, .757)], .0032, { mat: 'copper', sides: 6 });
  for (const x of [BUS, -BUS]) for (const z of [.82, .752]) if (x < 0 || z > .8) { a.box([x, .1205, z], [.022, .003, .014], { mat: 'brass', r: 0 }); hex(a, [x, .122, z], UP, .0045, .003); }
  a.part('Coil taps', 'Two bolted straps per coil: remove four bolts and the coil lifts out.');
  for (const { b, z } of mods) for (const s of SIDES) {
    if (s > 0 && Math.abs(z - HEADS[1]) < .05) continue;                                     // this one is fed straight from the head above it
    const y0 = b + .0355; a.box([s * .257, y0 + .002, z], [.024, .005, .03], { mat: 'brass', r: .001 }); bar(a, [s * .2535, y0, z], [s * .2535, .1205, z], .02, .003, { up: [1, 0, 0] }); bar(a, [s * .255, .1205, z], [s * (BUS - .009), .1205, z], .02, .003); hex(a, [s * BUS, .122, z], UP, .0052, .0035); hex(a, [s * .263, y0 + .0045, z], UP, .0045, .0035);
  }

  HEADS.forEach((z, i) => {
    a.part(i ? 'Starboard wing feed' : 'Port wing feed', i ? 'Shaped current from inverter 4 leaves here for the starboard wing coil.' : 'Shaped current from inverter 3 leaves here for the port wing coil.');
    const x0 = .222, x1 = .324, y0 = .088, y1 = .1225;
    for (const q of [-.032, .032]) { bar(a, [CH + .004, .0925, z + q], [x0 + .01, .0925, z + q], .012, .009, { mat: 'titan' }); }
    a.plate([0, y0, z], [0, 0, 1], [1, 0, 0], [[-.05, x0], [.05, x0], [.05, x1], [-.026, x1], [-.05, x1 - .03]], y1 - y0, { mat: 'dark', ch: .0025 });
    a.plate([0, y1, z], [0, 0, 1], [1, 0, 0], [[-.043, x0 + .007], [.043, x0 + .007], [.043, x1 - .007], [-.024, x1 - .007], [-.043, x1 - .032]], .003, { mat: 'steel' });
    for (const [px, pz] of [[x0 + .013, -.037], [x0 + .013, .037], [x1 - .013, .037], [x1 - .013, -.018], [x1 - .038, -.037], [x0 + .013, 0], [x1 - .013, .01]]) hex(a, [px, y1 + .003, z + pz], UP, .0036, .0026, 'gun');
    for (const q of [-.0205, .0205]) { a.lathe([x1, .1045, z + .012 + q * .72], [1, 0, 0], [[-.002, .0098], [.004, .0098], [.0045, .008], [.0085, .008], [.0085, 0]], { mat: 'yellow', seg: 14 }); hex(a, [x1 + .0085, .1045, z + .012 + q * .72], [1, 0, 0], .0048, .0035, 'brass'); }
    const d = V(.6, .12, -.79).normalize(), p = V(x1 - .016, .1055, z - .038), tip = gland(a, p, d, .0145, .05); port(`keelFeed${i + 1}`, tip, d);
    a.decal([(x0 + x1) / 2 - .008, y1 + .0032, z + .002], AFT, [-1, 0, 0], .03, [i ? 'WING · STBD' : 'WING · PORT', '600 V · 2.4 kA'], { style: 'warn' });
  });

  a.part('Field probes', 'Measure each coil 4,000 times a second for the flight computer.');
  rod(a, [-.234, .1055, 2.56], [-.234, .1055, -.64], .0026, 'white', 6, 6);
  for (const { b, z } of mods) { a.box([-.226, b + .044, z + .045], [.026, .009, .018], { mat: 'slate', r: .0015 }); a.sweep([V(-.226, b + .047, z + .045), V(-.2335, b + .058, z + .045), V(-.234, .1055, z + .045)], .002, { mat: 'white', sides: 5, fx: 6 }); }
  for (const { z, k } of ribs) if (k !== 1) a.box([-.234, .1045, z], [.012, .006, .01], { mat: 'gun', r: .001 });
  a.box([-.272, .11, 2.088], [.044, .017, .034], { mat: 'slate', r: .002 }); a.sweep([V(-.234, .1055, 2.09), V(-.252, .109, 2.09)], .0026, { mat: 'white', sides: 6, fx: 6 });
  a.lathe([-.294, .11, 2.088], [-1, 0, 0], [[0, .0105], [.006, .0105], [.006, .0085], [.02, .0085], [.02, .0095], [.026, .0095], [.026, .004]], { mat: 'gun', seg: 14 }); port('keelData', [-.32, .11, 2.088], [-1, 0, 0]);

  // coolant enters through tees just ahead of frame F5, where there is a hand's width of room
  a.part('Keel coolant unions', 'Dry-break couplings: no helium lost when the emitter comes out.');
  for (const s of SIDES) { const p = V(s * MAN, MANY, -.2), d = V(s * .62, .72, -.3).normalize(); a.lathe([s * MAN, MANY, -.216], FWD, [[0, .007], [0, .0112], [.032, .0112], [.032, .007]], { mat: 'steel', seg: 12 }); rod(a, p, p.clone().addScaledVector(d, .026), .0062, 'cyan', 10, 5); a.lathe(p.clone().addScaledVector(d, .018), d, [[0, .007], [0, .0115], [.01, .0115], [.01, .009], [.014, .009], [.014, .0118], [.03, .0118], [.034, .009], [.034, .004]], { mat: 'steel', seg: 14 }); port(s > 0 ? 'coldKeelIn' : 'coldKeelOut', p.clone().addScaledVector(d, .052), d); }

  for (const { b, z, n } of mods) a.decal([.263, b + .0071, z - .1], AFT, [-1, 0, 0], .019, [`L${n}`], { style: 'stencil' });
  for (const { b, z, n } of mods) a.decal([.262, b - .0002, z + .099], AFT, [1, 0, 0], .02, [`L${n}`], { style: 'stencil' });
}

/* ---------------- inverters ---------------- */
function inverters(a) {
  const y0 = .046, y1 = .148, W = .262, D = .14, CX = .155, CZ = [2.79, 2.6275];
  a.part('Inverter tray', 'Four isolators keep the hum of the inverters out of the hull.');
  a.box([0, .04, 2.708], [.6, .008, .344], { mat: 'carbon', r: .002 }); for (const s of SIDES) bar(a, [s * .303, .046, 2.538], [s * .303, .046, 2.878], .006, .02, { mat: 'gun' });
  for (const x of [-.27, 0, .27]) for (const z of [2.565, 2.85]) { a.lathe([x, .004, z], UP, [[0, .02], [.005, .02], [.007, .013], [.018, .0165], [.029, .013], [.032, .013]], { mat: 'rubber', seg: 14 }); }

  for (const x of [-.2, -.07, .07, .2]) bar(a, [x, .032, 2.545], [x, .032, 2.87], .008, .009, { mat: 'gun' }); for (const z of [2.62, 2.8]) bar(a, [-.29, .033, z], [.29, .033, z], .008, .007, { mat: 'gun' });

  let n = 0;
  for (const z of CZ) for (const s of SIDES) {
    n++; const x = s * CX, cut = s > 0 && z > 2.7;
    a.part(`Power inverter ${n}`, cut ? 'Lid cut away: three switching modules turn 900 V into the travelling wave.' : 'Switches 1.4 MW, so the field wave always runs at the speed of the craft.');
    a.box([x, y0 + .001, z], [W + .014, .006, D + .012], { mat: 'gun', r: .0015 }); for (const i of SIDES) for (const j of [-.055, .055]) hex(a, [x + i * (W / 2 + .0015), y0 + .004, z + j], UP, .005, .004);
    const fins = list => { for (const fx of list) for (const q of [-1, 1]) a.box([fx, y1 + .031, z + q * D * .255], [.0036, .05, D * .46], { mat: 'slate', r: 0 }); };
    const step = .0182, all = Array.from({ length: 15 }, (_, i) => x + (i - 7) * step);
    if (!cut) {
      a.box([x, (y0 + y1) / 2 + .002, z], [W, y1 - y0 - .004, D], { mat: 'shell', r: .005 });
      a.box([x, y1 + .003, z], [W + .004, .007, D + .004], { mat: 'gun', r: .0015 }); fins(all);
      for (let i = 0; i < 6; i++) a.box([x + s * (W / 2 + .001), .072, z + (i - 2.5) * .021], [.006, .034, .006], { mat: 'shell', r: .001 });
    } else open(x, z, all, fins);
    // jumper from the front unit to the rear one, and the tabs to the centre bus
    a.box([s * .026, .14, z], [.016, .012, .03], { mat: 'yellow', r: .001 }); a.box([s * .026, .112, z], [.016, .012, .03], { mat: 'yellow', r: .001 });
  }
  function open(x, z, all, fins) {
    const xi = x - W / 2, xo = x + W / 2, zf = z + D / 2, za = z - D / 2, t = .005;
    // walls: two whole, two cut down to show the inside; the lid stops at a slanted cut
    bar(a, [xi + t / 2, (y0 + y1) / 2 + .002, za], [xi + t / 2, (y0 + y1) / 2 + .002, zf], t, y1 - y0 - .004, { mat: 'shell' });
    bar(a, [xi, (y0 + y1) / 2 + .002, za + t / 2], [xo, (y0 + y1) / 2 + .002, za + t / 2], t, y1 - y0 - .004, { mat: 'shell' });
    a.plate([0, 0, zf - t], [1, 0, 0], UP, [[xi, y0 + .004], [xo, y0 + .004], [xo, .064], [xi + .125, .064], [xi + .085, y1], [xi, y1]], t, { mat: 'shell' });
    a.plate([xo - t, 0, 0], AFT, UP, [[-zf, y0 + .004], [-za, y0 + .004], [-za, y1], [-za - .022, y1], [-za - .05, .064], [-zf, .064]], t, { mat: 'shell' });
    a.plate([0, y1, 0], [0, 0, 1], [1, 0, 0], [[za - .002, xi - .002], [zf + .002, xi - .002], [zf + .002, xi + .082], [za + .03, xi + .118], [za - .002, xi + .118]], .0065, { mat: 'gun' }); fins(all.slice(0, 5));
    for (const fx of all.slice(5, 7)) a.box([fx, y1 + .031, z - D * .255], [.0036, .05, D * .46], { mat: 'slate', r: 0 });
    a.box([x, y0 + .007, z], [W - .012, .006, D - .012], { mat: 'steel', r: 0 });
    a.part('Switching modules', 'Diamond transistors. Each one opens and closes 40,000 times a second.');
    for (let i = 0; i < 3; i++) { const mx = xi + .1 + i * .057; a.box([mx, .068, z + .018], [.05, .024, .076], { mat: 'dark', r: .003 }); a.box([mx, .081, z + .018], [.038, .003, .03], { mat: 'white', r: 0 }); for (const q of [-.0135, .0135]) { a.box([mx + q, .0825, z + .046], [.015, .005, .015], { mat: 'brass', r: .001 }); hex(a, [mx + q, .085, z + .046], UP, .0045, .0035); } a.box([mx, .0825, z - .012], [.03, .005, .012], { mat: 'brass', r: .001 }); hex(a, [mx, .085, z - .012], UP, .0045, .0035); for (const [i2, j] of [[-1, -1], [1, 1]]) hex(a, [mx + i2 * .0205, .08, z + .018 + j * .032], UP, .0034, .003); }
    lam(a, [xi + .012, .091, z + .046], [xo - .012, .091, z + .046], .02, .006); for (let i = 0; i < 3; i++) hex(a, [xi + .1 + i * .057, .094, z + .046], UP, .0048, .0035);
    a.part('Smoothing capacitors'); for (let i = 0; i < 6; i++) { const cx = xi + .035 + i * .0405; a.lathe([cx, .056, z - .046], UP, [[0, .0165], [.066, .0165], [.069, .0145], [.069, 0]], { mat: i % 2 ? 'white' : 'shell', seg: 18 }); a.lathe([cx, .104, z - .046], UP, [[0, .0165], [.0, .0172], [.006, .0172], [.006, .0165]], { mat: 'dark', seg: 18 }); for (const q of [-.006, .006]) post(a, [cx + q, .125, z - .046], UP, .0028, .006, 'brass', 7); }
    a.part('Gate driver board', 'Fires the modules in turn; optical fibre keeps the high voltage out.');
    a.box([xi + .157, .1045, z - .004], [.172, .003, .042], { mat: 'pcb', r: 0 }); for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { rod(a, [xi + .157 + i * .08, .08, z - .004 + j * .0165], [xi + .157 + i * .08, .108, z - .004 + j * .0165], .0024, 'steel', 6); }
    for (let i = 0; i < 3; i++) { const mx = xi + .1 + i * .057; a.box([mx - .008, .109, z - .006], [.018, .006, .018], { mat: 'black', r: .0008 }); a.box([mx + .012, .1085, z + .004], [.007, .005, .012], { mat: 'gold', r: 0 }); a.box([mx + .012, .1085, z - .014], [.008, .005, .008], { mat: 'white', r: 0 }); a.box([mx + .001, .1075, z + .01], [.02, .002, .003], { mat: 'cyan', r: 0, fx: 4 }); }
  }
  a.part('Inverter bus', 'Laminated bar: 900 V from the bank, shared by all four units.');
  lam(a, [0, .126, 2.541], [0, .126, 2.862], .062, .013, { up: [1, 0, 0] }); for (const z of [2.58, 2.71, 2.84]) { post(a, [0, .044, z], UP, .0085, .05, 'ceramic', 12); }
  for (const z of CZ) for (const y of [.14, .112]) for (const s of SIDES) hex(a, [s * .016, y + .006, z + .009], UP, .0042, .003);
  lam(a, [.006, .1455, 2.545], [.272, .1455, 2.545], .022, .009, { up: FWD });
  a.box([.283, .1455, 2.547], [.034, .036, .022], { mat: 'dark', r: .003 }); for (const x of [-.06, .1, .235]) a.box([x < 0 ? .03 : x, .1455, 2.5535], [.016, .03, .009], { mat: 'ceramic', r: .001 });
  { const d = V(.12, .02, -1).normalize(), tip = gland(a, [.284, .1455, 2.536], d, .0135, .046); port('invIn', tip, d); }
  // the minus side comes in from starboard
  lam(a, [-.006, .1455, 2.545], [-.272, .1455, 2.545], .022, .009, { up: FWD }); a.box([-.283, .1455, 2.547], [.034, .036, .022], { mat: 'dark', r: .003 }); for (const x of [-.1, -.235]) a.box([x, .1455, 2.5535], [.016, .03, .009], { mat: 'ceramic', r: .001 });
  { const d = V(-.12, .02, -1).normalize(), tip = gland(a, [-.284, .1455, 2.536], d, .0135, .046); port('invIn2', tip, d); }
  a.part('Output terminals', 'Here the shaped current leaves for the coils.');
  for (const s of SIDES) { a.box([s * BUS, BUSY, 2.5505], [.046, .026, .014], { mat: 'ceramic', r: .002 }); a.box([s * BUS, .1212, 2.536], [.024, .004, .018], { mat: 'brass', r: .0008 }); hex(a, [s * BUS, .1232, 2.536], UP, .0055, .004); }
  for (const s of SIDES) { for (const y of [.092, .122]) { bar(a, [s * .2905, y, 2.683], [s * .2905, y, 2.735], .006, .016, { fx: 2 }); for (const z of [2.689, 2.729]) hex(a, [s * .2935, y, z], [s, 0, 0], .005, .004); } }
  a.part('Inverter control line'); for (const s of SIDES) { a.lathe([s * .1, .078, 2.86], FWD, [[0, .011], [.005, .011], [.005, .009], [.014, .009], [.014, .004]], { mat: 'gun', seg: 12 }); }
  a.cable([[.1, .078, 2.872], [.085, .076, 2.89], [0, .068, 2.894], [-.085, .076, 2.89], [-.1, .078, 2.872]], .0035, { mat: 'white', sides: 6, fx: 6 });
  a.sweep(a.route([[-.2895, .1, 2.79], [-.297, .1, 2.79], [-.297, .1, 2.549], [-.234, .1055, 2.549]], .012), .0028, { mat: 'white', sides: 6, fx: 6 });
  a.decal([CX + W / 2 + .0045, .117, CZ[1]], AFT, UP, .031, ['FELDUMRICHTER', 'ONDULEUR · 1.4 MW'], { style: 'plate' });
  a.decal([-CX - .035, .122, CZ[0] + D / 2], [1, 0, 0], UP, .028, ['FELDUMRICHTER', 'ONDULEUR · 1.4 MW'], { style: 'plate' });
}

/* ---------------- pod emitters ---------------- */
function podEmitter(a, s, env) {
  const floorPod = (x, z) => env ? env.span(x, .1, z)[0] + .02 : .018;                     // inner face of the pod floor, read from the skin
  const side = s > 0 ? 'Port' : 'Starboard', C = V(s * 1.075, -.0857, -1.615), n = V(s * .437, 1, .044).normalize();
  const f = V(0, 0, 1).addScaledVector(n, -n.z).normalize(), e = V(s, 0, 0).addScaledVector(n, -n.x * s).normalize();
  const at = (r, q, h) => C.clone().addScaledVector(e, -Math.cos(q) * r).addScaledVector(f, Math.sin(q) * r).addScaledVector(n, h);   // q = 0 looks inboard, + forwards
  const L = (pr, o) => a.lathe(C, n, pr, { ...o, up: f });
  a.part(`${side} pod window`, 'Lies in the lower skin of the pod, tilted 24° with it.'); L([[0, .262], [0, .276], [.007, .276], [.007, .262], [0, .262]], { mat: 'ceramic', seg: 48, fx: 1 }); L([[0, 0], [0, .108], [.004, .114], [.01, .114]], { mat: 'ceramic', seg: 36, fx: 1 });
  for (let i = 0; i < 6; i++) { const q = (i + .5) / 6 * TAU; a.box(at(.1875, q, .0022), [.014, .0044, .155], { mat: 'ceramic', dir: at(1, q, 0).sub(C), up: n, r: 0, fx: 1 }); }
  a.part(`${side} seal ring`, 'Clamps the emitter into the pod and keeps the slipstream out.');
  L([[.007, .2765], [0, .2765], [0, .3], [.004, .305], [.017, .305], [.021, .301], [.021, .287], [.026, .284], [.026, .272], [.022, .269], [.018, .269]], { mat: 'grey', seg: 60 }); a.torus(C.clone().addScaledVector(n, .0215), n, .294, .0036, { mat: 'rubber', seg: 52, sides: 5 });
  for (let i = 0; i < 24; i++) { const q = i / 24 * TAU; hex(a, at(.2778, q, .026), n, .0045, .0035); }
  a.part(`${side} coil former`); L([[.013, .1], [.013, .268], [.017, .268], [.02, .265], [.02, .118]], { mat: 'dark', seg: 48 });
  a.part(`${side} pod coil`, 'Two spirals of superconducting tape in copper, 2.4 kA. The tilt pushes the craft back to centre.');
  for (const [h, dn] of [[.0262, 0], [.0125, 1]]) {        // half-round wire: the other half is potted in the former
    const N = Math.round(7 * (20 + 22 * a.q)), K = 4, p = [], pos = [], nor = [], idx = [], co = []; let l = 0; for (let i = 0; i <= N; i++) { const t = i / N; p.push(at(.2565 - t * .128, t * 7 * TAU + .4, h)); }
    p.forEach((c, i) => { if (i) l += c.distanceTo(p[i - 1]); const u = p[Math.min(N, i + 1)].clone().sub(p[Math.max(0, i - 1)]).cross(n).normalize(); for (let k = 0; k <= K; k++) { const w = (k / K * 200 - 10 + dn * 180) * PI / 180, d = u.clone().multiplyScalar(Math.cos(w)).addScaledVector(n, Math.sin(w)); pos.push(c.x + d.x * .0078, c.y + d.y * .0078, c.z + d.z * .0078); nor.push(d.x, d.y, d.z); co.push(l); if (i && k) { const B = i * (K + 1) + k, A = B - K - 1; idx.push(A - 1, B - 1, A, A, B - 1, B); } } });
    a.raw(pos, nor, idx, { mat: 'copper', fx: 1, coord: co });
  }
  a.part(`${side} coil bars`, 'Six bars hold the winding down against its own force.');
  for (let i = 0; i < 6; i++) {
    const q = i / 6 * TAU + .8, d = at(1, q, 0).sub(C).normalize(); a.box(at(.194, q, .0365), [.018, .004, .141], { mat: 'gun', dir: d, up: n, r: .001 });
    for (const r of [.135, .2555]) hex(a, at(r, q, .0385), n, .0045, .003); a.box(at(.263, q, .03), [.018, .012, .007], { mat: 'gun', dir: d, up: n, r: 0 });
  }
  a.part(`${side} hub`, 'Carries the lift of the coil, 3.1 kN, into three struts.');
  L([[.01, .118], [.03, .118], [.033, .121], [.041, .121], [.043, .118], [.043, .1], [.05, .096], [.05, .082]], { mat: 'steel', seg: 40 }); for (let i = 0; i < 12; i++) { const q = (i + .5) / 12 * TAU; hex(a, at(.109, q, .043), n, .0045, .0035, 'gun'); }
  a.part(`${side} hub cover`, 'Under it: the terminals of the inner turn and two field probes.');
  L([[.05, .09], [.056, .09], [.0595, .087], [.0665, .076], [.0665, .072], [.071, .066], [.079, .044], [.081, .036], [.081, 0]], { mat: 'white', seg: 40 }); L([[.0805, .03], [.0835, .03], [.0845, .028], [.0845, 0]], { mat: 'blue', seg: 28 }); for (let i = 0; i < 6; i++) hex(a, at(.083, (i + .5) / 6 * TAU, .057), n, .0038, .003, 'gun');
  for (let i = 0; i < 8; i++) { const q = i / 8 * TAU, p0 = at(.066, q, .0705), p1 = at(.037, q, .081); bar(a, p0, p1, .006, .006, { mat: 'shell', up: n }); }
  // struts: from the hub over the ring to ball mounts on the pod floor
  a.part(`${side} struts`, 'To the pod truss, the engine frame and the tail frame. Ball ends, so the wing may flex.');
  for (const q of [-.76, 0, .57]) {
    const foot = at(.41, q, 0), fl = Math.max(...[-.03, 0, .03].map(d => floorPod(Math.abs(foot.x) + d, foot.z))), ball = V(foot.x, fl + .028, foot.z), hub = at(.1, q, .052), knee = at(.352, q, .05);
    a.pipe([hub, knee, ball], .0098, { mat: 'steel', bend: .03, sides: 11 }); a.box(at(.117, q, .052), [.03, .018, .034], { mat: 'gun', dir: knee.clone().sub(hub), up: n, r: .003 }); hex(a, at(.117, q, .061), n, .006, .005);
    a.lathe(at(.17, q, .0515), knee.clone().sub(hub), [[0, .0098], [0, .0135], [.02, .0135], [.02, .0098]], { mat: 'gun', seg: 6 });
    a.lathe([foot.x, fl, foot.z], UP, [[-.012, 0], [-.012, .034], [.006, .034], [.008, .031], [.008, .022], [.022, .0195], [.0245, .017], [.022, .0125]], { mat: 'gun', seg: 18 }); a.lathe(ball, UP, [[-.004, .0142], [.002, .0147], [.008, .0124], [.0125, .0078], [.0148, 0]], { mat: 'steel', seg: 12 });
    for (let i = 0; i < 4; i++) { const t = (i + .5) / 4 * TAU; hex(a, [foot.x + Math.cos(t) * .0275, fl + .008, foot.z + Math.sin(t) * .0275], UP, .0042, .0035); }
  }
  a.part(`${side} terminal block`, 'Two yellow posts: one to the outer turn, one to the hub.');
  { const b = at(.395, .25, 0), x = b.x, z = b.z, y = floorPod(Math.abs(x), z); a.box([x, y + .004, z], [.075, .008, .066], { mat: 'gun', r: .0015 }); a.box([x, y + .021, z], [.062, .028, .044], { mat: 'dark', r: .003 }); for (const [i, j] of [[-1, 1], [1, -1], [1, 1], [-1, -1]]) hex(a, [x + i * .031, y + .008, z + j * .028], UP, .004, .0032);
    for (const i of [-1, 1]) { const px = x + i * .0165; a.lathe([px, y + .035, z - .004], UP, [[0, .0115], [.005, .0115], [.006, .009], [.012, .009], [.013, .0075], [.013, 0]], { mat: 'yellow', seg: 14 }); hex(a, [px, y + .048, z - .004], UP, .006, .0045, 'brass'); }
    const o = V(x + s * .0165, y + .05, z - .004), i2 = V(x - s * .0165, y + .05, z - .004);
    a.cable([o, o.clone().add(V(s * .022, .012, -.006)), at(.292, .36, .043), at(.259, .33, .037)], .0052, { mat: 'yellow', sides: 8, fx: 2 }); a.cable([i2, i2.clone().add(V(s * .02, .022, -.012)), at(.28, .22, .056), at(.2, .2, .053), at(.122, .2, .049)], .0052, { mat: 'yellow', sides: 8, fx: 2 });
    for (const [r, q, h] of [[.252, .325, .031], [.114, .2, .0465]]) { a.box(at(r, q, h + .001), [.017, .007, .024], { mat: 'brass', dir: at(1, q, 0).sub(C), up: n, r: .001 }); hex(a, at(r - .007, q, h + .0045), n, .0052, .004); }
    const d = V(-s * .2, .22, .95).normalize(), tip = gland(a, [x, y + .023, z + .02], d, .0115, .046); port(s > 0 ? 'podFeedP' : 'podFeedS', tip, d);
    a.decal([x + s * .0312, y + .021, z], [0, 0, -s], UP, .018, ['600 V'], { style: 'warn' }); }
  a.part(`${side} pod coolant`, 'One helium line in, one out, side by side in the same sleeve.');
  { const q = -.4, p0 = at(.395, q, 0), y = floorPod(Math.abs(p0.x), p0.z), b = V(p0.x, y + .024, p0.z); a.torus(C.clone().addScaledVector(n, .049), n, .103, .0048, { mat: 'cyan', seg: 40, sides: 7, fx: 5 });
    for (const w of [-.055, .055]) a.pipe([at(.103, q + w * 2.2, .049), at(.33, q + w * .6, .049), b.clone().add(V(-s * .012, 0, w * .3))], .0046, { mat: 'cyan', sides: 8, bend: .025, fx: 5 });
    a.box(at(.2775, q, .04), [.036, .014, .014], { mat: 'gun', dir: at(1, q, 0).sub(C), up: n, r: .002 });
    a.box([b.x - s * .012, y + .017, b.z], [.03, .034, .068], { mat: 'gun', r: .003 }); a.box([b.x - s * .012, y + .003, b.z], [.044, .006, .084], { mat: 'gun', r: .001 });
    for (const w of [1, -1]) { const d = V(-s, .12, .2 * w).normalize(), c = V(b.x - s * .025, y + .022, b.z + w * .0165); a.lathe(c, d, [[0, .0115], [.01, .0115], [.01, .009], [.014, .009], [.014, .0125], [.03, .0125], [.034, .009], [.034, .004]], { mat: 'steel', seg: 14 }); port((s > 0 ? 'coldPodP' : 'coldPodS') + (w > 0 ? '' : 'out'), c.clone().addScaledVector(d, .034), d); } }
  a.decal(at(0, 0, .0848), f.clone().negate(), s > 0 ? e.clone().negate() : e, .017, ['DELFT'], { style: 'white' });
}
/** white frames round the windows in the belly, outside the skin: they clamp the edge of the pan and carry the warnings */
function windowFrames(a, env) {
  const skin = (x, z) => env ? Math.min(env.span(x, .06, z)[0], .02) : -.018, DOWN = [0, -1, 0], W = .034, XW = .2995;
  a.part('Belly window frame', 'Clamps the carbon pan round the opening. The coils push the craft up through it.');
  for (const K of [[2.342, .81], [.762, -.77]]) {
    const n = 6, zs = Array.from({ length: n + 1 }, (_, i) => K[0] + (K[1] - K[0]) * i / n);
    for (const s of SIDES) for (let i = 0; i < n; i++) {
      const [z0, z1] = [zs[i], zs[i + 1]], p = z => [s * XW, skin(XW, z) - .003, z]; bar(a, p(z0 + (i ? 0 : .034)), p(z1 - (i < n - 1 ? 0 : .034)), W, .010, { mat: 'white' });
      bar(a, [s * .2825, (skin(.28, z0) + .010) / 2, z0], [s * .2825, (skin(.28, z1) + .010) / 2, z1], .004, .034, { mat: 'slate' });
      for (const f of [.25, .75]) { const z = z0 + (z1 - z0) * f; hex(a, [s * (XW + .004), skin(XW, z) - .008, z], DOWN, .0056, .0035, 'gun'); }
    }
    for (const [z, d] of [[K[0], 1], [K[1], -1]]) { const y = skin(0, z), zc = z + d * .017; if (!(z < 1 && z > .7) || d > 0) bar(a, [-XW - W / 2, y - .003, zc], [XW + W / 2, y - .003, zc], W, .010, { mat: 'white' }); bar(a, [-.2835, (y + .010) / 2, z], [.2835, (y + .010) / 2, z], .004, .034, { mat: 'slate' }); for (let i = 0; i < 8; i++) hex(a, [-.245 + i * .07, y - .008, zc], DOWN, .0056, .0035, 'gun'); }
  }
  for (const [z, t] of [[2.359, 'STRONG FIELD · STAND CLEAR'], [-.787, 'STRONG FIELD · STAND CLEAR']]) a.decal([0, skin(0, z) - .0084, z], [-1, 0, 0], [0, 0, 1], .02, [t], { style: 'warn' });
  for (const s of SIDES) {
    const C = V(s * 1.075, s > 0 ? -.0857 : -.1047, -1.615), n = V(s * .437, 1, .044).normalize(), f = V(0, 0, 1).addScaledVector(n, -n.z).normalize(), e = V(1, 0, 0).addScaledVector(n, -n.x).normalize(), dn = n.clone().negate();
    a.part(`${s > 0 ? 'Port' : 'Starboard'} pod window frame`, 'Round frame under the wingtip. The coil behind it leans outwards, which brings the craft back to the middle.');
    a.lathe(C, n, [[.002, .264], [-.031, .264], [-.033, .266], [-.033, .294], [-.029, .299], [-.018, .299]], { mat: 'white', seg: 64, up: f });
    for (let i = 0; i < 20; i++) { const q = i / 20 * TAU; hex(a, C.clone().addScaledVector(e, Math.cos(q) * .281).addScaledVector(f, Math.sin(q) * .281).addScaledVector(n, -.033), dn, .0052, .0035, 'gun'); }
  }
}
export function buildEmitters(a, { env } = {}) { keelEmitters(a); windowFrames(a, env); inverters(a); for (const s of SIDES) podEmitter(a, s, env); }

/* ============================================================
   08 — field capacitor bank: four graphene cells, two each side of the gyro, under the intake ducts
   ============================================================ */
const XI = .44, XO = .672, XM = (XI + XO) / 2, CY = .15, ZA = -.92, L = .5, RC = .094, STRAPS = [.12, .36];   // cell axes, aft end, length, radius; strap stations from the aft end
const CUT = [75 * PI / 180, 325 * PI / 180];               // the part of the opened cell that is left standing (from port, over the top)

/** a flat panel through four corners, facing n */
const quad = (a, p, n, mat) => { const N = vec(n), c = p.map(vec), g = c[1].clone().sub(c[0]).cross(c[2].clone().sub(c[0])).dot(N) > 0; a.raw(c.flatMap(q => q.toArray()), c.flatMap(() => N.toArray()), g ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2], { mat }); };

function cell(a, x, no, cut) {
  const o = [x, CY, ZA], at = (deg, r, s) => { const t = deg * PI / 180; return V(x + Math.cos(t) * r, CY + Math.sin(t) * r, ZA + s); }, out = deg => V(Math.cos(deg * PI / 180), Math.sin(deg * PI / 180), 0), up = deg => V(-Math.sin(deg * PI / 180), Math.cos(deg * PI / 180), 0);
  const arc = cut ? CUT : null, body = RC - .0025;
  a.part(`Cell ${no} · end caps`, 'Yellow means live: 900 volts between the two ends.');
  const cap = [[0, .034], [0, .066], [.0035, .069], [.0035, .081], [.008, .0925], [.026, .0925], [.028, .0905], [.048, .0905], [.05, .089]];
  a.lathe(o, FWD, cap, { mat: 'yellow', seg: 42 }); a.lathe(o, FWD, cut ? [...cap.map(([s, r]) => [L - s, r]).reverse(), [L - .008, .034], [L - .05, .078], [L - .05, .089]] : cap.map(([s, r]) => [L - s, r]), { mat: 'yellow', seg: cut ? 32 : 42, arc });
  for (const e of [0, 1]) for (let i = 0; i < 10; i++) { const t = (i + .5) / 10 * 360; if (cut && e && (t < 78 || t > 322)) continue; hex(a, at(t, .075, e ? L - .0035 : .0035), e ? FWD : AFT, .0052, .004); }
  // jacket: ribbed for cooling, smooth where straps and plates sit
  a.part(`Cell ${no} · jacket`, 'Ribbed carbon-ceramic sleeve. It holds even if the winding bursts.');
  const ribs = (s0, n, p) => Array.from({ length: n }, (_, i) => [[s0 + i * p, body - .0035], [s0 + i * p + .0028, RC], [s0 + i * p + p - .0028, RC]]).flat();
  const prof = [[.05, body - .0035], ...ribs(.053, 3, .0172), [.1046, body - .0035], [.107, body], [.133, body], [.1345, body - .0035], ...ribs(.1355, 2, .0187), [.1729, body - .0035], [.175, body]];
  const front = [[.305, body], [.306, body - .0035], ...ribs(.3075, 2, .0187), [.3449, body - .0035], [.347, body], [.373, body], [.374, body - .0035], ...ribs(.3755, 4, .0172), [.4443, body - .0035], [.45, body - .0035]];
  if (cut) { a.lathe(o, FWD, prof, { mat: 'white', seg: 38 }); a.lathe(o, FWD, [[.175, body], ...front, [.45, .086], [.175, .086], [.175, body]], { mat: 'white', seg: 28, arc }); a.lathe(o, FWD, [[.175, body], [.175, .086]], { mat: 'white', seg: 12, arc: [CUT[1], CUT[0] + TAU] }); } else a.lathe(o, FWD, [...prof, ...front], { mat: 'white', seg: 38 });

  // terminals at both ends
  a.part(`Cell ${no} · terminals`, 'Ceramic bushing, brass stud.');
  for (const [z, d] of [[ZA, AFT], [ZA + L, FWD]]) { a.lathe([x, CY, z - d[2] * .004], d, [[0, .036], [.005, .036], [.006, .027], [.009, .027], [.0095, .031], [.0125, .031], [.013, .022], [.018, .022], [.018, .009]], { mat: 'ceramic', seg: 20 }); a.lathe([x, CY, z], d, [[.01, .009], [.03, .009], [.03, 0]], { mat: 'brass', seg: 12 }); }

  a.part(`Cell ${no} · straps`, 'Steel bands with T-bolt buckles hold the cell in its saddles at six g.');
  for (const s of STRAPS) {
    const c = cut && s > .2, b = cut ? 92 : 62; a.lathe([x, CY, ZA + s], FWD, [[-.009, body], [-.009, body + .0028], [.009, body + .0028], [.009, body]], { mat: 'gun', seg: 36, arc: c ? CUT : null });
    a.box(at(b, body + .004, s), [.034, .0035, .021], { mat: 'gun', dir: FWD, up: out(b), r: .001 });
    for (const q of [-7.5, 7.5]) a.sweep([at(b + q, body + .0095, s - .0105), at(b + q, body + .0095, s + .0105)], .0052, { mat: 'steel', sides: 8 }); rod(a, at(b - 14, body + .0092, s), at(b + 11, body + .0092, s), .0024, 'steel', 6); hex(a, at(b - 10, body + .0094, s), up(b - 12).negate(), .0058, .006, 'brass');
  }
  // state of charge
  a.part(`Cell ${no} · charge strip`, 'Eight lamps: full at the start line, half in a fast corner.');
  { const d = cut ? 93 : 84; a.box(at(d, body + .003, .24), [.021, .008, .116], { mat: 'dark', dir: FWD, up: out(d), r: .0018 }); for (let i = 0; i < 8; i++) a.box(at(d, body + .0072, .24 + (i - 3.5) * .0132), [.012, .0016, .0102], { mat: 'cyan', dir: FWD, up: out(d), r: 0, fx: 4 }); }
  { const d = 148; a.decal(at(d, body + .0006, .24), FWD, up(d), .03, ['C' + no], { style: 'stencil' }); }
  if (cut) winding(a, x, at, out); else {
    a.part(`Cell ${no} · plates`); const d = 46, p = at(d, body + .0012, .24); a.box(p, [.055, .003, .112], { mat: 'steel', dir: FWD, up: out(d), r: .0008 }); for (const i of [-1, 1]) for (const j of [-1, 1]) hex(a, p.clone().addScaledVector(up(d), i * .0235).add(V(0, 0, j * .0515)).addScaledVector(out(d), .0015), out(d), .0028, .002, 'gun');
    const f = p.clone().addScaledVector(out(d), .0018); a.decal(f.clone().addScaledVector(up(d), .0115), AFT, up(d), .0195, ['FELDKONDENSATOR ' + no, 'CONDENSATEUR · 4.65 kWh'], { style: 'plate' }); a.decal(f.clone().addScaledVector(up(d), -.0115), AFT, up(d), .0195, ['900 V DC', 'LEBENSGEFAHR · DANGER DE MORT'], { style: 'warn' });
  }
}

/** the inside of the opened cell: foil and graphene wound on a mandrel, peeled back layer by layer, then the terminal stack */
function winding(a, x, at, out) {
  const N = 20, r0 = .0855, dr = .0029, s0 = .186, ds = .0084, end = .394, o = [x, CY, ZA], deg = CUT.map(t => t * 180 / PI), gap = [CUT[1], CUT[0] + TAU], MATS = ['carbon', 'copper', 'carbon', 'steel'];
  a.part('Opened cell · winding', 'Graphene between metal foils, 140 metres of it, wound like a carpet.');
  for (let i = 0; i < N; i++) {
    const R = r0 - i * dr, r = R - dr, s = s0 + i * ds, mat = MATS[i % 4];
    a.lathe(o, FWD, [[i ? s - ds : .175, R], [s, R], [s, r]], { mat, seg: 13, arc: gap });
    for (const [d, k] of [[deg[0], -1], [deg[1], 1]]) quad(a, [at(d, r, s), at(d, R, s), at(d, R, end), at(d, r, end)], V(-Math.sin(d * PI / 180) * k, Math.cos(d * PI / 180) * k, 0), mat);
  }
  a.part('Opened cell · mandrel'); a.lathe(o, FWD, [[.33, r0 - N * dr], [.41, r0 - N * dr]], { mat: 'titan', seg: 18 });
  a.part('Opened cell · terminal stack', 'Collector, insulator and springs: they carry 5 kA without a weld.');
  a.lathe(o, FWD, [[end, .02], [end, .0835], [end + .005, .0835], [end + .005, .02]], { mat: 'copper', seg: 30 }); for (let i = 0; i < 6; i++) { const t = -28 + i * 19; a.box(at(t, .057, end + .0065), [.012, .003, .04], { mat: 'brass', dir: out(t), up: FWD, r: 0 }); }
  a.lathe(o, FWD, [[end + .01, .02], [end + .01, .062], [end + .012, .065], [end + .02, .065], [end + .022, .062], [end + .022, .02]], { mat: 'ceramic', seg: 28 });
  for (let i = 0; i < 4; i++) a.lathe(o, FWD, [[end + .025 + i * .0085, i % 2 ? .046 : .026], [end + .032 + i * .0085, i % 2 ? .026 : .046], [end + .034 + i * .0085, i % 2 ? .026 : .046], [end + .027 + i * .0085, i % 2 ? .046 : .026]], { mat: i % 2 ? 'titan' : 'steel', seg: 24 });
  a.lathe(o, FWD, [[end + .02, .017], [L - .002, .017]], { mat: 'brass', seg: 16 }); a.lathe(o, FWD, [[end + .061, .017], [end + .061, .05], [end + .069, .054], [end + .078, .054], [end + .078, .034]], { mat: 'ceramic', seg: 24 });
}

export function buildBank(a) {
  for (const s of SIDES) {
    const n = s > 0 ? 'Port' : 'Starboard', P = (x, y, z) => [s * x, y, z];
    cell(a, s * XI, s > 0 ? 2 : 3, false); cell(a, s * XO, s > 0 ? 1 : 4, s > 0);

    a.part(`${n} cooling plate`, 'Helium channels under the cells. They stay cold even at full discharge.');
    a.plate([0, .039, 0], [0, 0, 1], [1, 0, 0], [[-.905, .338], [-.44, .338], [-.44, .345], [-.366, .345], [-.366, .425], [-.44, .425], [-.44, .752], [-.462, .775], [-.885, .775], [-.905, .755]].map(([z, x]) => [z, s * x]), .01, { mat: 'grey' });
    a.sweep(a.route([P(.335, .053, -.862), P(.352, .053, -.862), P(.352, .053, -.893), P(.767, .053, -.893), P(.767, .053, -.452), P(.352, .053, -.452), P(.352, .053, -.47), P(.335, .053, -.47)], .014), .0042, { mat: 'cyan', sides: 7, fx: 5 });
    for (const [x, z] of [[.767, -.84], [.767, -.68], [.767, -.5], [.6, -.893], [.48, -.893]]) a.box(P(x, .053, z), x > .7 ? [.014, .009, .012] : [.012, .009, .014], { mat: 'steel', r: .001 });
    a.lathe(P(.341, .053, -.47), [-s, 0, 0], [[0, .009], [.008, .009], [.008, .0065], [.014, .0065]], { mat: 'steel', seg: 6 });
    { const d = V(-s * .72, .55, -.42).normalize(), c = V(...P(.338, .053, -.862)); a.lathe(c, d, [[0, .0085], [.008, .0085], [.008, .0068], [.012, .0068], [.012, .0102], [.026, .0102], [.029, .0078], [.029, .003]], { mat: 'steel', seg: 12 }); port(s > 0 ? 'coldBankIn' : 'coldBankOut', c.addScaledVector(d, .029), d); }

    a.part(`${n} saddles`, 'Forged cradles, bolted through to the keel pan.');
    const S = .0953, scoop = (cx, a0, a1) => Array.from({ length: 13 }, (_, i) => { const t = (a0 + (a1 - a0) * i / 12) * PI / 180; return [cx + Math.cos(t) * S, CY + Math.sin(t) * S]; });
    const sad = [[XI - .104, .049], [XO + .104, .049], [XO + .104, .11], ...scoop(XO, -24.8, -215), ...scoop(XI, 35, -155.2), [XI - .104, .11]];
    for (const q of STRAPS) { const z = ZA + q; a.plate([0, 0, z - .012], [1, 0, 0], UP, s > 0 ? sad : sad.map(([x, y]) => [-x, y]).reverse(), .024, { mat: 'titan', holes: [XI - .083, XI + .083, XO - .083, XO + .083].map(x => [[x - .009, .056], [x + .009, .056], [x + .006, .074], [x - .006, .074]].map(([u, v]) => [s * u, v])).map(h => s > 0 ? h.reverse() : h) });
      for (const x of [XI - .09, XM, XO + .09]) for (const e of [-1, 1]) { a.box(P(x, .053, z + e * .02), [.03, .008, .018], { mat: 'titan', r: .001 }); hex(a, P(x, .057, z + e * .021), UP, .0062, .005); } }

    // forward face: stud → link → fuse → riser → contactor
    a.part(`${n} fuses`, 'One per cell. A fault in one leaves three to land on.');
    for (const e of [-1, 1]) {
      const F = u => s * (XM + e * u); lam(a, [F(.128), CY, ZA + L + .021], [F(.066), CY, ZA + L + .021], .026, .008, { up: FWD }); hex(a, [F(.116), CY, ZA + L + .026], FWD, .0125, .008, 'brass');
      a.lathe([F(.078), CY, ZA + L + .038], [s * -e, 0, 0], [[0, 0], [0, .0125], [.009, .0125], [.009, .0155], [.043, .0155], [.043, .0125], [.052, .0125], [.052, 0]], { mat: 'ceramic', seg: 18 });
      for (const u of [.0735, .0305]) { a.lathe([F(u) + s * e * .0055, CY, ZA + L + .038], [s * -e, 0, 0], [[0, .013], [0, .0138], [.0095, .0138], [.0095, .013]], { mat: 'steel', seg: 18 }); a.box([F(u), CY, ZA + L + .0275], [.013, .02, .009], { mat: 'brass', r: .001 }); }
      a.lathe([F(.0535), CY, ZA + L + .038], [s * -e, 0, 0], [[0, .0158], [.004, .0158]], { mat: 'red', seg: 18 });
    }
    a.part(`${n} bus bar`, 'Laminated copper joins the two cells and feeds the contactor.');
    lam(a, P(XM, .124, ZA + L + .021), P(XM, .262, ZA + L + .021), .046, .009, { up: FWD }); for (const y of [.134, .166, .246]) for (const e of [-1, 1]) hex(a, P(XM + e * .013, y, ZA + L + .0255), FWD, .0062, .0045);
    // aft: the two cells share the charge from the engine
    lam(a, P(XI - .022, CY, ZA - .021), P(XO + .022, CY, ZA - .021), .03, .009, { up: FWD });
    a.part(`${n} aft terminals`, 'Charge comes in from the engine here. The red caps are the charging posts: in the pits they fill the bank in ninety seconds.');
    for (const [x, name] of [[XI, s > 0 ? 'bankChargeP' : 'bankChargeS'], [XO, null]]) { a.lathe(P(x, CY, ZA - .025), AFT, [[0, .022], [.004, .022], [.004, 0]], { mat: 'gun', seg: 6 }); if (name) { const tip = gland(a, P(x, CY, ZA - .028), AFT, .0145, .042); port(name, tip, AFT); } else { a.lathe(P(x, CY, ZA - .029), AFT, [[0, .0185], [.004, .0185], [.004, .0165], [.026, .0165], [.03, .0135], [.03, 0]], { mat: 'red', seg: 24 }); a.fins(P(x, CY, ZA - .046), [.004, .036, .014], 1, [0, 0, 0], { mat: 'red' }); } }
    for (const x of [XM - .03, XM + .03]) hex(a, P(x, CY, ZA - .0255), AFT, .0062, .0045);

    a.part(`${n} contactor`, 'The switch that joins the cells to the craft. It opens in one millisecond.');
    const zc = -.475, bx = .118, bz = .12, by = .262;
    a.box(P(XM, by - .003, zc), [bx, .038, bz], { mat: 'slate', r: .004 }); a.box(P(XM, by + .018, zc), [bx + .006, .006, bz + .006], { mat: 'shell', r: .0018 }); for (const i of [-1, 1]) for (const j of [-1, 0, 1]) hex(a, P(XM + i * .0535, by + .021, zc + j * .0535), UP, .0042, .003, 'gun');
    for (let i = 0; i < 5; i++) for (const e of [-1, 1]) a.box(P(XM + e * (bx / 2 + .001), by - .004, zc + .012 - i * .013), [.005, .026, .005], { mat: 'slate', r: 0 });
    a.box(P(XM, .2375, -.492), [.05, .005, .176], { mat: 'gun', r: .001 }); a.box(P(XM, .22, ZA + STRAPS[1]), [.05, .031, .022], { mat: 'gun', r: .002 }); hex(a, P(XM, .24, -.568), UP, .0055, .0045);   // cradle: rear end on the saddle post
    a.box(P(XM, .143, -.4305), [.03, .188, .007], { mat: 'gun', r: .001 }); a.box(P(XM, .053, -.436), [.03, .008, .03], { mat: 'gun', r: .001 });                             // front bracket, up between the cells
    a.box(P(XM, by - .004, zc + bz / 2 + .004), [.054, .03, .01], { mat: 'ceramic', r: .0015 });
    for (let i = 0; i < 3; i++) { a.lathe([s * XM + .036, by + .021, zc + .026 - i * .018], UP, [[0, .0055], [.002, .0055], [.002, .004], [.004, .003], [.0045, 0]], { mat: 'cyan', seg: 10, fx: 4 }); }
    a.decal([s * XM - .012, by + .0212, zc], AFT, [-1, 0, 0], .021, ['BRUSSEL', 'SCHÜTZ · CONTACTEUR'], { style: 'blue' });

    // terminal board: everything that leaves forwards
    a.part(`${n} terminal board`, s > 0 ? 'Two cables forward to the inverters, one to the breaker box.' : 'Ties the starboard pair to the port pair.');
    const xt = .386, zt = -.371, top = s > 0 ? .244 : .2; a.box(P(xt, (.049 + top) / 2, zt), [.074, top - .049, .007], { mat: 'dark', r: .0015 }); a.box(P(xt, .055, zt - .013), [.074, .012, .02], { mat: 'gun', r: .001 }); for (const e of [-1, 1]) { hex(a, P(xt + e * .025, .061, zt - .013), UP, .0055, .0045); hex(a, P(xt + e * .03, .062, zt + .0035), FWD, .0048, .0035); hex(a, P(xt + e * .03, top - .008, zt + .0035), FWD, .0048, .0035); }
    lam(a, P(XM - .02, by - .002, ZA + L + .0335), P(xt - .012, by - .002, ZA + L + .0335), .022, .008, { up: FWD }); lam(a, P(xt, by + .009, ZA + L + .0395), P(xt, .1, ZA + L + .0395), .024, .006, { up: FWD });
    a.box(P(XM - .014, by - .002, ZA + L + .0245), [.022, .022, .016], { mat: 'yellow', r: .001 }); hex(a, P(XM - .014, by - .002, ZA + L + .0375), FWD, .0062, .0045); hex(a, P(xt, by - .002, ZA + L + .0425), FWD, .0068, .005);
    if (s > 0) {
      for (const [y, name] of [[.186, 'bankToKeel1'], [.129, 'bankToKeel2']]) { a.box([xt, y, zt + .005], [.05, .046, .006], { mat: 'gun', r: .001 }); for (const i of [-1, 1]) for (const j of [-1, 1]) hex(a, [xt + i * .0195, y + j * .0175, zt + .008], FWD, .0032, .0025); port(name, gland(a, [xt, y, zt + .008], FWD, .0142, .044), FWD); }
      { const d = V(-.25, .7, .66).normalize(), b = V(xt - .008, .226, zt + .008); a.box([xt - .008, .226, zt + .007], [.034, .026, .012], { mat: 'gun', r: .003 }); port('bankAux', gland(a, b, d, .0098, .04), d); }
    } else a.decal([-xt, .16, zt + .0035], [1, 0, 0], UP, .03, ['900 V DC'], { style: 'warn' });
  }

  // cross-tie: a tray from board to board, in the gap behind frame F5
  a.part('Cross-tie', 'Lets the port and starboard cells share the load, so the craft stays level.');
  const zy = -.322; a.box([0, .1255, zy], [.7, .003, .046], { mat: 'grey', r: 0 }); for (const e of [-1, 1]) bar(a, [-.35, .131, zy + e * .0215], [.35, .131, zy + e * .0215], .003, .014, { mat: 'grey' }); for (const s of SIDES) { a.box([s * .3515, .135, -.3445], [.004, .03, .061], { mat: 'gun', r: 0 }); hex(a, [s * .3495, .144, zy - .004], [-s, 0, 0], .0045, .0035); }
  const end = s => [[s * .3, .1395, -.331], [s * .3265, .139, -.341], [s * .334, .13, -.378], [s * .352, .1135, -.3905], [s * .376, .1085, -.3925]];
  a.cable([...end(-1).reverse(), [-.15, .1395, -.331], [.15, .1395, -.331], ...end(1)], .0108, { mat: 'yellow', sides: 10, fx: 2, tension: .4 }); for (const s of SIDES) { a.box([s * .382, .1085, -.3895], [.024, .02, .008], { mat: 'brass', r: .001 }); hex(a, [s * .386, .1085, -.3855], FWD, .006, .005); }
  for (const x of [-.24, -.08, .08, .24]) { a.sweep([V(x, .127, zy - .021), V(x, .1445, zy - .021), V(x, .1515, zy - .014), V(x, .1515, zy - .003), V(x, .1425, zy + .006), V(x, .1415, zy + .019), V(x, .127, zy + .0205)], .0028, { mat: 'gun', sides: 5 }); }
  a.part('Coolant crossover'); a.sweep(a.route([[-.34, .053, -.47], [-.326, .053, -.47], [-.326, .053, -.3075], [-.326, .134, -.3075], [.326, .134, -.3075], [.326, .053, -.3075], [.326, .053, -.47], [.34, .053, -.47]], .016), .0055, { mat: 'cyan', sides: 8, fx: 5 });

  a.part('Service plug', 'Pull this first. It splits the bank, and nothing on board is live any more.');
  { const p = [XM + .0595, .2625, -.442], X1 = [1, 0, 0]; a.lathe(p, X1, [[0, .0145], [.005, .0145], [.005, .0115], [.012, .0115]], { mat: 'gun', seg: 18 }); a.lathe(p, X1, [[.012, .0125], [.024, .0125], [.026, .011], [.026, 0]], { mat: 'red', seg: 18 });
    a.sweep(a.route([[p[0] + .022, p[1], p[2] - .019], [p[0] + .046, p[1], p[2] - .019], [p[0] + .046, p[1], p[2] + .019], [p[0] + .022, p[1], p[2] + .019]], .012), .0042, { mat: 'red', sides: 8 }); a.box([p[0] + .02, p[1], p[2]], [.009, .012, .044], { mat: 'red', r: .002 });
    a.cable([[p[0] + .046, p[1] - .002, p[2] - .008], [p[0] + .043, p[1] - .0155, p[2] - .024], [p[0] + .024, p[1] - .015, p[2] - .046], [p[0] + .008, p[1] - .002, p[2] - .058]], .0013, { mat: 'steel', sides: 5 }); a.torus([p[0] + .006, p[1], p[2] - .059], [0, 0, 1], .0042, .0012, { mat: 'steel', seg: 12, sides: 5 }); }
}
