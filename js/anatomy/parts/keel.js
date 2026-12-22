/* Monocoque — laid up in Barcelona, assembled in Västerås. Ring frames cut to the inside of the real skin,
   chine and shoulder longerons, keel ladder, heat wall, nose joint, docking sockets, workshop stands. */
import { Asm, V, vec } from '../kit.js';

/** frame stations nose to tail; the cockpit stands between F4 and F5 */
export const FRAMES = [['F1', 4.08], ['F2', 3.48], ['F3', 2.47], ['F4', 1.576], ['F5', -.26], ['F6', -.944], ['F7', -1.97]];
const D = Math.PI / 180, cyOf = z => z > 2.4 ? .28 : .35;

const AFT_ = [0, 0, -1];
export function buildKeel(a, { env }) {
  // lowest line a part may reach at (x, z): 6 mm above the inside of the belly, wherever the pan steps up
  const above = (x, y, z, dz = .012) => { let m = -9; for (const k of [-dz, 0, dz]) { const b = env.span(x, y + .05, z + k)[0]; if (isFinite(b) && b > y - .06) m = Math.max(m, b); } return m + .006; };
  const secs = {}, sec = z => secs[z] ??= env.section(z, { cy: cyOf(z), n: 144 }).map(([x, y]) => y < cyOf(z) - .05 ? [x, Math.max(y, above(x, y, z))] : [x, y]);
  const dirAt = (z, deg, inset = .02) => { const cy = cyOf(z), s = sec(z); let b = s[0], bd = 9; for (const p of s) { const d = Math.abs(((Math.atan2(p[1] - cy, p[0]) / D - deg + 540) % 360) - 180); if (d < bd) { bd = d; b = p; } } const d = Math.hypot(b[0], b[1] - cy), k = (d - inset) / d; return V(b[0] * k, cy + (b[1] - cy) * k, z); };
  for (const [id, z] of FRAMES) {
    a.part(`Frame ${id}`, 'Carbon-ceramic ring cut to the inside of the skin; every panel bolts to one.');
    const s = sec(z), cy = cyOf(z), depth = z > 2.4 ? .036 : .05;
    if (s.length < 60) continue;
    if (z < 0) { hoop(a, id, z, s, env); continue; }
    const inner = s.map(([x, y]) => { const d = Math.hypot(x, y - cy), k = Math.max(.35, (d - depth) / d); return [x * k, cy + (y - cy) * k]; });
    a.plate([0, 0, z - .009], [1, 0, 0], [0, 1, 0], s, .018, { mat: 'white', holes: [inner.slice().reverse()] });
    // a flange along the inner edge stiffens the plate, bolts and lightening holes follow it
    const rim = inner.map(([x, y]) => V(x, y, z)); rim.push(rim[0].clone()); a.sweep(rim, .0065, { mat: 'steel', sides: 6, closed: true });
    s.forEach((p, i) => { if (i % 5) return; const q = inner[i], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) < .028) return; a.lathe([m[0], m[1], z + .009], [0, 0, 1], [[0, 0], [0, .008], [.004, .008], [.005, .005], [.005, 0]], { mat: i % 10 ? 'dark' : 'steel', seg: 8 }); });
    const top = dirAt(z, 62, .06); a.decal([top.x, top.y, z + .0115], [1, 0, 0], [0, 1, 0], .022, [id], { style: 'stencil' });
  }
  a.part('Chine longerons', 'The two tubes that carry the length of the craft, nose to tail.');
  for (const deg of [-32, 212]) { const fw = FRAMES.slice(0, 4).map(([, z]) => dirAt(z, deg, .035)); a.sweep(a.route(fw, .2), .017, { mat: 'titan', sides: 14 }); }
  for (const s of [-1, 1]) { a.sweep(a.route([V(s * .445, .055, 1.576), V(s * .53, .055, .6), V(s * .6, .05, -.26), V(s * .56, .05, -.944), V(s * .42, .05, -1.97)], .3), .017, { mat: 'titan', sides: 14 }); for (const z of [1.2, .8, .4, 0, -.6, -1.3, -1.65]) { const x = s * (z > .6 ? .445 + (1.576 - z) / .976 * .085 : z > -.26 ? .53 + (.6 - z) / .86 * .07 : .6 - (-.26 - z) / 1.71 * .17); const b = Math.max(above(x - .025, .03, z, .02), above(x, .03, z, .02), above(x + .025, .03, z, .02)); if (b < .034) a.box([x, (b + .042) / 2, z], [.05, .042 - b, .045], { mat: 'gun' }); } }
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
  // the third point to land on: a sprung shoe under the nose, folded flat against the pan
  a.part('Nose skid', 'Carbide shoe on two steel springs. It drops when the field fades: with the two wing skids it makes three points to land on.');
  { const y = env.span(0, .1, 3.55)[0], L = [[-3.40, y - .003], [-3.405, y - .012], [-3.44, y - .033], [-3.70, y - .033], [-3.755, y - .016], [-3.76, y - .003]];
    a.plate([-.036, 0, 0], AFT_, [0, 1, 0], L, .072, { mat: 'dark', ch: .003 }); a.plate([-.030, 0, 0], AFT_, [0, 1, 0], [[-3.43, y - .032], [-3.445, y - .040], [-3.69, y - .040], [-3.715, y - .032]], .060, { mat: 'steel', ch: .002 });
    for (const x of [-.052, .052]) { a.box([x, y - .005, 3.58], [.026, .008, .40], { mat: 'titan', r: .002 }); for (const z of [3.41, 3.50, 3.66, 3.75]) a.bolt([x, y - .009, z], [0, -1, 0], .005); }
    for (const z of [3.44, 3.70]) { a.cyl([-.056, y - .014, z], [.056, y - .014, z], .0065, { mat: 'steel', seg: 12 }); for (const s of [-1, 1]) a.cyl([s * .056, y - .014, z], [s * .061, y - .014, z], .0095, { mat: 'gun', seg: 6 }); }
    for (const x of [-.02, .02]) { a.sleeve([x, .012, 3.57], [x, .10, 3.57], .010, .0135, { mat: 'gun', seg: 18 }); a.cyl([x, .10, 3.57], [x, .108, 3.57], .0105, { mat: 'steel', seg: 6 }); } a.box([0, .010, 3.57], [.09, .008, .07], { mat: 'titan', r: .002 }); }
  a.part('Type plate'); a.decal([.0, .02, 2.62], [1, 0, 0], [0, 0, -1], .05, ['FEISAR FX350 · 2207', 'VÄSTERÅS · FSR-350-0007'], { style: 'plate' });
}

