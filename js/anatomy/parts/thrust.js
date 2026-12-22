/* Syrus thrust chambers — Toulouse. The main chamber bolts to the compressor (parts/air.js); two pod jets
   burn plasma tapped from it. Front to back: flange, injector ring, p-B11 chamber in its confinement coils,
   magnetic throat, generator electrodes, the round-to-trapezoid tailpipe of the FX350. */
import { Asm, V, vec } from '../kit.js';

const TAU = Math.PI * 2, AFT = [0, 0, -1], AX = .41, FRONT = -1.5;

export const PORTS = {
  dcP: [[.262, .36, -2.16], [1, 0, 0]], dcM: [[.262, .46, -2.16], [1, 0, 0]],
  hotOut: [[.2, .6, -1.62], [.4, .9, 0]], hotIn: [[.2, .6, -1.96], [.4, .9, 0]],
  syrusData: [[-.27, .52, -1.56], [-1, .3, 0]], valveP: [[.62, .27, -2.19], [-.2, 1, 0]], valveS: [[-.62, .27, -2.19], [.2, 1, 0]],
};

/** a coil pack: n×m copper turns between two end plates */
function pack(a, o, R, half, { rows = 2, cols = 3, r = .008, fx = 1, seg = 52, cheek = .03 } = {}) {
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) a.torus(vec(o).addScaledVector(vec(AFT), (j - (cols - 1) / 2) * r * 1.94), AFT, R + (i + .5) * r * 1.94, r, { mat: 'copper', seg, sides: 8, fx });
  const w = cols * r + .002; for (const s of [-1, 1]) a.lathe(o, AFT, [[s * w, R - .006], [s * w, R + cheek], [s * (w + half), R + cheek], [s * (w + half), R - .006], [s * w, R - .006]], { mat: 'gun', seg });
}

