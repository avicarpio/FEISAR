/* Control and defence — Warszawa and Athens.
   Armacall VII flight computer (03), its two outrigger cannons (06) and the Garrett VR-9 shield generator (10). */
import * as THREE from 'three';
import { Asm, V, vec, frame } from './../kit.js';

const TAU = Math.PI * 2, UP = [0, 1, 0], FWD = [0, 0, 1];
/** Where the lead's cables start: [tip, direction the cable leaves]. */
export const PORTS = {};
const port = (name, p, d) => { const q = vec(p), w = vec(d).normalize(); PORTS[name] = [q.toArray().map(v => +v.toFixed(4)), w.toArray().map(v => +v.toFixed(4))]; };

/* ---------------- shared hardware ---------------- */
/** Round keyed connector: square flange, shell, ribbed collar with its white key mark, backshell, boot.
 *  `elbow` turns the backshell through 90° towards that direction. Returns [tip, direction]. */
function plug(a, p, dir, r, { elbow = null, boot = 'rubber', key = UP } = {}) {
  const w = vec(dir).normalize(), o = vec(p), at = s => o.clone().addScaledVector(w, s * r), [u, v] = frame(w, key);
  a.box(at(.12), [r * 2.7, r * 2.7, r * .24], { mat: 'steel', dir: w, up: v, r: r * .06 });
  for (const i of [-1, 1]) for (const j of [-1, 1]) a.lathe(at(.24).addScaledVector(u, i * r * 1.08).addScaledVector(v, j * r * 1.08), w, [[0, r * .2], [r * .14, r * .2], [r * .14, 0]], { mat: 'gun', seg: 6 });
  a.lathe(at(.24), w, [[0, r], [r * .5, r], [r * .5, r * 1.18], [r * .62, r * 1.24], [r * .78, r * 1.24], [r * .82, r * 1.16], [r * .92, r * 1.16], [r * .96, r * 1.24], [r * 1.12, r * 1.24], [r * 1.24, r * 1.16], [r * 1.24, r * .8], [r * 1.5, r * .74], [r * 1.5, 0]], { mat: 'gun', seg: 12 });
  a.box(at(1.11).addScaledVector(v, r * 1.23), [r * .22, r * .12, r * .6], { mat: 'white', dir: w, up: v, r: 0 });
  if (!elbow) { a.lathe(at(1.74), w, [[0, r * .62], [r * .9, r * .54], [r * 1, r * .44], [r * 1, 0]], { mat: boot, seg: 12 }); return [at(2.6), w]; }
  const e = vec(elbow).normalize(), c = at(2.35);
  a.pipe([at(1.7), c, c.clone().addScaledVector(e, r * 1.35)], r * .6, { mat: 'gun', bend: r * .8, sides: 10 });
  a.lathe(c.clone().addScaledVector(e, r * 1.2), e, [[0, r * .74], [r * .35, r * .74], [r * .35, r * .58], [r * 1.3, r * .44], [r * 1.3, 0]], { mat: boot, seg: 12 });
  return [c.clone().addScaledVector(e, r * 2.4), e];
}
/** Sheet panel between four corners (loop order), thickness t behind it */
function slab(a, q, t, opt) {
  const P = q.map(vec), n = P[1].clone().sub(P[0]).cross(P[3].clone().sub(P[0])).add(P[3].clone().sub(P[2]).cross(P[1].clone().sub(P[2]))).normalize(), B = P.map(p => p.clone().addScaledVector(n, -t)), pos = [], nor = [], idx = []; let k = 0;
  const face = (l, m) => { for (const p of l) { pos.push(p.x, p.y, p.z); nor.push(m.x, m.y, m.z); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3); k += 4; };
  face(P, n); face([...B].reverse(), n.clone().negate());
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; face([P[j], P[i], B[i], B[j]], P[j].clone().sub(P[i]).cross(n).normalize()); }
  return a.raw(pos, nor, idx, opt);
}
/** hex bolt head (lighter than the kit's: these systems carry four hundred of them) */
const bolt = (a, p, d, s = .006, mat = 'steel') => a.lathe(p, d, s < .0055 ? [[0, s], [s * .85, s * .94], [s * .85, 0]] : [[0, s], [s * .75, s], [s * .95, s * .78], [s * .95, 0]], { mat, seg: 6 });
/** clamp band: a ring seen from outside only */
const hoop = (a, c, d, r0, r1, w, mat, seg = 12) => { const k = vec(d).normalize(); return a.lathe(vec(c).addScaledVector(k, -w / 2), k, [[0, r0], [0, r1], [w, r1], [w, r0]], { mat, seg }); };
/** wire spring, eight points a turn */
function spring(a, o, axis, R, r, len, turns) { const [u, v, w] = frame(axis), O = vec(o), n = turns * 8, pts = []; for (let i = 0; i <= n; i++) { const q = i / 8 * TAU; pts.push(O.clone().addScaledVector(w, len * i / n).addScaledVector(u, Math.cos(q) * R).addScaledVector(v, Math.sin(q) * R)); } return a.sweep(pts, r, { mat: 'steel', sides: 4 }); }
/** short smooth lead with an exact number of points */
const wire = (a, ctrl, r, n, opt) => a.sweep(new THREE.CatmullRomCurve3(ctrl.map(vec)).getSpacedPoints(n), r, { mat: 'white', sides: 6, fx: 6, ...opt });
/** interlocked steel conduit: one crest every `pitch` */
function conduit(a, ctrl, r, pitch, opt) { const c = new THREE.CatmullRomCurve3(ctrl.map(vec)), n = Math.round(c.getLength() / pitch), k = r => (s, l) => r * [1.07, 1.07, .9][Math.round(s * n * 3) % 3]; return a.sweep(c.getSpacedPoints(n * 3), k(r), { mat: 'steel', sides: 8, ...opt }); }
/** small upright can: capacitor, stud, lamp */
const can = (a, p, d, r, h, mat, seg = 8, fx = 0) => a.lathe(p, d, [[0, r], [h * .92, r], [h, r * .8], [h, 0]], { mat, seg, fx });

/* =====================================================================================
   03  ARMACALL VII — open rack on a shock tray. Cards slide in from above, plug into the
   backplane under them; two fans pull air up past them into the duct and out of the deck louvre.
   ===================================================================================== */
const ZF = 2.36, ZA = 1.7, W = .24, YB = .145, YT = .6;                       // chassis: forward and aft face, half width, bottom, top
const SLOT = [2.292, 2.207, 2.122, 2.037, 1.952, 1.867], C0 = .203, C1 = .545;  // card planes, card foot and head
const xz = (a, y, out, t, o) => a.plate([0, y, 0], [1, 0, 0], [0, 0, -1], out.map(([x, z]) => [x, -z]), t, { ...o, holes: (o.holes || []).map(h => Array.isArray(h) ? h.map(([x, z]) => [x, -z]) : { ...h, c: [h.c[0], -h.c[1]] }) });
const xy = (a, z, out, t, o) => a.plate([0, 0, z], [1, 0, 0], UP, out, t, o);
const at2 = (l, x, y) => l.map(p => [p[0] + x, p[1] + y]);

