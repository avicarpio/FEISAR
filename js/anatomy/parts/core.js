/* Tru-Fly stability core (Debenham, Vienna) and the cold plant underneath it (Frankfurt).
   Tru-Fly: base on four isolators → two A-frames → trunnions along x → outer gimbal → trunnions along z → inner gimbal
   → vacuum housing → magnetic bearings → carbon wheel. The wheel spins about x, the same line as the outer trunnions, so
   gimbals, housing and wheel can all turn about one centre and every pin stays in its bore.
   Thermal plant: cold helium loop (manifold → pump → cryocooler → manifold) to port and in front, hot chamber loop
   (coupling → expansion tank → pump → coupling) aft, on a tray whose four posts carry the Tru-Fly. */
import * as THREE from 'three';
import { Asm, V, vec, X, Y, Z, frame } from '../kit.js';

const PI = Math.PI, TAU = PI * 2, D = PI / 180, UP = [0, 1, 0];

/* ---------------- shared little machines ---------------- */
const along = (p, d, s) => vec(p).addScaledVector(vec(d).normalize(), s);
/** rectangle hole, centre (x, y), in plate coordinates */
const slot = (x, y, w, h, r = .008) => Asm.rect(w, h, r).map(q => [q[0] + x, q[1] + y]);
/** hexagon-head screw, 24 triangles: there are some four hundred of them in this file */
const screw = (a, p, axis, s, mat = 'steel') => a.lathe(p, axis, [[0, s], [s * .72, s], [s * .95, 0]], { mat, seg: 6 });
function ringOf(a, o, axis, r, n, s, { phase = 0 } = {}) { const [u, v] = frame(axis); for (let k = 0; k < n; k++) { const t = phase + k / n * TAU; screw(a, vec(o).addScaledVector(u, Math.cos(t) * r).addScaledVector(v, Math.sin(t) * r), axis, s); } }
/** dark dot for an empty threaded hole */
const hole = (a, p, axis, r, mat = 'black') => a.lathe(p, axis, [[0, r], [.0006, r], [.0006, 0]], { mat, seg: 8 });
/** disc or flange with its bolt circle */
function flange(a, o, axis, r, t, n, s, mat = 'steel') { const w = vec(axis).normalize(); a.lathe(o, w, [[0, 0], [0, r], [t, r], [t, 0]], { mat, seg: 24 }); ringOf(a, along(o, w, t), w, r * .84, n, s); }
/** flexible cable, sampled finely enough for the small loops in here */
function wire(a, ctrl, r, opt = {}) { const c = new THREE.CatmullRomCurve3(ctrl.map(vec), false, 'centripetal'), n = Math.max(6, Math.round(c.getLength() / .016 * (.5 + .5 * a.q))); a.sweep(c.getSpacedPoints(n), r, { mat: 'rubber', sides: 6, ...opt }); }
/** cable gland: hexagon and rubber boot where a cable enters a box */
function gland(a, p, dir, r) { const w = vec(dir).normalize(); a.lathe(p, w, [[0, r * 2.1], [r * 1.6, r * 2.1], [r * 1.6, 0]], { mat: 'gun', seg: 6 }); a.lathe(along(p, w, r * 1.6), w, [[0, r * 1.5], [r * 2.4, r * 1.15], [r * 2.4, 0]], { mat: 'rubber', seg: 10 }); }
/** round multi-pin connector whose cable leaves from `tip` along `dir`; the band tells the network */
function plug(a, tip, dir, r, band) {
  const L = r * 3.6, o = along(tip, dir, -L), w = vec(dir).normalize(), S = pr => pr.map(([s, q]) => [s * L, q * r]);
  a.lathe(o, w, S([[0, 0], [0, 1.45], [.1, 1.45], [.1, 1], [.34, 1], [.36, 1.22], [.7, 1.22], [.72, 1], [1, .92], [1, .6], [.92, .6], [.92, 0]]), { mat: 'gun', seg: 16 });
  a.lathe(o, w, S([[.17, 1], [.17, 1.1], [.29, 1.1], [.29, 1]]), { mat: band, seg: 16 });
  const u = Math.abs(w.y) > .9 ? X.clone() : Y.clone().cross(w).normalize(), v = w.clone().cross(u);
  for (let k = 0; k < 10; k++) { const t = k / 10 * TAU, d = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t)); a.box(along(o, w, L * .53).addScaledVector(d, r * 1.22), [r * .3, r * .16, L * .3], { mat: 'gun', dir: w, up: d, r: 0 }); }
}
/** bundled turns of enamelled wire round a tooth: `n` = direction of the tooth, half sizes hu (along e) and hv */
function winding(a, c, n, e, hu, hv, turns, pitch, r) {
  const N = vec(n).normalize(), E = vec(e).normalize(), F = N.clone().cross(E), k = Math.min(hu, hv) * .55, P = [];
  for (const [x, y, t] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) for (let j = 0; j < 2; j++) { const q = (t + 15 + j * 60) * D; P.push([x * (hu - k) + Math.cos(q) * k, y * (hv - k) + Math.sin(q) * k]); }
  P.push(P[0]);
  for (let i = 0; i < turns; i++) { const o = along(c, N, (i - (turns - 1) / 2) * pitch); a.sweep(P.map(([x, y]) => o.clone().addScaledVector(E, x).addScaledVector(F, y)), r, { mat: 'copper', closed: true, sides: 5, fx: 1 }); }
}

/* ================================================================== 09 · TRU-FLY ================================================================== */
const C = [0, .6, -.6];                                                             // everything turns about this point
const at = (s, r, t) => [s, C[1] + Math.sin(t) * r, C[2] - Math.cos(t) * r];        // round the wheel axis: t 0 aft, 90° up, 180° forward
const out = t => [0, Math.sin(t), -Math.cos(t)], tan = t => [0, Math.cos(t), Math.sin(t)];
const KEEP = [207 * D, 372 * D], CUT = [12 * D, 207 * D];                           // port half of the housing: what stays, what is cut away
const BASE = .352, FOOT = .277;                                                     // top of the base plate; x of the A-frames
const ISO = [[.286, -.371], [.286, -.838], [-.286, -.371], [-.286, -.838]];         // isolators, on the posts of the thermal tray
const PWR = 1;                                                                     // side of the power connector (−1 starboard, +1 port); data is opposite
const TILT = [0, -.6, .8];                                                          // connectors look down and forward, towards the trunk lines

export const PORTS = {
  corePower: [[PWR * .232, .366, -.322], TILT], coreData: [[-PWR * .232, .366, -.322], TILT],
  coldOut1: [[.162, .234, -.34], [0, 0, 1]], coldOut2: [[.226, .234, -.34], [0, 0, 1]],
  coldIn1: [[.162, .174, -.34], [0, 0, 1]], coldIn2: [[.226, .174, -.34], [0, 0, 1]],
  hotIn: [[-.045, .25, -.86], [0, 0, -1]], hotOut: [[-.145, .262, -.86], [0, 0, -1]],
  thermalPower: [[.056, .168, -.34], [0, 0, 1]],
};

export function buildCore(a) {
  base(a); frames(a);
  a.spin(C, X, { drive: 'gimbal', rate: .9 }, () => { gimbals(a); housing(a); stators(a); gimbalWiring(a); });
  a.spin(C, X, { drive: 'fly', rate: 1.6 }, () => wheel(a));
  wiring(a);
}

