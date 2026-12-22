/* The nose — sensor eye (Gothenburg) and Levitron V350 trim stabilisers (Vienna).
   Sensors: the eye looks out through the raked chin, coaxial with the port cut in the cone. Everything hangs on one
   tray, on three rubber mounts, on two cantilever brackets bolted to the front of the nose-joint frame (z 4.08).
   Trim: a coil drum that tilts in a yoke, a ballast block on a lead screw, and a flat coil in each pod tip. */
import * as THREE from 'three';
import { Asm, V, vec, frame } from '../kit.js';

const TAU = Math.PI * 2, UPY = [0, 1, 0], FWD = [0, 0, 1], AFT = [0, 0, -1], PORT = [1, 0, 0], STBD = [-1, 0, 0], DOWN = [0, -1, 0];
const deg = d => d * Math.PI / 180;

/* ---------------- positions the lead routes to ---------------- */
const TIP = [                                               // pod-tip coils, outboard of the leading-edge spar: seat on the lower skin, its slope
  { s: 1, p: [1.335, -.1938, -2.42], k: -.44 }, { s: -1, p: [-1.335, -.2178, -2.42], k: -.45 },
];
/** n off the skin, d along the spar towards the nose, w towards the wing tip */
const tipFrame = ({ s, k }) => { const u = V(s, k, 0).normalize(), z = V(0, -.03, 1).normalize(), n = u.clone().cross(z).multiplyScalar(-s).normalize(), d = z.addScaledVector(u, .19).normalize(), w = d.clone().cross(n).multiplyScalar(-s).normalize(); return { n, d, w }; };
const tipPort = t => { const { n, d } = tipFrame(t); return [vec(t.p).addScaledVector(n, .031).addScaledVector(d, -.179), d.clone().negate()].map(v => v.toArray().map(c => +c.toFixed(4))); };
export const PORTS = {
  sensorData: [[.145, .108, 3.952], AFT], sensorPower: [[.095, .108, 3.952], AFT],
  trimPower: [[-.118, .152, 2.918], AFT], trimData: [[-.162, .152, 2.918], AFT],
  tipL: tipPort(TIP[0]), tipR: tipPort(TIP[1]),             // L port (+x), R starboard (−x)
};

/* ---------------- small hardware shared by both assemblies ---------------- */
const add = (p, d, k) => vec(p).addScaledVector(vec(d), k);
/** hexagon head without the hidden underside: there are hundreds of them */
const nut = (a, p, d, r, mat = 'steel') => a.lathe(p, d, r < .0045 ? [[0, r], [r * .85, r], [r * .85, 0]] : [[0, r], [r * .72, r], [r * .95, r * .78], [r * .95, 0]], { mat, seg: 6 });
const nuts = (a, o, axis, R, n, r, { mat = 'steel', phase = 0, arc = TAU } = {}) => { const [u, v] = frame(axis), O = vec(o); for (let k = 0; k < n; k++) { const q = phase + arc * k / n; nut(a, O.clone().addScaledVector(u, Math.cos(q) * R).addScaledVector(v, Math.sin(q) * R), axis, r, mat); } };
/** round receptacle: square flange and a threaded shell. p on the panel, d outwards, r shell radius */
function socket(a, p, d, r, { mat = 'steel', up } = {}) {
  a.box(add(p, d, r * .16), [r * 2.9, r * 2.9, r * .34], { mat: 'gun', dir: d, up, r: 0 });
  a.lathe(add(p, d, r * .3), d, [[0, r * 1.08], [r * .8, r * 1.08], [r * .8, 0]], { mat, seg: 12 });
}
/** mating plug: knurled ring, back-shell, strain relief; returns where the cable starts */
function plug(a, p, d, r) {
  a.lathe(p, d, [[0, 0], [0, r * 1.32], [r * .5, r * 1.32], [r * .58, r * 1.16], [r * .82, r * 1.16], [r * .9, r * 1.32], [r * 1.3, r * 1.32], [r * 1.45, r * .98], [r * 2.4, r * .8]], { mat: 'titan', seg: 12 });
  a.lathe(add(p, d, r * 2.3), d, [[0, r * .8], [r * .5, r * .74], [r * .6, r * .58], [r * 1.05, r * .66], [r * 1.15, r * .52], [r * 1.7, r * .52]], { mat: 'rubber', seg: 8 });
  return add(p, d, r * 3.6);
}
/** smooth line, finer than the kit's cable (these are short and seen from very close) */
function wire(a, pts, r, { mat = 'white', fx = 0, sides = r > .005 ? 8 : 6, step = r > .005 ? .013 : .0115 } = {}) { const c = new THREE.CatmullRomCurve3(pts.map(vec), false, 'centripetal'); a.sweep(c.getSpacedPoints(Math.max(6, Math.round(c.getLength() / step))), r, { mat, fx, sides, caps: false }); }
/** a cable with a socket and a plug at both ends */
function link(a, [p0, d0], [p1, d1], R, r, { via = [], mat = 'white', fx = 6, lead = 4, sock = [1, 1] } = {}) {
  const ends = [[p0, d0], [p1, d1]].map(([p, d], i) => { if (sock[i]) socket(a, p, d, R); const e = plug(a, sock[i] ? add(p, d, R * .9) : vec(p), d, R); return [e, add(e, d, r * lead)]; });
  wire(a, [ends[0][0], ends[0][1], ...via, ends[1][1], ends[1][0]], r, { mat, fx });
}
/** barrel-shaped rubber mount between two washers; o on the lower face, h its height */
function rubberMount(a, o, r, h) {
  a.lathe(o, UPY, [[0, r * 1.15], [h * .1, r * 1.15], [h * .1, r * .8]], { mat: 'steel', seg: 14 }); a.lathe(o, UPY, [[h * .1, r * .8], [h * .3, r], [h * .5, r * 1.05], [h * .7, r], [h * .9, r * .8]], { mat: 'rubber', seg: 14 });
  a.lathe(o, UPY, [[h * .9, r * .8], [h * .9, r * 1.15], [h, r * 1.15], [h, 0]], { mat: 'steel', seg: 14 });
}
/** windings side by side as one turned body: round backs, crisp gaps. c: [[s, r], …] centres in winding order, out: 1 seen from outside, 0 seen from above */
function winding(a, o, axis, c, r, { seg = 48, side = 1, lead = [], tail = [] } = {}) {
  const p = [...lead]; for (const [s, R] of c) for (let k = 0; k < 5; k++) { const q = (-62 + 31 * k) * Math.PI / 180; side ? p.push([s + Math.sin(q) * r, R + Math.cos(q) * r]) : p.push([s + Math.cos(q) * r, R - Math.sin(q) * r]); }
  a.lathe(o, axis, [...p, ...tail], { mat: 'copper', seg, fx: 1 });
}
/** thin metal label with two rivets and the text printed on it, scaled to fit. c centre, u right, v up */
function makersPlate(a, c, u, v, w, h, lines, { style = 'blue', mat = 'blue' } = {}) {
  const n = vec(u).cross(vec(v)), ratio = (Math.max(lines[0].length * 25, ...lines.slice(1).map(l => l.length * 18)) + 44) / (34 + 36 * lines.length), th = Math.min(h * .9, (w - .014) / ratio);
  a.box(add(c, n, .0008), [w, h, .0016], { mat, dir: n, up: v, r: .0004 }); for (const s of [-1, 1]) nut(a, add(add(c, u, s * (w / 2 - .0042)), n, .0014), n, .0017); a.decal(add(c, n, .0016), u, v, th, lines, { style });
}

/* =====================================================================================================
   01 · sensor eye
   ===================================================================================================== */
const EYE = [0, .1426, 4.529], C = .8468, S = .5319;          // centre of the lens rim; the chin rakes back 32°
const LOOK = [0, -S, C], RISE = [0, C, S], BACK = [0, S, -C]; // where the eye looks, "up" in the plane of the lens, and away from it
/** eye coordinates: u to port, v up the chin, s out along the line of sight */
const e = (u, v, s) => [u, EYE[1] + v * C - s * S, EYE[2] + v * S + s * C];

