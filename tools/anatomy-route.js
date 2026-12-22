/* ==========================================================
   FEISAR anatomy — line router (development only)
   Open tools/anatomy-lab.html?route=1 and copy the text it prints into js/anatomy/parts/lines.js whenever a connector moves.
   It fills a grid of 2 cm cells with every model, then lays each line from connector to connector with A*:
   six directions, every turn costs, lines already laid attract the next one, and nothing may be touched.
   ========================================================== */
export function router({ craft, THREE }) {
  const G = .02, O = [-1.5, -.16, -3.3], N = [150, 70, 400], S = N[0] * N[1] * N[2];
  const occ = new Uint8Array(S), dist = new Uint8Array(S).fill(255), own = new Uint8Array(S);
  const I = (i, j, k) => i + N[0] * (j + N[1] * k), cell = p => [0, 1, 2].map(a => Math.round((p[a] - O[a]) / G)), pos = c => c.map((v, a) => +(O[a] + v * G).toFixed(4));
  const inside = c => c.every((v, a) => v > 0 && v < N[a] - 1);
  function fill(skip = []) {
    const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), P = new THREE.Vector3(); let tri = 0;
    const mark = (m, skin) => { const g = m.geometry, p = g.attributes.position, ix = g.index?.array, n = ix ? ix.length : p.count; for (let t = 0; t < n; t += 3) { const [a, b, c] = ix ? [ix[t], ix[t + 1], ix[t + 2]] : [t, t + 1, t + 2]; A.fromBufferAttribute(p, a).applyMatrix4(m.matrixWorld); B.fromBufferAttribute(p, b).applyMatrix4(m.matrixWorld); C.fromBufferAttribute(p, c).applyMatrix4(m.matrixWorld);
      // the craft model closes the body off from the pods with a wall: lines pass it through grommets
      if (skin) { const cx = Math.abs(A.x + B.x + C.x) / 3, cy = (A.y + B.y + C.y) / 3, cz = (A.z + B.z + C.z) / 3; if (cx < .52 && cx > .3 && cz < -.26 && cy > .06 && cy < .6 && Math.abs(P.copy(B).sub(A).cross(C.clone().sub(A)).normalize().x) > .6) continue; }
      const L = Math.max(A.distanceTo(B), B.distanceTo(C), C.distanceTo(A)), k = Math.max(1, Math.min(400, Math.ceil(L / .013))); for (let i = 0; i <= k; i++) for (let j = 0; j <= k - i; j++) { const u = i / k, v = j / k; P.copy(A).multiplyScalar(1 - u - v).addScaledVector(B, u).addScaledVector(C, v); const q = cell([P.x, P.y, P.z]); if (inside(q)) occ[I(...q)] = 1; } tri++; } };
    craft.root.updateMatrixWorld(true);
    for (const [id, A] of Object.entries(craft.asm)) if (!skip.includes(id)) A.g.traverse(o => o.isMesh && !o.userData.noPick && mark(o));
    for (const p of Object.values(craft.panel)) p.g.traverse(o => { if (o.isMesh && o.geometry.attributes.position) mark(o, true); });
    spread(); return tri;
  }
  // chessboard-ish distance to the nearest solid, in cells, up to 6
  function spread() { let f = []; dist.fill(255); for (let i = 0; i < S; i++) if (occ[i]) { dist[i] = 0; f.push(i); } const D = [1, -1, N[0], -N[0], N[0] * N[1], -N[0] * N[1]]; for (let d = 1; d < 7; d++) { const g = []; for (const i of f) for (const q of D) { const j = i + q; if (j >= 0 && j < S && dist[j] === 255) { dist[j] = d; g.push(j); } } f = g; } }
  const DIR = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  function lead(p, d, r) { let c = null; for (let s = .03; s < .22; s += .01) { const q = p.map((v, a) => v + d[a] * s), k = cell(q); if (inside(k) && dist[I(...k)] > need(r)) { c = k; break; } } if (c) return c;
    let best = 1e9; const o = cell(p); for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) for (let l = -9; l <= 9; l++) { const m = Math.hypot(i, j, l), k = [o[0] + i, o[1] + j, o[2] + l], a = (i * d[0] + j * d[1] + l * d[2]) / (m || 1); if (m < 1.5 || a < .3 || !inside(k) || dist[I(...k)] <= need(r)) continue; const f = m * (2 - a); if (f < best) { best = f; c = k; } }
    return c; }
  let slack = 0; const need = r => Math.max(0, Math.ceil((r + .003) / G) - 1 - slack);
  /** corridors: list of [x0,x1,y0,y1,z0,z1,factor] */
  function path(a, b, r, corr, first, last) {
    const nd = need(r), cost = new Float32Array(S).fill(1e9), from = new Int32Array(S).fill(-1), fd = new Int8Array(S).fill(-1), s = I(...a), e = I(...b), open = [[]]; const h = (i, j, k) => (Math.abs(i - b[0]) + Math.abs(j - b[1]) + Math.abs(k - b[2])) * .95;
    const Q = new Map(); const push = (f, v, g) => { const k = Math.round(f * 4); let l = Q.get(k); if (!l) Q.set(k, l = []); l.push(v, g); lo = Math.min(lo, k); }; let lo = 1e9; cost[s] = 0; fd[s] = first; push(h(...a), s, 0); let n = 0;
    while (Q.size) { while (!Q.has(lo)) { lo++; if (lo > 1e5) return null; } const l = Q.get(lo), was = l.pop(), c = l.pop(); if (!l.length) Q.delete(lo); if (was > cost[c] + 1e-3) continue; if (c === e) break; if (++n > 6e6) return null; const k = Math.floor(c / (N[0] * N[1])), j = Math.floor((c - k * N[0] * N[1]) / N[0]), i = c - N[0] * (j + N[1] * k);
      for (let d = 0; d < 6; d++) { const D = DIR[d], q = [i + D[0], j + D[1], k + D[2]]; if (!inside(q)) continue; const t = I(...q); if (dist[t] <= nd && t !== e || dist[t] === 255) continue; const p = pos(q); let w = 1; for (const z of corr) if (p[0] >= z[0] && p[0] <= z[1] && p[1] >= z[2] && p[1] <= z[3] && p[2] >= z[4] && p[2] <= z[5]) w *= z[6]; if (own[t]) w *= .7; if (dist[t] > 5) w *= 1.35; w = Math.max(.55, w); const g = cost[c] + w + (fd[c] >= 0 && fd[c] !== d ? 5 : 0) + (t === e && last >= 0 && last !== d ? 5 : 0); if (g < cost[t] - 1e-4) { cost[t] = g; from[t] = c; fd[t] = d; push(g + h(...q), t, g); } } }
    if (cost[e] > 1e8) return null; const out = []; for (let c = e; c >= 0; c = from[c]) { const k = Math.floor(c / (N[0] * N[1])), j = Math.floor((c - k * N[0] * N[1]) / N[0]); out.push([c - N[0] * (j + N[1] * k), j, k]); if (c === s) break; } return out.reverse();
  }
  const near = d => { let b = 0, m = -9; DIR.forEach((q, i) => { const v = q[0] * d[0] + q[1] * d[1] + q[2] * d[2]; if (v > m) { m = v; b = i; } }); return m > .8 ? b : -1; };
  /** ports: [[p],[d]]; returns control points, port to port */
  function line(A, B, r, corr = []) { let q; for (slack = 0; slack < 2; slack++) { q = lay(A, B, r, corr); if (!q.fail) { if (slack) q.tight = true; break; } } slack = 0; return q; }
  function lay(A, B, r, corr) {
    const a = lead(A[0], A[1], r), b = lead(B[0], B[1], r); if (!a || !b) return { fail: !a ? 'start boxed in' : 'end boxed in' };
    const last = near(B[1].map(v => -v)), c = path(a, b, r, corr, near(A[1]), last); if (!c) return { fail: 'no way' };
    const k = [c[0]]; for (let i = 1; i < c.length - 1; i++) if (c[i].some((v, x) => v - c[i - 1][x] !== c[i + 1][x] - v)) k.push(c[i]); k.push(c[c.length - 1]);
    let P = k.map(pos);
    // slide the first and last legs onto the exact line of their connector
    const snap = (Q, port) => { const ax = near(port[1]); if (ax < 0 || Q.length < 3) return; const x = ax >> 1, sh = port[0].map((v, i) => i === x ? 0 : v - Q[0][i]); if (sh.some(v => Math.abs(v) > .013)) return; for (const i of [0, 1, 2]) { if (i === x || !sh[i]) continue; for (let n = 0; n < Q.length - 1; n++) { Q[n][i] = +(Q[n][i] + sh[i]).toFixed(4); if (Math.abs(Q[n + 1][i] - (Q[n][i] - sh[i])) > 1e-4) break; } } };
    const e0 = P[P.length - 1].slice(); snap(P, A); P.reverse(); snap(P, B); P.reverse();
    // this line is now in the way of the next, and an invitation to run beside it
    const R = Math.ceil(r / G); for (const q of c) { for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) for (let l = -R; l <= R; l++) { const t = I(q[0] + i, q[1] + j, q[2] + l); occ[t] = 1; } for (let i = -R - 2; i <= R + 2; i++) for (let j = -R - 2; j <= R + 2; j++) { own[I(q[0] + i, q[1] + j, q[2])] = 1; } }
    spread(); let L = 0; const all = [A[0], ...P, B[0]]; for (let i = 1; i < all.length; i++) L += Math.hypot(...all[i].map((v, x) => v - all[i - 1][x]));
    return { pts: all, len: +L.toFixed(2), turns: P.length - 2 };
  }
  /** biggest free boxes of a size inside a region */
  function room(size, reg) { const s = size.map(v => Math.ceil(v / G)), a = cell([reg[0], reg[2], reg[4]]), b = cell([reg[1], reg[3], reg[5]]), out = []; for (let k = a[2]; k + s[2] <= b[2]; k++) for (let j = a[1]; j + s[1] <= b[1]; j++) for (let i = a[0]; i + s[0] <= b[0]; i++) { let ok = 1; for (let z = 0; ok && z <= s[2]; z++) for (let y = 0; ok && y <= s[1]; y++) for (let x = 0; x <= s[0]; x++) if (occ[I(i + x, j + y, k + z)]) { ok = 0; break; } if (ok) out.push(pos([i, j, k]).map((v, x) => +(v + size[x] / 2).toFixed(3))); } return out; }
  return { fill, line, room, occ, N, O, G };
}