function base(a) {
  a.part('Isolators', 'Rubber and steel sandwiches: the wheel’s hum stops here.');
  for (const [x, z] of ISO) {
    const o = [x, .306, z];
    a.lathe(o, Y, [[0, 0], [0, .025], [.004, .025], [.004, .019]], { mat: 'steel', seg: 16 }); a.lathe(o, Y, [[.028, .019], [.028, .025], [.032, .025]], { mat: 'steel', seg: 16 });
    a.lathe(o, Y, [[.004, .019], [.009, .0235], [.014, .0215], [.016, .0205], [.018, .0215], [.023, .0235], [.028, .019]], { mat: 'rubber', seg: 16 });
    a.cyl([x, BASE, z], [x, BASE + .003, z], .013, { mat: 'steel', seg: 16 }); screw(a, [x, BASE + .003, z], Y, .0095); a.cyl([x, BASE + .01, z], [x, BASE + .018, z], .0045, { mat: 'steel', seg: 8 });
  }
  a.part('Base plate', 'One machined plate; it ties both A-frames together so they cannot spread.');
  a.plate([0, .338, C[2]], Z, X, Asm.rect(.54, .65, .03), .014, { mat: 'titan', ch: .002, holes: [slot(0, 0, .25, .22, .03), ...[-1, 1].flatMap(s => [slot(-.115, s * .185, .15, .08, .015), slot(.115, s * .185, .15, .08, .015)]), ...[-1, 1].flatMap(q => [slot(q * .185, 0, .06, .22, .015)])] });
  for (const s of [-1, 1]) { a.beam([s * .13, .331, -.86], [s * .13, .331, -.34], .012, .014, { mat: 'dark' }); a.beam([s * .3, .331, -.79], [s * .3, .331, -.41], .012, .014, { mat: 'dark' }); for (const z of [-.862, -.338]) a.beam([-.24, .331, z], [.24, .331, z], .012, .014, { mat: 'dark' }); }
  for (const z of [-.862, -.338]) for (let i = -4; i <= 4; i++) if (Math.abs(i) !== 4 || z < -.5) screw(a, [i * .055, BASE, z], Y, .0045);
  for (const s of [-1, 1]) for (const z of [-.74, -.67, -.53, -.46]) screw(a, [s * .312, BASE, z], Y, .0045);

  a.part('Gyro drive', 'Turns bank power into 550 kW of three-phase current: full speed in 12 seconds.');
  a.box([0, .391, -.373], [.27, .074, .062], { mat: 'dark', r: .005 }); a.box([0, .356, -.373], [.3, .008, .076], { mat: 'gun' });
  for (const x of [-.142, .142]) for (const z of [-.4, -.346]) screw(a, [x, .36, z], Y, .0045);
  for (const s of [-1, 1]) a.box([s * .135, .39, -.379], [.004, .05, .038], { mat: 'gun', r: .001 });
  a.fins([0, .436, -.373], [.0045, .018, .058], 25, [.0104, 0, 0], { mat: 'grey' });
  a.box([0, .391, -.3415], [.255, .06, .003], { mat: 'blue', r: .0012 }); for (const x of [-.121, .121]) for (const y of [.367, .415]) screw(a, [x, y, -.34], Z, .0035);
  a.decal([-.05, .391, -.34], X, Y, .034, ['TRU-FLY DEBENHAM', 'WIEN 42 000 RPM']);
  a.decal([.079, .391, -.34], X, Y, .019, ['900 V DC'], { style: 'warn' });

  a.part('Gimbal computer', 'Reads both angle sensors and tells the torque motors when to push.');
  a.box([0, .379, -.838], [.21, .054, .046], { mat: 'grey', r: .004 }); a.box([0, .4075, -.838], [.196, .004, .036], { mat: 'gun' });
  for (const x of [-.09, .09]) a.box([x, .356, -.838], [.05, .007, .058], { mat: 'gun' });
  for (const x of [-.088, -.03, .03, .088]) screw(a, [x, .4095, -.838], Y, .0035);
  for (let i = 0; i < 6; i++) a.box([-.05 + i * .012, .39, -.862], [.006, .004, .002], { mat: i % 3 ? 'cyan' : 'amber', fx: 4, r: 0 });
  a.decal([.055, .384, -.861], [-1, 0, 0], Y, .022, ['GIMBAL', 'CHANNEL A+B'], { style: 'dark' });

  a.part('Power inlet', 'Two pins, 900 volts, straight from the capacitor bank.'); inlet(a, PWR, 'yellow');
  a.part('Data inlet', 'Shielded link to the Armacall: attitude out, steering orders in.'); inlet(a, -PWR, 'white');
}
function inlet(a, s, band) {
  const tip = PORTS[s === PWR ? 'corePower' : 'coreData'][0], up = [0, .8, .6], o = along(tip, TILT, -.045), p = d => along(o, TILT, -d);
  a.box([s * .232, .3555, -.392], [.056, .007, .05], { mat: 'gun' }); a.box([s * .232, .372, -.394], [.034, .032, .03], { mat: 'gun' }); for (const q of [-1, 1]) screw(a, [s * .232 + q * .022, .359, -.392], Y, .0036);
  a.box(p(.021), [.044, .044, .034], { mat: 'dark', dir: TILT, up, r: .004 }); a.box(p(.002), [.05, .05, .005], { mat: 'titan', dir: TILT, up, r: .001 });
  for (const q of [-1, 1]) for (const e of [-1, 1]) screw(a, along(o, up, e * .0195).add(V(q * .0195, 0, 0)), TILT, .0028);
  plug(a, tip, TILT, .0125, band);
}

function frames(a) {
  for (const s of [-1, 1]) {
    const x = s * FOOT, side = s > 0 ? 'Port' : 'Starboard', leg = y => .03 + (.572 - y) / .207 * .16, P = (y, q) => [x, y, C[2] + q * leg(y)];
    a.part(`${side} A-frame`, 'Welded truss. Passes the wheel’s push down to the base plate.');
    for (const q of [-1, 1]) {
      a.beam(P(.36, q), P(.58, q), .02, .026, { mat: 'white' });
      a.box([x, .358, C[2] + q * .1895], [.054, .012, .05], { mat: 'gun' }); for (const u of [-1, 1]) for (const v of [-1, 1]) screw(a, [x + u * .02, .364, C[2] + q * .1895 + v * .0185], Y, .0045);
      a.beam([x, .374, C[2]], P(.466, q * .94), .013, .013, { mat: 'white' });
      a.beam([s * .268, .468, C[2] + q * .105], [s * .172, .362, C[2] + q * .15], .014, .014, { mat: 'white' }); a.box([s * .17, .357, C[2] + q * .15], [.04, .01, .036], { mat: 'gun' }); screw(a, [s * .157, .362, C[2] + q * .15], Y, .0042);
    }
    a.beam([x, .374, C[2] - .175], [x, .374, C[2] + .175], .016, .016, { mat: 'white' }); a.beam(P(.47, -1), P(.47, 1), .016, .018, { mat: 'white' });
    // gussets over the welded joints
    const G = x + s * .0095, zv = s > 0 ? [0, 0, -1] : Z;
    for (const [y, z, w, h] of [[.47, -leg(.47), .05, .034], [.47, leg(.47), .05, .034], [.378, 0, .07, .03]]) { a.plate([G, y, C[2] + z], zv, Y, Asm.rect(w, h, .009, true), .004, { mat: 'titan' }); for (const u of [-.35, .35]) screw(a, [G + s * .004, y, C[2] + z + u * w], [s, 0, 0], .0036); }
    a.part(`${side} trunnion bearing`, 'Split block with preloaded rollers; the outer gimbal swings in it.');
    a.box([x, .559, C[2]], [.03, .024, .104], { mat: 'white', r: .004 });
    a.lathe([s * .262, C[1], C[2]], [s, 0, 0], [[0, .021], [0, .047], [.004, .051], [.026, .051], [.03, .047], [.03, .021], [0, .021]], { mat: 'white', seg: 36 });
    a.lathe([s * .2605, C[1], C[2]], [s, 0, 0], [[0, .019], [0, .032], [.033, .032], [.033, .019], [0, .019]], { mat: 'steel', seg: 28 });
    for (const q of [-1, 1]) { a.box([x, C[1] + .001, C[2] + q * .057], [.026, .034, .02], { mat: 'white', r: .003 }); a.box([x, C[1] + .001, C[2] + q * .057], [.027, .002, .021], { mat: 'dark', r: 0 }); screw(a, [x, C[1] + .018, C[2] + q * .058], Y, .0062); }
    a.lathe([x, .65, C[2]], Y, [[0, 0], [0, .009], [.007, .009], [.007, 0]], { mat: 'steel', seg: 12 }); a.torus([x, .668, C[2]], X, .0125, .0034, { mat: 'steel', seg: 20, sides: 6 });
  }
  a.part('Outer torque motor', 'Holds the housing still while the drive motor spins the wheel up.');
  const o = [.292, C[1], C[2]];
  a.lathe(o, X, [[0, .02], [0, .058], [.003, .061], [.022, .061], [.025, .058], [.025, .047], [.006, .047], [.006, .02]], { mat: 'gun', seg: 40 });
  for (let i = 0; i < 30; i++) { const t = (i + .5) / 30 * TAU; a.box(at(.3045, .0625, t), [.003, .006, .016], { mat: 'gun', dir: X, up: out(t), r: 0 }); }
  for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; a.box(at(.306, .0385, t), [.007, .012, .015], { mat: 'steel', dir: X, up: out(t), r: 0 }); winding(a, at(.307, .0385, t), X, tan(t), .0076, .0072, 2, .0042, .0021); }
  ringOf(a, [.317, C[1], C[2]], X, .0525, 12, .003);
  a.part('Outer angle sensor', 'Optical ring: tells the computer exactly how far the gimbal has swung.');
  a.box(at(.3295, .037, 60 * D), [.013, .02, .015], { mat: 'dark', dir: X, up: out(60 * D) }); a.box(at(.3225, .05, 60 * D), [.011, .016, .009], { mat: 'gun', dir: X, up: out(60 * D) }); a.box(at(.3365, .037, 60 * D), [.004, .004, .0012], { mat: 'cyan', dir: X, up: out(60 * D), fx: 4, r: 0 });
  a.part('Slip ring', 'Gold tracks carry power and data into the moving gimbal.');
  const q = [-.292, C[1], C[2]], W = [-1, 0, 0];
  a.lathe(q, W, [[0, .02], [0, .05], [.004, .05], [.004, .041], [.03, .041], [.033, .038], [.036, .038], [.036, 0]], { mat: 'dark', seg: 32 }); ringOf(a, [-.296, C[1], C[2]], W, .0455, 10, .0032);
  for (let i = 0; i < 5; i++) a.lathe([-.299 - i * .0052, C[1], C[2]], W, [[0, .041], [0, .0424], [.0026, .0424], [.0026, .041]], { mat: i % 2 ? 'gold' : 'steel', seg: 32 });
  a.lathe([-.328, C[1], C[2]], W, [[0, .024], [.0045, .024], [.0045, 0]], { mat: 'steel', seg: 20 }); ringOf(a, [-.328, C[1], C[2]], W, .031, 6, .0032); a.decal([-.3325, C[1], C[2]], Z, Y, .009, ['SLIP RING'], { style: 'stencil' });
}