/** one plug-in card; components sit on its forward face */
function card(a, z, kind, name, note, label) {
  const weapons = kind === 'weapons', f = z + .0025, chip = (x, y, w, h, t = .005, m = 'black') => { a.box([x, y, f + .001], [w + .006, h * .84, .002], { mat: 'steel', r: 0 }); a.box([x, y, f + t / 2 + .001], [w, h, t], { mat: m, r: 0 }); };
  const trace = (x0, y0, x1, y1) => { const m = [(x0 + x1) / 2, (y0 + y1) / 2]; a.box([m[0], m[1], f + .0003], [Math.max(.0014, Math.abs(x1 - x0)), Math.max(.0014, Math.abs(y1 - y0)), .0008], { mat: 'gold', r: 0 }); };
  const sink = (x, y, w, h, n, d = .024, m = 'steel') => { a.box([x, y, f + .004], [w, h, .008], { mat: m, r: 0 }); for (let i = 0; i < n; i++) a.box([x + (i - (n - 1) / 2) * (w - .006) / (n - 1), y, f + .008 + d / 2], [.0032, h, d], { mat: m, r: 0 }); };
  a.part(name, note);
  xy(a, z - .0025, [[-.18, C0], [.176, C0], [.18, C0 + .004], [.18, .226], [.212, .226], [.214, .228], [.214, .535], [.204, C1], [-.204, C1], [-.214, .535], [-.214, .228], [-.212, .226], [-.18, .226]], .005, { mat: 'pcb' });
  for (const s of [-1, 1]) for (let i = 0; i < 10; i++) a.box([s * (.018 + i * .0164), .2135, z], [.0112, .017, .0066], { mat: 'gold', r: 0 });   // edge contacts
  // stiffener with the two ejector levers, wedge locks in the guides
  a.box([0, .547, z + .001], [.35, .016, .017], { mat: weapons ? 'red' : 'white', r: .002 });
  for (const x of [-.13, -.045, .045, .13]) bolt(a, [x, .547, z + .0095], FWD, .0038, 'gun');
  for (const s of [-1, 1]) {
    a.plate([s * .2, .547, z - .006], [s, 0, 0], UP, [[-.02, -.008], [.012, -.013], [.016, -.006], [.012, .006], [.03, .02], [.027, .026], [.002, .014], [-.02, .008]], .012 * 1, { mat: weapons ? 'red' : 'dark' });
    a.cyl([s * .2, .547, z - .013], [s * .2, .547, z + .013], .0042, { mat: 'steel', seg: 8 });
    for (let k = 0; k < 3; k++) a.box([s * .2055, .285 + k * .093, z + .0065], [.012, .086, .008], { mat: 'titan', r: 0 });
  }
  for (let i = 0; i < 3; i++) a.box([.168 - i * .013, .547, z + .0102], [.007, .007, .003], { mat: 'screen', r: 0, fx: 4 });
  if (kind === 'flight') {
    sink(-.02, .425, .15, .12, 13); chip(.108, .5, .052, .03, .006, 'gold');
    for (let i = 0; i < 4; i++) chip(.105, .45 - i * .024, .05, .017); for (let i = 0; i < 3; i++) chip(-.135, .48 - i * .04, .05, .028);
    for (let i = 0; i < 5; i++) can(a, [.176, .49 - i * .019, f], FWD, .0068, .02, i % 2 ? 'gun' : 'steel');
    chip(.03, .3, .06, .04, .007); chip(-.06, .3, .06, .04, .007); a.box([.105, .305, f + .006], [.036, .046, .012], { mat: 'steel', r: .002 }); a.box([-.142, .29, f + .008], [.044, .03, .016], { mat: 'black', r: .002 });
    for (let i = 0; i < 5; i++) { trace(.09 + i * .005, .228, .09 + i * .005, .28); trace(-.06 + i * .005, .228, -.06 + i * .005, .278); trace(.13, .36 + i * .022, .165, .36 + i * .022); }
    trace(.16, .24, .16, .36); trace(.165, .24, .165, .39); trace(-.09, .345, .06, .345); trace(-.09, .352, .06, .352);
  } else if (kind === 'field') {
    // four half-bridges with their chokes: the drivers of the four emitters
    for (let i = 0; i < 4; i++) { const x = -.135 + i * .088; sink(x, .475, .066, .07, 6, .02, 'gun'); a.torus([x, .39, f + .012], FWD, .02, .0085, { mat: 'copper', seg: 18, sides: 5 }); can(a, [x, .39, f], FWD, .008, .02, 'ceramic'); can(a, [x + .032, .395, f], FWD, .009, .026, 'steel'); chip(x, .33, .036, .026); for (let k = 0; k < 4; k++) trace(x - .012 + k * .008, .228, x - .012 + k * .008, .31); }
    a.box([.0, .432, f + .003], [.36, .007, .006], { mat: 'yellow', r: 0 }); a.box([.0, .29, f + .004], [.09, .034, .008], { mat: 'gold', r: 0 });
  } else if (weapons) {
    for (const x of [-.12, -.055]) { a.cyl([x, .3, f + .02], [x, .43, f + .02], .019, { mat: 'steel', seg: 14 }); hoop(a, [x, .32, f + .02], UP, .018, .0205, .02, 'yellow', 14); a.box([x, .365, f + .008], [.044, .02, .012], { mat: 'dark', r: 0 }); }
    for (let i = 0; i < 4; i++) { a.box([.03 + (i % 2) * .052, .47 - (i >> 1) * .048, f + .012], [.044, .038, .024], { mat: i ? 'white' : 'orange', r: .002 }); for (let k = 0; k < 2; k++) trace(.022 + (i % 2) * .052 + k * .014, .33, .022 + (i % 2) * .052 + k * .014, .4); }
    a.cyl([.15, .47, f], [.15, .47, f + .016], .017, { mat: 'steel', seg: 16 }); a.box([.15, .47, f + .021], [.006, .028, .012], { mat: 'red', r: 0 });     // arming key
    chip(.055, .295, .1, .046, .007); chip(.15, .39, .036, .036); chip(.15, .32, .036, .05); chip(-.09, .48, .08, .03); for (let i = 0; i < 6; i++) trace(.02 + i * .012, .228, .02 + i * .012, .272);
  } else {
    // screened radio cans with their coax sockets
    for (const [x, y, w, h] of [[-.12, .45, .12, .12], [.012, .45, .11, .12], [-.12, .305, .12, .1]]) { a.box([x, y, f + .008], [w, h, .016], { mat: 'steel', r: .002 }); a.box([x, y, f + .0165], [w - .022, h - .022, .002], { mat: 'titan', r: 0 }); for (const i of [-1, 1]) for (const j of [-1, 1]) can(a, [x + i * (w / 2 - .006), y + j * (h / 2 - .006), f + .016], FWD, .0028, .002, 'gun', 6); }
    for (let i = 0; i < 4; i++) { can(a, [.105, .495 - i * .03, f], FWD, .009, .014, 'gold', 10); can(a, [.105, .495 - i * .03, f + .014], FWD, .0036, .006, 'gold', 6); trace(.07, .495 - i * .03, .1, .495 - i * .03); }
    for (let i = 0; i < 4; i++) chip(.16, .5 - i * .034, .042, .024); chip(.02, .3, .07, .07, .006, 'gold'); chip(.12, .32, .06, .04, .007); for (let i = 0; i < 6; i++) trace(-.005 + i * .01, .228, -.005 + i * .01, .262);
  }
  // solder side: a handful of drivers and the stiffening cross
  a.box([0, .4, z - .005], [.4, .007, .005], { mat: 'titan', r: 0 }); for (const x of [-.13, 0, .13]) for (const y of [.46, .32]) a.box([x, y, z - .0045], [.05, .028, .004], { mat: 'black', r: 0 });
  for (const x of [-.16, -.09, -.035, .035, .09, .17]) for (const y of [.5, .275]) a.box([x, y, z - .003], [.004, .05, .0018], { mat: 'gold', r: 0 });
  a.decal([kind === 'telemetry' ? .055 : .115, .5245, z + .003], [1, 0, 0], UP, .011, [label], { style: 'white' });
}