export function buildSensors(a) {
  const ring = (pr, o) => a.lathe(e(0, 0, 0), LOOK, pr, { seg: 48, ...o }), around = (n, f, phase = 0) => { for (let i = 0; i < n; i++) { const q = (i + phase) / n * TAU, c = Math.cos(q), t = Math.sin(q); f(c, t, [c, t * C, t * S], i); } };

  /* ---- the eye itself ---- */
  a.part('Eye bezel', 'Machined ring. It holds the lens to a hundredth of a millimetre.');
  ring([[-.043, .09], [-.043, .136], [-.0325, .136], [-.0305, .134], [-.0305, .1195]], { mat: 'gun' }); nuts(a, e(0, 0, -.0305), LOOK, .1272, 16, .0052);
  ring([[-.0305, .1195], [-.0275, .122], [-.0245, .122], [-.0235, .1185], [-.0145, .1185], [-.0135, .122], [-.0105, .122], [-.0065, .1155], [.006, .1125], [.0105, .108], [.0105, .099], [.004, .0945]], { mat: 'steel', seg: 56 });
  around(44, (c, t, up) => a.box(e(c * .1192, t * .1192, -.019), [.0062, .0035, .0085], { mat: 'gun', dir: LOOK, up, r: 0 }));                   // knurled grip
  a.part('Illuminator ring', 'Eighteen laser diodes light the track in fog and in tunnels.');
  ring([[.004, .0945], [-.003, .079], [-.003, .0715]], { mat: 'black' });
  around(18, (c, t) => { const p = e(c * .0868, t * .0868, -.0002); a.lathe(p, LOOK, [[0, .0048], [.0052, .0048], [.0052, .0034]], { mat: 'brass', seg: 8 }); a.lathe(p, LOOK, [[.0052, .0034], [.0072, 0]], { mat: 'white', seg: 8 }); });
  a.part('Lens retaining ring', 'Unscrews from the front, so the lens is changed without opening the nose.');
  ring([[-.003, .079], [.0055, .079], [.0075, .077], [.0075, .072]], { mat: 'steel' }); around(6, (c, t, up) => a.box(e(c * .0757, t * .0757, .0072), [.011, .0068, .0024], { mat: 'black', dir: LOOK, up, r: 0 }), .5);
  // the glass stands proud like an eye: dark outer land, two ground zones, a bright middle
  const Rg = .0827, dome = (d0, d1, inset = 0, n = 4) => Array.from({ length: n + 1 }, (_, i) => { const q = deg(d0 + (d1 - d0) * i / n); return [-.0347 + (Rg - inset) * Math.cos(q), Math.max(0, (Rg - inset) * Math.sin(q))]; });
  a.part('Lens', 'Reads the track 180 m ahead, 0.4 s before the craft is there.');
  ring([[0, .0722], ...dome(60.5, 51, 0, 2), ...dome(51, 50.5, .0016, 1)], { mat: 'lens' });
  ring([...dome(50.5, 34, .0008, 3), ...dome(33.6, 33.2, .0022, 1)], { mat: 'lens7', fx: 7 }); ring([...dome(33.2, 15.4, .0008, 3), ...dome(15, 14.6, .0018, 1)], { mat: 'lens7', fx: 7 });
  ring(dome(14.6, 0, .0008, 3), { mat: 'white', fx: 7, seg: 32 });

  /* ---- face plate: carries the eye, the antennas and the wide camera; the cone closes against its seal ---- */
  const face = [[-.17, -.145], [.17, -.145], [.2, -.115], [.2, -.06], [.116, .288], [.1, .304], [-.1, .304], [-.116, .288], [-.2, -.06], [-.2, -.115]];
  a.part('Face plate', 'Carbon-ceramic. Eye, antennas and camera are lined up on it at the works.');
  a.plate(e(0, 0, -.055), PORT, RISE, face, .012, { mat: 'white', holes: [{ c: [0, 0], r: .0905 }, { c: [0, .213], r: .0285 }, ...[-1, 1].flatMap(s => [{ c: [s * .06, .178], r: .009 }, { c: [s * .168, -.012], r: .011 }, { c: [s * .158, .031], r: .009 }])] });
  for (const [u, v] of [[.186, -.103], [.187, -.05], [.165, .062], [.132, .2], [.104, .29], [.03, .294], [.03, -.139], [.135, -.137]]) for (const s of [-1, 1]) nut(a, e(s * u, v, -.043), LOOK, .0046, 'gun');
  a.decal(e(0, .1575, -.043), PORT, RISE, .0165, ['KEEP GLASS CLEAN'], { style: 'stencil' });
  a.part('Face-plate stiffeners'); for (const s of [-1, 1]) { a.beam(e(s * .186, -.05, -.063), e(s * .116, .245, -.063), .006, .016, { mat: 'grey', up: LOOK }); a.beam(e(s * .034, .135, -.063), e(s * .055, .27, -.063), .006, .016, { mat: 'grey', up: LOOK }); } a.beam(e(-.112, .245, -.063), e(.112, .245, -.063), .006, .016, { mat: 'grey', up: LOOK });
  a.part('Cone seal', 'The nose cone closes on this bead and keeps the spray out.');
  { const pts = face.map(([u, v]) => V(...e(u * .985, v * .985, -.0405))), c = []; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], n = Math.max(1, Math.round(p.distanceTo(q) / .07)); for (let j = 0; j < n; j++) c.push(p.clone().lerp(q, j / n)); }); c.push(c[0].clone()); a.sweep(c, .0045, { mat: 'rubber', sides: 7, closed: true }); }

  /* ---- four range antennas round the eye ---- */
  const ANT = [[.112, .146], [.154, -.1], [-.154, -.1], [-.112, .146]];
  for (const [u, v] of ANT) {
    a.part('Range antenna', 'One of four. Together they measure distance through rain and dust.');
    a.box(e(u, v, -.0385), [.058, .058, .009], { mat: 'dark', dir: LOOK, up: RISE, r: .0015 }); a.box(e(u, v, -.0325), [.049, .049, .004], { mat: 'ceramic', dir: LOOK, up: RISE, r: 0 });
    for (const i of [-1, 1]) for (const j of [-1, 1]) { a.box(e(u + i * .0115, v + j * .0115, -.0301), [.0165, .0165, .0014], { mat: 'gold', dir: LOOK, up: RISE, r: 0 }); nut(a, e(u + i * .0258, v + j * .0258, -.034), LOOK, .003); }
    a.box(e(u, v, -.0301), [.0035, .03, .0012], { mat: 'gold', dir: LOOK, up: RISE, r: 0 });
  }

  /* ---- wide camera, air-data heads, cone pins ---- */
  a.part('Wide camera', 'Sees the whole track while the lidar studies one line of it.');
  a.lathe(e(0, .213, 0), LOOK, [[-.085, 0], [-.085, .024], [-.043, .024], [-.043, .036], [-.037, .036], [-.035, .03], [-.012, .03], [-.008, .027], [-.008, .022], [-.018, .0195], [-.018, .017]], { mat: 'gun', seg: 28 }); nuts(a, e(0, .213, -.037), LOOK, .0328, 8, .0026, { phase: .39 });
  a.lathe(e(0, .213, 0), LOOK, [[-.019, .0175], [-.014, .0135], [-.0115, .007], [-.011, 0]], { mat: 'lens', seg: 20 }); a.lathe(e(0, .213, 0), LOOK, [[-.0155, .0212], [-.0125, .0212], [-.0125, .0185]], { mat: 'steel', seg: 24 });
  for (let i = 0; i < 3; i++) a.lathe(e(0, .213, 0), LOOK, [[-.079 + i * .008, .024], [-.079 + i * .008, .0265], [-.075 + i * .008, .0265], [-.075 + i * .008, .024]], { mat: 'grey', seg: 24 });
  a.part('Air-data unit', 'Two flush ports in the cone tell the computers how fast the air is.');
  a.box(e(0, .278, -.072), [.128, .034, .034], { mat: 'slate', dir: LOOK, up: RISE }); a.box(e(0, .2785, -.0905), [.112, .025, .004], { mat: 'grey', dir: LOOK, up: RISE, r: .001 }); for (const s of [-1, 1]) for (const t of [-1, 1]) nut(a, e(s * .051, .2785 + t * .008, -.0925), BACK, .0024);
  for (const s of [-1, 1]) {
    a.lathe(e(s * .062, .276, -.043), LOOK, [[0, .0125], [.004, .0125], [.004, 0]], { mat: 'steel', seg: 14 }); nuts(a, e(s * .062, .276, -.039), LOOK, .0095, 4, .0019);
    a.pipe([e(s * .062, .276, -.04), e(s * .062, .276, -.008), e(s * .05, .372, .014)], .0058, { mat: 'steel', bend: .018, sides: 8 }); a.lathe(e(s * .05, .372, .014), RISE, [[-.012, .0058], [-.012, .0088], [-.004, .0088], [-.002, .0075], [.004, .0105], [.009, .0105], [.009, .006], [.004, .004], [.004, 0]], { mat: 'brass', seg: 12 });
  }
  a.part('Cone locating pins', 'The nose cone slides on to these two pins, then eight bolts.');
  for (const s of [-1, 1]) a.lathe(e(s * .094, .222, -.043), LOOK, [[0, .0125], [.005, .0125], [.006, .0078], [.018, .0078], [.0185, .0098], [.0215, .0098], [.022, .0078], [.036, .0076], [.052, .0028], [.052, 0]], { mat: 'steel', seg: 14 });

  /* ---- lidar drum behind the eye, cut open on the port quarter ---- */
  const open = [deg(78), deg(338)];
  a.part('Focus drive', 'Moves the glass 3 mm, so 10 m and 180 m are both sharp.');
  ring([[-.084, .084], [-.084, .096], [-.08, .098], [-.061, .098], [-.057, .096], [-.057, .084]], { mat: 'gun' }); around(48, (c, t, up) => a.box(e(c * .1, t * .1, -.0705), [.0058, .0052, .017], { mat: 'steel', dir: LOOK, up, r: 0 }));
  a.lathe(e(0, .1155, 0), LOOK, [[-.136, 0], [-.136, .009], [-.132, .0115], [-.086, .0115], [-.086, .0045], [-.079, .0045], [-.079, .0125], [-.062, .0125], [-.062, 0]], { mat: 'gun', seg: 14 }); a.box(e(0, .0985, -.0905), [.03, .02, .006], { mat: 'steel', dir: LOOK, up: RISE, r: .0008 }); a.lathe(e(0, .1155, 0), LOOK, [[-.128, .0118], [-.122, .0118], [-.122, .0114]], { mat: 'steel', seg: 14 });
  a.part('Lidar drum', 'Sweeps a laser over the track 400 times a second.');
  ring([[-.0965, .066], [-.0965, .0905], [-.094, .092], [-.0865, .092], [-.084, .0905], [-.084, .066]], { mat: 'steel' });
  { const p = [[-.21, .079], [-.21, .0845]]; for (const s of [-.194, -.162, -.148, -.134, -.12]) p.push([s - .0032, .0845], [s - .0032, .0905], [s + .0032, .0905], [s + .0032, .0845]); ring([...p, [-.096, .0845], [-.096, .079], [-.21, .079]], { mat: 'shell', arc: open, seg: 40 }); }
  ring([[-.222, .06], [-.222, .0905], [-.2195, .092], [-.2125, .092], [-.21, .0905], [-.21, .06]], { mat: 'steel' });
  for (let i = 0; i < 9; i++) { const q = deg(92 + i * 29), c = Math.cos(q), t = Math.sin(q); nut(a, e(c * .0878, t * .0878, -.21), LOOK, .0034, 'gun'); nut(a, e(c * .0878, t * .0878, -.0965), BACK, .0034, 'gun'); }
  a.part('Lidar optics', 'Laser, receiver and folding mirror on one bench.');
  ring([[-.108, 0], [-.108, .058], [-.0965, .066]].map(([s, r]) => [s, r]), { mat: 'gun', seg: 32 }); ring([[-.119, 0], [-.117, .014], [-.112, .0225], [-.112, .029], [-.108, .029]], { mat: 'lens', seg: 24 });
  a.box(e(.045, -.034, -.152), [.026, .03, .096], { mat: 'gun', dir: LOOK, up: RISE }); a.box(e(.0595, -.034, -.152), [.004, .022, .08], { mat: 'pcb', dir: LOOK, up: RISE, r: 0 }); for (let i = 0; i < 5; i++) a.box(e(.0625, -.034 + (i % 2 ? .004 : -.004), -.185 + i * .0165), [.003, .01, .011], { mat: i === 2 ? 'steel' : 'black', dir: LOOK, up: RISE, r: 0 });
  a.spin(e(0, .006, 0), LOOK, { drive: 'fan', rate: 1.3 }, () => {
    a.part('Polygon mirror', 'Eight polished faces turning at 3,000 rpm; each face is one sweep.');
    const o = e(0, .006, 0); a.lathe(o, LOOK, [[-.172, 0], [-.172, .026], [-.1675, .044], [-.1375, .044], [-.133, .026], [-.133, 0]], { mat: 'steel', seg: 8 }); a.lathe(o, LOOK, [[-.133, .016], [-.127, .016], [-.126, .006], [-.12, .006], [-.12, 0]], { mat: 'brass', seg: 14 }); a.lathe(o, LOOK, [[-.185, .013], [-.172, .013]], { mat: 'gun', seg: 14 });
  });
  a.part('Mirror motor'); ring([[-.21, .046], [-.2, .046], [-.198, .03], [-.186, .03], [-.186, 0]], { mat: 'copper', seg: 24 }); ring([[-.204, .06], [-.204, .046]].reverse(), { mat: 'pcb', seg: 24 }); ring([[-.209, 0], [-.209, .079]].reverse(), { mat: 'dark', seg: 32 });
  a.part('Lidar end cap', 'Bayonet cover. The two plugs behind it are all that holds the wiring.');
  ring([[-.25, 0], [-.25, .058], [-.242, .076], [-.232, .083], [-.222, .083]], { mat: 'blue' }); nuts(a, e(0, 0, -.2462), BACK, .0675, 6, .0042, { phase: .3 });

  /* ---- cradle ---- */
  a.part('Eye cradle', 'Two saddles and straps. The eye comes out in one piece.');
  for (const s of [-.106, -.177]) {
    const vb = (.085 - (EYE[1] - s * S)) / C, half = []; for (let i = 0; i <= 12; i++) { const q = TAU - Math.PI * i / 12; half.push([Math.cos(q) * .0865, Math.sin(q) * .0865]); }
    a.plate(e(0, 0, s - .005), PORT, RISE, [[-.106, vb], [.106, vb], [.106, vb + .02], [.104, 0], ...half, [-.104, 0], [-.106, vb + .02]], .01, { mat: 'titan', holes: [-1, 1].map(q => ({ c: [q * .082, vb + .034], r: s < -.15 ? .013 : .009 })) });
    const zf = e(0, vb, s)[2] + .013; a.box([0, .0895, zf], [.212, .009, .022], { mat: 'titan', r: .001 }); for (const x of [-.09, .09, -.05, .05]) nut(a, [x, .094, zf + .002], UPY, .0052);
    a.lathe(e(0, 0, s), LOOK, [[-.0055, .0925], [-.0055, .0955], [.0055, .0955], [.0055, .0925], [-.0055, .0925]], { mat: 'gun', seg: 28, arc: [0, Math.PI] });
    for (const q of [-1, 1]) { a.box(e(q * .1005, .0055, s), [.017, .011, .016], { mat: 'gun', dir: LOOK, up: RISE, r: .001 }); nut(a, e(q * .102, .011, s), RISE, .005); }
  }

  /* ---- tray, mounts and brackets ---- */
  a.part('Sensor tray', 'Eye, signal box and wiring slide out on it as one unit.');
  a.plate([0, .075, 4.104], FWD, PORT, [[0, -.118], [.248, -.118], [.254, -.168], [.292, -.168], [.298, -.118], [.317, -.112], [.317, .112], [.298, .118], [.292, .168], [.254, .168], [.248, .118], [0, .118]], .01, { mat: 'steel', holes: [[.158, .1], [.158, -.1], [.232, 0], [.24, .05], [.24, -.05], [.227, .094], [.227, -.094]].map(c => ({ c, r: .0125 })) });
  for (const s of [-1, 1]) a.box([s * .1165, .067, 4.23], [.004, .02, .245], { mat: 'steel', r: 0 });
  a.box(e(0, -.11, -.058), [.2, .03, .006], { mat: 'steel', dir: LOOK, up: RISE, r: .001 }); for (const x of [-.08, .08]) nut(a, e(x, -.102, -.061), BACK, .0045);      // lip bolted to the back of the face plate
  a.part('Rubber mounts', 'Three. They keep hull vibration out of the picture.');
  for (const s of [-1, 1]) { rubberMount(a, [s * .15, .0545, 4.378], .0125, .0205); nut(a, [s * .15, .085, 4.378], UPY, .0065); } rubberMount(a, [0, .055, 4.133], .0135, .02);
  a.part('Tray brackets', 'Cantilevers bolted to the front of the nose frame. Eight bolts hold it all.');
  for (const s of [-1, 1]) {
    const u = V(-s * .27, 0, 1).normalize(), at = (k, y) => add([s * .222, .018 + y, 4.1], u, k);
    a.plate([s * .222 + .004, .018, 4.1], u, UPY, [[0, 0], [.305, 0], [.312, .008], [.312, .034], [.262, .034], [.1, .125], [0, .125]], .008, { mat: 'grey', ch: .001, holes: [{ c: [.046, .06], r: .034 }, { c: [.122, .049], r: .028 }, { c: [.185, .036], r: .0195 }, { c: [.232, .025], r: .0125 }, { c: [.277, .017], r: .009 }] });
    for (const [p, q] of [[at(0, .125), at(.1, .125)], [at(.1, .125), at(.262, .034)], [at(.262, .034), at(.312, .034)]]) a.beam(p, q, .024, .005, { mat: 'grey' });
    a.box([s * .2275, .0885, 4.0965], [.036, .148, .009], { mat: 'grey', dir: FWD, up: [-s * .28, 1, 0], r: .0015 }); for (const y of [.03, .068, .108, .148]) nut(a, [s * (.2275 - (y - .0885) * .28 + .009), y, 4.101], FWD, .0068);
  }
  a.beam([-.2, .044, 4.133], [.2, .044, 4.133], .024, .022, { mat: 'grey' }); for (const s of [-1, 1]) a.box([s * .204, .044, 4.133], [.006, .036, .038], { mat: 'gun', r: .001 });
  a.part('Upper stays', 'Rods with rubber bushes. They stop the face plate shaking at top speed.');
  for (const s of [-1, 1]) {
    const p = V(s * .163, .362, 4.108), q = V(...e(s * .1, .243, -.074)), d = q.clone().sub(p).normalize();
    a.box([s * .163, .362, 4.0965], [.03, .046, .009], { mat: 'grey', dir: FWD, up: [-s * .28, 1, 0], r: .0015 }); for (const y of [-.016, .016]) nut(a, [s * (.163 - y * .28), .362 + y, 4.101], FWD, .0055);
    for (const [k, w] of [[p, 1], [q, -1]]) { const b = k.clone().addScaledVector(d, w * .006), n = b.clone().addScaledVector(d, w * .012), H = h => [[-h, 0], [-h, 1], [h, 1], [h, 0]]; a.lathe(b, PORT, H(.011).map(([x, r]) => [x, r * .0112]), { mat: 'rubber', seg: 14 }); a.lathe(b, PORT, H(.0135).map(([x, r]) => [x, r * .0052]), { mat: 'steel', seg: 6 }); a.lathe(b, PORT, [[-.008, .0105], [-.008, .0145], [.008, .0145], [.008, .0105]], { mat: 'gun', seg: 14 }); a.cyl(n, n.clone().addScaledVector(d, w * .03), .0075, { mat: 'gun', seg: 6 }); }
    a.cyl(p.clone().addScaledVector(d, .04), q.clone().addScaledVector(d, -.04), .006, { mat: 'titan', seg: 10 });
  }

  /* ---- signal box ---- */
  const B = { x: .105, y0: .092, y1: .222, z0: 4.104, z1: 4.242 }, zc = (B.z0 + B.z1) / 2;
  a.part('Signal box', 'Turns light and radar into one map, 4,000 times a second.');
  a.box([0, (B.y0 + B.y1) / 2, zc], [B.x * 2, B.y1 - B.y0, B.z1 - B.z0], { mat: 'grey', r: .004 });
  for (const s of [-1, 1]) for (const z of [B.z0 + .02, B.z1 - .02]) { a.box([s * .112, .0885, z], [.03, .007, .022], { mat: 'grey', r: .001 }); nut(a, [s * .118, .092, z], UPY, .0048); }
  for (const s of [-1, 1]) for (const z of [B.z0 + .009, B.z1 - .009]) a.box([s * B.x, .157, z], [.004, .118, .009], { mat: 'slate', r: 0 });
  a.box([0, .157, B.z0], [.176, .1, .005], { mat: 'slate', r: .001 }); for (const x of [-.078, .078]) for (const y of [.117, .197]) nut(a, [x, y, B.z0 - .0025], AFT, .004);
  a.part('Signal-box heat sink', 'Five twin fins; the air in the nose is always cold.');
  a.box([0, .2265, zc], [.216, .009, .144], { mat: 'dark', r: .002 }); for (const x of [-.103, 0, .103]) for (const z of [B.z0 + .003, B.z1 - .003]) nut(a, [x, .231, z], UPY, .0042);
  for (let i = 0; i < 5; i++) { for (const q of [-1, 1]) a.box([-.08 + i * .04 + q * .0068, .2475, zc], [.0042, .034, .124], { mat: 'dark', r: .001 }); a.box([-.08 + i * .04, .2335, zc], [.0136, .006, .124], { mat: 'dark', r: 0 }); }
  makersPlate(a, [B.x, .149, zc + .006], AFT, UPY, .084, .024, ['GÖTEBORG · SE 01'], { style: 'plate', mat: 'steel' });

  /* ---- purge bottle ---- */
  a.part('Lens purge', 'A puff of dry air clears rain and dust off the glass.');
  a.lathe([-.156, .165, 4.106], FWD, [[0, 0], [0, .018], [.006, .026], [.016, .03], [.13, .03], [.144, .025], [.152, .014], [.158, .011], [.172, .011]], { mat: 'titan', seg: 24 });
  for (const z of [4.138, 4.213]) { a.lathe([-.156, .165, z], FWD, [[-.006, .03], [-.006, .0335], [.006, .0335], [.006, .03]], { mat: 'gun', seg: 24 }); a.box([-.1155, .165, z], [.018, .028, .013], { mat: 'gun', r: .001 }); }
  a.box([-.156, .165, 4.287], [.024, .024, .02], { mat: 'brass', r: .002 }); a.cyl([-.156, .177, 4.287], [-.156, .189, 4.287], .008, { mat: 'gun', seg: 10 });
  a.pipe([[-.156, .165, 4.296], [-.156, .165, 4.35], e(-.1, .1, -.12), e(-.1, .1, .008), e(-.088, .088, .024)], .0042, { mat: 'steel', bend: .02, sides: 7 }); a.cyl(e(-.1, .1, -.062), e(-.1, .1, -.036), .0085, { mat: 'brass', seg: 6 }); a.cyl([-.156, .165, 4.296], [-.156, .165, 4.31], .0075, { mat: 'brass', seg: 6 });

  /* ---- gap altimeters: two horns that look straight down ---- */
  for (const s of [-1, 1]) {
    const x = s * .196, z = 4.34, o = [x, 0, z];
    a.part('Gap altimeter', 'Looks straight down. Height over the track, good to a millimetre.');
    a.lathe(o, UPY, [[.02, .031], [.012, .029], [.012, .037], [.016, .039], [.024, .037], [.044, .023], [.05, .022]], { mat: 'gun', seg: 28 }); a.lathe(o, UPY, [[.013, 0], [.013, .0295]], { mat: 'ceramic', seg: 24 });
    const p = [[.05, .0215]]; for (let i = 0; i < 4; i++) p.push([.05 + i * .01, .0275], [.055 + i * .01, .0275], [.055 + i * .01, .022], [.06 + i * .01, .022]); a.lathe(o, UPY, [...p, [.102, .021], [.105, .018], [.105, 0]], { mat: 'grey', seg: 22 });
    a.lathe(o, UPY, [[.09, .021], [.09, .0248], [.1, .0248], [.1, .021]], { mat: 'titan', seg: 22 }); a.box([s * .166, .095, z], [.026, .01, .024], { mat: 'titan', r: .001 }); a.box([s * .156, .077, z], [.006, .046, .024], { mat: 'titan', r: .001 }); nut(a, [s * .159, .07, z], [s, 0, 0], .005);
  }

  /* ---- wiring: white carries data, yellow carries 28 V ---- */
  const px = B.x + .0005;
  a.part('Eye cables', 'Shielded twice: the trim coil next door is a strong neighbour.');
  link(a, [e(.036, .03, -.25), BACK], [[px, .19, 4.218], PORT], .0105, .0062, { lead: 1.5, via: [[.055, .342, 4.262], [.098, .345, 4.235], [.146, .312, 4.222], [.178, .258, 4.218], [.18, .218, 4.218]] });
  link(a, [e(.036, -.03, -.25), BACK], [[px, .19, 4.172], PORT], .0105, .0062, { lead: 1.5, via: [[.056, .312, 4.232], [.098, .315, 4.2], [.145, .288, 4.18], [.175, .245, 4.173], [.179, .215, 4.172]], mat: 'yellow', fx: 2 });
  a.part('Altimeter cables');
  link(a, [[.196, .105, 4.34], UPY], [[px, .112, 4.218], PORT], .0085, .0042, { lead: 1.5, via: [[.194, .16, 4.327], [.188, .16, 4.3], [.182, .138, 4.25], [.17, .118, 4.226]] }); link(a, [[-.196, .105, 4.34], UPY], [[-.076, .115, B.z1], FWD], .0085, .0042, { lead: 1.5, via: [[-.194, .158, 4.335], [-.176, .162, 4.325], [-.135, .146, 4.318], [-.1, .124, 4.308]] });
  a.part('Antenna leads', 'Cut to exactly the same length, so the four echoes can be compared.');
  for (const [u, v] of ANT) {
    const s = Math.sign(u), hi = v > 0, t = [s * (hi ? .066 : .094), hi ? .178 : .13, B.z1];
    for (const [p, d] of [[e(u, v, -.055), BACK], [t, FWD]]) a.box(add(p, d, .001), [.017, .017, .003], { mat: 'gun', dir: d, up: RISE, r: 0 }).lathe(p, d, [[0, .0062], [.009, .0062], [.009, .0045], [.021, .0045], [.021, 0]], { mat: 'gold', seg: 6 });
    wire(a, [e(u, v, -.074), e(u, v, -.098), ...(hi ? [[s * .121, .258, 4.43], [s * .108, .213, 4.355], [s * .084, .186, 4.304]] : [[s * .124, .11, 4.375], [s * .108, .121, 4.312]]), [t[0], t[1], t[2] + .036], [t[0], t[1], t[2] + .018]], .0031, { mat: 'white', fx: 6, sides: 6 });
  }
  a.part('Camera and air-data cables');
  { const p = plug(a, e(-.03, .278, -.0925), BACK, .0072), q = plug(a, e(0, .213, -.085), BACK, .0085), t = plug(a, [-.022, .185, B.z1], FWD, .0072), w = plug(a, [.018, .185, B.z1], FWD, .0072); wire(a, [p, add(p, BACK, .008), [-.062, .444, 4.525], [-.102, .392, 4.43], [-.121, .3, 4.335], [-.088, .222, 4.296], [-.045, .19, 4.29], add(t, FWD, .008), t], .0036, { fx: 6 }); wire(a, [q, add(q, BACK, .008), [-.022, .398, 4.492], [-.078, .372, 4.42], [-.11, .295, 4.338], [-.07, .218, 4.304], [-.012, .19, 4.294], add(w, FWD, .008), w], .0036, { fx: 6 }); }
  a.part('Nose connectors', 'Data and 28 V to the control bay. Two plugs free the whole nose.');
  a.box([.12, .0795, 4.05], [.1, .007, .14], { mat: 'steel', r: .001 }); a.box([.12, .1045, 3.984], [.1, .057, .008], { mat: 'steel', r: .001 }); for (const x of [.078, .162]) a.beam([x, .083, 4.03], [x, .112, 3.99], .004, .014, { mat: 'steel' });
  for (const [x, z, mat, fx, via] of [[.095, 4.126, 'yellow', 2, [[.165, .112, 4.12], [.164, .11, 4.092], [.135, .108, 4.068], [.102, .108, 4.054]]], [.145, 4.172, 'white', 6, [[.17, .112, 4.167], [.184, .111, 4.145], [.181, .109, 4.1], [.162, .108, 4.066], [.148, .108, 4.051]]]]) {
    socket(a, [px, .112, z], PORT, .0105); const p = plug(a, [px + .0095, .112, z], PORT, .0105); a.box([x, .108, 3.991], [.03, .03, .006], { mat: 'gun', r: 0 }); const q = plug(a, [x, .108, 4.0], FWD, .0105);
    wire(a, [p, ...via, q], .0062, { mat, fx });
    socket(a, [x, .108, 3.98], AFT, .0125, { mat: fx === 2 ? 'brass' : 'steel' }); plug(a, [x, .108, 3.9725], AFT, .0105);
  }
}

