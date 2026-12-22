/* Lines and harness — Bremen. The two junction boxes are modelled here; the runs themselves are laid by
   tools/anatomy-route.js, which finds a way from connector to connector that touches nothing, and are stored in lines.js. */
import { Asm, V, vec, frame } from '../kit.js';
import { LINES } from './lines.js';
import { FRAMES } from './keel.js';

const FWD = [0, 0, 1], AFT = [0, 0, -1], UP = [0, 1, 0];
/** breaker box on the port side, data hub on the starboard side, both on frame F5 */
const PDU = [.465, .115, .02], HUB = [-.465, .115, .02], W = .1, H = .13, L = .17, TIP = .036;
const row = (c, z, d, xs, ys) => ys.flatMap(y => xs.map(x => [[+(c[0] + x).toFixed(4), +(c[1] + y).toFixed(4), +(c[2] + z).toFixed(4)], d]));
const box = c => [...row(c, L / 2 + TIP, FWD, [-.026, .026], [-.036, .002, .04]), ...row(c, -L / 2 - TIP, AFT, [-.026, .026], [-.036, .002, .04]), ...[-.026, .026].flatMap(x => [-.05, 0, .05].map(z => [[+(c[0] + x).toFixed(4), +(c[1] + H / 2 + TIP).toFixed(4), +(c[2] + z).toFixed(4)], UP]))];
export const PORTS = Object.fromEntries([['pdu', PDU], ['hub', HUB]].flatMap(([n, c]) => box(c).map((p, i) => [n + i, p])));

export const KIND = {
  bus: { name: 'Main power bus', note: '900 volts from the exhaust electrodes to the bank and the coils.', mat: 'yellow', fx: 2, bend: .045, every: .25 },
  aux: { name: 'Auxiliary power', note: 'Feeds the computer, the cell, the shield and the guns through one breaker each.', mat: 'yellow', fx: 2, bend: .035, every: .25 },
  cold: { name: 'Cold lines', note: 'Helium at 40 K, out to the coils and back, inside vacuum jackets.', mat: 'cyan', fx: 5, bend: .05, every: .25, end: 'steel' },
  hot: { name: 'Hot loop', note: 'Carries the heat of the engine to the radiators in the pods.', mat: 'steel', fx: 0, bend: .05, every: .25, end: 'copper' },
  data: { name: 'Data trunk', note: 'Glass fibre. Every order travels on two of the three trunks.', mat: 'white', fx: 6, bend: .03, every: .2 },
};

export function buildHarness(a) {
  junction(a, PDU, 'Breaker box', 'One breaker per system: a short circuit loses one consumer, never the craft.', 'yellow', ['BREMEN · 900 V DC', 'SICHERUNGEN 1–12']);
  junction(a, HUB, 'Data hub', 'Splits the three trunks of the flight computer to everything behind the seat.', 'blue', ['BREMEN · ARMACALL BUS', 'A · B · C']);
  for (const [kind, K] of Object.entries(KIND)) {
    const set = LINES.filter(l => l[1] === kind); if (!set.length) continue;
    for (const [name, , r, pts] of set) { a.part(name, K.note); run(a, pts, r, K); }
  }
}

function run(a, pts, r, K) {
  const P = pts.map(vec);
  a.pipe(P, r, { bend: Math.max(K.bend, r * 2.6), mat: K.mat, sides: r > .009 ? 12 : 8, fx: K.fx });
  for (const [p, q] of [[P[0], P[1]], [P[P.length - 1], P[P.length - 2]]]) {
    const d = q.clone().sub(p).normalize(), m = K.end || 'gun';                       // ferrule and strain relief where a line meets its connector
    a.lathe(p, d, [[-.004, 0], [-.004, r * 1.5], [r * 1.1, r * 1.5], [r * 1.4, r * 1.3], [r * 2.4, r * 1.22], [r * 2.6, r]], { mat: m, seg: 14 });
  }
  for (let i = 0; i < P.length - 1; i++) {                                            // clamps on the long straights, grommets through the frames
    const A = P[i], B = P[i + 1], d = B.clone().sub(A), len = d.length(); d.divideScalar(len);
    if (Math.abs(d.z) > .98) for (const [, z] of FRAMES) if ((A.z - z) * (B.z - z) < 0) { const p = A.clone().lerp(B, (z - A.z) / (B.z - A.z)); a.lathe(p.clone().addScaledVector(d, -.016), d, [[0, r], [0, r * 1.7], [.006, r * 1.9], [.026, r * 1.9], [.032, r * 1.7], [.032, r]], { mat: 'rubber', seg: 14 }); }
    const n = Math.floor((len - .1) / K.every); if (len > .24) for (let k = 0; k <= n; k++) {
      const p = A.clone().addScaledVector(d, len / 2 + (k - n / 2) * K.every), near = FRAMES.some(([, z]) => Math.abs(p.z - z) < .035); if (near) continue;
      a.sleeve(p.clone().addScaledVector(d, -.007), p.clone().addScaledVector(d, .007), r * 1.01, r * 1.38 + .001, { mat: 'gun', seg: 14 });
      const [, v] = frame(d, UP), s = Math.abs(d.y) > .5 ? v : V(0, 1, 0); a.bolt(p.clone().addScaledVector(s, r * 1.3), s, Math.max(.0034, r * .42), { mat: 'steel' });
    }
  }
}

function junction(a, c, name, note, lid, text) {
  const s = Math.sign(c[0]); a.part(name, note);
  a.box(c, [W, H, L], { mat: 'gun', r: .008 });
  a.box([c[0] + s * (W / 2 + .003), c[1], c[2]], [.008, H - .02, L - .02], { mat: lid, r: .003 });
  for (const y of [-1, 1]) for (const z of [-1, 0, 1]) a.bolt([c[0] + s * (W / 2 + .007), c[1] + y * (H / 2 - .018), c[2] + z * (L / 2 - .018)], [s, 0, 0], .0045);
  a.decal([c[0] + s * (W / 2 + .0085), c[1], c[2]], [0, 0, -s], [0, 1, 0], .036, text, { style: 'plate' });
  for (let k = 0; k < 9; k++) a.box([c[0] - s * (W / 2 + .004), c[1] - .045 + k * .0112, c[2]], [.012, .003, L - .03], { mat: 'gun', r: 0 });      // cooling ribs, inboard
  a.part(name + ' connectors', 'Keyed so that no two can be swapped.');
  for (const [p, d] of box(c)) {
    const w = vec(d), o = vec(p).addScaledVector(w, -TIP), r = .0125;
    a.lathe(o, w, [[-.002, 0], [-.002, r * 1.45], [.004, r * 1.45], [.004, r], [.012, r], [.012, r * 1.22], [.021, r * 1.22], [.021, r * .95], [.03, r * .85], [TIP, r * .6], [TIP, 0]], { mat: 'steel', seg: 16 });
    a.box(o.clone().addScaledVector(w, .0165).add(Math.abs(w.y) > .5 ? V(s * r * 1.2, 0, 0) : V(0, r * 1.2, 0)), Math.abs(w.y) > .5 ? [.004, .007, .004] : [.004, .004, .007], { mat: lid === 'blue' ? 'white' : 'red', r: 0 });
  }
  a.part(name + ' bracket'); for (const z of [-.06, .06]) { a.beam([c[0], c[1] - H / 2, c[2] + z], [c[0] + s * .02, c[1] - H / 2 - .035, c[2] + z], .05, .008, { mat: 'steel' }); }
}
