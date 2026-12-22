/* Monocoque — laid up in Barcelona, assembled in Västerås. Ring frames cut to the inside of the real skin,
   chine and shoulder longerons, keel ladder, heat wall, nose joint, docking sockets, workshop stands. */
import { Asm, V, vec } from '../kit.js';

/** frame stations nose to tail; the cockpit stands between F4 and F5 */
export const FRAMES = [['F1', 4.08], ['F2', 3.48], ['F3', 2.47], ['F4', 1.576], ['F5', -.26], ['F6', -.944], ['F7', -1.97]];
const D = Math.PI / 180, cyOf = z => z > 2.4 ? .28 : .35;

export function buildKeel(a, { env }) {
  const sec = z => env.section(z, { cy: cyOf(z), n: 144 });
  const dirAt = (z, deg, inset = .02) => { const cy = cyOf(z), s = sec(z); let b = s[0], bd = 9; for (const p of s) { const d = Math.abs(((Math.atan2(p[1] - cy, p[0]) / D - deg + 540) % 360) - 180); if (d < bd) { bd = d; b = p; } } const d = Math.hypot(b[0], b[1] - cy), k = (d - inset) / d; return V(b[0] * k, cy + (b[1] - cy) * k, z); };
  for (const [id, z] of FRAMES) {
    a.part(`Frame ${id}`, 'Carbon-ceramic ring cut to the inside of the skin; every panel bolts to one.');
    const s = sec(z), cy = cyOf(z), wide = z < 0, depth = z > 2.4 ? .036 : .05;
    if (s.length < 60) continue;
    const inner = s.map(([x, y]) => { const d = Math.hypot(x, y - cy), k = Math.max(.35, (d - depth - (Math.abs(x) > .8 ? .03 : 0)) / d); return [x * k, cy + (y - cy) * k]; });
    a.plate([0, 0, z - .009], [1, 0, 0], [0, 1, 0], s, .018, { mat: 'white', holes: [inner.slice().reverse()] });
    // a flange along the inner edge stiffens the plate, bolts and lightening holes follow it
    const rim = inner.map(([x, y]) => V(x, y, z)); rim.push(rim[0].clone()); a.sweep(rim, .0065, { mat: 'steel', sides: 6, closed: true });
    s.forEach((p, i) => { if (i % 5) return; const q = inner[i], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) < .028) return; a.lathe([m[0], m[1], z + .009], [0, 0, 1], [[0, 0], [0, .008], [.004, .008], [.005, .005], [.005, 0]], { mat: i % 10 ? 'dark' : 'steel', seg: 8 }); });
    const top = dirAt(z, 62, .06); a.decal([top.x, top.y, z + .0115], [1, 0, 0], [0, 1, 0], .022, [id], { style: 'stencil' });
  }
  a.part('Chine longerons', 'The two tubes that carry the length of the craft, nose to tail.');
  for (const deg of [-32, 212]) { const fw = FRAMES.slice(0, 4).map(([, z]) => dirAt(z, deg, .035)); a.sweep(a.route(fw, .2), .017, { mat: 'titan', sides: 14 }); }
  for (const s of [-1, 1]) { a.sweep(a.route([V(s * .445, .055, 1.576), V(s * .53, .055, .6), V(s * .6, .05, -.26), V(s * .56, .05, -.944), V(s * .42, .05, -1.97)], .3), .017, { mat: 'titan', sides: 14 }); for (const z of [1.2, .8, .4, 0, -.6, -1.3, -1.65]) { const x = s * (z > .6 ? .445 + (1.576 - z) / .976 * .085 : z > -.26 ? .53 + (.6 - z) / .86 * .07 : .6 - (-.26 - z) / 1.71 * .17); a.box([x, .03, z], [.05, .025, .045], { mat: 'gun' }); } }
  a.part('Frame F5 posts', 'Stand behind the seat and take the two rear mounts of the cell.');
  for (const s of [-1, 1]) {
    const x = s * .385; a.beam([x, .06, -.262], [x, .69, -.262], .034, .02, { mat: 'white', up: [0, 0, 1] });
    for (const y of [.08, .672]) { a.box([x, y, -.262], [.07, .03, .03], { mat: 'steel' }); for (const k of [-1, 1]) a.bolt([x + k * .024, y, -.247], [0, 0, 1], .0055); }
    a.box([s * .37, .36, -.25], [.036, .036, .024], { mat: 'steel' }); a.bolt([s * .37, .36, -.238], [0, 0, 1], .007);
    for (const y of [.14, .21, .28, .45, .52, .59]) a.lathe([x, y, -.2515], [0, 0, 1], [[0, .007], [0, .0095], [.0012, .0095], [.0012, .007], [0, .007]], { mat: 'steel', seg: 14 });
  }
  a.part('Shoulder longerons');
  for (const deg of [47, 133]) { a.sweep(FRAMES.slice(0, 4).map(([, z]) => dirAt(z, deg, .026)), .011, { mat: 'titan', sides: 10 }); a.sweep(FRAMES.slice(4).map(([, z]) => dirAt(z, deg, .026)), .011, { mat: 'titan', sides: 10 }); }
  a.part('Stringers'); for (const deg of [8, 172]) a.sweep(FRAMES.slice(0, 4).map(([, z]) => dirAt(z, deg, .022)), .007, { mat: 'steel', sides: 8 }); for (const deg of [75, 105]) a.sweep(FRAMES.slice(4).map(([, z]) => dirAt(z, deg, .022)), .007, { mat: 'steel', sides: 8 });
  a.part('Nose joint', 'Eight bolts and the whole nose comes off for a replacement.');
  { const s = sec(2.47), p = s.map(([x, y]) => V(x, y, 2.50)); p.push(p[0].clone()); a.sweep(p, .009, { mat: 'blue', sides: 8, closed: true }); for (let i = 0; i < 8; i++) { const q = s[Math.floor((i + .5) / 8 * s.length)]; a.cyl([q[0] * .95, .28 + (q[1] - .28) * .95, 2.485], [q[0] * .95, .28 + (q[1] - .28) * .95, 2.53], .011, { mat: 'steel', seg: 6 }); } }
  a.part('Docking sockets', 'Three points hold the craft on its stands.');
  for (const [x, z] of SOCKETS) { a.lathe([x, -.012, z], [0, 1, 0], [[0, .03], [0, .05], [.022, .046], [.022, .03], [0, .03]], { mat: 'steel', seg: 28 }); a.boltRing([x, .01, z], [0, 1, 0], .04, 8, .005); }
  a.part('Type plate'); a.decal([.0, .02, 2.62], [1, 0, 0], [0, 0, -1], .05, ['FEISAR FX350 · 2207', 'VÄSTERÅS · FSR-350-0007'], { style: 'plate' });
}