/** The three rings behind the seat reach into the wings, so they are not closed: a hoop that follows the skin and comes down
 *  on a bolted foot at each side, and a straight beam across the floor. `stop`: height where the hoop leaves the skin; `leg`: its foot. */
const HOOPS = { F5: { stop: .12, leg: .757, beams: [[-.735, -.335], [.335, .735]] }, F6: { stop: .33, leg: .838, beams: [[-.79, .79]] }, F7: { stop: .12, leg: 1.042, beams: [[-.70, .70]] } };
function hoop(a, id, z, s, env) {
  const { stop, leg, beams } = HOOPS[id], n = s.length, top = Math.round(n / 4), cy = .35, W = .045, floor = x => env.span(x, Math.abs(x) > .9 ? 0 : .045, z)[0], roof = x => env.span(x, 0, z)[1];
  // the floor slopes along the craft too: a flat pad rests on its highest point
  const rest = (x, w = 0) => Math.max(...[-.03, 0, .03].flatMap(dz => [-w, 0, w].map(dx => env.span(x + dx, Math.abs(x) > .9 ? 0 : .045, z + dz)[0])).filter(v => isFinite(v) && v < .07));
  const out = [], inn = []; const side = d => { const q = []; for (let i = top + (d < 0 ? 0 : 1); q.length < n / 2; i += d) { const p = s[(i + n) % n]; if (p[1] < stop || Math.abs(p[0]) > leg && p[1] < cy) break; q.push(p); } return q; };
  const end = sg => { const x = sg * leg, f = floor(x) + .006, g = floor(x - sg * W) + .006; return id === 'F7' ? [[[x, roof(x) - .014], [x, f]], [[x - sg * W, roof(x) - .014], [x - sg * W, g]]] : [[[x, f]], [[x - sg * W, g]]]; };
  const shrink = ([x, y]) => { const d = Math.hypot(x, y - cy), k = (d - .05) / d; return [x * k, cy + (y - cy) * k]; }, R = side(-1), L = side(1), [ro, ri] = end(1), [lo, li] = end(-1);
  out.push(...ro.slice().reverse(), ...R.slice().reverse(), ...L, ...lo); inn.push(...ri.slice().reverse(), ...R.map(shrink).reverse(), ...L.map(shrink), ...li);
  a.plate([0, 0, z - .009], [1, 0, 0], [0, 1, 0], [...out, ...inn.slice().reverse()], .018, { mat: 'white' });
  a.sweep(inn.map(([x, y]) => V(x, y, z)), .0065, { mat: 'steel', sides: 6 });
  out.forEach((p, i) => { if (i % 5 !== 2) return; const q = inn[i], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) < .028) return; a.lathe([m[0], m[1], z + .009], [0, 0, 1], [[0, 0], [0, .008], [.004, .008], [.005, .005], [.005, 0]], { mat: i % 2 ? 'dark' : 'steel', seg: 8 }); });
  a.part(`Frame ${id} · feet`, 'Two bolts each side pass the load of the ring into the floor.');
  for (const sg of [1, -1]) { const x0 = sg * (leg - W - .03), x1 = sg * (leg + .022), y = x => rest(x) + .008; a.beam([x0, y(x0), z], [x1, y(x1), z], .062, .010, { mat: 'gun', up: [0, 1, 0] }); for (const k of [-1, 1]) a.bolt([sg * (leg - W - .014), y(sg * (leg - W - .014)) + .005, z + k * .02], [0, 1, 0], .0055); }
  a.part(`Frame ${id} · floor beam`, 'Ties the two feet together and carries what is bolted to the floor.');
  for (const [x0, x1] of beams) {
    let hi = -9; for (let x = x0; x <= x1 + .001; x += .02) { const f = floor(x); if (isFinite(f) && f < .06) hi = Math.max(hi, f); } const y = hi + .006, H = .036, holes = []; for (let x = Math.ceil(x0 / .1) * .1; x < x1 - .02; x += .1) if (x > x0 + .02) holes.push({ c: [x, y + H / 2], r: .0095 });
    a.plate([0, 0, z - .007], [1, 0, 0], [0, 1, 0], [[x0, y], [x1, y], [x1, y + H], [x0, y + H]], .014, { mat: 'white', holes }); a.box([(x0 + x1) / 2, y + H + .002, z], [x1 - x0, .004, .03], { mat: 'steel', r: .001 });
    for (const x of [x0 + .03, x1 - .03, ...(x1 - x0 > .8 ? [x0 + .3, x1 - .3] : [])]) { const f = rest(x, .02) + .004; if (!isFinite(f)) continue; a.box([x, (f + y + .012) / 2, z], [.044, y + .012 - f, .05], { mat: 'gun', r: .002 }); for (const k of [-1, 1]) a.bolt([x, y + .012, z + k * .018], [0, 1, 0], .0045); }
  }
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