export function buildThrust(a) {
  const at = s => [0, AX, FRONT - s], o = [0, AX, FRONT], P = p => p;
  a.part('Injector ring', 'Twelve needles, six for hydrogen and six for boron, feed the hot core.');
  a.flange(at(0), AFT, .262, .016, { rIn: .195, n: 24, s: .006 });
  a.torus(at(.036), AFT, .214, .013, { mat: 'brass', seg: 60 });
  for (let i = 0; i < 12; i++) { const q = (i + .5) / 12 * TAU, c = Math.cos(q), t = Math.sin(q); a.cyl([c * .214, AX + t * .214, FRONT - .036], [c * .158, AX + t * .158, FRONT - .072], .006, { mat: 'steel', seg: 8 }); a.cyl([c * .226, AX + t * .226, FRONT - .036], [c * .248, AX + t * .248, FRONT - .036], .0095, { mat: 'gun', seg: 6 }); a.cyl([c * .246, AX + t * .246, FRONT - .036], [c * .256, AX + t * .256, FRONT - .036], .006, { mat: 'brass', seg: 8 }); }
  a.part('Chamber liner', 'Ceramic tiles. The plasma never touches them: the field holds it a hand’s width away.');
  a.lathe(o, AFT, [[.016, .168], [.016, .186], [.07, .19], [.15, .196], [.32, .196], [.42, .184], [.48, .162], [.48, .146], [.42, .168], [.32, .18], [.15, .18], [.07, .174], [.016, .168]], { mat: 'ceramic', seg: 54, arc: [.30 * TAU, 1.02 * TAU] });
  a.part('Plasma core', 'Hydrogen–boron plasma. No neutrons, no radioactive waste.');
  a.lathe(o, AFT, [[.02, 0], [.05, .04], [.12, .088], [.21, .108], [.3, .1], [.39, .066], [.47, .044], [.55, .05], [.62, .07], [.62, 0]], { mat: 'plasma', seg: 36, fx: 3 });
  a.part('Confinement coils', 'Six cooled copper windings. Together they carry the pressure of the burn.');
  for (let i = 0; i < 6; i++) pack(a, at(.075 + i * .07), .206 - (i > 4 ? .014 : 0), .005, { rows: 2, cols: 3, r: .0078 });
  a.part('Tie rods'); for (let i = 0; i < 8; i++) { const q = (i + .5) / 8 * TAU, c = Math.cos(q) * .25, t = Math.sin(q) * .25; a.cyl([c, AX + t, FRONT - .02], [c, AX + t, FRONT - .485], .0072, { mat: 'steel', seg: 10 }); for (const s of [.024, .468]) { a.cyl([c, AX + t, FRONT - s], [c, AX + t, FRONT - s - .011], .014, { mat: 'gun', seg: 6 }); a.cyl([c, AX + t, FRONT - s - .011], [c, AX + t, FRONT - s - .014], .017, { mat: 'steel', seg: 14 }); } }
  a.part('Igniters', 'Four microwave lances light the burn.');
  for (const q of [.09, .21, .59, .71]) { const c = Math.cos(q * TAU), t = Math.sin(q * TAU), p = (r, s) => [c * r, AX + t * r, FRONT - s]; a.cyl(p(.2, .11), p(.262, .11), .011, { mat: 'ceramic', seg: 14 }); a.cyl(p(.262, .11), p(.288, .11), .015, { mat: 'yellow', seg: 6 }); a.cable([p(.288, .11), p(.31, .1), p(.3, .04), p(.27, .012)], .0045, { mat: 'yellow', fx: 2 }); }
  a.part('View port', 'Sapphire window. If it is not violet, do not launch.');
  { const q = .10 * TAU, c = Math.cos(q), t = Math.sin(q), p = r => [c * r, AX + t * r, FRONT - .32]; a.sleeve(p(.19), p(.262), .018, .026, { mat: 'steel', seg: 24 }); a.flange(p(.25), [c, t, 0], .036, .01, { rIn: .018, n: 8, s: .004 }); a.cyl(p(.245), p(.252), .018, { mat: 'plasma', fx: 3, seg: 20 }); }
  a.part('Aft bulkhead'); a.flange(at(.482), AFT, .262, .018, { rIn: .15, n: 24, s: .006, both: true });
  a.part('Throat coil', 'Six tesla squeeze the plasma here; it leaves at 9.6 km a second.');
  a.lathe(o, AFT, [[.5, .15], [.5, .168], [.545, .138], [.6, .132], [.66, .144], [.72, .166], [.72, .155], [.66, .133], [.6, .121], [.545, .126], [.5, .15]], { mat: 'titan', seg: 48 });
  pack(a, at(.565), .146, .006, { rows: 3, cols: 3, r: .0085, cheek: .062 });
  a.boltRing(at(.602), AFT, .197, 14, .0045);
  a.part('Generator electrodes', 'Six pairs tap 12 MW straight from the exhaust: the only generator on board.');
  a.sleeve(at(.625), at(.75), .168, .178, { mat: 'ceramic', seg: 44 });
  for (let i = 0; i < 12; i++) { const q = (i + .5) / 12 * TAU, c = Math.cos(q), t = Math.sin(q); a.box([c * .19, AX + t * .19, FRONT - .688], [.036, .026, .1], { mat: i % 2 ? 'copper' : 'gun', up: [c, t, 0], dir: [0, 0, 1] }); a.cyl([c * .2, AX + t * .2, FRONT - .66], [c * .219, AX + t * .219, FRONT - .66], .0065, { mat: 'yellow', seg: 8 }); }
  for (const [s, dy, n] of [[.66, 0, 'a'], [.716, 0, 'b']]) a.torus(at(s), AFT, .222, .007, { mat: 'yellow', seg: 56, fx: 2 });
  a.part('DC terminals', 'Two bars carry the current forward to the capacitor bank.');
  for (const [y, s] of [[.36, .66], [.46, .66]]) { a.box([.243, y, FRONT - s], [.05, .05, .07], { mat: 'gun' }); a.cyl([.262, y, FRONT - s], [.285, y, FRONT - s], .016, { mat: 'yellow', seg: 16 }); a.cyl([.285, y, FRONT - s], [.292, y, FRONT - s], .012, { mat: 'brass', seg: 6 }); }
  // the tailpipe: a loft from the round throat to the trapezoid nozzle painted on the craft
  a.part('Tailpipe', 'Turns the round jet into the flat one that suits a craft this low.');
  const ring = (z, k, out) => Array.from({ length: 48 }, (_, i) => { const q = i / 48 * TAU, c = Math.cos(q), t = Math.sin(q), R = .172 + out, w = t > 0 ? .205 : .16, sx = Math.sign(c) * Math.min(1, Math.pow(Math.abs(c), .32) * 1.02), sy = Math.sign(t) * Math.min(1, Math.pow(Math.abs(t), .32) * 1.02); return [c * R + (sx * (w + out) - c * R) * k, AX + t * R + (sy * (.1 + out) + .004 - t * R) * k, z]; });
  const loft = (rings, mat, inside) => { const pos = [], nor = [], idx = [], n = 48; rings.forEach((r, i) => r.forEach((p, j) => { const q = r[(j + 1) % n], o2 = r[(j + n - 1) % n], u = (rings[i + 1] || r)[j], d = (rings[i - 1] || r)[j], e1 = [q[0] - o2[0], q[1] - o2[1], q[2] - o2[2]], e2 = [u[0] - d[0], u[1] - d[1], u[2] - d[2]], N = V(e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]).normalize(); if ((N.x * p[0] + N.y * (p[1] - AX)) * (inside ? -1 : 1) < 0) N.negate(); pos.push(...p); nor.push(N.x, N.y, N.z); })); for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) { const A = i * n + j, B = i * n + (j + 1) % n; idx.push(A, B, A + n, B, B + n, A + n); } a.raw(pos, nor, idx, { mat }); };
  const zs = [0, .12, .28, .5, .72, .88, 1], e = t => t * t * (3 - 2 * t), Z = t => FRONT - .75 - t * .5;
  loft(zs.map(t => ring(Z(t), e(t), .012)), 'titan'); loft(zs.map(t => ring(Z(t), e(t), 0)), 'dark', true);
  // four saddle coils lie on the tailpipe, one on each side; a point of its skin is found from t (along) and q (round)
  a.part('Vector coils', 'Four saddle coils, above, below and at the sides. Together they bend the jet up, down and sideways.');
  const skin = (t, q, out) => { const r = ring(Z(t), e(t), out), f = ((q / TAU) % 1 + 1) % 1 * 48, k = Math.floor(f), m = f - k; return V(...r[k % 48]).lerp(V(...r[(k + 1) % 48]), m); }, se = (x, n) => Math.sign(x) * Math.pow(Math.abs(x), n);
  for (let s4 = 0; s4 < 4; s4++) for (let k = 0; k < 4; k++) { const p = [], n = Math.round(26 + 22 * a.q); for (let i = 0; i < n; i++) { const w = i / n * TAU; p.push(skin(.48 + se(Math.cos(w), .42) * (.36 - k * .032), s4 * TAU / 4 + se(Math.sin(w), .42) * (.62 - k * .075), .0205)); } p.push(p[0].clone()); a.sweep(p, .0068, { mat: 'copper', sides: 7, closed: true, fx: 1 }); }
  for (const t of [.12, .42, .72]) { const r = ring(Z(t), e(t), .02), p = r.map(q => V(...q)); p.push(p[0].clone()); a.sweep(p, .005, { mat: 'gun', sides: 6, closed: true }); }
  a.part('Nozzle lip'); for (let k = 0; k < 2; k++) { const r = ring(Z(1) + k * .012, 1, .014), p = r.map(q => V(...q)); p.push(p[0].clone()); a.sweep(p, .008, { mat: 'steel', sides: 8, closed: true }); }
  // heat shield straps and mounts
  a.part('Engine mounts', 'Four links. 54 kN goes into the frames through these.');
  for (const s of [-1, 1]) for (const [z, fz] of [[-1.53, -1.5], [-1.99, -1.97]]) { const top = V(s * .245, AX - .12, z), foot = V(s * .37, .06, fz); a.pipe([top, V(s * .34, .2, (z + fz) / 2), foot], .015, { bend: .06, ends: 1.7, endMat: 'gun' }); a.box(foot, [.07, .026, .08], { mat: 'gun' }); for (const q of [-1, 1]) a.bolt([foot.x, .073, foot.z + q * .028], [0, 1, 0], .008); a.box([top.x, top.y, top.z], [.04, .04, .05], { mat: 'gun' }); }
  a.part('Chamber coolant', 'Takes the heat off the liner before it reaches the windings, and carries it to the wings at 620 K.');
  for (const [z, d] of [[-1.62, 1], [-1.96, -1]]) { a.torus([0, AX, z - d * .018], AFT, .262, .0075, { mat: 'orange', seg: 56, fx: 2 }); a.pipe([[.18, AX + .19, z - d * .018], [.2, .6, z]], .009, { mat: 'orange', fx: 2 }); a.cyl([.196, .592, z], [.204, .61, z], .016, { mat: 'steel', seg: 6 }); }
  a.decal([.263, AX + .0, -1.76], [0, 0, -1], [0, 1, 0], .05, ['SYRUS SR-9', 'TOULOUSE · 54 kN'], { style: 'blue' });
  fuel(a); for (const s of [-1, 1]) podJet(a, s);
}
/** the fuel cartridge hangs on the chamber flange, port side: two bottles, one shut-off valve, two lines to the injector ring */
function fuel(a) {
  const X = .337, Z0 = -1.476, Z1 = -1.652, R = .0405, Y = [.468, .372], FWD = [0, 0, 1], OUT = [1, 0, 0];
  [['Hydrogen bottle', 'red', 'H', 'H2'], ['Boron bottle', 'teal', 'B', 'B11']].forEach(([name, mat, k, text], i) => {
    const y = Y[i], o = [X, y, Z0]; a.part(name, i ? 'Boron, carried as a gas. Boron and hydrogen fuse into plain helium.' : 'With the boron it makes 40 grams: 75 minutes at full thrust. Changed between races.');
    a.lathe(o, AFT, [[-.004, 0], [-.004, .014], [.002, .017], [.008, .029], [.018, .0385], [.026, R], [.15, R], [.158, .0385], [.168, .029], [.174, .014], [.176, 0]], { mat: 'white', seg: 34 });
    for (const [z0, z1] of [[.034, .052], [.126, .144]]) a.lathe(o, AFT, [[z0, R], [z0, R + .0012], [z1, R + .0012], [z1, R]], { mat, seg: 34 });
    a.decal([X + R + .0004, y, Z0 - .088], AFT, [0, 1, 0], .024, [text], { style: 'stencil' });
  });
  a.part('Fuel cradle', 'Two straps with one lever: a mechanic changes both bottles in twenty seconds.');
  for (const z of [Z0 - .062, Z0 - .114]) {
    for (const y of Y) a.lathe([X, y, z + .006], AFT, [[0, R + .0004], [0, R + .0036], [.012, R + .0036], [.012, R + .0004]], { mat: 'steel', seg: 34 });
    a.box([X - R - .006, (Y[0] + Y[1]) / 2, z], [.007, .165, .016], { mat: 'gun', r: .001 }); a.box([X + .012, (Y[0] + Y[1]) / 2, z], [.05, .006, .012], { mat: 'gun', r: .001 });
    for (const y of [Y[0] + .06, Y[1] - .06]) a.bolt([X - R - .0025, y, z], OUT, .0055);
  }
  for (const y of [.45, .39]) { a.box([.279, y, -1.522], [.034, .012, .012], { mat: 'titan', r: .001 }); a.box([.2885, y, -1.533], [.007, .02, .034], { mat: 'titan', r: .001 }); a.bolt([.27, y + .006, -1.522], [0, 1, 0], .004); }
  a.part('Fuel shut-off', 'One lever closes both bottles. The fire handle in the cockpit pulls the same valve.');
  a.box([X - .004, .42, -1.4565], [.05, .142, .026], { mat: 'gun', r: .004 }); for (const y of Y) a.cyl([X, y, -1.47], [X, y, -1.478], .0165, { mat: 'steel', seg: 6 });
  for (const y of [.36, .48]) a.bolt([X + .0215, y, -1.4565], OUT, .0045);
  a.cyl([X + .02, .42, -1.4565], [X + .031, .42, -1.4565], .0125, { mat: 'steel', seg: 20 }); a.box([X + .034, .441, -1.4565], [.007, .064, .013], { mat: 'red', r: .002 }); a.cyl([X + .03, .42, -1.4565], [X + .0395, .42, -1.4565], .0065, { mat: 'gun', seg: 6 });
  a.part('Fuel lines', 'Hydrogen above, boron below, each into its own half of the injector ring.');
  Y.forEach((y, i) => { const q = (i ? -.5 : .5) / 12 * TAU, c = Math.cos(q), t = Math.sin(q), p = (r, z) => [c * r, AX + t * r, z]; a.pipe([[X - .029, y, -1.4565], [.283, y, -1.4565], [.283, AX + t * .283 / c, -1.495], [.283, AX + t * .283 / c, -1.536], p(.2585, -1.536)], .0048, { mat: i ? 'teal' : 'red', bend: .012, sides: 9 }); a.cyl([X - .029, y, -1.4565], [X - .041, y, -1.4565], .0088, { mat: 'steel', seg: 6 }); a.cyl(p(.255, -1.536), p(.266, -1.536), .0082, { mat: 'steel', seg: 6 }); });
}

