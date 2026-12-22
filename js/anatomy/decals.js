/* ==========================================================
   FEISAR anatomy — printed plates and stencils
   Every label on the machine is packed into one texture and laid a hair above its surface.
   ========================================================== */
import * as THREE from 'three';
import { texturedMaterial } from './stage.js';

const FONT = '600 40px Saira, sans-serif', MONO = '500 30px "JetBrains Mono", monospace', PAD = 6;
const STYLE = {
  plate: { bg: '#e9edf3', ink: '#0a1530', edge: '#7d8796' }, blue: { bg: '#0047bb', ink: '#ffffff', edge: '#00256b' }, dark: { bg: '#1a212c', ink: '#dfe7f2', edge: '#4d5868' },
  warn: { bg: '#f7c412', ink: '#0a1530', edge: '#0a1530', hazard: true }, red: { bg: '#d8323c', ink: '#ffffff', edge: '#7a1218' }, stencil: { ink: '#0a1530' }, white: { ink: '#eef3fa' },
};
/** list: [{ o, u, v, h, lines, style, node }] → adds one mesh per node */
export function layDecals(list, meshOf) {
  if (!list.length) return null;
  const S = 2048, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  let cx = PAD, cy = PAD, row = 0; const seen = new Map();
  for (const d of list) {
    const key = d.style + '|' + d.lines.join('\n'); let r = seen.get(key);
    if (!r) {
      const st = STYLE[d.style] || STYLE.plate; x.font = FONT; let w = x.measureText(d.lines[0]).width; x.font = MONO; for (const l of d.lines.slice(1)) w = Math.max(w, x.measureText(l).width);
      const hz = st.hazard ? 26 : 0, W = Math.ceil(w + (st.bg ? 44 : 8) + hz * 2), H = Math.ceil(50 + (d.lines.length - 1) * 36 + (st.bg ? 20 : 4));
      if (cx + W + PAD > S) { cx = PAD; cy += row + PAD; row = 0; } if (cy + H > S) { console.warn('anatomy: decal atlas is full'); break; }
      x.save(); x.translate(cx, cy);
      if (st.bg) {
        x.fillStyle = st.bg; x.fillRect(0, 0, W, H);
        if (hz) for (const q of [0, W - hz]) { x.save(); x.beginPath(); x.rect(q, 0, hz, H); x.clip(); x.fillStyle = st.ink; for (let k = -2; k < H / 14 + 2; k += 2) { x.beginPath(); x.moveTo(q, k * 14); x.lineTo(q + hz, k * 14 - hz); x.lineTo(q + hz, k * 14 + 14 - hz); x.lineTo(q, k * 14 + 14); x.fill(); } x.restore(); }
        x.strokeStyle = st.edge; x.lineWidth = 3; x.strokeRect(3, 3, W - 6, H - 6);
      }
      x.fillStyle = st.ink; x.textBaseline = 'middle'; x.textAlign = 'center'; x.font = FONT; x.fillText(d.lines[0], W / 2, (st.bg ? 12 : 2) + 25); x.font = MONO; d.lines.slice(1).forEach((l, i) => x.fillText(l, W / 2, (st.bg ? 12 : 2) + 68 + i * 36));
      x.restore(); r = { x: cx, y: cy, W, H }; seen.set(key, r); cx += W + PAD; row = Math.max(row, H);
    }
    d.r = r;
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mat = texturedMaterial(new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: .55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false }), 0);
  const by = new Map(); for (const d of list) if (d.r) (by.get(d.node) || by.set(d.node, []).get(d.node)).push(d);
  const mats = [];
  for (const [node, ds] of by) {
    const pos = [], nor = [], uv = [], idx = []; let n = 0;
    for (const d of ds) { const w = d.h * d.r.W / d.r.H, N = d.u.clone().cross(d.v).normalize(), o = d.o.clone().sub(node.pivot).addScaledVector(N, .0012); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = o.clone().addScaledVector(d.u, a * w / 2).addScaledVector(d.v, b * d.h / 2); pos.push(p.x, p.y, p.z); nor.push(N.x, N.y, N.z); uv.push((d.r.x + (a + 1) / 2 * d.r.W) / S, 1 - (d.r.y + (1 - b) / 2 * d.r.H) / S); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const host = meshOf(node); if (!host) continue; const mm = mat.clone(); mm.onBeforeCompile = null; const m2 = texturedMaterial(mm, 0), q = new THREE.Mesh(g, m2); q.userData.noPick = true; q.renderOrder = 3; q.receiveShadow = true; host.add(q); mats.push([host, m2]);
  }
  return mats;
}