export function buildArmacall(a) {
  /* tray and shock mounts */
  a.part('Shock tray', 'Two rails bolted from frame to frame. The rack hangs between them.');
  for (const s of [-1, 1]) {
    a.beam([s * .305, .148, 2.455], [s * .305, .148, 1.591], .04, .03, { mat: 'titan', r: .004 });
    for (let i = 0; i < 9; i++) bolt(a, [s * .3255, .148, 2.4 - i * .0935], [s, 0, 0], .0054, 'gun');
    const P = l => l.map(([x, y]) => [s * x, y]);
    xy(a, 2.451, P([[.283, .131], [.327, .131], [.343, .23], [.34, .31], [.312, .31], [.283, .19]]), .01, { mat: 'gun', holes: [{ c: [s * .306, .178], r: .009 }] });
    xy(a, 1.585, P([[.283, .131], [.327, .131], [.343, .212], [.405, .24], [.402, .305], [.366, .31], [.283, .2]]), .01, { mat: 'gun', holes: [{ c: [s * .31, .185], r: .011 }] });
    for (const [x, y] of [[.326, .285], [.324, .245]]) bolt(a, [s * x, y, 2.451], [0, 0, -1], .0065); for (const [x, y] of [[.387, .285], [.385, .252]]) bolt(a, [s * x, y, 1.595], FWD, .0065);
  }
  for (const z of [2.3, 1.76]) { a.beam([-.288, .137, z], [.288, .137, z], .022, .008, { mat: 'gun' }); }
  a.part('Shock mounts', 'Four rubber cones. They stop a hard landing from reaching the computers.');
  for (const s of [-1, 1]) for (const z of [2.3, 1.76]) {
    a.lathe([s * .3, .163, z], UP, [[0, .024], [.004, .024], [.006, .021], [.013, .017], [.017, .019], [.021, .017], [.028, .014], [.028, 0]], { mat: 'rubber', seg: 12 });
    a.lathe([s * .3, .163, z], UP, [[0, .027], [.004, .027], [.004, .02]], { mat: 'steel', seg: 14 }); a.lathe([s * .3, .19, z], UP, [[0, .02], [.004, .02], [.004, 0]], { mat: 'steel', seg: 16 });
    a.box([s * .273, .198, z], [.082, .008, .05], { mat: 'shell', r: 0 }); a.box([s * .247, .215, z], [.012, .04, .044], { mat: 'shell', r: 0 }); bolt(a, [s * .3, .202, z], UP, .009); for (const q of [-.013, .013]) bolt(a, [s * .253, .222, z + q], [s, 0, 0], .0045, 'gun');
  }
  /* chassis: tray, sills, posts, end walls; the port side is open */
  a.part('Machined chassis', 'Milled from one billet of aluminium. The port side stays open for service.');
  a.box([0, YB + .005, (ZF + ZA) / 2], [W * 2, .01, ZF - ZA], { mat: 'shell', r: .002 });
  for (const s of [-1, 1]) { a.box([s * (W - .005), .172, (ZF + ZA) / 2], [.01, .055, ZF - ZA - .004], { mat: 'shell', r: .002 }); a.box([s * (W - .007), YT - .009, (ZF + ZA) / 2], [.014, .018, ZF - ZA - .004], { mat: 'shell', r: .002 }); }
  a.box([W - .006, .39, 2.08], [.01, .39, .014], { mat: 'shell', r: .002 });
  for (const [z0, k] of [[ZF - .012, 1], [ZA, -1]]) {
    const top = k > 0 ? .335 : .425, win = at2(Asm.rect(.39, YT - .022 - top, .018), 0, (YT - .022 + top) / 2);
    xy(a, z0, at2(Asm.rect(W * 2, YT - YB, .01), 0, (YT + YB) / 2), .012, { mat: 'shell', holes: [win], ch: .0015 });
    const zo = z0 + (k > 0 ? .012 : 0); for (const x of [-.225, .225]) for (const y of [.17, .32, .45, .585]) bolt(a, [x, y, zo], [0, 0, k], .0055, 'gun');
    a.box([0, top - .012, zo + k * .003], [.42, .006, .006], { mat: 'shell', r: 0 }); a.box([0, .166, zo + k * .003], [.42, .006, .006], { mat: 'shell', r: 0 });
  }
  a.plate([-W + .008, 0, 0], [0, 0, 1], UP, [[ZA + .012, .2], [ZF - .012, .2], [ZF - .012, .582], [ZA + .012, .582]], .006, { mat: 'shell', holes: [...SLOT.slice(0, 5)].map(z => at2(Asm.rect(.03, .26, .013), z - .0425, .39)) });
  for (let i = 0; i < 8; i++) bolt(a, [W, .588, 2.33 - i * .086], [1, 0, 0], .0045, 'gun');
  a.part('Card guides', 'Nylon channels. A card slides down until its gold contacts seat.');
  for (const z of SLOT) for (const s of [-1, 1]) for (const [y0, y1] of [[.2, .285], [.5, .582]]) { for (const q of [-.0075, .0115]) a.box([s * .2215, (y0 + y1) / 2, z + q], [.017, y1 - y0, .004], { mat: 'white', r: 0 }); a.box([s * .2285, (y0 + y1) / 2, z + .002], [.004, y1 - y0, .02], { mat: 'white', r: 0 }); }
  a.part('Backplane', 'Joins the six cards, so any two computers can overrule the third.');
  xz(a, .176, [[-.225, 1.722], [.225, 1.722], [.225, 2.342], [-.225, 2.342]], .006, { mat: 'pcb' });
  for (const z of SLOT) { a.box([0, .193, z], [.384, .022, .02], { mat: 'black', r: 0 }); for (const s of [-1, 1]) a.box([s * .2, .188, z], [.012, .012, .02], { mat: 'steel', r: 0 }); }
  for (let i = 0; i < 5; i++) for (let k = 0; k < 7; k++) a.box([-.03 + k * .03, .1826, SLOT[i] - .0425], [.0022, .001, .062], { mat: 'gold', r: 0 });
  for (const x of [-.215, .215]) for (const z of [1.735, 2.08, 2.33]) { bolt(a, [x, .182, z], UP, .0055); }
  for (const z of [2.249, 2.164, 2.079]) can(a, [.196, .182, z], UP, .008, .022, 'steel');

  /* the six cards */
  const three = 'Three identical computers fly the craft and vote 4,000 times a second.';
  ['A', 'B', 'C'].forEach((n, i) => card(a, SLOT[i], 'flight', `Flight computer ${n}`, three, `FLIGHT ${n}`));
  card(a, SLOT[3], 'field', 'Field control card', 'Sets the current in each of the four emitters.', 'FIELD 4 CH');
  card(a, SLOT[4], 'weapons', 'Weapons card', 'Fires nothing until its key is turned and all three computers agree.', 'WEAPONS');
  card(a, SLOT[5], 'telemetry', 'Telemetry card', 'Frankfurt radio set: sends every reading to the pit wall.', 'TELEMETRY');
  a.part('Voting links', 'Optical jumpers: each flight computer checks the other two.');
  for (const x of [.075, .092]) for (const i of [0, 1]) { const z = SLOT[i], q = SLOT[i + 1]; wire(a, [[x, .556, z], [x, .578, z - .012], [x, .586, (z + q) / 2], [x, .578, q + .012], [x, .556, q]], .0034, 16); }
  for (const x of [.075, .092]) for (const z of SLOT.slice(0, 3)) a.box([x, .559, z], [.012, .01, .012], { mat: 'gun', r: 0 });

  /* power supply, aft bay */
  a.part('Power supply', 'Turns bank voltage into clean 28 V for the cards: 1.8 kW.');
  a.box([-.004, .372, 1.77], [.42, .34, .094], { mat: 'slate', r: .004 }); a.box([.209, .372, 1.77], [.007, .33, .086], { mat: 'grey', r: .002 });
  for (const y of [.22, .525]) for (const z of [1.735, 1.805]) bolt(a, [.2125, y, z], [1, 0, 0], .0045, 'gun');
  for (let i = 0; i < 6; i++) a.box([.213, .505 - i * .011, 1.77], [.002, .005, .05], { mat: 'black', r: 0 });
  a.box([.218, .355, 1.752], [.014, .036, .02], { mat: 'black', r: .002 }); a.box([.228, .36, 1.752], [.012, .008, .009], { mat: 'white', r: 0 }); can(a, [.212, .355, 1.792], [1, 0, 0], .005, .005, 'screen', 8, 4);
  for (let i = 0; i < 16; i++) a.box([-.172 + i * .0225, .49, 1.7215], [.008, .1, .003], { mat: 'black', r: 0 }); a.box([0, .405, 1.721], [.4, .004, .004], { mat: 'grey', r: 0 });
  for (const z of [1.745, 1.77, 1.795]) { a.box([.19, .196, z], [.03, .024, .008], { mat: 'yellow', r: 0 }); bolt(a, [.19, .208, z], UP, .0042); }
  a.decal([.2128, .408, 1.77], [0, 0, -1], UP, .036, ['28 V DC', '1.8 kW'], { style: 'warn' });
  port('armPower', ...plug(a, [.2125, .285, 1.77], [1, 0, 0], .017, { boot: 'yellow' }));

  /* lid: finned over the supply, its port half left out over the cards */
  a.part('Finned lid', 'Fourteen fins. Its port half is left out here to show the cards.');
  xz(a, YT, [[-W, ZA], [W, ZA], [W, 1.832], [.0, 1.832], [.0, ZF], [-W, ZF]], .012, { mat: 'gun', holes: [{ c: [-.124, 2.235], r: .083 }, { c: [-.124, 1.99], r: .083 }] });
  for (let i = 0; i < 14; i++) a.box([-.2275 + i * .035, YT + .031, 1.766], [.006, .038, .122], { mat: 'gun', r: 0 });
  for (const [x, z] of [[-.23, 2.345], [-.012, 2.345], [-.23, 2.112], [-.012, 2.112], [-.23, 1.85], [-.012, 1.85], [.21, 1.822], [.1, 1.822]]) bolt(a, [x, YT + .012, z], UP, .0055);
  a.part('Lid seal'); a.box([W - .007, YT + .002, 2.095], [.006, .004, .52], { mat: 'rubber', r: 0 }); for (const z of [2.33, 2.21, 1.96, 1.85]) a.lathe([W - .007, YT, z], UP, [[0, .006], [.005, .006], [.005, .003], [-.004, .003]], { mat: 'brass', seg: 8 });

  /* fans, duct, louvre */
  const FX = -.124, FY = YT + .012, FZ = [2.235, 1.99];
  a.part('Fan housings', 'Pull air up past the cards. Either fan can cool the rack alone.');
  for (const z of FZ) {
    a.lathe([FX, FY, z], UP, [[0, .083], [0, .094], [.006, .094], [.006, .088], [.04, .088], [.04, .094], [.046, .094], [.046, .083], [0, .083]], { mat: 'grey', seg: 28 });
    for (let i = 0; i < 4; i++) { const q = (i + .5) / 4 * TAU; a.box([FX + Math.cos(q) * .096, FY + .004, z + Math.sin(q) * .096], [.022, .008, .022], { mat: 'grey', dir: [Math.cos(q), 0, Math.sin(q)], up: UP, r: 0 }); bolt(a, [FX + Math.cos(q) * .098, FY + .008, z + Math.sin(q) * .098], UP, .0052); }
    for (let i = 0; i < 3; i++) { const q = i / 3 * TAU + .4; a.beam([FX, FY - .002, z], [FX + Math.cos(q) * .085, FY - .002, z + Math.sin(q) * .085], .008, .01, { mat: 'gun' }); }
    a.cyl([FX, FY - .018, z], [FX, FY + .006, z], .026, { mat: 'gun', seg: 18 });
  }
  FZ.forEach((z, k) => a.spin([FX, FY, z], UP, { drive: 'fan', rate: 1.5, phase: k * .7 }, () => {
    a.part('Fan rotor', 'Nine blades on a magnetic bearing: 11,000 rpm.');
    a.lathe([FX, FY + .008, z], UP, [[0, .029], [.026, .029], [.033, .024], [.036, .012], [.036, 0]], { mat: 'white', seg: 20 }); a.lathe([FX, FY + .0445, z], UP, [[-.001, .01], [.001, .01], [.001, 0]], { mat: 'yellow', seg: 10 });
    a.blades([FX, FY + .021, z], UP, .028, .08, 9, { chord: .042, twist: .25, pitch: .75, thick: .003, mat: 'steel' });
  }));
  const top = z => .847 - .12 * (z - 2), B = [[-.221, .66, 2.335], [-.026, .66, 2.335], [-.026, .66, 1.89], [-.221, .66, 1.89]], T = [[-.11, 0, 2.245], [.11, 0, 2.245], [.11, 0, 1.875], [-.11, 0, 1.875]].map(p => [p[0], top(p[2]), p[2]]);
  const L = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t), wall = (i, j, u, v) => L(L(B[i], B[j], u), L(T[i], T[j], u), v);
  a.part('Air duct', 'Carries warm air to the deck. One wall is cut away to show the fans.');
  slab(a, [B[3], B[0], T[0], T[3]], .004, { mat: 'carbon' }); slab(a, [B[0], B[1], T[1], T[0]], .004, { mat: 'carbon' }); slab(a, [B[2], B[3], T[3], T[2]], .004, { mat: 'carbon' });
  for (const [u0, u1, v0, v1] of [[0, .055, 0, 1], [.945, 1, 0, 1], [.055, .945, 0, .07], [.055, .945, .9, 1]]) slab(a, [wall(1, 2, u0, v0), wall(1, 2, u1, v0), wall(1, 2, u1, v1), wall(1, 2, u0, v1)], .004, { mat: 'carbon' });
  for (const v of [.3, .62]) { a.beam(wall(0, 1, .02, v), wall(0, 1, .98, v), .006, .008, { mat: 'dark', r: 0 }); a.beam(wall(3, 0, .02, v), wall(3, 0, .98, v), .006, .008, { mat: 'dark', r: 0 }); }
  for (const [p, q] of [[0, 1], [1, 2], [2, 3], [3, 0]]) a.beam(L(B[p], B[q], -.01), L(B[p], B[q], 1.01), .016, .006, { mat: 'steel', r: 0 });
  for (let i = 0; i < 5; i++) { bolt(a, [-.026, .663, 1.92 + i * .097], UP, .0045); bolt(a, [-.221, .663, 1.92 + i * .097], UP, .0045); }
  { const rise = [0, top(2.245) - .66, 2.245 - 2.335], c = L(L(B[0], B[1], .5), L(T[0], T[1], .5), .47); a.decal(c, [1, 0, 0], rise, .03, ['WARM AIR', '610 m³/h'], { style: 'dark' }); }
  a.part('Turning vanes'); for (const u of [.36, .68]) { const q = (t, v) => L(wall(0, 1, u, v), wall(3, 2, u, v), t); slab(a, [q(.03, .3), q(.97, .3), q(.97, .8), q(.03, .8)], .003, { mat: 'grey' }); }
  a.part('Deck louvre', 'Nine slats under the painted grille on the forward deck.');
  const slope = V(0, .12, -1).normalize(), lift = p => [p[0], p[1] + .008, p[2]];
  for (const [p, q] of [[0, 1], [1, 2], [2, 3], [3, 0]]) a.beam(lift(L(T[p], T[q], -.03)), lift(L(T[p], T[q], 1.03)), .016, .02, { mat: 'white', r: .002 });
  for (let i = 0; i < 9; i++) { const z = 2.218 - i * .0395; a.box([0, top(z) + .007, z], [.206, .0032, .023], { mat: 'grey', dir: slope.clone().applyAxisAngle(V(1, 0, 0), .5), r: 0 }); for (const s of [-1, 1]) can(a, [s * .118, top(z) + .008, z], [s, 0, 0], .004, .003, 'steel', 6); }
  a.part('Louvre seal'); for (const [p, q] of [[0, 1], [1, 2], [2, 3], [3, 0]]) a.beam([...L(T[p], T[q], 0)].map((v, i) => i === 1 ? v + .021 : v), [...L(T[p], T[q], 1)].map((v, i) => i === 1 ? v + .021 : v), .008, .006, { mat: 'rubber', r: 0 });

  /* blade antenna on the aft wall, fed by the telemetry card */
  a.part('Blade antenna', 'Talks to the pit wall through the deck, which lets radio through.');
  a.box([.09, .606, 1.688], [.07, .02, .024], { mat: 'gun', r: .003 }); for (const x of [.064, .116]) bolt(a, [x, .616, 1.688], UP, .0045);
  a.plate([.087, 0, 0], [0, 0, 1], UP, [[1.7, .616], [1.7, .66], [1.672, .796], [1.642, .8], [1.654, .66], [1.664, .616]], .006, { mat: 'white' }); a.plate([.0862, 0, 0], [0, 0, 1], UP, [[1.688, .72], [1.6735, .79], [1.647, .793], [1.6525, .722]], .0076, { mat: 'black' });
  wire(a, [[.105, .435, 1.883], [.12, .5, 1.9], [.128, .575, 1.885], [.128, .595, 1.85], [.128, .592, 1.76], [.112, .592, 1.715], [.1, .598, 1.694]], .0038, 26);

  /* eight round connectors */
  const J = [['J1', 'NOSE'], ['J2', 'TRIM'], ['J3', 'KEEL'], ['J4', 'PODS'], ['J5', 'ENGINE'], ['J6', 'GYRO'], ['J7', 'GUNS'], ['J8', 'CELL']];
  for (let i = 0; i < 4; i++) {
    a.part(`Connector ${J[i][0]} · ${J[i][1].toLowerCase()}`, 'Keyed collar: the wrong plug cannot be pushed in.');
    const x = .165 - i * .11; port(`armFwd${i + 1}`, ...plug(a, [x, .245, ZF], FWD, .0195)); a.decal([x, .291, ZF], [1, 0, 0], UP, .021, J[i], { style: 'dark' });
  }
  for (let i = 0; i < 4; i++) {
    a.part(`Connector ${J[i + 4][0]} · ${J[i + 4][1].toLowerCase()}`, 'Keyed collar: the wrong plug cannot be pushed in.');
    const s = i < 2 ? 1 : -1, y = i % 2 ? .345 : .23; port(`armAft${i + 1}`, ...plug(a, [s * .1, y, ZA], [0, 0, -1], .0195, { elbow: [s, 0, 0] })); a.decal([s * .1, y + .046, ZA], [-1, 0, 0], UP, .021, J[i + 4], { style: 'dark' });
  }
  a.part('Maker’s plate'); a.decal([W, .172, 2.03], [0, 0, -1], UP, .032, ['ARMACALL VII · WARSZAWA'], { style: 'blue' });
  a.decal([W, .172, 2.213], [0, 0, -1], UP, .028, ['FX350 · 07', 'BAY 3'], { style: 'plate' }); a.decal([W, .172, 1.85], [0, 0, -1], UP, .028, ['2 OF 3 WIN', 'THE VOTE'], { style: 'dark' });
  a.decal([0, .29, ZA], [-1, 0, 0], UP, .036, ['TORQUE 6 Nm', 'KEY AT 12 O’CLOCK'], { style: 'plate' });
}