/* =====================================================================================================
   02 · Levitron V350 trim stabilisers
   ===================================================================================================== */
export function buildTrim(a) { drum(a); driver(a); ballast(a); supply(a); for (const t of TIP) tipCoil(a, t); }

const SERVO = { z: 3.553, power: .136, data: .082 };          // sockets on the ends of the coil driver

/* ---- the drum: a coil that can be pointed ---- */
function drum(a) {
  const P = [0, .147, 3.79], py = P[1], pz = P[2], o = h => [0, py + h, pz], polar = (r, q, h) => [Math.cos(q) * r, py + h, pz + Math.sin(q) * r];
  a.part('Drum base', 'Bolted through the keel pan. The hole lets the field out.');
  a.plate([0, .003, pz], FWD, PORT, Asm.rect(.33, .4, .03, true), .011, { mat: 'grey', ch: .0015, holes: [{ c: [0, 0], r: .128 }] });
  for (const x of [-1, 1]) for (const z of [-.145, -.05, .05, .145]) nut(a, [x * (Math.abs(z) > .1 ? .165 : .192), .014, pz + z], UPY, .0072);
  a.part('Belly window', 'Glass-ceramic. The field passes through it, grit does not.');
  a.lathe([0, 0, pz], UPY, [[.008, 0], [.008, .108], [.011, .112], [.011, .127]].reverse(), { mat: 'ceramic', seg: 40 }); a.lathe([0, 0, pz], UPY, [[.012, .14], [.018, .14], [.019, .138], [.019, .118], [.011, .116]], { mat: 'steel', seg: 44 }); nuts(a, [0, .019, pz], UPY, .129, 16, .0042);

  a.part('Tilt yoke', 'Two bent plates carry the drum on its trunnions.');
  for (const s of [-1, 1]) {
    a.plate([s > 0 ? .152 : -.144, .014, pz], FWD, UPY, [[-.105, 0], [.105, 0], [.105, .02], [.043, .137], [.03, .156], [.011, .166], [-.011, .166], [-.03, .156], [-.043, .137], [-.105, .02]], .008, { mat: 'steel', holes: [{ c: [0, .133], r: .02 }, [[-.034, .02], [-.048, .03], [-.022, .078], [-.006, .078], [-.006, .02]], [[.034, .02], [.006, .02], [.006, .078], [.022, .078], [.048, .03]], { c: [-.078, .024], r: .012 }, { c: [.078, .024], r: .012 }] });
    a.box([s * .168, .0175, pz], [.038, .007, .21], { mat: 'steel', r: .001 }); for (const z of [-.088, -.03, .03, .088]) nut(a, [s * .17, .021, pz + z], UPY, .0062);
    for (const z of [-.055, .055]) a.plate([s * .152, .021, pz + z - .003], [s, 0, 0], UPY, [[0, 0], [.028, 0], [0, .06]], .006, { mat: 'steel' });
    a.lathe([s * .134, py, pz], [s, 0, 0], [[0, .012], [0, .026], [.0015, .0275], [.01, .0275]], { mat: 'gun', seg: 24 });      // bearing
  }

  a.spin(P, PORT, { drive: 'gimbal', rate: 1.7 }, () => {
    a.part('Coil core', 'Laminated iron, so the field can change 400 times a second.');
    a.lathe(o(0), UPY, [[-.081, 0], [-.081, .04], [-.066, .044], [.066, .044], [.066, 0]], { mat: 'gun', seg: 28 });
    a.lathe(o(0), UPY, [[-.068, .044], [-.068, .098], [-.066, .102], [.057, .102], [.057, .044]], { mat: 'dark', seg: 32 });
    a.part('Trim coil', '0.62 kN of push. It moves the nose before the big emitters can.');
    winding(a, o(0), UPY, Array.from({ length: 9 }, (_, i) => [-.06 + i * .015, .1095]), .0076, { seg: 56 });
    winding(a, o(0), UPY, [.0945, .0795, .0645, .0495].map(R => [.059, R]), .0076, { side: 0, seg: 44, lead: [[.05, .1095]] });
    a.part('Pole rings', 'They squeeze the winding and lead the field down through the belly.');
    for (const w of [-1, 1]) a.lathe(o(0), [0, w, 0], [[.069, .099], [.069, .123], [.071, .125], [.081, .125], [.083, .122], [.083, .099]], { mat: 'steel', seg: 52 });
    a.part('Coil ribs', 'Twenty-four, glass-fibre. They keep the turns apart.');
    for (let i = 0; i < 24; i++) { const q = (i + .5) / 24 * TAU, c = Math.cos(q), t = Math.sin(q); a.box(polar(.1185, q, 0), [.0055, .0125, .139], { mat: 'dark', dir: UPY, up: [c, 0, t], r: .001 }); nut(a, polar(.111, q, .083), UPY, .0033, 'gun'); }
    a.part('Drum spider', 'Six spokes tie the core to the rings.');
    a.lathe(o(0), UPY, [[.066, .04], [.082, .043], [.087, .04], [.091, .034], [.091, .02], [.088, .018], [.088, 0]], { mat: 'titan', seg: 32 }); nuts(a, o(.0905), UPY, .027, 6, .0046);
    for (let i = 0; i < 6; i++) { const q = i / 6 * TAU, c = Math.cos(q), t = Math.sin(q); a.box(polar(.0725, q, .0765), [.013, .011, .07], { mat: 'titan', dir: [c, 0, t], up: UPY, r: .002 }); a.box(polar(.107, q, .0847), [.02, .0045, .022], { mat: 'titan', dir: [c, 0, t], up: UPY, r: .001 }); }
    a.part('Field probe', 'Measures what the coil really makes and corrects it.'); a.lathe(o(.088), UPY, [[0, .013], [.014, .013], [.016, .011], [.016, .0095], [.021, .0095], [.021, 0]], { mat: 'dark', seg: 18 });
    a.part('Coil leads', 'The current enters through the hollow trunnions, so no cable has to bend.');
    for (const s of [-1, 1]) { a.lathe([s * .12, py, pz], [s, 0, 0], [[0, .019], [.007, .019], [.007, .0215], [.0115, .0215], [.0115, .019], [.014, .019], [.014, 0]], { mat: 'copper', seg: 20 }); a.box([s * .1285, py + .049, pz], [.0035, .07, .017], { mat: 'copper', r: .0006 }); a.box([s * .118, py + .0847, pz], [.0245, .0035, .017], { mat: 'copper', r: .0006 }); nut(a, [s * .113, py + .0865, pz], UPY, .0046, 'brass'); }
  });

  /* two hollow-shaft servos, one on each trunnion; the coil current goes in along their axis */
  for (const s of [-1, 1]) {
    const w = [s, 0, 0], X = s * .1295;
    a.part('Tilt servo', 'One on each side. Either can hold the drum alone.');
    a.lathe([s * .152, py, pz], w, [[0, .043], [.006, .043], [.006, .0385], [.0085, .037], [.0245, .037], [.0265, .035], [.0265, .03]], { mat: 'dark', seg: 32 }); nuts(a, [s * .158, py, pz], w, .0402, 10, .0031);
    for (let i = 0; i < 20; i++) { const q = i / 20 * TAU; a.box([s * .1685, py + Math.cos(q) * .038, pz + Math.sin(q) * .038], [.0035, .003, .015], { mat: 'dark', dir: w, up: [0, Math.cos(q), Math.sin(q)], r: 0 }); }
    a.lathe([s * .1785, py, pz], w, [[0, .0325], [.0035, .0325], [.0055, .0305], [.0055, .015]], { mat: 'blue', seg: 32 }); nuts(a, [s * .184, py, pz], w, .0255, 6, .003, { phase: .5 });
    a.lathe([s * .184, py, pz], w, [[0, .0165], [.004, .0165], [.005, .0125], [.008, .0125], [.008, 0]], { mat: 'steel', seg: 6 });
    a.part('Coil feed', 'Yellow means power: 900 V at up to 130 A.');
    a.pipe([[s * .19, py, pz], [s * .2065, py, pz], [s * .2065, py, pz - .024]], .0088, { mat: 'gun', bend: .012, sides: 9 }); const q = plug(a, [s * .2065, py, pz - .02], AFT, .0095); socket(a, [X, SERVO.power, SERVO.z], w, .0105); const p = plug(a, [X + s * .0095, SERVO.power, SERVO.z], w, .0095);
    wire(a, [q, add(q, AFT, .02), [s * .207, .14, 3.625], [s * .203, .136, 3.578], add(p, w, .012), p], .0066, { mat: 'yellow', fx: 2 });
    a.part('Servo lead'); a.box([s * .167, py + .042, pz], [.02, .014, .026], { mat: 'gun', r: .001 }); socket(a, [X, SERVO.data, SERVO.z], w, .0085); const p2 = plug(a, [X + s * .0075, SERVO.data, SERVO.z], w, .0075), q2 = plug(a, [s * .167, py + .042, pz - .013], AFT, .0068);
    wire(a, [q2, add(q2, AFT, .02), [s * .186, .17, 3.67], [s * .19, .115, 3.612], [s * .186, .084, 3.572], add(p2, w, .008), p2], .0036, { fx: 6 });
  }
}