const LAB = 47 * D;                                                                  // where the ring carries its nameplate
/* outer ring in the horizontal plane, inner ring round the housing: both rock together about the trunnion line */
function gimbals(a) {
  const y = C[1] - .021;
  a.part('Outer gimbal ring', 'Swings on the A-frames, so the wheel ignores the nose going up or down.');
  a.lathe([0, y, C[2]], Y, [[0, .22], [0, .247], [.001, .248], [.006, .248], [.006, .2385], [.036, .2385], [.036, .248], [.041, .248], [.042, .247], [.042, .22], [.036, .22], [.036, .2305], [.006, .2305], [.006, .22], [0, .22]], { mat: 'steel', seg: 56 });
  for (let i = 0; i < 40; i++) {
    const t = (i + .5) / 40 * TAU, c = Math.cos(t), n = Math.sin(t); if (Math.min(Math.abs(c), Math.abs(n)) < .16 || Math.abs(t - LAB) < .13) continue;
    a.box([c * .2432, C[1], C[2] + n * .2432], [.0035, .03, .0095], { mat: 'steel', dir: [c, 0, n], r: 0 });
    if (i % 2) screw(a, [c * .234, y + .042, C[2] + n * .234], Y, .0036);
  }
  const ld = [Math.cos(LAB), 0, Math.sin(LAB)], lp = q => [ld[0] * q, C[1], C[2] + ld[2] * q]; a.box(lp(.2425), [.056, .029, .012], { mat: 'steel', dir: ld, r: .001 });
  a.decal(lp(.2486), [ld[2], 0, -ld[0]], Y, .0125, ['OUTER ±15°'], { style: 'plate' });
  a.part('Outer trunnions', 'Hollow pins on the ring; the cables run through the starboard one.');
  for (const s of [-1, 1]) {
    a.cyl([s * .212, C[1], C[2]], [s * .249, C[1], C[2]], .031, { mat: 'titan', seg: 28 });
    flange(a, [s * .249, C[1], C[2]], [s, 0, 0], .037, .006, 8, .004, 'titan');
    a.lathe([s * .25, C[1], C[2]], [s, 0, 0], [[0, 0], [0, .019], [.066, .019], [.068, .017], [.068, 0]], { mat: 'steel', seg: 24 });
  }
  a.part('Outer angle sensor', 'Optical ring: tells the computer exactly how far the gimbal has swung.');
  a.lathe([.318, C[1], C[2]], X, [[0, 0], [0, .031], [.004, .031], [.004, 0]], { mat: 'white', seg: 36 });
  for (let i = 0; i < 36; i++) { const t = i / 36 * TAU, l = i % 3 ? .004 : .008; a.box(at(.3222, .0295 - l / 2, t), [.0011, l, .0008], { mat: i ? 'black' : 'red', dir: X, up: out(t), r: 0 }); }
  a.lathe([.322, C[1], C[2]], X, [[0, .016], [.003, .015], [.003, 0]], { mat: 'gun', seg: 20 }); screw(a, [.325, C[1], C[2]], X, .009);

  a.part('Inner gimbal ring', 'Holds the housing by its waist and swings when the craft banks.');
  a.lathe([-.017, C[1], C[2]], X, [[0, .188], [0, .206], [.001, .207], [.005, .207], [.005, .195], [.029, .195], [.029, .207], [.033, .207], [.034, .206], [.034, .188], [0, .188]], { mat: 'white', seg: 56 });
  for (let i = 0; i < 36; i++) { const t = (i + .5) / 36 * TAU; if (Math.abs(Math.sin(t)) < .16) continue; a.box(at(0, .2008, t), [.0035, .0115, .024], { mat: 'white', dir: X, up: out(t), r: 0 }); if (i % 2) screw(a, at(.017, .2005, t), X, .0034); }
  for (let i = 0; i < 12; i++) { const t = (i + .5) / 12 * TAU; for (const s of [-1, 1]) { a.box(at(s * .0125, .1835, t), [.02, .019, .006], { mat: 'gun', dir: X, up: out(t), r: 0 }); screw(a, at(s * .0155, .1815, t), [s, 0, 0], .0036); } }

  for (const s of [1, -1]) {
    const d = [0, 0, s], p = r => [0, C[1], C[2] + s * r];
    a.part('Inner trunnions', 'The second swing axis, along the craft, at right angles to the first.');
    a.lathe(p(.194), d, [[0, 0], [0, .03], [.006, .03], [.012, .02], [.02, .018], [.02, 0]], { mat: 'gun', seg: 24 }); a.cyl(p(.2), p(.262), .0115, { mat: 'steel', seg: 16 });
    a.sleeve(p(.2165), p(.2525), .013, .031, { mat: 'titan', seg: 28 }); a.sleeve(p(.2155), p(.2165), .0125, .021, { mat: 'steel', seg: 24 });
    if (s > 0) {
      a.part('Inner torque motor', 'Tips the wheel a hair; the wheel answers by rolling or turning the craft.');
      a.lathe(p(.2525), d, [[0, 0], [0, .037], [.002, .04], [.018, .04], [.02, .038], [.02, 0]], { mat: 'gun', seg: 36 });
      for (let i = 0; i < 24; i++) { const t = i / 24 * TAU; a.box([Math.cos(t) * .041, C[1] + Math.sin(t) * .041, C[2] + .2627], [.003, .0044, .013], { mat: 'gun', dir: d, up: [Math.cos(t), Math.sin(t), 0], r: 0 }); }
      a.lathe(p(.2725), d, [[0, 0], [0, .033], [.0015, .033], [.0025, .032], [.0025, 0]], { mat: 'blue', seg: 32 }); ringOf(a, p(.275), d, .0285, 8, .003);
      a.decal([0, C[1] + .005, C[2] + .275], X, Y, .016, ['T2', 'ROLL'], { style: 'white' });
    } else {
      a.part('Inner angle sensor', 'Measures how far the craft has banked around the wheel.');
      a.lathe(p(.2525), d, [[0, 0], [0, .033], [.01, .033], [.012, .031], [.012, 0]], { mat: 'gun', seg: 32 }); a.lathe(p(.2645), d, [[0, 0], [0, .027], [.003, .027], [.003, 0]], { mat: 'white', seg: 32 });
      for (let i = 0; i < 24; i++) { const t = i / 24 * TAU, l = i % 3 ? .004 : .007; a.box([Math.cos(t) * (.0258 - l / 2), C[1] + Math.sin(t) * (.0258 - l / 2), C[2] - .2677], [.0011, l, .0008], { mat: 'black', dir: d, up: [Math.cos(t), Math.sin(t), 0], r: 0 }); }
      screw(a, p(.2675), d, .007); a.box([0, C[1] + .031, C[2] - .267], [.012, .012, .012], { mat: 'dark' });
    }
  }
}