/* =====================================================================================
   06  OUTRIGGERS — a pylon on the frame, a pivot, and a coil gun dressed around the
   five-sided arm of the hull model (dark tube z −.293…243, blue shroud z .304….526).
   ===================================================================================== */
/** the arm's section grown by d[i] on each side: inboard, bottom, lower outboard, upper outboard, top */
function grow(PENT, d) {
  const n = PENT.length, e = PENT.map((p, i) => { const q = PENT[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]), m = [(q[1] - p[1]) / l, -(q[0] - p[0]) / l], k = d[i]; return { p: [p[0] + m[0] * k, p[1] + m[1] * k], d: [(q[0] - p[0]) / l, (q[1] - p[1]) / l] }; });
  return e.map((b, i) => { const a = e[(i + n - 1) % n], c = a.d[0] * b.d[1] - a.d[1] * b.d[0], t = ((b.p[0] - a.p[0]) * b.d[1] - (b.p[1] - a.p[1]) * b.d[0]) / c; return [a.p[0] + a.d[0] * t, a.p[1] + a.d[1] * t]; });
}
/** everything that follows from a section: its axis, the bands that hug it, and three faces with their outward normals */
function arm(PENT, AX) {
  const face = i => { const p = PENT[i], q = PENT[(i + 1) % 5], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return { c: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], n: [(q[1] - p[1]) / l, -(q[0] - p[0]) / l] }; };
  return { PENT, AX, SNUG: grow(PENT, [.012, .012, .0008, .0008, .0008]), BAND: grow(PENT, [.0255, .026, .01, .01, .01]), LOW: face(2), HIGH: face(3), TOP: face(4) };
}
// measured on the hull model: the starboard arm hangs a little further out and lower than a mirror image would
const ARM = { 1: arm([[.557, .418], [.557, .343], [.629, .321], [.672, .381], [.628, .441]], [.613, .381]), [-1]: arm([[.572, .407], [.572, .332], [.642, .308], [.687, .368], [.644, .429]], [.6285, .3695]) };