/* ---- coil driver, between the drum and the frame at z 3.48 ---- */
function driver(a) {
  const Zc = SERVO.z;
  a.part('Coil driver', 'Switches the coil current. It shares the fast bus with the emitters.');
  a.box([0, .117, Zc], [.258, .158, .082], { mat: 'grey', r: .004 }); for (const s of [-1, 1]) { a.box([s * .1, .02, Zc], [.034, .036, .062], { mat: 'gun', r: .002 }); a.box([s * .1, .0055, Zc], [.06, .007, .078], { mat: 'gun', r: .001 }); for (const z of [-.03, .03]) nut(a, [s * .123, .009, Zc + z], UPY, .0052); }
  a.box([0, .117, Zc + .0425], [.232, .132, .004], { mat: 'slate', r: .001 }); for (const x of [-.106, 0, .106]) for (const y of [.059, .175]) nut(a, [x, y, Zc + .0445], FWD, .004); a.box([0, .117, Zc - .0415], [.2, .11, .003], { mat: 'slate', r: .001 });
  a.decal([.066, .15, Zc + .0445], PORT, UPY, .024, ['900 V', 'WAIT 60 S'], { style: 'warn' });
  a.part('Driver heat sink'); a.box([0, .1995, Zc], [.262, .008, .086], { mat: 'dark', r: .0015 }); for (let i = 0; i < 13; i++) a.box([-.12 + i * .02, .2165, Zc], [.0052, .028, .08], { mat: 'dark', r: .001 });
  for (const z of [-.02, .02]) for (const s of [-1, 1]) a.cyl([s * .122, .2165, Zc + z], [s * .128, .2165, Zc + z], .0036, { mat: 'copper', seg: 8 });
  makersPlate(a, [.129, .176, Zc], AFT, UPY, .06, .019, ['LEVITRON'], { style: 'plate', mat: 'steel' });
}