/** pod jet: a crossover from the main chamber, gate valve, confined barrel, swivelling nozzle */
function podJet(a, s) {
  const n = s > 0 ? 'Port jet' : 'Starboard jet', x = s * .726, y = .135, at = z => [x, y, z];
  a.part(`${n} · plasma crossover`, 'Feeds the pod jet from the main chamber: one fire, three nozzles.');
  const run = [[s * .2, AX - .08, -1.93], [s * .33, .27, -2.0], [s * .52, .19, -2.08], [x, y, -2.2]]; a.cable(run, .034, { mat: 'steel', sides: 14 });
  { const c = a.route(run, .1); for (let k = 1; k < 9; k++) { const t = k / 9, i = Math.min(c.length - 2, Math.floor(t * (c.length - 1))), p = c[i].clone().lerp(c[i + 1], t * (c.length - 1) - i), d = c[i + 1].clone().sub(c[i]); a.torus(p, d, .042, .0065, { mat: 'copper', seg: 26, sides: 7, fx: 1 }); } }
  a.part(`${n} · gate valve`, 'Opens in three milliseconds to turn the craft.');
  a.lathe(at(-2.17), AFT, [[0, 0], [0, .05], [.012, .07], [.012, .082], [.03, .082], [.03, .066], [.075, .066], [.075, .082], [.093, .082], [.093, .06], [.1, 0]], { mat: 'gun', seg: 32 }); a.boltRing(at(-2.182), [0, 0, 1], .074, 10, .004);
  a.cyl([s * .67, y + .05, -2.22], [s * .62, .235, -2.19], .022, { mat: 'steel', seg: 16 }); a.cyl([s * .632, .215, -2.198], [s * .62, .262, -2.19], .032, { mat: 'yellow', seg: 20 }); a.cyl([s * .62, .262, -2.19], [s * .619, .27, -2.19], .02, { mat: 'gun', seg: 6 });
  a.part(`${n} · confinement barrel`, '12 kN each. Push one harder than the other and the craft turns.');
  a.lathe(at(-2.26), AFT, [[0, 0], [0, .05], [.02, .062], [.34, .06], [.38, .05], [.38, .038], [.34, .048], [.02, .05], [.01, 0]], { mat: 'titan', seg: 36 });
  for (let i = 0; i < 4; i++) pack(a, at(-2.31 - i * .068), .066, .004, { rows: 2, cols: 3, r: .0058, seg: 36, cheek: .026 });
  for (let i = 0; i < 4; i++) { const q = (i + .5) / 4 * TAU, c = Math.cos(q) * .096, t = Math.sin(q) * .096; a.cyl([x + c, y + t, -2.28], [x + c, y + t, -2.545], .005, { mat: 'steel', seg: 8 }); }
  a.lathe(at(-2.27), AFT, [[0, .05], [0, .106], [.008, .106], [.008, .05]], { mat: 'gun', seg: 36 }); a.lathe(at(-2.54), AFT, [[0, .05], [0, .106], [.01, .106], [.01, .05]], { mat: 'gun', seg: 36 });
  a.part(`${n} · plasma`); a.lathe(at(-2.5), AFT, [[0, 0], [.02, .03], [.2, .034], [.36, .05], [.36, 0]], { mat: 'plasma', seg: 24, fx: 3 });
  a.part(`${n} · nozzle and vector ring`, 'Swings fifteen degrees either way on three rams.');
  a.lathe(at(-2.6), AFT, [[0, .046], [0, .056], [.08, .052], [.2, .066], [.32, .088], [.32, .08], [.2, .057], [.08, .042], [0, .046]], { mat: 'titan', seg: 36 });
  a.lathe(at(-2.79), AFT, [[0, .07], [0, .092], [.005, .096], [.03, .096], [.035, .092], [.035, .074], [0, .07]], { mat: 'gun', seg: 36 });
  for (let i = 0; i < 12; i++) { const q = i / 12 * TAU, c = Math.cos(q), t = Math.sin(q); a.box([x + c * .087, y + t * .087, -2.885], [.04, .005, .09], { mat: 'dark', up: [c, t, 0], dir: [c * .12, t * .12, -1], r: .0015 }); }
  for (let i = 0; i < 3; i++) { const q = i / 3 * TAU + .5, c = Math.cos(q), t = Math.sin(q), p = (r, z) => [x + c * r, y + t * r, z]; a.cyl(p(.095, -2.56), p(.099, -2.68), .0115, { mat: 'steel', seg: 14 }); a.cyl(p(.099, -2.68), p(.098, -2.785), .0055, { mat: 'white', seg: 10 }); a.ball(p(.098, -2.79), .0095, { mat: 'gun', seg: 12 }); a.ball(p(.095, -2.555), .0105, { mat: 'gun', seg: 12 }); }
  a.part(`${n} · outlet sleeve`, 'Carries the jet through the tail, so that the skin stays cool.');
  a.lathe(at(-2.955), AFT, [[0, .092], [0, .109], [.009, .109], [.012, .098], [.186, .098], [.19, .102], [.2, .102], [.2, .094], [.186, .092], [0, .092]], { mat: 'titan', seg: 40 });
  for (const d of [.045, .075, .105, .135]) a.torus(at(-2.955 - d), AFT, .0915, .0016, { mat: 'gun', seg: 36, sides: 5 });
  for (let i = 0; i < 3; i++) { const q = (i + .5) / 3 * TAU + .5, c = Math.cos(q) * .1035, t = Math.sin(q) * .1035; a.cyl([x + c, y + t, -2.55], [x + c, y + t, -2.957], .0042, { mat: 'steel', seg: 8 }); a.cyl([x + c, y + t, -2.963], [x + c, y + t, -2.971], .0075, { mat: 'gun', seg: 6 }); }
}