function outrigger(a, s) {
  const { PENT, AX, SNUG, BAND, LOW, HIGH, TOP } = ARM[s], dx = AX[0] - .613, dy = AX[1] - .381;
  const S = s > 0 ? 'Port' : 'Starboard', P = (x, y, z) => [s * x, y, z], Q = (x, y, z) => P(x + dx, y + dy, z), D = (x, y, z = 0) => [s * x, y, z], M = l => l.map(([x, y]) => [s * x, y]);
  const plate = (z, out, t, o = {}) => xy(a, z, M(out), t, { ...o, holes: (o.holes || []).map(h => Array.isArray(h) ? M(h) : { ...h, c: [s * h.c[0], h.c[1]] }) });
  const band = (z, t, mat) => plate(z, BAND, t, { mat, holes: [SNUG] }), off = (q, d, z, u = 0) => P(q.c[0] + q.n[0] * d - q.n[1] * u, q.c[1] + q.n[1] * d + q.n[0] * u, z);

  /* what holds it */
  a.part(`${S} pylon`, 'Takes the kick of the gun down into the frame.');
  plate(-.2508, [[.45, .006], [.568, .006], [.568, .05], [.535, .12], [.515, .24], [.488, .3], [.488, .425], [.478, .435], [.4, .435], [.39, .425], [.39, .3], [.44, .245], [.455, .12]], .012, { mat: 'shell', ch: .0015, holes: [{ c: [.503, .083], r: .024 }, { c: [.492, .148], r: .02 }, { c: [.482, .204], r: .015 }] });
  for (const x of [.468, .505, .55]) bolt(a, P(x, .026, -.24), FWD, .0075); for (const [x, y] of [[.402, .422], [.402, .318], [.476, .422], [.476, .318]]) bolt(a, P(x, y, -.24), FWD, .006, 'gun');
  a.box(P(.509, .0095, -.224), [.118, .007, .03], { mat: 'shell', r: 0 });
  // tapered webs: deep at the foot, gone where the beam takes over
  for (const [q, n] of [[[[.4525, .012, .026], [.4575, .12, .02], [.4445, .24, .01]], 1], [[[.5665, .012, .026], [.5665, .05, .024], [.533, .12, .02], [.5135, .24, .01]], -1]])
    for (let i = 1; i < q.length; i++) { const [x0, y0, d0] = q[i - 1], [x1, y1, d1] = q[i], z = -.239; slab(a, [P(x0, y0, z), P(x0, y0, z + d0), P(x1, y1, z + d1), P(x1, y1, z)], -s * n * .005, { mat: 'shell' }); }
  a.part(`${S} root beam`, 'Forged beam from the frame to the pivot.');
  a.box(P(.44, .372, -.222), [.09, .062, .036], { mat: 'dark', r: .005 }); a.box(P(.44, .372, -.202), [.066, .036, .006], { mat: 'gun', r: .002 }); a.box(P(.492, .372, -.236), [.03, .054, .03], { mat: 'dark', r: .004 });
  a.part(`${S} pivot bearing`, 'Lets the gun follow the pilot’s eye three degrees each way.');
  a.lathe(P(.517, .333, -.246), UP, [[0, 0], [0, .023], [.003, .025], [.018, .025], [.02, .0225], [.058, .0225], [.06, .025], [.075, .025], [.078, .023], [.078, 0]], { mat: 'steel', seg: 24 });
  a.lathe(P(.517, .353, -.246), UP, [[0, .0228], [0, .0236], [.038, .0236], [.038, .0228]], { mat: 'brass', seg: 24 });
  a.cyl(P(.517, .302, -.246), P(.517, .438, -.246), .009, { mat: 'steel', seg: 12 }); for (const y of [.299, .432]) a.cyl(P(.517, y, -.246), P(.517, y + .009, -.246), .014, { mat: 'gun', seg: 6 });
  for (const y of [.311, .419]) a.plate(P(0, y, 0), [1, 0, 0], [0, 0, -1], M([[.5, .222], [.575, .222], [.575, .27], [.5, .27], [.49, .258], [.49, .234]]), .013, { mat: 'gun', ch: .0015 });
  band(-.23, .009, 'gun'); band(-.271, .009, 'gun');

  /* breech */
  a.part(`${S} breech`, 'Six bolts. Undo them and the barrel slides out backwards.');
  plate(-.301, grow(PENT, [.012, .012, .004, .004, .004]), .009, { mat: 'steel', ch: .0015 });
  a.lathe(P(...AX, -.301), [0, 0, -1], [[0, .046], [.008, .046], [.01, .044], [.01, .024], [.016, .022], [.02, .014], [.02, 0]], { mat: 'gun', seg: 28 }); a.boltRing(P(...AX, -.311), [0, 0, -1], .035, 6, .0062);
  a.part(`${S} gun feed`, 'Yellow gland for the pulse current from the bank.');
  a.box(P(.597, .31, -.282), [.05, .034, .026], { mat: 'gun', r: .003 }); port(s > 0 ? 'gunPowerL' : 'gunPowerR', ...plug(a, P(.597, .293, -.282), [0, -1, 0], .0125, { boot: 'yellow', key: FWD }));
  a.part(`${S} gun data box`, 'Fire orders arrive here from the weapons card.');
  a.box(P(.448, .292, -.224), [.058, .046, .028], { mat: 'white', r: .003 }); for (const x of [.426, .47]) for (const y of [.277, .307]) bolt(a, P(x, y, -.21), FWD, .0032, 'gun'); a.box(P(.448, .3, -.2095), [.014, .005, .002], { mat: 'screen', fx: 4, r: 0 });
  port(s > 0 ? 'gunDataL' : 'gunDataR', ...plug(a, P(.448, .269, -.224), [0, -1, 0], .0105, { key: FWD }));
  wire(a, [P(.476, .292, -.222), P(.52, .288, -.226), P(.55, .296, -.262), P(.572, .306, -.282)], .0042, 14);

  /* pulse capacitor in its saddles, fed through the conduit */
  const CP = (d, z) => off(LOW, .0315 + d, z);
  a.part(`${S} cable conduit`, 'Steel pipe from the breech to the pulse capacitor.');
  a.pipe([Q(.61, .308, -.2825), Q(.655, .31, -.2825), off(LOW, .0205, -.262), off(LOW, .0205, -.125), off(LOW, .0315, -.105), off(LOW, .0315, -.082)], .0082, { bend: .016, sides: 9 }); for (const z of [-.267, -.226, -.15]) { hoop(a, off(LOW, .0205, z), FWD, .008, .0108, .01, 'gun'); a.box(off(LOW, .0065, z), [.02, .013, .01], { mat: 'gun', dir: FWD, up: D(...LOW.n), r: 0 }); }
  a.part(`${S} pulse capacitor`, 'Holds 40 kJ and empties it into the coils eight times a second.');
  a.lathe(CP(0, -.085), FWD, [[0, 0], [0, .014], [.004, .021], [.008, .0262], [.024, .0262], [.025, .0245], [.029, .0245], [.03, .0262], [.092, .0262], [.093, .0245], [.097, .0245], [.098, .0262], [.114, .0262], [.118, .021], [.122, .014], [.13, .012], [.13, 0]], { mat: 'steel', seg: 24 });
  for (const z of [-.079, .012]) hoop(a, CP(0, z + .0065), FWD, .026, .0268, .013, 'yellow', 24);
  a.part(`${S} capacitor saddles`); for (const z of [-.05, .0]) { hoop(a, CP(0, z), FWD, .0258, .0288, .01, 'gun', 20); a.box(off(LOW, .004, z), [.044, .01, .014], { mat: 'gun', dir: FWD, up: D(...LOW.n), r: 0 }); for (const u of [-.018, .018]) bolt(a, off(LOW, .009, z, u), D(...LOW.n), .004); }

  /* recoil slide on the top face */
  const up = D(...TOP.n);
  a.part(`${S} recoil slide`, 'The barrel jumps back 40 mm; two springs push it home.');
  a.box(off(TOP, .004, -.022), [.05, .008, .15], { mat: 'steel', dir: FWD, up, r: 0 }); for (const u of [-.014, .014]) a.box(off(TOP, .0105, -.022, u), [.005, .006, .15], { mat: 'gun', dir: FWD, up, r: 0 });
  a.box(off(TOP, .016, -.066), [.044, .016, .044], { mat: 'dark', dir: FWD, up, r: .003 }); a.box(off(TOP, .025, -.066), [.024, .004, .03], { mat: 'gun', dir: FWD, up, r: 0 }); for (const u of [-.016, .016]) for (const z of [-.08, -.052]) bolt(a, off(TOP, .024, z, u), up, .0032);
  a.box(off(TOP, .015, .046), [.046, .018, .01], { mat: 'gun', dir: FWD, up, r: .002 });
  for (const u of [-.012, .012]) { a.cyl(off(TOP, .017, -.044, u), off(TOP, .017, .042, u), .0035, { mat: 'steel', seg: 8 }); spring(a, off(TOP, .017, -.042, u), FWD, .0068, .0014, .08, 7); }

  /* three accelerator rings */
  const R0 = .0705, R1 = .083;
  [.068, .134, .2].forEach((z, i) => {
    a.part(`${S} accelerator ring ${i + 1}`, 'Fires a moment after the one behind it; the shot rides the wave.');
    a.lathe(P(...AX, z - .013), FWD, [[0, R0], [0, R1 - .003], [.003, R1], [.0085, R1], [.0085, R1 - .003], [.0175, R1 - .003], [.0175, R1], [.023, R1], [.026, R1 - .003], [.026, R0], [0, R0]], { mat: 'steel', seg: 30 });
    a.lathe(P(...AX, z - .0045), FWD, [[0, R1 - .0032], [0, R1 - .0012], [.009, R1 - .0012], [.009, R1 - .0032]], { mat: 'cyan', seg: 30, fx: 4 });
    for (const [q, h] of [[LOW, .02], [HIGH, .02], [TOP, .017]]) a.box(off(q, h / 2, z), [.026, h, .02], { mat: 'gun', dir: FWD, up: D(...q.n), r: 0 });
    a.box(Q(.545, .381, z), [.012, .03, .02], { mat: 'gun', r: 0 });
    for (let k = 0; k < 10; k++) { const t = (k + .5) / 10 * TAU, c = Math.cos(t), v = Math.sin(t); a.box([s * AX[0] + c * (R1 - .0005), AX[1] + v * (R1 - .0005), z], [.0055, .005, .024], { mat: 'gun', dir: FWD, up: [c, v, 0], r: 0 }); }
  });
  a.part(`${S} pulse bus`, 'Copper-cored bar that links the capacitor to the rings.');
  const bus = z => { const t = -.62; return P(AX[0] + Math.cos(t) * .0925, AX[1] + Math.sin(t) * .0925, z); }, bn = D(Math.cos(-.62), Math.sin(-.62));
  a.box(bus(.135), [.014, .005, .178], { mat: 'yellow', dir: FWD, up: bn, r: 0 }); for (const z of [.068, .134, .2]) { a.box(P(AX[0] + Math.cos(-.62) * .0865, AX[1] + Math.sin(-.62) * .0865, z), [.018, .009, .02], { mat: 'ceramic', dir: FWD, up: bn, r: 0 }); bolt(a, P(AX[0] + Math.cos(-.62) * .095, AX[1] + Math.sin(-.62) * .095, z), bn, .0042); }

  /* barrel, muzzle, loop */
  a.part(`${S} barrel`, 'Ceramic bore. Nothing touches the shot on its way out.');
  a.cyl(P(...AX, .205), P(...AX, .54), .0165, { mat: 'steel', seg: 20 }); for (const z of [.25, .262, .284, .296]) hoop(a, P(...AX, z), FWD, .016, .0195, .004, 'gun', 16);
  a.part(`${S} muzzle ring`, 'Last coil: strips stray charge from the shot.');
  a.lathe(P(...AX, .508), FWD, [[0, .0165], [0, .029], [.004, .031], [.02, .031], [.024, .028], [.03, .026], [.044, .024], [.046, .021], [.046, .0115], [.03, .0115]], { mat: 'gun', seg: 28 }); a.lathe(P(...AX, .52), FWD, [[0, .031], [0, .0322], [.006, .0322], [.006, .031]], { mat: 'cyan', seg: 28, fx: 4 });
  a.lathe(P(...AX, .5545), FWD, [[0, .0205], [.0005, .0205], [.0005, .0115]], { mat: 'ceramic', seg: 24 }); a.lathe(P(...AX, .54), FWD, [[0, 0], [0, .0114]], { mat: 'black', seg: 16 });
  a.part(`${S} pad receiver loop`, 'Picks up a weapon as the craft crosses a pad.');
  const lp = (g, y, n = 8) => { const o = [], w = .036 + g, l = .072; for (const [cz, a0] of [[.134 + l, 0], [.134 - l, Math.PI]]) for (let k = 0; k <= n; k++) { const t = a0 + k / n * Math.PI; o.push(V(s * (.622 + dx + Math.cos(t) * w), y + dy, cz + Math.sin(t) * w)); } o.push(o[0].clone()); return o; };
  for (const [g, y] of [[0, .28], [0, .273], [.007, .28], [.007, .273]]) a.sweep(lp(g, y), .0034, { mat: 'copper', sides: 5, closed: true, fx: 1 });
  a.sweep(lp(.0035, .2865), .0055, { mat: 'white', sides: 6, closed: true });
  for (const z of [.068, .2]) { a.box(Q(.622, .2895, z), [.08, .006, .018], { mat: 'white', r: 0 }); a.box(Q(.622, .295, z), [.03, .012, .018], { mat: 'gun', r: 0 }); for (const x of [-.03, .03]) bolt(a, Q(.622 + x, .2925, z), UP, .0036); }
  // markings on the arm itself
  a.part(`${S} arm markings`);
  a.decal(off(HIGH, .0006, -.045), [0, 0, -s], D(-HIGH.n[1], HIGH.n[0]), .026, ['ARMACALL · 40 kJ', 'DISCHARGE FIRST'], { style: 'warn' });
}
export function buildOutriggers(a) { for (const s of [1, -1]) outrigger(a, s); }