/* ---- the ballast: twelve kilograms that walk fore and aft ---- */
const RAIL = { z0: 2.95, z1: 3.4, x: .125, y: .096, screw: .066, motor: .192 };
function ballast(a) {
  const { z0: Z0, z1: Z1, x: RX, y: RY, screw: SY, motor: MX } = RAIL, BZ = 3.19;
  a.part('Rail end blocks', 'Bolted to the floor; the front one is also tied to the frame.');
  for (const [z, d] of [[Z0, 1], [Z1, -1]]) {
    a.plate([0, .012, z], PORT, UPY, [[-.158, 0], [.158, 0], [.158, .092], [.142, .108], [-.142, .108], [-.158, .092]], .02, { mat: 'grey', ch: .0015, holes: [{ c: [-.062, .05], r: .027 }, { c: [.062, .05], r: .027 }, { c: [0, SY - .012], r: .016 }] });
    a.box([0, .0065, z + .01 + d * .018], [.33, .009, .056], { mat: 'grey', r: .001 }); for (const x of [-.145, -.075, .075, .145]) nut(a, [x, .011, z + .01 + d * .03], UPY, .0065);
    for (const s of [-1, 1]) { for (const w of [-1, 1]) a.lathe([s * RX, RY, z + .01], [0, 0, w], [[.009, .0195], [.0128, .0195], [.013, .0185], [.013, .011]], { mat: 'steel', seg: 18 }); nut(a, [s * RX, .12, z + .01], UPY, .0052); }
    for (const w of [-1, 1]) a.lathe([0, SY, z + .01], [0, 0, w], [[.009, .022], [.0125, .022], [.013, .0215], [.013, .008]], { mat: 'steel', seg: 20 });
  }
  for (const s of [-1, 1]) { a.beam([s * .145, .021, Z1 + .018], [s * .145, .021, 3.468], .02, .014, { mat: 'grey' }); a.box([s * .145, .021, 3.4675], [.05, .03, .005], { mat: 'grey', r: .001 }); for (const x of [-.017, .017]) nut(a, [s * .145 + x, .021, 3.465], AFT, .0048); }
  a.part('Rails', 'Hardened tubes. The block rolls along them on eight ball races.');
  for (const s of [-1, 1]) a.lathe([s * RX, RY, 0], FWD, [[Z0 - .006, .007], [Z0 - .006, .0112], [Z1 + .026, .0112], [Z1 + .026, .007]], { mat: 'steel', seg: 18 });
  a.part('Rail buffers'); for (const s of [-1, 1]) for (const [z, d] of [[Z0 + .023, 1], [Z1 - .003, -1]]) a.lathe([s * RX, RY, z], [0, 0, d], [[0, .018], [.004, .0185], [.007, .016], [.01, .0185], [.013, .016], [.016, .0175], [.02, .014], [.02, .0112]], { mat: 'rubber', seg: 16 });

  // lead screw: the thread is turned as rings, one every 9 mm
  a.spin([0, SY, 0], FWD, { drive: 'pump', rate: .5 }, () => {
    a.part('Lead screw', 'Moves the ballast to trim the nose for each pilot.');
    const pr = [[Z0 - .008, .0075], [Z0 + .026, .0075]]; for (let z = Z0 + .03; z < Z1 - .012; z += .0098) pr.push([z, .0072], [z + .003, .0105], [z + .0058, .0105], [z + .0088, .0072]); pr.push([Z1 - .004, .0075], [Z1 + .026, .0075]);
    a.lathe([0, SY, 0], FWD, pr, { mat: 'steel', seg: 11 }); a.cyl([0, SY, Z0 - .016], [0, SY, Z0 - .006], .0125, { mat: 'gun', seg: 6 });
    a.part('Belt pulley'); a.lathe([0, SY, Z1 + .026], FWD, [[0, 0], [0, .031], [.002, .031], [.002, .027], [.013, .027], [.013, .031], [.015, .031], [.015, 0]], { mat: 'titan', seg: 26 }); for (let i = 0; i < 5; i++) { const q = i / 5 * TAU; a.lathe([Math.cos(q) * .0185, SY + Math.sin(q) * .0185, Z1 + .041], FWD, [[0, .0054], [.0006, .0052], [.0006, 0]], { mat: 'black', seg: 10 }); } nut(a, [0, SY, Z1 + .041], FWD, .0085);
  });

  a.part('Ballast carriage', 'Four linear bearings and one bronze nut.');
  for (const s of [-1, 1]) for (const z of [BZ - .055, BZ + .055]) { a.lathe([s * RX, RY, z], FWD, [[-.0225, .0118], [-.0225, .0165], [-.021, .0165], [-.021, .0205], [.021, .0205], [.021, .0165], [.0225, .0165], [.0225, .0118]], { mat: 'gun', seg: 18 }); a.box([s * RX, RY + .012, z], [.044, .019, .034], { mat: 'gun', r: .0015 }); }
  a.plate([0, .118, BZ - .086], FWD, PORT, [[0, -.15], [.172, -.15], [.172, .15], [0, .15]], .009, { mat: 'titan', holes: [{ c: [.086, .125], r: .012 }, { c: [.086, -.125], r: .012 }] });
  for (const s of [-1, 1]) for (const z of [-.071, -.039, .039, .071]) for (const q of [-.0135, .0135]) nut(a, [s * RX + q, .127, BZ + z], UPY, .0042);
  a.box([0, .087, BZ], [.052, .062, .042], { mat: 'gun', r: .002 }); a.lathe([0, SY, BZ + .021], FWD, [[0, .0235], [.006, .0235], [.007, .016], [.022, .016], [.022, .0105]], { mat: 'brass', seg: 20 }); nuts(a, [0, SY, BZ + .027], FWD, .0198, 6, .003);
  a.part('Ballast block', 'Twelve kilograms of tungsten plates. It walks 25 cm each way.');
  for (let i = 0; i < 6; i++) a.box([0, .1335 + i * .0132, BZ], [.192, .0122, .136], { mat: i % 2 ? 'slate' : 'gun', r: .0016 });
  a.box([0, .2085, BZ], [.196, .008, .14], { mat: 'steel', r: .0015 });
  makersPlate(a, [.0962, .1665, BZ], AFT, UPY, .118, .046, ['LEVITRON V350', 'TRIM MASS · 12 KG', 'WIEN · ÖSTERREICH']);
  a.decal([0, .2125, BZ + .027], AFT, STBD, .0125, ['MAX 6 PLATES'], { style: 'stencil' });
  a.part('Ballast bolts', 'Three. Undo them to add or take out a plate.');
  for (const x of [-.066, 0, .066]) { a.lathe([x, .2125, BZ - .036], UPY, [[0, .0155], [.0025, .0155], [.0025, .01]], { mat: 'steel', seg: 18 }); nut(a, [x, .215, BZ - .036], UPY, .0118, 'gun'); a.lathe([x, .226, BZ - .036], UPY, [[0, .0062], [.004, .0062], [.005, .005], [.005, 0]], { mat: 'steel', seg: 10 }); }

  /* motor and belt */
  a.part('Screw motor', 'Drives the screw through a toothed belt. A brake holds it with no power.');
  a.lathe([MX, SY, Z1 + .001], AFT, [[0, .037], [.008, .037], [.009, .033], [.074, .033], [.075, .0355], [.089, .0355], [.09, .0345], [.093, .0345], [.097, .031], [.097, 0]], { mat: 'dark', seg: 28 }); for (let i = 0; i < 16; i++) { const q = i / 16 * TAU, c = Math.cos(q), t = Math.sin(q); a.box([MX + c * .0338, SY + t * .0338, Z1 - .041], [.0038, .0038, .058], { mat: 'dark', dir: FWD, up: [c, t, 0], r: 0 }); }
  a.lathe([MX, SY, Z1 - .0755], AFT, [[0, .0356], [0, .0362], [.012, .0362], [.012, .0356]], { mat: 'steel', seg: 28 }); a.plate([MX, SY, Z1 + .001], PORT, UPY, Asm.rect(.082, .082, .012), .019, { mat: 'grey', ch: .0012 }); for (const x of [-1, 1]) for (const y of [-1, 1]) nut(a, [MX + x * .031, SY + y * .031, Z1 + .02], FWD, .0052);
  a.box([MX - .005, .0145, Z1 - .004], [.07, .023, .029], { mat: 'grey', r: .001 }); for (const x of [-.026, .02]) nut(a, [MX + x, .026, Z1 - .012], UPY, .0045);
  a.part('Motor lead'); a.box([MX, SY + .042, Z1 - .046], [.022, .024, .026], { mat: 'gun', r: .001 }); { const p = plug(a, [MX, SY + .0465, Z1 - .034], FWD, .0072); socket(a, [.098, .162, SERVO.z - .043], AFT, .0085); const q = plug(a, [.098, .162, SERVO.z - .0505], AFT, .0072); wire(a, [p, add(p, FWD, .012), [MX - .002, .118, Z1 + .036], [.172, .142, Z1 + .054], [.13, .16, Z1 + .06], [.104, .163, Z1 + .07], q], .004, { mat: 'yellow', fx: 2 }); }
  a.part('Toothed belt', 'Kevlar. Ten minutes to change.');
  { const r = .029, k = .0175, L = MX, al = Math.asin((r - k) / L), loop = d => [...Array.from({ length: 12 }, (_, i) => { const q = Math.PI / 2 - al + (Math.PI + 2 * al) * i / 11; return [Math.cos(q) * (r - d), Math.sin(q) * (r - d)]; }), ...Array.from({ length: 12 }, (_, i) => { const q = -Math.PI / 2 + al + (Math.PI - 2 * al) * i / 11; return [L + Math.cos(q) * (k - d), Math.sin(q) * (k - d)]; })];
    a.plate([0, SY, Z1 + .0288], PORT, UPY, loop(0), .0098, { mat: 'rubber', holes: [loop(.0026).reverse()] }); for (let i = 0; i < 26; i++) { const t = (i + .5) / 26; for (const y of [1, -1]) a.box([L * t, SY + y * (r - .0035 - (r - k) * t), Z1 + .0337], [.0032, .0024, .009], { mat: 'rubber', r: 0 }); }
    a.lathe([L, SY, Z1 + .02], FWD, [[0, .0125], [.007, .0125], [.007, .0195], [.0085, .0195], [.0085, .0148], [.019, .0148], [.019, .0195], [.0205, .0195], [.0205, .008], [.024, .008], [.024, 0]], { mat: 'titan', seg: 20 }); a.lathe([.1, SY - .0345, Z1 + .02], FWD, [[0, .006], [.006, .006], [.006, .0095], [.02, .0095], [.02, .005], [.023, .005], [.023, 0]], { mat: 'steel', seg: 14 }); }

  a.part('Position scale', 'Tells the computers where the block is, to a tenth of a millimetre.');
  a.box([-.098, .037, (Z0 + Z1) / 2 + .01], [.008, .016, Z1 - Z0 - .018], { mat: 'gun', r: .001 }); a.box([-.0935, .037, (Z0 + Z1) / 2 + .01], [.0015, .009, Z1 - Z0 - .03], { mat: 'gold', r: 0 }); a.box([-.076, .045, BZ], [.022, .026, .034], { mat: 'dark', r: .0015 }); a.beam([-.076, .056, BZ], [-.076, .119, BZ], .012, .02, { mat: 'titan', up: FWD });
  a.part('End switches', 'They stop the motor before the block reaches the buffers.');
  for (const [z, d] of [[Z0 + .042, 1], [Z1 - .022, -1]]) { a.box([.083, .131, z - d * .018], [.02, .024, .03], { mat: 'dark', r: .002 }); a.box([.083, .1195, z - d * .024], [.026, .003, .03], { mat: 'gun', r: 0 }); a.lathe([.083, .134, z - d * .004], [0, 0, d], [[0, .0045], [.009, .0045], [.011, .003], [.011, 0]], { mat: 'steel', seg: 10 }); for (const x of [-.006, .006]) nut(a, [.083 + x, .143, z - d * .018], UPY, .0022); }
}