/* two dished halves bolted at the waist; port half cut open, cut faces painted blue */
const DISH = [[0, .172], [0, .184], [.008, .184], [.008, .179], [.044, .179], [.052, .1755], [.058, .166], [.07, .142], [.08, .112], [.0865, .082], [.09, .065]];
const DISH_IN = [[.083, .0605], [.0795, .08], [.073, .11], [.063, .139], [.052, .162], [.047, .17], [.043, .172], [0, .172]];
const NECK = [[.126, .065], [.131, .06], [.131, .024], [.125, .024], [.125, .057], [.083, .057]];
function housing(a) {
  a.part('Vacuum housing', 'No air inside: at 42,000 rpm the rim would burn in it.');
  const port = [...DISH, ...NECK, ...DISH_IN];
  a.lathe(C, X, port, { mat: 'shell', seg: 44, arc: KEEP });
  a.lathe(C, [-1, 0, 0], [...DISH, [.09, .057], [.083, .057], ...DISH_IN], { mat: 'shell', seg: 52 });
  a.lathe(C, [-1, 0, 0], [[.09, .057], [.09, .065], ...NECK.slice(0, 5), [.09, .057]], { mat: 'shell', seg: 32, arc: [158 * D, 382 * D] });
  // radial ribs: the dish has to stand 1.4 tonnes of air pressure
  const rib = [[.056, .165], [.0605, .1665], [.0765, .142], [.0868, .112], [.0935, .083], [.09, .068], [.0855, .082], [.079, .112], [.069, .142], [.056, .165]];
  for (let i = 0; i < 24; i++) { const t = i / 24 * TAU + .055, k = t / D; slab(a, rib, t, -1, .0045, 'shell'); if (k > 213 || k < 6) slab(a, rib, t, 1, .0045, 'shell'); }
  a.lathe(C, [-1, 0, 0], [[.0545, .172], [.0585, .172], [.0625, .16], [.0585, .16]], { mat: 'grey', seg: 56 });
  a.part('Cut faces', 'Painted blue: this is where the housing has been sawn open.');
  for (const t of KEEP) { slab(a, port, t, 1, .0016, 'blue'); slab(a, [[0, .158], [0, .17], [.042, .17], [.042, .158]], t, 1, .0016, 'blue'); }
  a.lathe(C, X, [[-.001, .158], [.0006, .158], [.0006, .17], [-.001, .17]], { mat: 'blue', seg: 40, arc: [CUT[0] + .012, CUT[1] - .012] });
  for (const k of [382, 158]) slab(a, [[.09, .057], [.09, .065], ...NECK.slice(0, 5)], (180 - k) * D, -1, .0016, 'blue');
  a.part('Burst ring', 'If the wheel ever lets go, this steel hoop keeps the pieces in.');
  a.lathe(C, [-1, 0, 0], [[0, .158], [0, .17], [.042, .17], [.042, .158], [0, .158]], { mat: 'steel', seg: 52 }); a.lathe(C, X, [[0, .158], [0, .17], [.042, .17], [.042, .158], [0, .158]], { mat: 'steel', seg: 40, arc: KEEP });
  a.part('Waist seal', 'Indium wire between the two halves; it holds a hard vacuum for years.');
  a.lathe(C, X, [[-.001, .1748], [.0012, .1752], [.0012, .1768], [-.001, .1772]], { mat: 'brass', seg: 40, arc: CUT });
  for (let i = 0; i < 24; i++) { const t = i / 24 * TAU, k = t / D; screw(a, at(-.008, .1815, t), [-1, 0, 0], .003); if (k > 210 || k < 11) screw(a, at(.008, .1815, t), X, .003); else hole(a, at(0, .1803, t), X, .0022); }

  // starboard side: what keeps the vacuum and feeds the windings
  a.part('Vacuum pump', 'Getter cartridge: soaks up stray gas for ten years without moving parts.');
  const v0 = [-.071, C[1] - .085, C[2] - .085], sx = [-1, 0, 0];
  a.lathe(v0, sx, [[0, 0], [0, .03], [.012, .03], [.012, .024], [.02, .024], [.02, .034], [.024, .034], [.024, .026], [.062, .026], [.066, .022], [.066, 0]], { mat: 'steel', seg: 24 }); ringOf(a, along(v0, sx, .024), sx, .03, 8, .003); a.lathe(along(v0, sx, .034), sx, [[0, .026], [0, .0275], [.018, .0275], [.018, .026]], { mat: 'gun', seg: 24 });
  a.part('Pump-out valve', 'Used once, at the factory in Vienna, then sealed.'); a.lathe([-.071, C[1] + .1, C[2] - .07], sx, [[0, 0], [0, .017], [.012, .017], [.014, .0105], [.024, .0105], [.024, .014], [.03, .014], [.03, .009], [.036, .009], [.036, .0155], [.047, .0155], [.049, .013], [.049, 0]], { mat: 'brass', seg: 14 }); ringOf(a, [-.083, C[1] + .1, C[2] - .07], sx, .0138, 4, .0022, { phase: .4 });
  a.part('Feedthroughs', 'Glass-sealed pins: power in, bearing data out, vacuum kept.');
  for (const [dy, dz] of FEED) { a.lathe([-.066, C[1] + dy, C[2] + dz], sx, [[0, 0], [0, .021], [.014, .021], [.014, .014], [.024, .014], [.024, 0]], { mat: 'gun', seg: 18 }); ringOf(a, [-.08, C[1] + dy, C[2] + dz], sx, .0175, 6, .0024); }
  const vn = [-.926, .377, 0], vv = [.377, .926, 0], vo = along([-.07, C[1] + .142, C[2]], vn, .0085); a.box(vo, [.088, .021, .002], { mat: 'steel', dir: vn, up: vv, r: .0006 }); for (const q of [-1, 1]) screw(a, along(vo, vn, .001).add(V(0, 0, q * .0395)), vn, .0026);
  a.decal(along(vo, vn, .001), Z, vv, .0135, ['VACUUM 0.1 mPa'], { style: 'blue' });
}
/** a flat piece cut to a radial section [[axial, radius], …] of the housing, at angle t; s = +1 port, −1 starboard */
function slab(a, profile, t, s, w, mat) { const u = [s, 0, 0], r = out(t), n = X.clone().multiplyScalar(s).cross(vec(r)); a.plate(along(C, n, -w / 2), u, r, profile, w, { mat }); }
const FEED = [[-.05, .108], [.035, .113]];

function stators(a) {
  a.part('Drive motor', 'Twelve windings chase the magnets on the shaft.');
  a.lathe(C, X, [[.05, .047], [.05, .058], [.0515, .0595], [.055, .0595], [.056, .058], [.058, .058], [.059, .0595], [.063, .0595], [.064, .058], [.066, .058], [.067, .0595], [.071, .0595], [.072, .058], [.074, .058], [.075, .0595], [.0785, .0595], [.08, .058], [.08, .047], [.05, .047]], { mat: 'gun', seg: 34 });
  for (let i = 0; i < 12; i++) { const t = i / 12 * TAU, c = at(.065, .039, t); a.box(c, [.005, .018, .023], { mat: 'steel', dir: X, up: out(t), r: 0 }); a.box(at(.065, .0305, t), [.012, .0022, .024], { mat: 'steel', dir: X, up: out(t), r: 0 }); winding(a, c, out(t), tan(t), .0066, .0163, 3, .0046, .0023); }
  ringOf(a, at(.08, 0, 0), X, .053, 12, .003, { phase: .26 });
  for (const s of [1, -1]) {
    a.part('Magnetic bearing', 'Eight magnets float the shaft; nothing touches, nothing wears.');
    a.sleeve([s * .092, C[1], C[2]], [s * .122, C[1], C[2]], .041, .0555, { mat: 'gun', seg: 36 });
    for (let i = 0; i < 8; i++) { const t = (i + .5) / 8 * TAU, c = at(s * .107, .032, t); a.box(c, [.0065, .0215, .02], { mat: 'steel', dir: X, up: out(t), r: 0 }); winding(a, at(s * .107, .0335, t), out(t), tan(t), .008, .0138, 3, .0048, .0024); }
    ringOf(a, [s * .122, C[1], C[2]], [s, 0, 0], .0485, 8, .0032);
  }
}

function wheel(a) {
  a.part('Carbon wheel', '42 kg, wound from a single thread. The rim moves at 790 m/s.');
  const r = [.116, .1235, .131, .1385, .146];
  for (let k = 0; k < 4; k++) { const w = .0335 + (k % 2) * .0014; a.lathe(C, X, [[-w, r[k]], [-w, r[k + 1]], [w, r[k + 1]], [w, r[k]], [-w, r[k]]], { mat: k % 2 ? 'slate' : 'carbon', seg: 52 }); }
  a.part('Steel rim', 'Pre-stressed band that keeps the carbon in compression at rest.');
  a.lathe(C, X, [[-.036, .146], [-.036, .1525], [-.0345, .154], [-.006, .154], [-.005, .153], [.005, .153], [.006, .154], [.0345, .154], [.036, .1525], [.036, .146], [-.036, .146]], { mat: 'steel', seg: 56 });
  a.part('Hub and spokes', 'Six titanium spokes stretch with the rim as it speeds up.');
  a.lathe(C, X, [[-.037, .1075], [-.037, .116], [.037, .116], [.037, .1075], [-.037, .1075]], { mat: 'titan', seg: 48 });
  for (let i = 0; i < 6; i++) { const t = i / 6 * TAU; a.plate(at(-.021, 0, t), out(t), tan(t), [[.034, -.014], [.05, -.0085], [.092, -.0065], [.109, -.013], [.109, .013], [.092, .0065], [.05, .0085], [.034, .014]], .042, { mat: 'titan', holes: [Asm.rect(.0066, .0066, .002, true).map(q => [q[0] + .089, q[1]]), Asm.rect(.012, .0076, .0026, true).map(q => [q[0] + .074, q[1]])] }); screw(a, at(.037, .1118, t), X, .0042); }
  for (let i = 0; i < 24; i++) if (i % 4) hole(a, at(.037, .1118, i / 24 * TAU), X, .0023, i === 5 || i === 14 ? 'brass' : 'black');
  a.lathe(C, X, [[-.048, 0], [-.048, .022], [-.044, .028], [-.03, .04], [.03, .04], [.044, .028], [.048, .022], [.048, 0]], { mat: 'titan', seg: 36 });
  a.part('Index mark', 'One stripe on the wheel, so you can see it turn.');
  a.box(at(.0352, .131, 100 * D), [.011, .03, .0022], { mat: 'yellow', dir: X, up: out(100 * D), r: 0 }); a.box(at(0, .1541, 100 * D), [.011, .0014, .071], { mat: 'yellow', dir: X, up: out(100 * D), r: 0 }); a.box(at(.0365, .15, 100 * D), [.011, .008, .0016], { mat: 'yellow', dir: X, up: out(100 * D), r: 0 });
  a.decal(at(.0349, .131, 62 * D), tan(62 * D).map(v => -v), out(62 * D), .012, ['TF-7 · 42 KG'], { style: 'white' });
  a.part('Shaft', 'Steel spindle with the motor magnets and two bearing sleeves shrunk on.');
  a.lathe(C, X, [[-.13, 0], [-.13, .009], [-.127, .012], [-.121, .012], [-.121, .019], [-.093, .019], [-.093, .013], [.05, .013], [.05, .02], [.08, .02], [.08, .013], [.093, .013], [.093, .019], [.121, .019], [.121, .012], [.127, .012], [.13, .009], [.13, 0]], { mat: 'steel', seg: 24 });
  for (let i = 0; i < 8; i++) a.box(at(.065, .0235, i / 8 * TAU), [.0135, .0075, .025], { mat: i % 2 ? 'black' : 'titan', dir: X, up: out(i / 8 * TAU), r: .001 });
  screw(a, [.13, C[1], C[2]], X, .006); a.box([.1312, C[1] + .0085, C[2]], [.003, .005, .0015], { mat: 'yellow', dir: X, r: 0 });
}