/* =====================================================================================
   10  GARRETT VR-9 — three toroids on ribbed insulators, a pulse transformer and a
   high-voltage stack, all on one twin rail hung under the dorsal spine.
   ===================================================================================== */
const TZ = [-1.175, -1.385, -1.595], TY = .935, TR = .068, Tr = .025;
const roof = z => 1.045 + .0553 * (z + 1.01);                                            // the loop falls with the spine, in one straight line
function winding(a, z, a0, a1, turns) {
  const n = turns * 10, pts = []; for (let i = 0; i <= n; i++) { const t = i / n, p = a0 + (a1 - a0) * t, q = t * turns * TAU, r = TR + Math.cos(q) * (Tr + .0024); pts.push(V(Math.cos(p) * r, TY + Math.sin(q) * (Tr + .0024), z + Math.sin(p) * r)); }
  a.sweep(pts, .0029, { mat: 'copper', sides: 5, fx: 1 });
}
export function buildShield(a) {
  a.part('Mounting rails', 'Hang the whole generator between two frames; it lifts out as one.');
  for (const s of [-1, 1]) { a.box([s * .075, .803, -1.457], [.036, .005, .99], { mat: 'titan', r: 0 }); a.box([s * .075, .8225, -1.457], [.03, .005, .99], { mat: 'titan', r: 0 }); a.box([s * .075, .8125, -1.457], [.007, .016, .99], { mat: 'titan', r: 0 }); for (let i = 0; i < 10; i++) a.box([s * .075, .8125, -1.0 - i * .1015], [.028, .0155, .004], { mat: 'titan', r: 0 }); }
  for (const z of [-1.07, -1.28, -1.49, -1.70, -1.905]) a.box([0, .8125, z], [.144, .013, .02], { mat: 'gun', r: .002 });
  const hang = (z, y1, w1, by, dir) => { a.plate([0, 0, z], [1, 0, 0], UP, [[-.115, .8], [.115, .8], [.115, .85], [w1, y1 - .012], [w1 - .012, y1], [-w1 + .012, y1], [-w1, y1 - .012], [-.115, .85]], .008, { mat: 'grey', holes: [[[-.086, .836], [.086, .836], [.094, .848], [w1 - .021, by - .026], [w1 - .03, by - .016], [-w1 + .03, by - .016], [-w1 + .021, by - .026], [-.094, .848]]] }); for (const x of [-w1 + .02, 0, w1 - .02]) bolt(a, [x, by, z + (dir > 0 ? .008 : 0)], [0, 0, dir], .0065); for (const s of [-1, 1]) for (const x of [.045, .1]) bolt(a, [s * x, .818, z + (dir > 0 ? .008 : 0)], [0, 0, dir], .005); for (const s of [-1, 1]) a.box([s * .075, .8125, z + (dir > 0 ? .02 : -.012)], [.05, .021, .024], { mat: 'grey', r: .002 }); };
  a.part('Frame hangers', 'Bolt the rails to the ring frames under the spine.'); hang(-.9605, 1.118, .1, 1.106, -1); hang(-1.9605, 1.003, .1, .991, 1);

  a.part('Ribbed insulators', 'The ribs make the path for a spark longer. Six posts, 90 kV each.');
  const post = (x, y0, y1, z, r, n, seg = 12) => { const p = [[0, 0], [0, r * 1.2], [.005, r * 1.2]], h = y1 - y0, k = (h - .012) / n; for (let i = 0; i < n; i++) p.push([.006 + i * k, r], [.006 + (i + .45) * k, r * 1.75], [.006 + (i + .65) * k, r * 1.7]); p.push([h - .005, r * 1.2], [h, r * 1.2], [h, 0]); a.lathe([x, y0, z], UP, p, { mat: 'ceramic', seg }); };
  const rod = (x, y0, y1, z) => { const h = y1 - y0; a.lathe([x, y0, z], UP, [[0, 0], [0, .0085], [.012, .0085], [.014, .0046], ...[.38, .64].flatMap(k => [[h * k, .0046], [h * k + .002, .0115], [h * k + .0045, .0115], [h * k + .009, .0046]]), [h, .0046]], { mat: 'ceramic', seg: 8 }); };
  for (const z of TZ) for (const s of [-1, 1]) post(s * .075, .826, .894, z, .0125, 4);
  for (const z of TZ) for (const s of [-1, 1]) for (const q of [-.012, .012]) bolt(a, [s * .075 + q * 1.05, .825, z + .019], UP, .0038);
  TZ.forEach((z, i) => {
    a.part(`Toroid ${i + 1}`, 'Stores a third of the charge. The three fill one after another.');
    a.torus([0, TY, z], UP, TR, Tr - .0008, { mat: 'white', seg: 24, sides: 8 });
    for (let k = 0; k < 3; k++) { const b = Math.PI / 2 + k * TAU / 3 + .13; winding(a, z, b, b + TAU / 3 - .26, 12); }
    a.part('Toroid clamps', 'Glass-fibre bands. Metal here would short the coil.');
    for (let k = 0; k < 3; k++) { const b = Math.PI / 2 + k * TAU / 3, c = Math.cos(b), t = Math.sin(b); a.lathe([c * TR, TY, z + t * TR], [-t, 0, c], [[-.006, Tr - .001], [-.006, Tr + .005], [.006, Tr + .005], [.006, Tr - .001], [-.006, Tr - .001]], { mat: 'dark', seg: 11 }); a.box([c * (TR + Tr + .007), TY, z + t * (TR + Tr + .007)], [.014, .016, .008], { mat: 'dark', dir: [c, 0, t], up: UP, r: 0 }); }
    for (const s of [-1, 1]) { a.box([s * .075, .8965, z], [.036, .008, .04], { mat: 'gun', r: 0 }); a.box([s * .075, .906, z + .017], [.03, .016, .006], { mat: 'gun', r: 0 }); a.box([s * .075, .906, z - .017], [.03, .016, .006], { mat: 'gun', r: 0 }); }
    a.part('Core probe', 'Reads the field inside the ring.'); a.lathe([0, .826, z], UP, [[0, .021], [.01, .021], [.012, .013], [.085, .013], [.09, .016], [.112, .016], [.118, .01], [.118, 0]], { mat: 'gun', seg: 13 }); a.lathe([0, .826 + .094, z], UP, [[0, .0162], [0, .0168], [.012, .0168], [.012, .0162]], { mat: 'cyan', seg: 16, fx: 4 });
  });

  a.part('Charging straps', 'Pass the charge from ring to ring, then to the transformer.');
  // each strap is bolted to a copper lug that stands on the winding (or on a terminal block)
  const strap = (z0, z1, y0, y1, l0 = 1, l1 = 1) => { for (const x of [-.03, .03]) { const at = f => [x, y0 + (y1 - y0) * f, z0 + (z1 - z0) * f], n = [0, 1, 0]; a.box(at(.5), [.014, .004, Math.hypot(z1 - z0, y1 - y0)], { mat: 'yellow', dir: [0, y1 - y0, z1 - z0], r: 0 }); for (const [f, l] of [[.14, l0], [.86, l1]]) { const p = at(f); bolt(a, [p[0], p[1] + .002, p[2]], n, .0045); if (l) a.box([p[0], p[1] - .007, p[2]], [.012, .011, .012], { mat: 'copper', r: 0 }); } } };
  for (const [p, q] of [[0, 1], [1, 2]]) strap(TZ[p] - TR - .002, TZ[q] + TR + .002, .966, .966); strap(TZ[2] - TR - .002, -1.735, .966, .9715, 1, 0); strap(-1.042, TZ[0] + TR + .002, .967, .967, 0, 1);

  /* pulse transformer: laminated core, two windings, four bushings */
  a.part('Pulse transformer', 'Steps 900 V up to 90 kV for a fifth of a second.');
  const PZ = -1.752, PY = .895;
  for (const s of [-1, 1]) {
    const cx = s * .052; for (let i = 0; i < 5; i++) { const x = cx + (i - 2) * .0092, m = i % 2 ? 'dark' : 'gun', w = i % 2 ? .092 : .095; for (const y of [-1, 1]) a.box([x, PY + y * .057, PZ], [.0092, .022, w], { mat: m, r: 0 }); for (const z of [-1, 1]) a.box([x, PY, PZ + z * (w / 2 - .0065)], [.0092, .092, .013], { mat: m, r: 0 }); }
    const p = [[-.043, 0], [-.043, .0325]]; for (let i = 0; i < 9; i++) p.push([-.04 + i * .0092, .0305], [-.0354 + i * .0092, .0335]); p.push([.044, .0325], [.044, 0]); a.lathe([cx, PY, PZ], UP, p, { mat: 'copper', seg: 18, fx: 1 });
    for (const y of [-.044, .044]) a.lathe([cx, PY + y, PZ], UP, [[-.0025, 0], [-.0025, .036], [.0025, .036], [.0025, 0]], { mat: 'ceramic', seg: 18 });
    for (const z of [-.04, .04]) { a.cyl([cx + s * .0265, PY - .074, PZ + z], [cx + s * .0265, PY + .072, PZ + z], .0036, { mat: 'steel', seg: 7 }); bolt(a, [cx + s * .0265, PY + .07, PZ + z], UP, .006); }
    for (const y of [-.057, .057]) a.box([cx + s * .0255, PY + y, PZ], [.005, .018, .1], { mat: 'gun', r: 0 }); a.box([s * .075, .834, PZ], [.05, .016, .1], { mat: 'gun', r: .002 });
  }
  a.box([0, PY + .071, PZ], [.11, .006, .05], { mat: 'ceramic', r: 0 }); for (const s of [-1, 1]) post(s * .032, PY + .068, PY + .108, PZ - .016, .006, 3, 10);

  /* high-voltage stack */
  a.part('High-voltage stack', 'Eight ceramic discs that hold the pulse until the moment of impact.');
  const HZ = -1.868, HY = .826, HR = .04; a.lathe([0, HY, HZ], UP, [[0, 0], [0, .058], [.009, .058], [.011, .056], [.011, 0]], { mat: 'gun', seg: 28 });
  for (let i = 0; i < 8; i++) { const y = HY + .012 + i * .0172; a.lathe([0, y, HZ], UP, [[0, HR - .002], [.002, HR], [.0105, HR], [.0125, HR - .002]], { mat: 'ceramic', seg: 20 }); a.lathe([0, y + .0125, HZ], UP, [[0, HR - .004], [0, HR + .005], [.0047, HR + .005], [.0047, HR - .004]], { mat: i % 2 ? 'copper' : 'steel', seg: 20 }); }
  a.lathe([0, HY + .15, HZ], UP, [[0, .058], [.006, .058], [.008, .055], [.008, .02], [.014, .018], [.014, 0]], { mat: 'gun', seg: 28 });
  a.part('Stack tie rods'); for (let i = 0; i < 4; i++) { const q = (i + .5) / 4 * TAU, x = Math.cos(q) * .051, z = HZ + Math.sin(q) * .051; a.cyl([x, HY + .008, z], [x, HY + .162, z], .0038, { mat: 'white', seg: 8 }); a.cyl([x, HY + .158, z], [x, HY + .165, z], .0075, { mat: 'steel', seg: 6 }); }

  /* spine loop: the conductor that throws the shield */
  a.part('Spine loop', 'The aerial. From here the charge spreads over the whole skin.');
  const lx = .118; for (const s of [-1, 1]) a.pipe([[0, roof(-1.01), -1.01], [s * lx, roof(-1.01), -1.01], [s * lx, roof(-1.8), -1.8], [s * .03, roof(-1.8), -1.8], [0, .995, -1.868], [0, .984, -1.868]], .0062, { mat: 'copper', bend: .035, sides: 8, fx: 1 });
  a.part('Loop standoffs', 'Ceramic posts that keep the loop clear of the frame.');
  for (const s of [-1, 1]) for (const z of [-1.07, -1.28, -1.49, -1.68]) { a.box([s * .106, .823, z], [.05, .006, .02], { mat: 'gun', r: 0 }); const y1 = roof(z) - .008; rod(s * lx, .826, y1, z); hoop(a, [s * lx, roof(z), z], FWD, .006, .0095, .014, 'steel'); }

  /* control box */
  a.part('Control box', 'Tells the bank how much to send and when to let go.');
  a.box([0, .882, -1.026], [.19, .11, .064], { mat: 'white', r: .005 }); a.box([0, .94, -1.026], [.194, .008, .068], { mat: 'grey', r: .002 }); for (const x of [-.085, .085]) for (const z of [-1.05, -1.002]) bolt(a, [x, .944, z], UP, .004, 'gun');
  for (const s of [-1, 1]) a.box([s * .085, .8265, -1.026], [.04, .006, .05], { mat: 'gun', r: 0 }); for (let i = 0; i < 9; i++) a.box([-.056 + i * .014, .947, -1.026], [.003, .01, .044], { mat: 'grey', r: 0 });
  a.box([.0955, .905, -1.026], [.004, .028, .044], { mat: 'dark', r: 0 }); a.box([.098, .905, -1.026], [.002, .02, .036], { mat: 'screen', fx: 4, r: 0 });
  a.box([.03, .955, -1.049], [.02, .02, .014], { mat: 'ceramic', r: 0 }); a.box([-.03, .955, -1.049], [.02, .02, .014], { mat: 'ceramic', r: 0 });
  a.part('Shield data plug', 'Hit warnings from the Armacall arrive here.'); port('shieldData', ...plug(a, [-.095, .875, -1.026], [-1, 0, 0], .0145));
  a.part('Armoured feed', 'Steel-braided cable: 3.2 MW while the shield recharges.');
  a.box([.135, .8375, -1.045], [.03, .034, .04], { mat: 'gun', r: .003 }); a.box([.11, .8265, -1.045], [.04, .006, .034], { mat: 'gun', r: 0 }); port('shieldPower', ...plug(a, [.15, .8395, -1.045], [1, 0, 0], .0135, { boot: 'yellow' }));
  conduit(a, [[.138, .8395, -1.062], [.139, .8395, -1.12], [.139, .8395, -1.4], [.139, .8395, -1.62], [.137, .846, -1.68], [.122, .852, -1.71], [.098, .853, -1.722]], .0105, .02, { fx: 2, sides: 8 });
  a.box([.09, .852, -1.7], [.026, .024, .022], { mat: 'gun', r: .002 });
  hoop(a, [.1385, .8395, -1.074], FWD, .0105, .0142, .014, 'yellow', 14); hoop(a, [.1335, .849, -1.692], [-.5, .28, -.82], .0105, .0142, .014, 'yellow', 14);
  for (const z of [-1.175, -1.385, -1.595]) { hoop(a, [.139, .8395, z], FWD, .0105, .0145, .014, 'gun', 14); a.box([.122, .8265, z], [.056, .006, .016], { mat: 'gun', r: 0 }); bolt(a, [.118, .8295, z], UP, .0042); }
  a.part('Warning plates');
  a.decal([.0951, .866, -1.026], [0, 0, -1], UP, .021, ['90 kV', 'WAIT 5 MIN'], { style: 'warn' }); a.decal([-.036, .892, -.994], [1, 0, 0], UP, .034, ['GARRETT VR-9', 'ATHENS · 6.0 MJ'], { style: 'plate' });
}