/* ---- the lines that feed it: in at the aft end block, along the starboard rail, through the frame to the driver ---- */
function supply(a) {
  const { z0: Z0, z1: Z1 } = RAIL, side = SERVO.z;
  a.part('Cable rail'); a.beam([-.172, .118, Z0 + .004], [-.172, .118, Z1 + .02], .006, .02, { mat: 'steel' }); for (const z of [Z0 + .01, Z1 + .01]) a.box([-.163, .112, z], [.022, .012, .016], { mat: 'steel', r: .001 });
  a.part('Trim supply and data', 'From the control bay to the coil driver.');
  a.box([-.14, .143, Z0 + .004], [.092, .052, .007], { mat: 'steel', r: .001 }); for (const x of [-.177, -.103]) nut(a, [x, .123, Z0 + .0005], AFT, .0045);
  for (const [k, r, mat, fx, x, y, yd, zd] of [['trimPower', .0125, 'yellow', 2, -.165, .1385, .172, side - .022], ['trimData', .0105, 'white', 6, -.179, .1345, .172, side + .02]]) {
    const sx = PORTS[k][0][0]; socket(a, [sx, .152, Z0 + .0005], AFT, r, { mat: fx === 2 ? 'brass' : 'steel' }); plug(a, [sx, .152, Z0 - .009], AFT, r * .8);
    const q = plug(a, [sx, .152, Z0 + .008], FWD, r * .85); socket(a, [-.1295, yd, zd], STBD, r * .85); const m = plug(a, [-.1295 - r * .75, yd, zd], STBD, r * .85);
    wire(a, [q, add(q, FWD, .012), [x, y, Z0 + .105], [x, y, Z0 + .2], [x, y, Z1 - .02], [x - .003, y + .004, Z1 + .05], [-.196, yd - .012, zd - .05], add(m, STBD, .012), m], r * .5, { mat, fx, step: .016, sides: 7 });
  }
  a.part('Cable clips'); for (const z of [3.06, 3.18, 3.3, 3.39]) { a.box([-.172, .1305, z], [.03, .005, .012], { mat: 'gun', r: 0 }); a.lathe([-.165, .1385, z], FWD, [[-.005, .0062], [-.005, .0088], [.005, .0088], [.005, .0062]], { mat: 'gun', seg: 10 }); a.lathe([-.179, .1345, z], FWD, [[-.005, .0052], [-.005, .0074], [.005, .0074], [.005, .0052]], { mat: 'gun', seg: 10 }); }
  a.part('Switch leads'); const g = plug(a, [-.128, .172, side - .0425 - .001], AFT, .006);
  wire(a, [[.083, .131, Z1 + .011], [.082, .133, Z1 + .03], [.03, .15, Z1 + .056], [-.06, .168, Z1 + .064], [-.108, .172, Z1 + .066], [-.12, .172, side - .075], g].slice(0, 6).concat([g]), .0028, { fx: 6 }); wire(a, [[.083, .131, Z0 + .009], [.076, .1245, Z0 + .004], [.05, .1232, Z0 + .009], [-.06, .1232, Z0 + .009], [-.092, .128, Z0 + .012]], .0028, { fx: 6 }); for (const x of [.03, -.04]) a.box([x, .1235, Z0 + .009], [.006, .009, .012], { mat: 'gun', r: 0 });
}