/* ---------------- what is connected to what ---------------- */
export async function layLines(LAB) {
const ROUTER = router(LAB); ROUTER.fill(['harness']);
const PORTS = {}; for (const f of ['keel', 'thrust', 'nose', 'cell', 'control', 'lift', 'core', 'air', 'pods', 'harness']) Object.assign(PORTS, (await import(`/js/anatomy/parts/${f}.js`)).PORTS);
// the two boxes are solid too
for (const c of [[.465, .115, .02], [-.465, .115, .02]]) for (let x = -.055; x <= .055; x += .01) for (let y = -.07; y <= .07; y += .01) for (let z = -.09; z <= .09; z += .01) { const q = [c[0] + x, c[1] + y, c[2] + z].map((v, a) => Math.round((v - ROUTER.O[a]) / ROUTER.G)); ROUTER.occ[q[0] + ROUTER.N[0] * (q[1] + ROUTER.N[1] * q[2])] = 1; }
const P = [.33, .46, .04, .24, -.3, 2.9, .62], S = [-.46, -.33, .04, .24, -.3, 2.9, .62], LOW = [-1.2, 1.2, .3, 1.2, -3, 4, 1.25];
const NETS = [
  ['Generator to bank, plus', 'bus', .0135, 'dcP', 'bankChargeP'], ['Generator to bank, minus', 'bus', .0135, 'dcM', 'bankChargeS'],
  ['Bank to inverters, plus', 'bus', .0125, 'bankToKeel1', 'invIn'], ['Bank to inverters, minus', 'bus', .0125, 'bankToKeel2', 'invIn2'],
  ['Inverter 3 to port wing coil', 'bus', .0115, 'keelFeed1', 'podFeedP'], ['Inverter 4 to starboard wing coil', 'bus', .0115, 'keelFeed2', 'podFeedS'],
  ['Cold out, keel coils', 'cold', .013, 'coldOut1', 'coldKeelIn'], ['Keel coils to bank plates', 'cold', .013, 'coldKeelOut', 'coldBankOut'], ['Cold return, bank', 'cold', .013, 'coldBankIn', 'coldIn1'],
  ['Cold out, port wing coil', 'cold', .011, 'coldOut2', 'coldPodP'], ['Port wing coil to starboard wing coil', 'cold', .011, 'coldPodPout', 'coldPodSout'], ['Cold return, starboard wing coil', 'cold', .011, 'coldPodS', 'coldIn2'],
  ['Engine to hot-loop pump', 'hot', .013, 'hotOutEngine', 'hotIn'], ['Pump to port radiator', 'hot', .013, 'hotOut', 'radP_in'],
  ['Port radiator to starboard radiator', 'hot', .012, 'radP_out', 'radS_in'], ['Starboard radiator to engine', 'hot', .012, 'radS_out', 'hotInEngine'],
  ['Breaker box feed', 'aux', .0105, 'bankAux', 'pdu10'],
  ['Armacall supply', 'aux', .0065, 'pdu3', 'armPower'], ['Cell supply', 'aux', .0055, 'pdu2', 'cellPower'], ['Sensor supply', 'aux', .0055, 'pdu1', 'sensorPower'], ['Trim coil supply', 'aux', .0065, 'pdu4', 'trimPower'],
  ['Port gun supply', 'aux', .0065, 'pdu14', 'gunPowerL'], ['Starboard gun supply', 'aux', .0065, 'pdu13', 'gunPowerR'], ['Shield supply', 'aux', .0075, 'pdu12', 'shieldPower'], ['Intake supply', 'aux', .0055, 'pdu11', 'ductPower'], ['Compressor supply', 'aux', .0075, 'pdu9', 'compPower'], ['Tru-Fly supply', 'aux', .0075, 'pdu8', 'corePower'], ['Cold plant supply', 'aux', .0065, 'pdu7', 'thermalPower'],
  ['Port tip coil supply', 'aux', .0055, 'pdu6', 'viaTipL'], ['Starboard tip coil supply', 'aux', .0055, 'pdu0', 'tipR'], ['Port brake supply', 'aux', .006, 'pdu16', 'brakePowerP'], ['Starboard brake supply', 'aux', .006, 'pdu15', 'brakePowerS'],
  ['Trunk A', 'data', .006, 'armAft3', 'hub1'], ['Trunk B', 'data', .006, 'armAft4', 'hub3'], ['Trunk C', 'data', .006, 'armAft1', 'hub0'],
  ['Sensor data', 'data', .005, 'armFwd1', 'sensorData'], ['Trim data', 'data', .005, 'armFwd3', 'trimData'], ['Coil control', 'data', .005, 'armFwd4', 'keelData'], ['Cell data', 'data', .005, 'armAft2', 'cellData'],
  ['Tru-Fly data', 'data', .005, 'hub6', 'coreData'], ['Shield data', 'data', .005, 'hub12', 'shieldData'], ['Starboard gun data', 'data', .005, 'hub14', 'gunDataR'], ['Port gun data', 'data', .005, 'hub13', 'gunDataL'], ['Intake data', 'data', .005, 'hub2', 'ductData'], ['Syrus data', 'data', .005, 'hub7', 'syrusData'],
  ['Port jet valve', 'data', .0045, 'hub8', 'valveP'], ['Starboard jet valve', 'data', .0045, 'hub9', 'valveS'], ['Port brake data', 'data', .0045, 'hub10', 'brakeDataP'], ['Starboard brake data', 'data', .0045, 'hub11', 'brakeDataS'],
];
// both the thrust and the thermal files say hotIn/hotOut
{ const t = (await import('/js/anatomy/parts/thrust.js')).PORTS, c = (await import('/js/anatomy/parts/core.js')).PORTS; PORTS.hotOutEngine = t.hotOut; PORTS.hotInEngine = t.hotIn; PORTS.hotOut = c.hotOut; PORTS.hotIn = c.hotIn; }
// the port wing is thinner than a cell where the tip coil hangs: the last stretch, behind the radiator, is laid by hand
PORTS.viaTipL = [[1, .08, -2.58], [0, 0, 1]];
const TAIL = { viaTipL: [[1, .08, -2.64], [1.02, .03, -2.68], [1.1, -.01, -2.69], [1.15, -.055, -2.7], [1.22, -.088, -2.71], [1.3, -.132, -2.7], PORTS.tipL[0]] };
const LINES = [], log = [];
for (const [name, kind, r, a, b] of NETS) { if (!PORTS[a] || !PORTS[b]) { log.push(`${name}: missing ${PORTS[a] ? '' : a} ${PORTS[b] ? '' : b}`); continue; } const x = kind === 'data' ? [S, [0, 1.3, -1, 2, -3, 2.4, 1.15], LOW] : kind === 'hot' ? [LOW] : [P, [-1.3, 0, -1, 2, -3, 2.4, 1.15], LOW], q = ROUTER.line(PORTS[a], PORTS[b], r, x); if (q.fail) { log.push(`${name}: ${q.fail} (${a} → ${b})`); continue; } if (TAIL[b]) q.pts.push(...TAIL[b]); LINES.push([name, kind, r, q.pts.map(p => p.map(v => +v.toFixed(4)))]); log.push(`${name}: ${q.len} long, ${q.turns} turns${q.tight ? ' · TIGHT' : ''}`); }
return { log, text: `/* Laid by tools/anatomy-route.js: [name, kind, radius, corner points]. Run it again when a connector moves. */\nexport const LINES = [\n${LINES.map(l => '  ' + JSON.stringify(l)).join(',\n')},\n];\n` };
}
