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
  hot: { name: 'Hot loop', note: 'Carries the heat of the engine to the radiators in the wings.', mat: 'orange', fx: 2, bend: .05, every: .25, end: 'steel' },
  data: { name: 'Data trunk', note: 'Glass fibre. Every order travels on two of the three trunks.', mat: 'white', fx: 6, bend: .03, every: .2 },
};

/** what each run is for: the name comes from tools/anatomy-route.js */
const NOTES = {
  'Generator to bank, plus': '12 megawatts, tapped straight from the exhaust.', 'Generator to bank, minus': 'The way back. It runs beside the plus cable, so their fields cancel.',
  'Bank to inverters, plus': '900 volts forward to the four inverters behind the nose.', 'Bank to inverters, minus': 'The other half of the same circuit, on the far side of the keel.',
  'Inverter 3 to port wing coil': 'Shaped current for the round coil in the port wing.', 'Inverter 4 to starboard wing coil': 'Shaped current for the round coil in the starboard wing.',
  'Cold out, keel coils': 'Helium at 40 K, on its way to the twelve coils in the keel.', 'Keel coils to bank plates': 'Still cold enough to cool the capacitor cells on the way home.', 'Cold return, bank': 'Two degrees warmer, back to the cold plant.',
  'Cold out, port wing coil': 'Helium at 40 K, out to the port wing.', 'Port wing coil to starboard wing coil': 'The same helium crosses the hull and cools the other wing coil.', 'Cold return, starboard wing coil': 'Back to the cold plant to be chilled again.',
  'Engine to hot-loop pump': 'Coolant at 620 K, straight from the chamber.', 'Pump to port radiator': 'First half of the heat goes out in the port wing.', 'Port radiator to starboard radiator': 'The second half goes out on the other side.', 'Starboard radiator to engine': 'Cooled to 480 K, back to the chamber.',
  'Breaker box feed': 'Everything that is not a coil lives on this one cable.', 'Armacall supply': 'Power for the three flight computers.', 'Cell supply': '270 volts for the cockpit: screens, lamps, air pump.', 'Sensor supply': 'Power for the laser eye in the nose.', 'Trim coil supply': 'Power for the small coil in the nose.',
  'Port gun supply': 'Charges the port pulse cannon, eight times a second.', 'Starboard gun supply': 'Charges the starboard pulse cannon, eight times a second.', 'Shield supply': 'Refills the shield after a hit, in two seconds.', 'Intake supply': 'Fires the spark that makes the air conduct.', 'Compressor supply': 'Drives the five magnetic stages.', 'Tru-Fly supply': 'Spins the wheel up and holds its speed.', 'Cold plant supply': 'Runs the coolers and both pumps.',
  'Port tip coil supply': 'Power for the trim coil in the port wingtip.', 'Starboard tip coil supply': 'Power for the trim coil in the starboard wingtip.', 'Port brake supply': 'Power for the two rams that throw the port brake open.', 'Starboard brake supply': 'Power for the two rams that throw the starboard brake open.',
  'Trunk A': 'Glass fibre. Every order travels on two of the three trunks.', 'Trunk B': 'Glass fibre. Every order travels on two of the three trunks.', 'Trunk C': 'Glass fibre. Every order travels on two of the three trunks.',
  'Sensor data': 'The shape of the track ahead, 4,000 times a second.', 'Trim data': 'Tells the nose coil how hard to push.', 'Coil control': 'Tells the inverters how much current each coil gets.', 'Cell data': 'Stick, pedals and screens.',
  'Tru-Fly data': 'Tilt and speed of the wheel.', 'Shield data': 'Warns the shield that a hit is coming.', 'Starboard gun data': 'Fire orders for the starboard cannon.', 'Port gun data': 'Fire orders for the port cannon.', 'Intake data': 'Sets the intake lips and the spark.', 'Syrus data': 'Throttle, and the temperature of the chamber.',
  'Port jet valve': 'Opens the port steering jet.', 'Starboard jet valve': 'Opens the starboard steering jet.', 'Port brake data': 'How far the port brake must open.', 'Starboard brake data': 'How far the starboard brake must open.',
};

export function buildHarness(a) {
  junction(a, PDU, 'Breaker box', 'One breaker for each system, so a short circuit loses one of them and never the craft. Also makes 270 volts for the cockpit.', 'yellow', ['BREMEN · 900 V DC', 'SICHERUNGEN 1–12']);
  junction(a, HUB, 'Data hub', 'Splits the three trunks of the flight computer to everything behind the seat.', 'blue', ['BREMEN · ARMACALL BUS', 'A · B · C']);
  for (const [kind, K] of Object.entries(KIND)) {
    const set = LINES.filter(l => l[1] === kind); if (!set.length) continue;
    for (const [name, , r, pts] of set) { a.part(name, NOTES[name] || K.note); run(a, pts, r, K); }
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