/* cables that ride on the gimbals, from the hollow starboard trunnion */
function gimbalWiring(a) {
  a.part('Gimbal cables', 'Slack loops, so the rings can swing without pulling on anything.');
  const y = C[1], z = C[2];
  a.lathe([-.212, y, z], X, [[0, 0], [0, .022], [.008, .022], [.008, .016], [.014, .016], [.014, 0]], { mat: 'gun', seg: 20 });
  wire(a, [[-.2, y - .006, z + .006], [-.182, y - .02, z + .01], [-.158, y - .068, z + .045], [-.15, y - .085, z + .09], [-.128, y - .062, z + .112], [-.088, y + FEED[0][0], z + FEED[0][1]]], .0062, { mat: 'yellow', fx: 2, sides: 9 });
  wire(a, [[-.2, y + .007, z + .004], [-.18, y + .012, z + .02], [-.164, y - .02, z + .07], [-.146, y, z + .11], [-.12, y + .03, z + .118], [-.088, y + FEED[1][0], z + FEED[1][1]]], .0046, { mat: 'white', fx: 6 });
  // along the top of the outer ring to the inner torque motor, clipped every 18°
  const ring = (t, h = .0245, r = .234) => [-Math.cos(t) * r, y + h, z + Math.sin(t) * r], run = [];
  for (let k = 0; k <= 8; k++) run.push(ring((16 + k * 8.2) * D));
  wire(a, [[-.2, y + .012, z - .004], [-.2, y + .03, z + .02], ...run, [-.034, y + .035, z + .237], [-.012, y + .044, z + .252], [-.004, y + .038, z + .263]], .0042, { mat: 'yellow', fx: 2 });
  for (let k = 1; k <= 7; k += 2) { const t = (16 + k * 8.2) * D, p = ring(t); a.clamp(p, [Math.sin(t), 0, Math.cos(t)], [0, -1, 0], .0042, { mat: 'gun' }); }
  wire(a, [[-.2, y - .012, z - .004], [-.198, y + .004, z - .028], [-.21, y + .026, z - .07], ...[24, 34, 44, 54, 64, 74, 82].map(t => ring(-t * D, .024)), [-.012, y + .034, z - .25], [-.002, y + .034, z - .262]], .0034, { mat: 'white', fx: 6 });
  for (const t of [30, 48, 68]) a.clamp(ring(-t * D, .024), [-Math.sin(t * D), 0, Math.cos(t * D)], [0, -1, 0], .0034, { mat: 'gun' });
}

/* cables on the fixed side */
function wiring(a) {
  // every run up an A-frame: through the opening of the truss, clipped to the gusset, up to the trunnion
  const z = C[2], up = (s, q, x) => [[s * .19, .3765, z + q * .172], [s * .213, .381, z + q * .134], [s * .238, .394, z + q * .113], [s * .264, .412, z + q * .107], [s * .285, .434, z + q * .111], [s * .2938, .453, z + q * .112], [s * .2945, .471, z + q * .1005], [s * x, .5, z + q * .074]];
  a.part('Power cables', 'From the inlet to the drive, then up to the slip ring.');
  gland(a, [PWR * .134, .402, -.373], [PWR, 0, 0], .0078); gland(a, [-.134, .377, -.385], [-1, 0, 0], .0064); gland(a, [.134, .377, -.385], X, .0052);
  wire(a, [[PWR * .232, .402, -.394], [PWR * .226, .404, -.412], [PWR * .205, .4035, -.409], [PWR * .178, .402, -.383], [PWR * .15, .402, -.373]], .0078, { mat: 'yellow', fx: 2, sides: 9 });
  wire(a, [[-.15, .377, -.385], [-.172, .3765, -.398], ...up(-1, 1, .305), [-.309, .53, z + .036], [-.309, .55, z + .013]], .0064, { mat: 'yellow', fx: 2, sides: 8 }); gland(a, [-.309, .5625, z + .012], [0, -1, 0], .0064);
  wire(a, [[.15, .377, -.385], [.172, .3765, -.398], ...up(1, 1, .302), [.3045, .516, z + .046], [.3045, .53, z + .018]], .0052, { mat: 'yellow', fx: 2 }); gland(a, [.3045, .5415, z + .015], [0, -1, 0], .0052);
  a.part('Data cables', 'White for data: angle sensors, bearing gaps, vacuum gauge.');
  gland(a, [-PWR * .104, .372, -.83], [-PWR, 0, 0], .0034); gland(a, [PWR * .104, .372, -.83], [PWR, 0, 0], .0034); gland(a, [-PWR * .08, .381, -.816], Z, .0046);
  wire(a, [[-PWR * .232, .402, -.394], [-PWR * .226, .406, -.412], [-PWR * .204, .405, -.427], [-PWR * .172, .397, -.434], [-PWR * .149, .377, -.45], [-PWR * .139, .3605, -.478], [-PWR * .138, .3575, -.51], [-PWR * .138, .3575, -.6], [-PWR * .138, .3575, -.72], [-PWR * .118, .362, -.775], [-PWR * .086, .377, -.79], [-PWR * .08, .381, -.8]], .0046, { mat: 'white', fx: 6 });
  for (const zz of [-.52, -.68]) a.clamp([-PWR * .138, .3575, zz], Z, [0, -1, 0], .0046, { mat: 'gun' });
  wire(a, [[.115, .372, -.83], [.15, .372, -.815], ...up(1, -1, .312), [.323, .545, z - .083], [.33, .59, z - .08], [.333, .627, z - .066], [.3325, .643, z - .043], [.329, .64, z - .026]], .0034, { mat: 'white', fx: 6 });
  wire(a, [[-.115, .372, -.83], [-.15, .372, -.815], ...up(-1, -1, .305), [-.309, .528, z - .036], [-.309, .55, z - .013]], .0034, { mat: 'white', fx: 6 }); gland(a, [-.309, .5615, z - .012], [0, -1, 0], .0034);
  for (const [s, q, r] of [[-1, 1, .0064], [1, 1, .0052], [1, -1, .0034], [-1, -1, .0034]]) a.clamp([s * .2945, .471, z + q * .1005], [0, .74, q * -.67], [-s, 0, 0], r, { mat: 'gun' });
}

/* ================================================================== 15 · THERMAL PLANT ================================================================== */
const DECK = .137;                                                                   // top of the tray
export function buildThermal(a) { tray(a); cryocooler(a); manifold(a); coldPump(a); sphere(a); hotLoop(a); drive(a); }

function tray(a) {
  a.part('Plant tray', 'Everything sits on this one tray, so it drops out in one piece.');
  // its front edge stops short of the bank's cross-tie
  a.plate([0, DECK - .007, -.612], Z, X, Asm.rect(.5, .6, .02), .007, { mat: 'slate', ch: .001, holes: [{ c: [-.153, .2], r: .043 }, { c: [.052, -.2], r: .03 }, { c: [-.008, -.02], r: .034 }, { c: [-.088, -.02], r: .026 }, { c: [.202, -.04], r: .02 }, slot(.127, -.02, .05, .1, .012)] });
  for (const s of [-1, 1]) a.beam([s * .286, .13, -.85], [s * .286, .13, -.366], .02, .02, { mat: 'gun' }); for (const z of [-.838, -.6, -.373]) a.beam([-.276, .1295, z], [.276, .1295, z], .016, .014, { mat: 'gun' });
  for (let i = -5; i <= 5; i++) { if (Math.abs(i) < 5) screw(a, [i * .05, DECK, -.852], Y, .0036); if (Math.abs(i) < 5) for (const s of [-1, 1]) screw(a, [s * .292, DECK, -.6 + i * .044], Y, .0036); }
  a.box([.04, .1425, -.7], [.006, .011, .1], { mat: 'gun', r: .001 }); a.box([-.02, .1425, -.655], [.15, .011, .006], { mat: 'gun', r: .001 });
  a.decal([-.17, DECK, -.834], [-1, 0, 0], Z, .013, ['LIFT HERE · 2 PERSONS'], { style: 'white' });
  a.part('Posts', 'Four steel posts carry the Tru-Fly over the plant, down to the keel.');
  for (const [x, z] of ISO) {
    // the pan rises slightly aft; the front legs step outboard to clear the last coils of the keel emitter
    const aft = z < -.6, pan = .004 - z * .0345, y0 = aft ? pan : .128; a.box([x, (y0 + .298) / 2, z], [.024, .298 - y0, .022], { mat: 'grey', r: .003 });
    if (!aft) { const k = Math.sign(x), l = x + k * .0195; a.box([l, (pan + .163) / 2, z], [.014, .163 - pan, .022], { mat: 'grey', r: .002 }); a.box([l, pan + .004, z], [.024, .008, .062], { mat: 'gun', r: .002 }); for (const q of [-1, 1]) { screw(a, [l, pan + .008, z + q * .024], Y, .0036); screw(a, [l + k * .007, .135 + q * .02, z], [k, 0, 0], .0038); } } a.box([x, .302, z], [.048, .008, .048], { mat: 'gun', r: .002 });
    if (aft) { a.box([x, y0 + .004, z], [.044, .008, .042], { mat: 'gun', r: .002 }); for (const q of [-1, 1]) screw(a, [x + q * .0165, y0 + .008, z + .0145], Y, .0036); } a.box([x, .166, z], [.027, .036, .0245], { mat: 'gun', r: .002 });
    const q = z < -.6 ? 1 : -1, g = [[.0125, 0], [.056, 0], [.056, .006], [.0125, .044]]; for (const [y, k] of [[DECK, 1], [.298, -1]]) if (k < 0 || x < 0 || z < -.6) a.plate([x + .003 * q * k, y, z], [0, 0, q], [0, k, 0], k > 0 ? g : g.map(e => [e[0], e[1] * .8]), .006, { mat: 'gun' });
  }
}