/* ---- pod tips: a flat racetrack coil between the leading-edge spar and the wing tip, where the pod is seven centimetres deep ---- */
function tipCoil(a, t) {
  const { n, d, w } = tipFrame(t), O = vec(t.p), at = (x, y, h) => O.clone().addScaledVector(w, x).addScaledVector(d, y).addScaledVector(n, h), side = t.s > 0 ? 'Port' : 'Starboard';
  const A = t.s > 0 ? d : w, B = t.s > 0 ? w : d, pl = pts => pts.map(([x, y]) => (t.s > 0 ? [y, x] : [x, y]));     // plane axes with A × B = n
  const LEN = .07, oval = (r, m = 7, y0 = -LEN, y1 = LEN) => [...Array.from({ length: m + 1 }, (_, i) => { const q = Math.PI * i / m; return [Math.cos(q) * r, y1 + Math.sin(q) * r]; }), ...Array.from({ length: m + 1 }, (_, i) => { const q = Math.PI * (1 + i / m); return [Math.cos(q) * r, y0 + Math.sin(q) * r]; })];
  a.part(`${side} tip coil · dish`, 'Bolted to the lower skin, right out in the wing tip.');
  a.plate(at(0, 0, .0212), A, B, pl(oval(.046)), .0034, { mat: 'ceramic' }); a.plate(at(0, 0, .0246), A, B, pl(oval(.046)), .0088, { mat: 'ceramic', holes: [pl(oval(.0428)).reverse()] });
  for (const y of [-1, 1]) for (const x of [-1, 1]) { a.box(at(x * .026, y * .113, .0232), [.016, .004, .018], { mat: 'ceramic', dir: d, up: n, r: .001 }); nut(a, at(x * .026, y * .1155, .025), n, .0044); }
  a.part(`${side} tip coil`, 'Rolls the craft level, a metre and a half from the centreline.');
  for (let i = 0; i < 5; i++) { const p = oval(.0118 + i * .0069).map(([x, y]) => at(x, y, .0282)); p.push(p[0].clone()); a.sweep(p, .0035, { mat: 'copper', sides: 7, closed: true, fx: 1 }); }
  a.part(`${side} tip core`, 'Iron bar with three bolts; it holds the winding down.');
  a.box(at(0, 0, .029), [.0135, .0145, LEN * 2 + .012], { mat: 'gun', dir: d, up: n, r: .002 }); for (const y of [-.055, 0, .055]) nut(a, at(0, y, .0362), n, .0046);
  for (const y of [-.05, .0, .05]) a.box(at(0, y + .022, .0326), [.082, .0022, .0052], { mat: 'dark', dir: d, up: n, r: 0 });
  a.part(`${side} tip cap`, 'Lifts off to reach the coil; the pod skin closes over it.');
  { const m = 7, half = [...Array.from({ length: m + 1 }, (_, i) => { const q = Math.PI * (1 + i / m); return [Math.cos(q) * .0455, -LEN + Math.sin(q) * .0455]; }), [.0455, .002], [-.0455, -.026]]; a.plate(at(0, 0, .0334), A, B, pl(half), .0026, { mat: 'blue', ch: .0006, holes: [-.055].map(y => ({ c: pl([[0, y]])[0], r: .0062 })) });
    for (const [x, y] of [[-.039, -.034], [.039, -.034], [-.03, -.099], [.03, -.099]]) nut(a, at(x, y, .036), n, .0028);
    const up = w.clone().negate(); a.decal(at(-.022, -.056, .036), up.clone().cross(n), up, .011, [`TIP COIL ${t.s > 0 ? 'P' : 'S'}`], { style: 'white' }); }
  a.part(`${side} tip connector`, 'The cable runs aft along the spar and up to the root.');
  const aft = d.clone().negate(); a.box(at(0, -.1355, .0305), [.032, .0165, .029], { mat: 'gun', dir: d, up: n, r: .0015 }); for (const x of [-.011, .011]) nut(a, at(x, -.139, .0386), n, .003);
  for (const x of [-.007, .007]) a.box(at(x, -.1185, .036), [.004, .0026, .012], { mat: 'copper', dir: d, up: n, r: 0 });
  socket(a, at(0, -.15, .031), aft, .0058, { mat: 'brass', up: n }); plug(a, at(0, -.1555, .031), aft, .0062);
}