export const SOCKETS = [[0, 3.12], [.42, -1.12], [-.42, -1.12]];
/** the stands stay on the floor when the craft lifts off them */
export function buildStand(a, floor) {
  for (const [x, z] of SOCKETS) {
    const f = [x, floor, z], up = [0, 1, 0], H = -.03 - floor;
    a.part('Service stand', 'Holds the craft 0.80 m up until the field takes the weight.');
    a.lathe(f, up, [[0, 0], [0, .2], [.012, .21], [.03, .2], [.04, .085], [.06, .07], [.06, 0]], { mat: 'dark', seg: 40 }); a.boltRing([x, floor + .022, z], up, .175, 8, .012, { mat: 'steel' });
    a.lathe(f, up, [[.05, .05], [.3, .05], [.305, .056], [.33, .056], [.335, .05], [.335, .034]], { mat: 'white', seg: 32 });
    a.lathe(f, up, [[.32, .031], [H - .05, .031], [H - .05, .02]], { mat: 'steel', seg: 28 });
    a.lathe(f, up, [[H - .06, 0], [H - .06, .05], [H - .035, .07], [H - .012, .07], [H, .044], [H, 0]], { mat: 'rubber', seg: 32 });
    for (let k = 0; k < 3; k++) { const q = k / 3 * Math.PI * 2 + .4, c = Math.cos(q), t = Math.sin(q); a.pipe([[x + c * .16, floor + .03, z + t * .16], [x + c * .06, floor + .22, z + t * .06]], .009, { mat: 'steel', ends: 1.7, endMat: 'gun' }); }
    a.lathe(f, up, [[.12, .051], [.12, .054], [.17, .054], [.17, .051]], { mat: 'yellow', seg: 32 });
  }
}