/* two-stage cold head along x: compressor to starboard, cold tip to port */
const CR = [0, .212, -.418], cr = x => [x, CR[1], CR[2]];
function cryocooler(a) {
  a.part('Cryocooler compressor', 'Squeezes helium 60 times a second; the fins throw the heat away.');
  const p = [[0, 0], [0, .03], [.005, .036], [.011, .038]]; for (let i = 0; i < 9; i++) { const s = .014 + i * .0122; p.push([s, .038], [s, .053], [s + .0042, .053], [s + .0042, .038]); } p.push([.128, .038], [.128, 0]);
  a.lathe(cr(-.268), X, p, { mat: 'grey', seg: 30 });
  flange(a, cr(-.14), X, .05, .009, 12, .0038);
  a.lathe(cr(-.268), [-1, 0, 0], [[0, 0], [0, .012], [.004, .012], [.004, 0]], { mat: 'brass', seg: 12 });
  for (const x of [-.238, -.166]) { a.box([x, .149, CR[2]], [.018, .026, .07], { mat: 'gun' }); a.lathe(cr(x - .008), X, [[0, .053], [0, .0555], [.016, .0555], [.016, .053]], { mat: 'gun', seg: 32 }); for (const q of [-1, 1]) screw(a, [x, .1375, CR[2] + q * .043], Y, .0042); for (const q of [-1, 1]) a.box([x, .1395, CR[2] + q * .043], [.018, .005, .02], { mat: 'gun' }); }
  const td = [0, .5, -.866], tb = [-.202, CR[1] + .5 * .06, CR[2] - .866 * .06]; a.box(tb, [.046, .016, .026], { mat: 'dark', dir: [0, .866, .5], up: td }); a.box(along(tb, td, .009), [.05, .003, .03], { mat: 'gun', dir: [0, .866, .5], up: td }); for (const q of [-1, 1]) screw(a, along(tb, td, .0105).add(V(q * .019, 0, 0)), td, .0026);
  a.part('Vibration bellows', 'Keeps the compressor’s shake away from the cold tip.');
  const b = [[0, .02]]; for (let i = 0; i < 6; i++) b.push([i * .0042 + .001, .0275], [i * .0042 + .0021, .0275], [i * .0042 + .0032, .021]); b.push([.0262, .02]);
  a.lathe(cr(-.131), X, b, { mat: 'steel', seg: 28 });
  a.part('First stage', 'From warm to 80 kelvin.');
  a.lathe(cr(-.105), X, [[0, 0], [0, .042], [.007, .042], [.007, .033], [.066, .033], [.066, .04], [.07, .046], [.076, .046], [.076, 0]], { mat: 'steel', seg: 32 }); ringOf(a, cr(-.098), X, .0375, 10, .003); a.lathe(cr(-.036), X, [[0, .046], [0, .0475], [.005, .0475], [.005, .046]], { mat: 'copper', seg: 32 });
  a.part('Second stage', 'From 80 down to 40 kelvin. That cold, the tape in the coils loses all its resistance.');
  a.lathe(cr(-.029), X, [[0, 0], [0, .022], [.075, .022], [.075, .03], [.081, .03], [.081, 0]], { mat: 'steel', seg: 28 });
  const c = []; for (let i = 0; i <= 5; i++) c.push([.081 + i * .003, i % 2 ? .026 : .02]); a.lathe(cr(-.029), X, c, { mat: 'steel', seg: 24 });
  a.part('Radiation shield', 'Gold foil jacket, cut open here; mirrors heat back out.');
  a.lathe(cr(-.024), X, [[0, .043], [0, .045], [.076, .045], [.076, .043], [0, .043]], { mat: 'gold', seg: 32, arc: [-75 * D, 118 * D] }); for (const s of [.012, .038, .064]) a.lathe(cr(-.024 + s), X, [[0, .045], [0, .0462], [.004, .0462], [.004, .045]], { mat: 'gun', seg: 26, arc: [-75 * D, 118 * D] });
  a.part('Cold exchanger', 'Copper block where the helium stream gives up its last heat.');
  a.lathe(cr(.066), X, [[0, 0], [0, .034], [.004, .036], [.01, .036], [.01, 0]], { mat: 'copper', seg: 28 }); a.box([.095, .212, CR[2]], [.038, .074, .068], { mat: 'copper', r: .004 });
  for (let i = 0; i < 7; i++) a.box([.095, .184 + i * .0095, CR[2] + .036], [.036, .004, .008], { mat: 'copper', r: 0 });
  for (const z of [-.026, .026]) for (const y of [.182, .242]) screw(a, [.114, y, CR[2] + z], X, .0036);
  a.box([.095, .156, CR[2]], [.03, .038, .03], { mat: 'ceramic' }); a.box([.095, .1395, CR[2]], [.046, .005, .056], { mat: 'gun' }); for (const q of [-1, 1]) screw(a, [.095, .142, CR[2] + q * .021], Y, .0034);
}
function handwheel(a, p, d, R) {
  const o = vec(p), w = vec(d).normalize(), u = Math.abs(w.y) > .9 ? X : Y, v = w.clone().cross(u);
  a.lathe(o, w, [[0, 0], [0, .0125], [.004, .0125], [.004, .0095], [.012, .0095], [.012, .012], [.017, .012], [.019, .007], [.019, 0]], { mat: 'brass', seg: 6 }); a.cyl(along(o, w, .018), along(o, w, .037), .0032, { mat: 'steel', seg: 8 });
  const h = along(o, w, .032); a.torus(h, w, R, .0032, { mat: 'dark', seg: 24, sides: 7 }); a.cyl(along(h, w, -.003), along(h, w, .0035), .0062, { mat: 'dark', seg: 10 }); screw(a, along(h, w, .0035), w, .0034);
  for (let i = 0; i < 5; i++) { const t = i / 5 * TAU, e = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t)); a.beam(along(h, e, .005), along(h, e, R - .001), .0036, .0026, { mat: 'dark', up: w, r: 0 }); }
}
/** quick coupling on a fluid port: body, sliding collar, colour band; the dust cap hangs from its lanyard */
function coupling(a, tip, dir, L, band, cap) {
  const r = .0125, o = along(tip, dir, -L), S = pr => pr.map(([s, q]) => [s * L, q * r]);
  a.lathe(o, dir, S([[0, 0], [0, 1.4], [.14, 1.4], [.14, 1.05], [.3, 1.05], [.32, 1.42], [.46, 1.42], [.48, 1.3], [.56, 1.3], [.58, 1.42], [.72, 1.42], [.74, 1.1], [1, 1.1], [1, .72], [.8, .72], [.8, 0]]), { mat: 'steel', seg: 20 });
  a.lathe(o, dir, S([[.17, 1.05], [.17, 1.14], [.27, 1.14], [.27, 1.05]]), { mat: band, seg: 20 });
  // dust cap parked on a stud, tied to the coupling by its lanyard
  const [c, up] = cap, w = vec(up), k = along(c, w, .0125);
  a.lathe(c, w, [[0, 0], [0, .0125], [.0105, .0125], [.0125, .0105], [.0125, 0]], { mat: 'rubber', seg: 14 }); a.lathe(along(c, w, .003), w, [[0, .0125], [0, .0132], [.003, .0132], [.003, .0125]], { mat: band, seg: 14 }); a.torus(k, X, .003, .0008, { mat: 'steel', seg: 8, sides: 5 });
  const e = along(o, dir, L * .2), m = k.clone().sub(e), q = m.clone().addScaledVector(vec(dir).normalize(), -m.dot(vec(dir).normalize())).normalize().multiplyScalar(r * 1.1).add(e);
  wire(a, [along(k, w, .002), k.clone().lerp(q, .5).addScaledVector(w, .004).add(V(.006, 0, 0)), q], .0009, { mat: 'steel', sides: 5 });
}
function manifold(a) {
  const x0 = .194, z0 = -.432;
  a.part('Valve manifold', 'Splits the cold helium into two circuits: keel coils and pod coils.');
  a.box([x0, .204, z0], [.122, .116, .068], { mat: 'titan', r: .005 }); a.box([x0, .1405, z0], [.13, .007, .084], { mat: 'gun' }); for (const q of [-1, 1]) for (const p of [-1, 1]) screw(a, [x0 + q * .054, .144, z0 + p * .037], Y, .0034);
  for (const y of [.153, .204, .255]) for (const x of [.14, .194, .248]) screw(a, [x, y, z0 + .034], Z, .0036);
  a.box([x0, .204, z0 + .035], [.105, .003, .003], { mat: 'dark', r: 0 }); a.decal([x0, .262, z0 + .024], X, [0, 0, -1], .0125, ['40 K HELIUM'], { style: 'dark' });
  for (const [k, n, c] of [['coldOut1', 'Supply coupling, keel', .13], ['coldOut2', 'Supply coupling, pods', .256], ['coldIn1', 'Return coupling, keel', .172], ['coldIn2', 'Return coupling, pods', .214]]) { a.part(n, 'Snaps shut when pulled: not a gram of helium lost.'); coupling(a, PORTS[k][0], PORTS[k][1], .058, 'cyan', [[c, DECK, -.3765], Y]); }
  a.part('Supply valves', 'By hand if the actuators fail: one for the keel, one for the pods.');
  for (const x of [.162, .226]) handwheel(a, [x, .262, z0], Y, .023);
  a.part('Return valves', 'Set how much helium comes back from each circuit.');
  for (const y of [.178, .232]) handwheel(a, [.255, y, z0 - .002], X, .0225);
}

/** canned motor pump: axis along d, `o` = centre of the volute; the discharge leaves upwards on the `side` (±1 in z) */
function pump(a, o, s, side, name, note, shell) {
  const O = vec(o), d = V(s, 0, 0), p = t => along(O, d, t);
  a.part(name, note);
  a.lathe(p(-.018), d, [[0, 0], [0, .036], [.004, .04], [.032, .04], [.036, .036], [.036, 0]], { mat: shell, seg: 30 }); ringOf(a, p(.018), d, .034, 10, .003); ringOf(a, p(-.018), d.clone().negate(), .031, 8, .003);
  const sp = []; for (let k = 0; k <= 20; k++) { const t = (k / 20 * 300 - 300) * D, r = .031 + k * .00035; sp.push(V(O.x, O.y + Math.sin(t) * r, O.z + side * Math.cos(t) * r)); } sp.push(V(O.x, O.y + .02, O.z + side * .038), V(O.x, O.y + .042, O.z + side * .038));
  a.sweep(sp, t => .0065 + .008 * Math.min(1, t * 1.15), { mat: shell, sides: 12 }); flange(a, [O.x, O.y + .042, O.z + side * .038], Y, .021, .005, 6, .003);
  a.lathe(p(-.018), d.clone().negate(), [[0, .024], [.004, .024], [.012, .015], [.018, .014], [.018, .022], [.023, .022], [.023, 0]], { mat: shell, seg: 24 }); ringOf(a, p(-.036), d, .0185, 6, .0026);
  a.lathe(p(.018), d, [[0, .024], [.01, .024], [.012, .034], [.018, .034], [.018, .031], [.106, .031], [.106, .036], [.111, .036], [.111, 0]], { mat: 'gun', seg: 28 });
  for (let i = 0; i < 22; i++) { const t = (i + .5) / 22 * TAU; if (Math.sin(t) > .86) continue; a.box([O.x + s * .08, O.y + Math.sin(t) * .0335, O.z + Math.cos(t) * .0335], [.0026, .0065, .084], { mat: 'gun', dir: d, up: [0, Math.sin(t), Math.cos(t)], r: 0 }); }
  a.box([O.x + s * .08, O.y + .039, O.z], [.028, .018, .044], { mat: 'dark', dir: [0, 0, 1] }); a.box([O.x + s * .08, O.y + .049, O.z], [.031, .003, .047], { mat: 'gun', dir: [0, 0, 1] }); for (const q of [-1, 1]) for (const e of [-1, 1]) screw(a, [O.x + s * .08 + q * .0115, O.y + .0505, O.z + e * .0185], Y, .0022);
  a.box([O.x + s * .08, .146, O.z], [.07, .018, .044], { mat: 'gun' }); for (const q of [-1, 1]) { a.box([O.x + s * .08, .1395, O.z + q * .03], [.05, .005, .02], { mat: 'gun' }); for (const e of [-.017, .017]) screw(a, [O.x + s * .08 + e, .142, O.z + q * .032], Y, .0032); }
  a.part('Cooling fan', 'Blows air down the motor fins.');
  a.sleeve(p(.128), p(.15), .0345, .037, { mat: 'white', seg: 28 });
  for (const r of [.0125, .0235]) a.torus(p(.1495), d, r, .0009, { mat: 'steel', seg: 22, sides: 5 }); for (let i = 0; i < 3; i++) { const t = i / 3 * PI, e = V(0, Math.sin(t), Math.cos(t)); a.cyl(p(.1495).addScaledVector(e, -.035), p(.1495).addScaledVector(e, .035), .0009, { mat: 'steel', seg: 5, ch: 0 }); }
  a.spin(O, d, { drive: 'pump', rate: 1.3 }, () => { a.part('Cooling fan', 'Blows air down the motor fins.'); a.lathe(p(.13), d, [[0, 0], [0, .011], [.012, .011], [.015, .007], [.015, 0]], { mat: 'yellow', seg: 14 }); a.blades(p(.138), d, .01, .033, 7, { chord: .017, twist: .3, pitch: .75, thick: .0016, mat: 'dark' }); });
}
const PA = [.146, .19, -.56], PB = [-.146, .19, -.735];
function coldPump(a) {
  pump(a, PA, 1, 1, 'Helium pump', 'Pushes 40-kelvin helium round the keel coils, the bank and the two wing coils.', 'steel');
  a.part('Cold pipes', 'Coolant blue. Vacuum-jacketed, so no frost forms on them.');
  a.pipe([[.146, .176, -.46], [.146, .176, -.495], [.07, .19, -.495], [.07, .19, -.56], [.105, .19, -.56]], .0095, { mat: 'cyan', fx: 5, bend: .016 });
  a.pipe([[.146, .238, -.522], [.146, .276, -.522], [.095, .276, -.522], [.095, .276, -.42], [.095, .247, -.42]], .0095, { mat: 'cyan', fx: 5, bend: .016 });
  a.pipe([[.112, .234, -.42], [.136, .234, -.42]], .0095, { mat: 'cyan', fx: 5 });
  a.cyl([.095, .247, -.42], [.095, .256, -.42], .0145, { mat: 'steel', seg: 6 }); a.cyl([.146, .176, -.4655], [.146, .176, -.4745], .0145, { mat: 'steel', seg: 6 });
  a.part('Insulation wraps', 'Aerogel blanket with steel bands, on every pipe leg that has room.');
  wrap(a, [.146 - .017, .276, -.522], [.095 + .012, .276, -.522], .0145); wrap(a, [.095, .276, -.508], [.095, .276, -.445], .0145); wrap(a, [.07, .19, -.513], [.07, .19, -.545], .0145);
}
function wrap(a, p0, p1, r) { const p = vec(p0), q = vec(p1), d = q.clone().sub(p), L = d.length(); a.sleeve(p, q, r * .6, r, { mat: 'white', seg: 16 }); const n = L > .05 ? 3 : 2; for (let i = 0; i < n; i++) { const m = along(p, d, L * (i + .5) / n); a.cyl(along(m, d, -.0022), along(m, d, .0022), r * 1.06, { mat: 'gun', seg: 16, ch: 0 }); } }

function sphere(a) {
  const S = [.2, .206, -.765], R = .08;
  a.part('Helium sphere', 'Polished titanium bottle: the reserve that tops up the cold loop.');
  a.ball(S, R, { mat: 'steel', seg: 44 }); a.lathe(S, Y, [[-.0025, R], [-.0025, R + .0012], [.0025, R + .0012], [.0025, R]], { mat: 'titan', seg: 44 });
  a.part('Sphere straps', 'Two sprung bands hold the bottle down on a rubber ring.');
  for (const [ax, e] of [[X, Z], [Z, X]]) { a.lathe(S, ax, [[-.006, R + .0005], [-.006, R + .003], [.006, R + .003], [.006, R + .0005], [-.006, R + .0005]], { mat: 'gun', seg: 40, arc: [-54 * D, 234 * D] }); for (const q of [-1, 1]) { const c = V(S[0], DECK + .003, S[2]).addScaledVector(e, q * .058); a.box(c, [.018, .006, .022], { mat: 'gun', dir: e }); screw(a, c.clone().add(V(0, .003, 0)).addScaledVector(e, q * .003), Y, .0042); } }
  a.torus([S[0], DECK + .002, S[2]], Y, .0435, .005, { mat: 'rubber', seg: 28, sides: 7 });
  a.part('Make-up valve and gauge', 'Bleeds helium into the loop when its pressure drops.');
  const t = V(-.62, .55, .56).normalize(), n = along(S, t, R); a.lathe(n, t, [[-.004, 0], [-.004, .016], [.006, .016], [.006, .01], [.012, .01], [.012, .013], [.026, .013], [.026, 0]], { mat: 'brass', seg: 12 });
  const e = along(n, t, .024); a.pipe([e, along(e, t, .014), [.07, .274, -.67], [.07, .274, -.576], [.07, .2, -.576]], .0036, { mat: 'steel', bend: .012 }); a.clamp([.07, .274, -.62], Z, [0, -1, 0], .0036); a.beam([.07, .137, -.62], [.07, .267, -.62], .007, .007, { mat: 'gun', up: X });
  const g = along(n, t, .019).add(V(.0, .012, .0)); a.cyl(g, [g.x, g.y + .012, g.z], .0035, { mat: 'brass', seg: 8 }); const f = V(.7, .1, .7).normalize(), h = V(g.x, g.y + .02, g.z).addScaledVector(f, -.004); a.lathe(h, f, [[0, 0], [0, .012], [.007, .012], [.007, .0105], [.006, .0105], [.006, 0]], { mat: 'gun', seg: 18 }); a.lathe(along(h, f, .0058), f, [[0, .0104], [.0006, .0104], [.0006, 0]], { mat: 'white', seg: 18 });
  a.box(along(h, f, .0068).add(V(-.001, .003, .001)), [.0012, .008, .0006], { mat: 'red', dir: f, up: [-.4, 1, .4], r: 0 });
}

function hotLoop(a) {
  pump(a, PB, -1, -1, 'Hot-loop pump', 'Moves the 620-kelvin loop that keeps the engine chamber from melting.', 'grey');
  const T = [.03, -.785];
  a.part('Expansion tank', 'Gives the hot loop room to swell as it heats up.');
  a.lathe([T[0], .15, T[1]], Y, [[0, 0], [.001, .018], [.005, .03], [.013, .039], [.022, .042], [.105, .042], [.114, .039], [.122, .03], [.126, .018], [.127, 0]], { mat: 'white', seg: 32 });
  for (const y of [.176, .25]) a.lathe([T[0], y, T[1]], Y, [[0, .042], [0, .0436], [.006, .0436], [.006, .042]], { mat: 'gun', seg: 32 });
  for (let i = 0; i < 3; i++) { const t = (i / 3 + .08) * TAU, c = Math.cos(t), s = Math.sin(t); a.beam([T[0] + c * .036, .139, T[1] + s * .036], [T[0] + c * .038, .178, T[1] + s * .038], .008, .005, { mat: 'gun', up: [c, 0, s] }); a.box([T[0] + c * .043, .1395, T[1] + s * .043], [.014, .005, .022], { mat: 'gun', dir: [c, 0, s] }); screw(a, [T[0] + c * .046, .142, T[1] + s * .046], Y, .003); }
  a.lathe([T[0], .276, T[1]], Y, [[0, 0], [0, .014], [.006, .014], [.006, .009], [.014, .009], [.016, .006], [.016, 0]], { mat: 'brass', seg: 8 });
  const nl = [-.5, 0, .866], nq = q => [T[0] + nl[0] * q, .213, T[1] + nl[2] * q]; a.box(nq(.0425), [.05, .017, .003], { mat: 'gun', dir: nl, r: .0008 }); a.decal(nq(.0441), [nl[2], 0, -nl[0]], Y, .0115, ['HOT 620 K'], { style: 'warn' });
  a.part('Sight glass', 'Shows the level at a glance: between the two marks is good.');
  const g = [T[0] + .029, T[1] + .045], w = [.54, 0, .84]; for (const y of [.19, .244]) { a.cyl([T[0] + .02, y, T[1] + .031], [g[0], y, g[1]], .005, { mat: 'brass', seg: 10 }); a.cyl([g[0], y - .007, g[1]], [g[0], y + .007, g[1]], .0078, { mat: 'brass', seg: 6 }); }
  a.cyl([g[0], .197, g[1]], [g[0], .222, g[1]], .0044, { mat: 'orange', seg: 12 }); a.cyl([g[0], .222, g[1]], [g[0], .237, g[1]], .0044, { mat: 'white', seg: 12 }); for (const y of [.208, .23]) a.torus([g[0], y, g[1]], Y, .0052, .0009, { mat: 'black', seg: 12, sides: 5 });
  a.part('Hot pipes', 'Steel, lagged with ceramic wool. From the chamber, through the pump, and back.');
  const hi = PORTS.hotIn[0], ho = PORTS.hotOut[0], r = .0095;
  a.pipe([[hi[0], hi[1], -.815], [hi[0], hi[1], -.735], [hi[0], .19, -.735], [-.105, .19, -.735]], r, { mat: 'steel', bend: .018 });
  a.pipe([[T[0] - .036, .25, T[1]], [hi[0], .25, T[1]]], .0075, { mat: 'steel' }); a.cyl([hi[0], .25, T[1] - .012], [hi[0], .25, T[1] + .012], .0135, { mat: 'steel', seg: 14 }); flange(a, [T[0] - .034, .25, T[1]], [-1, 0, 0], .016, .005, 6, .0025);
  a.pipe([[-.146, .234, -.773], [-.146, ho[1], -.773], [ho[0], ho[1], -.815]], r, { mat: 'steel', bend: .014 });
  a.part('Ceramic lagging', 'Fibre blanket and foil bands: 620 kelvin inside, warm to the touch outside.');
  wrap(a, [hi[0], .25, -.765], [hi[0], .25, -.752], .015);
  a.part('Hot coupling, in', 'From the engine chamber, at 620 K.'); coupling(a, hi, [0, 0, -1], .05, 'orange', [[-.081, .248, -.812], [0, 0, -1]]); a.part('Hot coupling, out', 'To the port radiator, then the starboard one, then back to the engine.'); coupling(a, ho, [0, 0, -1], .05, 'orange', [[-.109, .264, -.812], [0, 0, -1]]);
  a.part('Coupling bracket', 'Takes the pull of the hoses, so the pipes never feel it.'); a.plate([-.095, .256, -.812], X, Y, Asm.rect(.15, .046, .01), .005, { mat: 'gun', holes: [{ c: [.05, -.006], r: .0135 }, { c: [-.05, .006], r: .0135 }] }); a.beam([-.095, .137, -.8095], [-.095, .236, -.8095], .018, .006, { mat: 'gun', up: Z }); a.box([-.095, .14, -.803], [.03, .006, .022], { mat: 'gun' }); screw(a, [-.095, .143, -.799], Y, .0036);
}

function drive(a) {
  const c = [-.19, .19, -.585];
  a.part('Plant controller', 'Drives compressor and pumps, and trips them if a line leaks.');
  a.box([c[0], c[1], c[2]], [.17, .088, .11], { mat: 'dark', r: .005 }); a.fins([c[0], c[1] + .055, c[2]], [.0045, .024, .1], 15, [.0112, 0, 0], { mat: 'grey' });
  a.box([c[0], .1415, c[2]], [.19, .008, .12], { mat: 'gun' }); for (const x of [-.28, -.1]) for (const z of [-.63, -.54]) screw(a, [x, .1455, z], Y, .0036);
  a.box([c[0] - .0855, c[1], c[2]], [.003, .072, .094], { mat: 'blue', r: .001 }); for (const y of [.162, .218]) for (const z of [-.624, -.546]) screw(a, [-.277, y, z], [-1, 0, 0], .0032);
  a.decal([-.277, .19, -.585], Z, Y, .0215, ['COLD PLANT', 'FRANKFURT · 40 K'], { style: 'plate' });
  a.box([-.103, .19, -.585], [.004, .05, .07], { mat: 'gun', r: .001 });
  a.part('Plant power inlet', 'From the main bus, through its own fuse.'); a.box([.056, .1635, -.389], [.036, .05, .014], { mat: 'gun', r: .002 }); plug(a, PORTS.thermalPower[0], [0, 0, 1], .011, 'yellow');
  a.part('Plant cables', 'Yellow feeds the motors, white carries temperatures and pressures.');
  for (const [y, z, r] of [[.175, -.57, .0062], [.2, -.58, .0042], [.182, -.605, .0026]]) gland(a, [-.101, y, z], X, r); gland(a, [-.2, .2, -.64], [0, 0, -1], .0042); gland(a, [-.225, .2, -.53], Z, .0042); for (let i = 0; i < 3; i++) a.box([-.1005, .206, -.596 - i * .008], [.002, .005, .004], { mat: ['cyan', 'cyan', 'amber'][i], fx: 4, r: 0 });
  wire(a, [[.056, .163, -.395], [.053, .153, -.42], [.02, .148, -.48], [-.03, .15, -.53], [-.07, .165, -.56], [-.102, .175, -.57]], .0062, { mat: 'yellow', fx: 2 });
  wire(a, [[-.102, .2, -.58], [-.06, .205, -.6], [.02, .16, -.62], [.12, .15, -.635], [.2, .162, -.63], [.222, .2, -.612], [.226, .226, -.592], [.226, .229, -.58]], .0042, { mat: 'yellow', fx: 2 });
  wire(a, [[-.2, .2, -.638], [-.205, .206, -.665], [-.222, .222, -.69], [-.226, .229, -.712]], .0042, { mat: 'yellow', fx: 2 });
  wire(a, [[-.225, .2, -.532], [-.225, .205, -.514], [-.222, .215, -.498], [-.212, .226, -.4945], [-.206, .2325, -.487]], .0042, { mat: 'yellow', fx: 2 });
  wire(a, [[-.102, .185, -.605], [-.05, .175, -.63], [.01, .165, -.68], [.03, .17, -.72], [.028, .18, -.745]], .0026, { mat: 'white', fx: 6 });
}
