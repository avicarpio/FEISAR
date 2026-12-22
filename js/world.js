/* ==========================================================
   FEISAR — WebGL world
   One fixed canvas behind the interface. The scene controller in main.js publishes
   window.FEISAR_STAGE = { zone, p, boost, drag, kick }; scenes marked [data-zone]
   drive it: "hero" (studio + scroll story), "track" (an AG circuit)
   and "eng" (exploded engineering view).
   Everything here runs on real elapsed time, so a slow machine shows fewer frames, never a slower or paler scene.
   ========================================================== */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';

const canvas = document.getElementById('gl');
const calmQuery = matchMedia('(prefers-reduced-motion: reduce)');
let REDUCED = calmQuery.matches;
calmQuery.addEventListener('change', e => { REDUCED = e.matches; });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const win = (v, a, b, f = .05) => smooth(a - f, a + f, v) * (1 - smooth(b - f, b + f, v));
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);          // share of the way covered in dt seconds
const wait = ms => new Promise(r => setTimeout(r, ms));
const put = (el, v) => { if (el && el._v !== v) el.textContent = el._v = v; };

let renderer = null;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch { /* no WebGL */ }
if (!renderer) {
  // the site goes on with still pictures (main.js); this module stops here
  document.body.classList.add('no-webgl');
  dispatchEvent(new Event('feisar:model-ready'));
  await new Promise(() => {});
}
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, .1, 900);
scene.add(camera);

/* ---------------- studio environment (lightformers) ---------------- */
function studioEnv() {
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.BoxGeometry(40, 20, 40), new THREE.MeshBasicMaterial({ color: 0x9aa6b8, side: THREE.BackSide })));
  const former = (w, h, k, pos, look, tint = [1, 1, 1]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...tint).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(...look); env.add(m);
  };
  former(14, 10, 3.2, [0, 9, 0], [0, 0, 0]);
  former(1.2, 14, 7, [-9, 3, 0], [0, 0, 0]);
  former(1.2, 14, 7, [9, 3, 0], [0, 0, 0]);
  former(16, 1, 5, [0, 3, 10], [0, 0, 0]);
  former(16, 1.6, 3, [0, 2, -10], [0, 0, 0], [.6, .8, 1.3]);
  former(6, 2, 1.6, [6, -2, -6], [0, 0, 0], [1.2, 1, .4]);
  const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(env, .02).texture;
  pm.dispose();
  return t;
}
scene.environment = studioEnv();
scene.environmentIntensity = .8;

/* ---------------- sky ---------------- */
const skyU = { top: { value: new THREE.Color(0xf7f9fc) }, bottom: { value: new THREE.Color(0xd9e3f0) }, horizon: { value: new THREE.Color(0xffffff) } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(800, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform vec3 top, bottom, horizon; varying vec3 vP;
    void main(){ float h = vP.y; vec3 c = h > 0. ? mix(horizon, top, smoothstep(0., .6, h)) : mix(horizon, bottom, smoothstep(0., .3, -h));
    gl_FragColor = vec4(c, 1.); }`,
}));
camera.add(sky);
scene.fog = new THREE.Fog(0xeef2f8, 18, 70);

/* ---------------- lights ---------------- */
scene.add(new THREE.HemisphereLight(0xffffff, 0xb9c8e0, .22));
const key = new THREE.DirectionalLight(0xffffff, 2.1);
key.position.set(6, 12, 8);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 50 });
key.shadow.bias = -.0004; key.shadow.radius = 6;
scene.add(key, key.target);

/* ---------------- post-processing ---------------- */
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
composer.renderTarget2.samples = 4;                          // the scene is always drawn into this one (see draw()); the passes need no antialiasing
composer.addPass(new RenderPass(scene, camera));
const gtao = new GTAOPass(scene, camera, 1, 1);
gtao.output = GTAOPass.OUTPUT.Default;
gtao.blendIntensity = .9;
gtao.updateGtaoMaterial({ radius: .35, distanceExponent: 1.5, thickness: 1, scale: 1.2, samples: 12 });
composer.addPass(gtao);
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), .38, .4, 1.15);
composer.addPass(bloom);
const fx = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uAberr: { value: .002 }, uBlur: { value: 0 }, uVig: { value: .25 }, uFlash: { value: 0 }, uGrain: { value: .025 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uAberr, uBlur, uVig, uFlash, uGrain; varying vec2 vUv;
    float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec2 d = vUv - .5; vec3 c = vec3(0.);
      for (int i = 0; i < 10; i++) c += texture2D(tDiffuse, vUv - d * uBlur * float(i) / 9.).rgb;
      c /= 10.;
      vec2 ab = d * uAberr * smoothstep(.05, .5, length(d));
      c.r = mix(c.r, texture2D(tDiffuse, vUv + ab).r, .85);
      c.b = mix(c.b, texture2D(tDiffuse, vUv - ab).b, .85);
      c *= 1. - uVig * dot(d, d) * 1.8;
      c += (rnd(vUv * 900. + uTime) - .5) * uGrain;
      c = mix(c, vec3(1.6), uFlash);
      gl_FragColor = vec4(c, 1.);
    }`,
});
composer.addPass(fx);
composer.addPass(new OutputPass());

/* ---------------- studio set (hero + engineering) ---------------- */
const studio = new THREE.Group();
scene.add(studio);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.ShadowMaterial({ color: 0x0a2a6a, opacity: .18 }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -1.3; ground.receiveShadow = true;
const grid = new THREE.GridHelper(200, 100, 0x7aa0e0, 0xbccde8);
grid.position.y = -1.299; grid.material.transparent = true; grid.material.opacity = .45;
const glowColor = (r, g, b) => new THREE.Color(r, g, b);
const fieldMat = new THREE.MeshBasicMaterial({ color: glowColor(.2, .9, 1.6), transparent: true, opacity: .5, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
const field = new THREE.Mesh(new THREE.RingGeometry(2.7, 2.74, 128), fieldMat);
field.rotation.x = -Math.PI / 2; field.position.y = -1.29;
const field2 = new THREE.Mesh(new THREE.RingGeometry(3.6, 3.62, 128, 1, 0, Math.PI * 1.3), new THREE.MeshBasicMaterial({ color: 0x0047bb, transparent: true, opacity: .45, side: THREE.DoubleSide, depthWrite: false }));
field2.rotation.x = -Math.PI / 2; field2.position.y = -1.29;
studio.add(ground, grid, field, field2);

// 12-star gate
const starShape = new THREE.Shape();
for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .19 : .46; i ? starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r) : starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: .12, bevelEnabled: true, bevelThickness: .04, bevelSize: .03, bevelSegments: 2 });
starGeo.center();
const starMat = new THREE.MeshPhysicalMaterial({ color: 0xffc400, metalness: .6, roughness: .18, clearcoat: 1, emissive: 0xffb000, emissiveIntensity: .15 });
const makeGate = (R = 4.4) => {
  const g = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2, m = new THREE.Mesh(starGeo, starMat);
    m.position.set(Math.cos(a) * R, Math.sin(a) * R, 0); m.castShadow = true; g.add(m);
  }
  g.add(new THREE.Mesh(new THREE.TorusGeometry(R, .015, 8, 200), new THREE.MeshBasicMaterial({ color: glowColor(.3, .7, 2), toneMapped: false })));
  return g;
};
const gate = makeGate();
gate.position.set(0, 1.4, 18); gate.scale.setScalar(1.3);
studio.add(gate);

// dust
const DUST = 500, dpos = new Float32Array(DUST * 3);
for (let i = 0; i < DUST; i++) { dpos[i * 3] = (Math.random() - .5) * 50; dpos[i * 3 + 1] = Math.random() * 14 - 1.2; dpos[i * 3 + 2] = (Math.random() - .5) * 70; }
const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0x0047bb, size: .04, transparent: true, opacity: .4, depthWrite: false }));
studio.add(dust);

/* ---------------- speed lines (world space, along z) ---------------- */
const LINES = 180;
const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
const lines = new THREE.InstancedMesh(new THREE.BoxGeometry(.016, .016, 1), lineMat, LINES);
lines.frustumCulled = false;
const lineData = [];
const pal = [glowColor(0, .28, .9), glowColor(.1, .8, 1.4), glowColor(1.4, 1, .1), glowColor(.4, .6, 1)];
for (let i = 0; i < LINES; i++) {
  const a = Math.random() * Math.PI * 2, r = 2.4 + Math.random() * 10;
  lineData.push({ x: Math.cos(a) * r, y: Math.sin(a) * r * .55 + 1, z: Math.random() * 90 - 45, len: 1.5 + Math.random() * 5, sp: .6 + Math.random() * .8 });
  lines.setColorAt(i, pal[i % pal.length]);
}
scene.add(lines);
const dummy = new THREE.Object3D();

/* ---------------- ship ---------------- */
const shipRoot = new THREE.Group();
const ship = new THREE.Group();
shipRoot.add(ship);
scene.add(shipRoot);
const REVEAL = { value: 6 }, WIRE_ALL = { value: 0 }, TIME = { value: 0 }, OPEN = { value: 0 };
const parts = [];          // { node, base, off }
const plumes = [];
const anchors = {};        // ship-local label anchors
const emitters = new THREE.Group(), emitterOff = new THREE.Vector3(0, -1.25, .3);
ship.add(emitters);
let shipReady = false;

const wireMat = new THREE.ShaderMaterial({
  uniforms: { uReveal: REVEAL, uAll: WIRE_ALL, uTime: TIME },
  transparent: true, depthWrite: false, toneMapped: false,
  vertexShader: 'varying vec3 vW; void main(){ vW = (modelMatrix * vec4(position,1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform float uReveal, uAll, uTime; varying vec3 vW;
    void main(){ float hidden = step(vW.z, uReveal); float a = max(hidden * .95, uAll);
      if (a < .01) discard;
      gl_FragColor = vec4(.1, 1.1, 2.2, a * (.7 + .3 * sin(uTime * 30. + vW.z * 12.))); }`,
});

// vCraft is the place on the craft at rest (the parts are modelled around its origin, see onCraft)
const LIGHTS = `
    // position lights as on ships and aircraft: red to port, green to starboard (the livery came with them the other way round)
    vec3 navLights(vec3 c) { return vCraft.z < -1.9 && abs(vCraft.x) > .5 && max(c.r, c.g) > 2. * c.b && (c.r > 4. * c.g || c.g > 3. * c.r) ? c.grb : c; }
`;
function patchReveal(m) {
  const body = m.name === 'Body';
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uReveal: REVEAL, uOpen: OPEN });
    sh.vertexShader = 'varying vec3 vRevealW, vCraft;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vRevealW = (modelMatrix * vec4(transformed, 1.0)).xyz; vCraft = position;');
    sh.fragmentShader = 'uniform float uReveal, uOpen; varying vec3 vRevealW, vCraft;\n' + LIGHTS + sh.fragmentShader
      .replace('void main() {', 'void main() {\n if (vRevealW.z < uReveal) discard;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (m.name === 'Glow' ? ' totalEmissiveRadiance = navLights(totalEmissiveRadiance);\n' : '') + ' totalEmissiveRadiance += vec3(.25, .9, 1.6) * 5. * (1. - smoothstep(0., .22, vRevealW.z - uReveal));')
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + (m.name === 'Glow' ? ' diffuseColor.rgb = navLights(diffuseColor.rgb);' : '') + (body ? `
        // inside faces of the hull panels, seen once the craft is open: bare composite with its frames and stringers
        if (!gl_FrontFacing) {
          vec2 rib = abs(fract(vec2(vCraft.z * 2.6, (abs(vCraft.x) + vCraft.y) * 3.2)) - .5);
          float beam = max(smoothstep(.40, .43, rib.x), smoothstep(.43, .455, rib.y) * .7);
          diffuseColor.rgb = mix(vec3(.1, .11, .12), mix(vec3(.34, .40, .48), vec3(.62, .69, .78), beam), uOpen);
        }` : ''));
    if (body) sh.fragmentShader = sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n if (!gl_FrontFacing) roughnessFactor = .8;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n if (!gl_FrontFacing) metalnessFactor = 0.;');
  };
  m.customProgramCacheKey = () => 'reveal' + (body ? '-body' : m.name === 'Glow' ? '-glow' : '');
  m.needsUpdate = true;
}

// exploded view: how far each section goes from its place (model units: x to port, y up, z to the nose)
const EXPLODE = [
  [/^canopy_glass/, [0, 2.9, .4]], [/^canopy_frame/, [0, 2.05, .4]], [/^cockpit/, [0, 1.15, .4]],
  [/^nose/, [0, 0, 1.7]], [/^side_R/, [3.1, .1, -.2]], [/^side_L/, [-2.7, .1, -.2]],
  [/^rear/, [0, .5, -2.6]], [/^glow/, [0, -1.25, .3]],
];
// the file has a few loose panels, and all its lights in one mesh. Each piece belongs to the section it is built into,
// so that nothing is left floating when the craft opens. c: centre of the piece, n: its triangles
const OWNER = {
  glow: (c, n) => {
    const x = Math.abs(c.x);
    if (n === 20) return 'glow';                                 // the long keel light, over the emitters
    if (c.z > 4) return 'nose';
    if (c.y > .75) return c.z > 1.2 ? 'canopy_frame' : 'cockpit';
    if (c.z < -3 || c.z < -1.9 && (x < .05 || x > .34 && x < .5)) return 'rear';
    return c.z < -1.9 || c.y < .06 ? 'hull' : c.x > 0 ? 'side_R' : 'side_L';
  },
  hull: (c, n) => n > 60 ? 'hull' : c.z > 1.2 ? 'nose' : c.x > 0 ? 'side_R' : 'side_L',
};
function sortPieces(root) {
  for (const node of root.children) {                            // the sections are modelled around the origin of the craft; the anatomy keeps the untouched geometry
    node.geometry = node.geometry.clone().translate(node.position.x, node.position.y, node.position.z);
    node.position.set(0, 0, 0);
  }
  for (const [name, owner] of Object.entries(OWNER)) {
    const node = root.children.find(o => o.name === name); if (!node) continue;
    const g = node.geometry, p = g.attributes.position, idx = [...g.index.array], up = new Map(), at = i => [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join();
    const top = k => { while (up.get(k) !== k) k = up.get(k); return k; }, keys = Array.from({ length: p.count }, (_, i) => at(i));
    keys.forEach(k => up.set(k, k));
    for (let i = 0; i < idx.length; i += 3) { up.set(top(keys[idx[i + 1]]), top(keys[idx[i]])); up.set(top(keys[idx[i + 2]]), top(keys[idx[i]])); }
    const pieces = new Map(), moved = {};
    for (let i = 0; i < idx.length; i += 3) { const k = top(keys[idx[i]]); if (!pieces.has(k)) pieces.set(k, []); pieces.get(k).push(idx[i], idx[i + 1], idx[i + 2]); }
    for (const tri of pieces.values()) {
      const box = new THREE.Box3(); tri.forEach(i => box.expandByPoint(new THREE.Vector3().fromBufferAttribute(p, i)));
      const to = owner(box.getCenter(new THREE.Vector3()), tri.length / 3); (moved[to] = moved[to] || []).push(...tri);
    }
    for (const [to, tri] of Object.entries(moved)) {
      const home = root.children.find(o => o.name === to), all = g.clone(); all.setIndex(tri); const part = all.toNonIndexed();      // only its own points, so that its size can be measured
      if (to === name || !home) node.geometry = part; else home.add(new THREE.Mesh(part, node.material));
    }
  }
}

const onCraft = async gltf => {
  const root = gltf.scene;
  // the anatomy scene opens the same craft: keep a copy at rest, with its own materials and the same textures
  const atRest = root.clone(true); atRest.traverse(o => { if (o.isMesh) o.material = o.material.clone(); });
  window.FEISAR_WORLD = { renderer, model: atRest };
  sortPieces(root);
  ship.add(root);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  [...root.children].forEach(node => {
    const rule = EXPLODE.find(([re]) => re.test(node.name));
    parts.push({ node, base: node.position.clone(), off: new THREE.Vector3(...(rule ? rule[1] : [0, 0, 0])) });
    box.setFromObject(node);
    parts[parts.length - 1].box = box.clone();
    anchors[node.name] = box.getCenter(new THREE.Vector3());
  });
  root.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = o.material.name !== 'Glow';       // a light casts no shadow
    const m = o.material;
    if (m.name === 'Body') { m.envMapIntensity = .55; }          // satin livery: keep the colours saturated
    if (m.name === 'Glass') { m.envMapIntensity = 1.6; }
    patchReveal(m);
    const w = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 32), wireMat);
    w.renderOrder = 2; o.add(w);
  });
  // the four field emitters, seen only when the craft is open: two long coils of the keel, one under each roundel
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b313a, roughness: .45, metalness: .5 }), lit = new THREE.MeshBasicMaterial({ color: glowColor(.25, 1.1, 2.2), toneMapped: false });
  const bed = new THREE.CylinderGeometry(.44, .5, .16, 40), coil = new THREE.TorusGeometry(.33, .045, 10, 48); coil.rotateX(Math.PI / 2);
  for (const [x, z, long] of [[0, 2.11, 1.5], [0, .55, 1.5], [1.12, -1.64, 1], [-1.12, -1.64, 1]]) {
    const em = new THREE.Group(), base = new THREE.Mesh(bed, dark), ring = new THREE.Mesh(coil, lit);
    base.castShadow = true; ring.position.y = .09; em.add(base, ring);
    em.position.set(x, -.5, z); em.scale.set(.9, 1, .9 * long); emitters.add(em);
  }
  emitters.visible = false;
  // labels of the engineering scene: a leader line, a halo and a dot each
  const NS = 'http://www.w3.org/2000/svg', svg = (tag, cls) => { const el = document.createElementNS(NS, tag); if (cls) el.setAttribute('class', cls); return el; };
  window.FEISAR.BODY.forEach((b, n) => {
    const lab = engScene.querySelector(`.eng-label[data-part="${b.part}"]`), part = parts.find(pt => pt.node.name === b.part);
    if (!lab || !part) return;
    const g = svg('g'), path = svg('path'), halo = svg('circle', 'halo'), dot = svg('circle');
    g.append(path, halo, dot); engLines.append(g);
    lab.classList.toggle('flip', b.side === 'l');
    engItems.push({ n, lab, part, side: b.side, at: anchors[b.part].clone().add(new THREE.Vector3(...(b.at || [0, 0, 0]))), g, path, halo, dot });
  });
  // engine exhaust: two nested additive cones per nozzle (soft sheath + white-hot core) with a shader that fades
  // along the length and towards the silhouette, plus travelling shock bands and flicker
  const plume = (x, y, r, len) => {
    const group = new THREE.Group();
    group.rotation.x = -Math.PI / 2; group.position.set(x, y, x === 0 ? -2.8 : -3.24);
    const layer = (rad, l, core) => {
      const g = new THREE.CylinderGeometry(rad * .18, rad, l, 40, 24, true); g.translate(0, l / 2, 0);
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
        uniforms: { uTime: TIME, uPower: { value: 0 }, uCore: { value: core }, uSeed: { value: Math.random() * 10 } },
        vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
          void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `uniform float uTime, uPower, uCore, uSeed; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
          void main(){
            float along = clamp(vUv.y, 0., 1.);                    // 0 at the nozzle, 1 at the tip
            float facing = clamp(abs(dot(normalize(vN), normalize(vV))), 0., 1.);  // 1 through the middle, 0 at the silhouette
            float body = pow(facing, mix(1.6, 3.5, uCore)) * pow(1. - along, mix(1.4, 2.6, uCore));
            float shock = .78 + .22 * sin(along * 46. - uTime * 38. + uSeed);
            float flick = .9 + .1 * sin(uTime * 61. + uSeed * 3.) * sin(uTime * 23. + uSeed);
            float a = body * shock * flick * uPower * smoothstep(0., .04, along);
            // light theme: painted as saturated electric blue (additive light would vanish on white);
            // the HDR core feeds the bloom pass for the glow
            vec3 deep = vec3(.02, .22, .95), elec = vec3(.15, .62, 1.35), hot = vec3(.9, 1.5, 2.6);
            vec3 col = mix(deep, elec, smoothstep(.0, .75, (1. - along) * facing));
            col = mix(col, hot, uCore * pow(facing, 3.) * pow(1. - along, 2.));
            a = clamp(a, 0., 1.);                                  // never NaN/Inf: bloom would smear it into black blocks
            gl_FragColor = vec4(col, a);
          }`,
        transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      }));
      m.renderOrder = 3;
      group.add(m);
      return m;
    };
    const sheath = layer(r, len, 0), core = layer(r * .5, len * .62, 1);
    // the old code drives material.opacity / scale; keep that API on the group
    group.material = { opacity: 0 };
    group.userData.layers = [[sheath, 1.8], [core, 3.2]];
    ship.add(group); plumes.push(group);
  };
  plume(0, .43, .22, 2.6); plume(.92, .15, .2, 2.2); plume(-.92, .15, .2, 2.2);
  // compile, upload and measure while the boot screen is still up: the first frame the visitor sees is already smooth
  try { await warmUp(); } catch (err) { console.warn('FEISAR: warm-up skipped', err); }      // it is only a rehearsal
  shipReady = true;
  document.body.classList.remove('still', 'no-webgl');
  window.dispatchEvent(new Event('feisar:model-ready'));
  // the test circuit is built and compiled in idle time: doing it on the first jump to the track
  // froze the main thread for ~200 ms mid-warp, so the transition bars vanished in one hard cut
  (window.requestIdleCallback || (f => setTimeout(f, 400)))(async () => {
    try { await Promise.race([document.fonts.ready, wait(3000)]); } catch { /* the banners fall back to a system font */ }
    if (track) return;
    track = buildTrack();
    track.g.visible = true;
    const done = compile();                                    // collects the programs synchronously,
    track.g.visible = prevZone === 'track';                    // so the circuit never shows on the hero
    await done;
  }, { timeout: 3000 });
};
const onBytes = xhr => {
  // hosts that compress the GLB send no length: fall back to its known size (~1.9 MB)
  const total = xhr.total || 1.9e6;
  window.dispatchEvent(new CustomEvent('feisar:model-progress', { detail: Math.min(.97, xhr.loaded / total) }));
};
// one more try after two seconds; without the craft the scenes show still pictures of it
(function loadCraft(tries) {
  new GLTFLoader().load('assets/models/feisar_fx350.glb', onCraft, onBytes, err => {
    if (tries) return setTimeout(loadCraft, 2000, tries - 1);
    console.error('FEISAR model failed to load', err);
    document.body.classList.add('still'); window.dispatchEvent(new Event('feisar:model-ready'));
  });
})(1);

// reveal scan frame
const scanGroup = new THREE.Group();
const scanFrame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.6, 2.1, .001)), new THREE.LineBasicMaterial({ color: glowColor(.3, 1.4, 2.6), toneMapped: false, transparent: true }));
const scanFill = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.1), new THREE.MeshBasicMaterial({ color: 0x00a3d9, transparent: true, opacity: .05, depthWrite: false, side: THREE.DoubleSide }));
scanGroup.add(scanFrame, scanFill); scanGroup.position.y = .3; scanGroup.visible = false;
scene.add(scanGroup);

/* ---------------- AG track (built on first visit) ---------------- */
let track = null;
function buildTrack() {
  const g = new THREE.Group();
  const pts = [];
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * Math.PI * 2, r = 120 + 34 * Math.sin(3 * a) + 12 * Math.cos(5 * a);
    pts.push(new THREE.Vector3(Math.cos(a) * r, 14 * Math.sin(2 * a + .5) + 6 * Math.sin(5 * a), Math.sin(a) * r));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  const N = 1800, L = curve.getLength();
  const P = [], T = [], R = [], U = [];
  for (let i = 0; i <= N; i++) { P.push(curve.getPointAt(i / N % 1)); T.push(curve.getTangentAt(i / N % 1)); }
  for (let i = 0; i <= N; i++) {
    const t0 = T[(i - 6 + N) % N], t1 = T[(i + 6) % N];
    const turn = new THREE.Vector3().crossVectors(t0, t1).y;
    const bank = clamp(turn * 4, -.32, .32);
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), T[i]).normalize();
    const up = new THREE.Vector3().crossVectors(T[i], right).normalize();
    right.applyAxisAngle(T[i], bank); up.applyAxisAngle(T[i], bank);
    R.push(right); U.push(up);
  }
  const W = 3.4;
  const ribbon = (fn, uvx) => {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const [a, b] = fn(i);
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
      const v = i / N * L / 10;
      uv.push(uvx[0], v, uvx[1], v);
      if (i < N) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    return geo;
  };
  // road texture
  const tc = document.createElement('canvas'); tc.width = 512; tc.height = 1024;
  const x = tc.getContext('2d');
  x.fillStyle = '#b9c5d6'; x.fillRect(0, 0, 512, 1024);
  x.fillStyle = '#a5b3c8'; for (let k = 0; k < 8; k++) x.fillRect(0, k * 128, 512, 2);
  x.fillStyle = '#0047bb'; x.fillRect(14, 0, 10, 1024); x.fillRect(488, 0, 10, 1024);
  for (let k = 0; k < 8; k++) { x.fillStyle = k % 2 ? '#ffcc00' : '#0a1530'; x.fillRect(0, k * 128, 12, 128); x.fillRect(500, k * 128, 12, 128); }
  x.fillStyle = 'rgba(0,71,187,.35)'; for (let k = 0; k < 4; k++) { x.fillRect(170, k * 256, 4, 140); x.fillRect(338, k * 256, 4, 140); }
  x.fillStyle = 'rgba(10,21,48,.5)'; x.font = '500 34px "JetBrains Mono", monospace'; x.save(); x.translate(256, 900); x.rotate(-Math.PI / 2); x.textAlign = 'center'; x.fillText('FEISAR · E-UNITY', 0, 12); x.restore();
  const roadTex = new THREE.CanvasTexture(tc); roadTex.colorSpace = THREE.SRGBColorSpace; roadTex.wrapT = THREE.RepeatWrapping; roadTex.anisotropy = 8;
  const road = new THREE.Mesh(ribbon(i => [P[i].clone().addScaledVector(R[i], -W), P[i].clone().addScaledVector(R[i], W)], [1, 0]),       // R points to the left of the flight: u runs the other way, so the lettering is not mirrored
    new THREE.MeshPhysicalMaterial({ map: roadTex, roughness: .35, clearcoat: .6, side: THREE.DoubleSide }));
  road.receiveShadow = true;
  const under = new THREE.Mesh(ribbon(i => [P[i].clone().addScaledVector(R[i], -W * .8).addScaledVector(U[i], -.6), P[i].clone().addScaledVector(R[i], W * .8).addScaledVector(U[i], -.6)], [0, 1]),
    new THREE.MeshStandardMaterial({ color: 0xc7d3e4, roughness: .6, side: THREE.DoubleSide }));
  const wallMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: .35, roughness: .05, transmission: 0, side: THREE.DoubleSide, depthWrite: false });
  const lightMat = new THREE.MeshBasicMaterial({ color: glowColor(.2, .9, 2.2), side: THREE.DoubleSide, toneMapped: false });
  const lightMat2 = new THREE.MeshBasicMaterial({ color: glowColor(2, 1.5, .2), side: THREE.DoubleSide, toneMapped: false });
  for (const s of [-1, 1]) {
    g.add(new THREE.Mesh(ribbon(i => [P[i].clone().addScaledVector(R[i], s * W), P[i].clone().addScaledVector(R[i], s * W).addScaledVector(U[i], .9)], [0, 1]), wallMat));
    g.add(new THREE.Mesh(ribbon(i => [P[i].clone().addScaledVector(R[i], s * W).addScaledVector(U[i], .86), P[i].clone().addScaledVector(R[i], s * W).addScaledVector(U[i], .96)], [0, 1]), s < 0 ? lightMat : lightMat2));
  }
  g.add(road, under);

  // speed pads
  const pc = document.createElement('canvas'); pc.width = 256; pc.height = 512;
  const px = pc.getContext('2d');
  px.fillStyle = '#ffcc00';
  for (let k = 0; k < 3; k++) { const y = 60 + k * 150; px.beginPath(); px.moveTo(28, y + 110); px.lineTo(128, y); px.lineTo(228, y + 110); px.lineTo(190, y + 110); px.lineTo(128, y + 52); px.lineTo(66, y + 110); px.fill(); }
  const padTex = new THREE.CanvasTexture(pc);
  const padMat = new THREE.MeshBasicMaterial({ map: padTex, color: glowColor(2.2, 1.7, .5), transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const padGeo = new THREE.PlaneGeometry(2.2, 3.6);
  const m4 = new THREE.Matrix4();
  for (let i = 40; i < N; i += 110) {
    const pad = new THREE.Mesh(padGeo, padMat);
    m4.makeBasis(R[i], T[i], U[i]); pad.quaternion.setFromRotationMatrix(m4);
    pad.position.copy(P[i]).addScaledVector(U[i], .02);
    g.add(pad);
  }
  // arches with banners
  const bc = document.createElement('canvas'); bc.width = 1024; bc.height = 128;
  const bx = bc.getContext('2d'); bx.fillStyle = '#0047bb'; bx.fillRect(0, 0, 1024, 128);
  bx.fillStyle = '#ffcc00'; bx.fillRect(0, 0, 1024, 8); bx.fillRect(0, 120, 1024, 8);
  bx.fillStyle = '#ffffff'; bx.font = '64px Michroma, sans-serif'; bx.textAlign = 'center'; bx.textBaseline = 'middle'; bx.fillText('FEISAR · STRENGTH IN UNITY', 512, 68, 860);
  const bannerTex = new THREE.CanvasTexture(bc); bannerTex.colorSpace = THREE.SRGBColorSpace;
  const archMat = new THREE.MeshPhysicalMaterial({ color: 0xf2f5fa, roughness: .25, clearcoat: 1 });
  for (let i = 150; i < N; i += 260) {
    const a = new THREE.Group();
    m4.makeBasis(R[i], U[i], T[i]); a.quaternion.setFromRotationMatrix(m4); a.position.copy(P[i]);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.35, 4.6, .35), archMat); p.position.set(s * (W + .5), 2.3, 0); a.add(p); }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2 * W + 1.4, .9, .3), [archMat, archMat, archMat, archMat, new THREE.MeshBasicMaterial({ map: bannerTex }), new THREE.MeshBasicMaterial({ map: bannerTex })]);
    beam.position.y = 4.4; a.add(beam);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(2 * W + 1.4, .05, .32), lightMat); strip.position.y = 3.92; a.add(strip);
    g.add(a);
  }
  // star gates
  for (const i of [520, 1100, 1560]) {
    const sg = makeGate(5.6);
    m4.makeBasis(R[i], U[i], T[i]); sg.quaternion.setFromRotationMatrix(m4); sg.position.copy(P[i]).addScaledVector(U[i], 1.8);
    g.add(sg);
  }
  // distant towers
  const TW = 160, tg = new THREE.BoxGeometry(1, 1, 1);
  const towers = new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: .4, metalness: .1 }), TW);
  for (let k = 0; k < TW; k++) {
    const a = Math.random() * Math.PI * 2, r = Math.random() < .4 ? 15 + Math.random() * 40 : 215 + Math.random() * 140;
    const h = 30 + Math.random() * 110, w = 4 + Math.random() * 10;
    dummy.position.set(Math.cos(a) * r, h / 2 - 60, Math.sin(a) * r); dummy.scale.set(w, h, w); dummy.rotation.y = Math.random(); dummy.updateMatrix();
    towers.setMatrixAt(k, dummy.matrix);
  }
  g.add(towers);
  // tower beacons
  const beacons = new THREE.InstancedMesh(new THREE.SphereGeometry(.6, 8, 6), new THREE.MeshBasicMaterial({ color: glowColor(2, .3, .3), toneMapped: false }), TW);
  const tmpM = new THREE.Matrix4(), tmpP = new THREE.Vector3(), tmpS = new THREE.Vector3(), tmpQ = new THREE.Quaternion();
  for (let k = 0; k < TW; k++) { towers.getMatrixAt(k, tmpM); tmpM.decompose(tmpP, tmpQ, tmpS); dummy.position.set(tmpP.x, tmpP.y + tmpS.y / 2 + .6, tmpP.z); dummy.scale.setScalar(1); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); beacons.setMatrixAt(k, dummy.matrix); }
  g.add(beacons);

  g.visible = false;
  scene.add(g);
  return { g, P, T, R, U, N, L };
}

/* ---------------- DOM hooks ---------------- */
const callouts = [...document.querySelectorAll('.callout')];
const calloutAnch = [new THREE.Vector3(0, 1.15, .6), new THREE.Vector3(0, .43, -2.8), new THREE.Vector3(1.6, -.1, -2.4), new THREE.Vector3(0, -.42, 1.8)];
const calloutWin = [[.2, .4], [.25, .42], [.46, .56], [.56, .66]];
const stories = [...document.querySelectorAll('.story')];
const storyWin = [[.2, .42], [.46, .66], [.72, .94]];
const heroContent = document.getElementById('heroContent');
const bgType = document.querySelector('.hero__bgtype');
const scrollHint = document.querySelector('.hero__scroll');
const roVel = document.getElementById('roVel'), roFld = document.getElementById('roFld'), roCam = document.getElementById('roCam');
const tWords = [...document.querySelectorAll('.tword')];
const tkTime = document.getElementById('tkTime'), tkSpeed = document.getElementById('tkSpeed'), tkBar = document.getElementById('tkBar');
const tkLap = document.getElementById('tkLap');
const engScene = document.getElementById('engineering'), engLines = document.querySelector('.eng-lines'), engIntro = document.querySelector('.eng__intro');
const engItems = [];                                          // one per label, in the order of FEISAR.BODY; filled once the craft is loaded
const thousands = n => String(n).replace(/\B(?=(\d{3})+$)/g, ',');

/* ---------------- sizing ---------------- */
let W = 0, H = 0, sized = false;
const resize = () => {
  const q = STEPS[level], px = Math.min(devicePixelRatio || 1, q.px);
  W = innerWidth; H = innerHeight; sized = true;
  renderer.setPixelRatio(px); renderer.setSize(W, H, false);
  composer.setSize(W * px, H * px);
  if (q.bloom < 1) bloom.setSize(W * px * q.bloom, H * px * q.bloom);
  camera.aspect = W / H; camera.updateProjectionMatrix();
  engFit = heroBand = null;
};
addEventListener('resize', () => { sized = false; });          // applied by the next frame that draws

/* ---------------- quality ----------------
   Five steps, each cheaper than the one before. The first choice is made behind the boot screen with timed frames;
   after that every 3D scene is watched once, for its first second or two. It only ever goes down, so it never flickers. */
const STEPS = [
  { px: 1.5, ao: true, bloom: 1, shadow: 2048, msaa: 4 },
  { px: 1, ao: true, bloom: 1, shadow: 2048, msaa: 4 },
  { px: 1, ao: false, bloom: .5, shadow: 2048, msaa: 4 },
  { px: 1, ao: false, bloom: .5, shadow: 1024, msaa: 2 },
  { px: .7, ao: false, bloom: .35, shadow: 1024, msaa: 0 },
];
let level = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 800 ? 2 : 0;       // phones start in the middle
const setLevel = n => {
  level = clamp(n, level, STEPS.length - 1);
  const q = STEPS[level];
  gtao.enabled = q.ao;
  composer.renderTarget2.samples = q.msaa; composer.renderTarget2.dispose();
  if (key.shadow.mapSize.x !== q.shadow) { key.shadow.mapSize.set(q.shadow, q.shadow); key.shadow.map?.dispose(); key.shadow.map = null; }
  sized = false;
};
const draw = () => { composer.readBuffer = composer.renderTarget2; composer.writeBuffer = composer.renderTarget1; composer.render(); };
// programs are compiled for the target the composer draws into (compiled for the screen they would not be reused)
const compile = async () => {
  const was = renderer.getRenderTarget();
  renderer.setRenderTarget(composer.renderTarget2);
  let left = []; try { left = [...renderer.compile(scene, camera)]; } catch { /* compiled on first use instead */ }
  renderer.setRenderTarget(was);
  // three's own compileAsync asks the same in a timer of its own, where a material that has just changed throws an error nobody can catch
  for (const end = performance.now() + 4000; performance.now() < end; await wait(10)) {
    left = left.filter(m => renderer.properties.get(m).currentProgram?.isReady() === false);
    if (!left.length) return;
  }
};
let cost = 1e9;                                                // GPU time of one frame, measured behind the boot screen
async function warmUp() {
  setLevel(level); resize();
  camera.position.set(9, 3, 11); camera.lookAt(0, .3, 0);
  await compile();
  const gl = renderer.getContext(), px = new Uint8Array(4);
  // reading one pixel back waits for the GPU, so this is the true cost of a frame
  const frameCost = () => { const t0 = performance.now(); draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t0; };
  frameCost();                                                 // uploads the textures: not counted
  for (;;) {
    let best = 1e9;
    for (let i = 0; i < 3 && best > 12; i++) { await new Promise(r => { requestAnimationFrame(r); setTimeout(r, 120); }); best = Math.min(best, frameCost()); }
    cost = best;
    if (best < 12 || level === STEPS.length - 1) break;
    setLevel(best > 60 ? STEPS.length - 1 : level + 1); resize(); frameCost();
  }
}
// the running watch: one verdict per 3D scene, from the median of its real frame times
const watch = { zone: null, skip: 0, times: [], done: {} };
function judge(zone, ms) {
  if (watch.zone !== zone) Object.assign(watch, { zone, skip: 20, times: [] });
  if (watch.done[zone] || document.hidden || ms > 1500 || watch.skip-- > 0) return;
  watch.times.push(ms);
  if (watch.times.length < 40 && (watch.times.length < 6 || watch.times.reduce((a, b) => a + b, 0) < 1600)) return;
  const n = watch.times.sort((a, b) => a - b).length, mid = watch.times[n >> 1];
  const capped = Math.abs(mid - 33.3) < 1.5 && watch.times[n * .8 | 0] - watch.times[n * .2 | 0] < 2 && cost < 12;     // a steady 30 fps from the system (battery saver), not a slow GPU
  watch.times = []; watch.skip = 8;
  if (mid < 24 || capped || level === STEPS.length - 1) { watch.done[zone] = true; return; }
  setLevel(mid > 70 ? STEPS.length - 1 : level + 1);
}

/* ---------------- lost context ----------------
   The driver can take the context away (sleep, a driver reset, too many tabs): still pictures until it comes back. */
let lost = false;
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; document.body.classList.add('still'); });
canvas.addEventListener('webglcontextrestored', () => {
  lost = false; sized = false;
  scene.environment = studioEnv();                              // it was drawn on the GPU, so it has to be drawn again
  if (shipReady) document.body.classList.remove('still');
  dispatchEvent(new Event('feisar:context-restored'));
});

const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth - .5; mouse.y = e.clientY / innerHeight - .5; });

/* ---------------- ignition ---------------- */
let igniteAt = 0, revealDone = false;
// the reveal plays once both the interface has opened and the craft is loaded, whichever comes last
const ignite = now => { igniteAt = now; if (REDUCED) { REVEAL.value = -1e3; revealDone = true; } };

/* ---------------- hero camera keys ---------------- */
const KEYS = [
  [0.00, .72, .2, 15, .3, -.2], [0.12, .9, .24, 14, .3, -.17], [0.22, 1.57, .06, 10.5, .35, -.02], [0.40, 1.75, .12, 10, .35, 0],
  [0.48, 2.45, .62, 13.5, .2, 0], [0.64, 2.75, .55, 13, .2, 0], [0.72, 3.14, .2, 14, -.2, 0], [1.00, 3.14, .16, 15, -.4, 0],
];
const sampleKeys = p => {
  let i = 0; while (i < KEYS.length - 2 && p > KEYS[i + 1][0]) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = smooth(a[0], b[0], p);
  return a.slice(1).map((v, k) => lerp(v, b[k + 1], t));
};
const camNames = ['A-01', 'B-02', 'C-03', 'D-04'];

/* ---------------- frame ---------------- */
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), camTarget = new THREE.Vector3(), camPos = new THREE.Vector3(), camUp = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4();
let last = performance.now(), t = 0, vel = 0, prevZone = null, frameMs = 16, idleT = 0, idleMix = 0;
let trackS = 0, trackSpeed = 0, lap = 1, lapT = 0, arriveT = 0, floorZ = 0, dustZ = 0, lastKick = 0, kickAt = -1e9;
const ST = window.FEISAR_STAGE || (window.FEISAR_STAGE = { zone: null, p: 0, boost: 0, drag: 0, kick: 0 });
const TOP_SPEED = 1632;                                        // km/h, from the engineering model (js/anatomy/model.js)
const pSm = {};


// the fog begins behind the craft, however far the camera has to stand on a narrow screen
const haze = (near, far) => { scene.fog.near = near; scene.fog.far = far; };

function explode(e) {
  for (const pt of parts) pt.node.position.copy(pt.base).addScaledVector(pt.off, e);
  emitters.visible = e > .02; emitters.position.copy(emitterOff).multiplyScalar(e);
  OPEN.value = e;
}

function project(v) {
  tmp.copy(v).project(camera);
  return [(tmp.x * .5 + .5) * W, (-tmp.y * .5 + .5) * H];
}

function frame(now) {
  requestAnimationFrame(frame);
  const ms = now - last; last = now;
  const name = ST.zone;
  if (canvas._on !== !!name) { canvas._on = !!name; canvas.style.opacity = name ? 1 : 0; }
  if (!name || !shipReady || lost) return;                     // nothing of this is on screen: no work
  if (name === 'anatomy') { prevZone = name; window.FEISAR_ANATOMY?.frame(now); return; }   // js/anatomy draws this one
  if (prevZone === 'anatomy' || !sized) resize();                                            // and may have used another canvas size
  judge(name, ms);

  const dt = clamp(ms / 1000, 0, .5);                          // real time; only a tab that comes back from the background is capped
  frameMs = lerp(frameMs, Math.min(ms, 1000), .2);
  const calm = clamp((90 - frameMs) / 50, 0, 1);               // full-screen flashes and blurs need frames: below ~11 fps there are none
  const life = REDUCED ? 0 : 1;                                // reduced motion: only what the visitor moves is moving
  t += dt * life; TIME.value = t;                              // every bob, turn and flicker below follows this clock
  vel = lerp(vel, ST.boost, ease(5, dt));
  mouse.sx = lerp(mouse.sx, mouse.x, ease(3.7, dt)); mouse.sy = lerp(mouse.sy, mouse.y, ease(3.7, dt));
  if (ST.kick !== lastKick) { lastKick = ST.kick; kickAt = now; }                            // scene jump
  let flash = .5 * clamp(1 - (now - kickAt) / 230, 0, 1);
  const warp = calm * clamp(1 - (now - kickAt) / 620, 0, 1);

  // ignition reveal, once: the scan plane sweeps the hologram into the solid craft
  if (!revealDone) {
    if (!igniteAt && (window.FEISAR_IGNITED || now > 12000)) ignite(now);
    const T = igniteAt ? (now - igniteAt) / 1000 : 0, k = calm < .2 && T > .3 ? 1 : smooth(.15, 2.9, T);
    if (igniteAt) flash = Math.max(flash, clamp(1 - T / .6, 0, 1) ** 2);
    REVEAL.value = lerp(5.6, -3.9, k);
    scanGroup.visible = k > 0 && k < 1; scanGroup.position.z = REVEAL.value;
    if (k >= 1 || REDUCED) { REVEAL.value = -1e3; scanGroup.visible = false; revealDone = true; }
  } else {
    // launch scene at rest: now and then the scan shows the craft as a hologram for a moment;
    // as soon as the cinematic starts (scroll / hold) it returns to solid and stays solid
    const idle = name === 'hero' && ST.idle && !REDUCED && calm > .5;
    idleT = idle ? idleT + dt : 0;
    const c = idleT % 11.4, target = idle && c > 7 && c < 9.7 ? 1 : 0;                       // 7 s solid, .9 s sweep, 1.8 s hologram, .9 s back
    idleMix = clamp(idleMix + clamp(target - idleMix, -dt / (idle ? .9 : .3), dt / .9), 0, 1);
    scanGroup.visible = idleMix > .001 && idleMix < .999;
    REVEAL.value = idleMix > .001 ? lerp(-3.9, 5.6, idleMix) : -1e3;
    scanGroup.position.z = REVEAL.value;
  }

  if (name !== prevZone) {
    pSm[name] = ST.p;
    studio.visible = name !== 'track';
    if (name === 'track' && !track) track = buildTrack();
    if (track) track.g.visible = name === 'track';
    gate.visible = name === 'hero';
    camera.up.set(0, 1, 0);
    shipRoot.position.set(0, 0, 0); shipRoot.quaternion.identity();
    if (name !== 'eng') { explode(0); WIRE_ALL.value = 0; }
    if (name === 'track') { trackS = 0; trackSpeed = .25; lap = 1; lapT = arriveT = 0; }              // every visit starts on the line
    const far = name === 'track';
    scene.fog.color.set(far ? 0xe9eff7 : 0xeef2f8);
    skyU.top.value.set(far ? 0xcfe0f4 : 0xf7f9fc); skyU.bottom.value.set(far ? 0xb4c8e2 : 0xd9e3f0);
    key.intensity = far ? 1.7 : 2.1; scene.environmentIntensity = far ? .55 : .8; bloom.strength = far ? .24 : .38;    // daylight, so the road keeps its colour
    engFit = null;
    prevZone = name;
  }
  const P = pSm[name] = lerp(pSm[name], ST.p, ease(5.5, dt));
  const wide = W > 900, side = wide || W > H * 1.2;            // side: text on the left, craft on the right (desktop and phones held sideways)
  let blur = 0, aberr = .0015;

  if (name === 'hero') {
    const [az0, el, d0, lookY, off] = sampleKeys(P);
    // on narrow windows the text takes half the width: the craft stands further away and further to the right
    const narrow = side ? clamp((wide ? Math.max(1.69 * H, 1450) : 2.46 * H) / W, 1, 1.45) : 1, dist = d0 * (side ? narrow : 1.45);
    const launch = REDUCED ? 0 : smooth(.84, 1, P);
    const az = az0 + mouse.sx * .25 * (1 - smooth(.7, .8, P));
    const elv = el + mouse.sy * .08;
    camera.fov = side ? 32 : 44;
    haze(dist + 4, dist + 56);
    camera.position.set(Math.sin(az) * Math.cos(elv) * dist, Math.sin(elv) * dist + lookY, Math.cos(az) * Math.cos(elv) * dist);
    camera.lookAt(0, lookY, 0);
    // upright phones: the craft stands in the free band between the buttons and the bottom of the screen
    if (!side && !heroBand) {
      const pad = document.getElementById('launchpad'), top = heroContent.offsetTop + heroContent.offsetHeight, beside = pad.offsetLeft > W * .6, end = beside ? H - document.getElementById('dock').offsetHeight : pad.offsetTop;
      heroBand = { x: beside ? .06 * W : 0, y: H / 2 - (top + end) / 2 };
    }
    const text = 1 - smooth(.1, .2, P);
    camera.setViewOffset(W, H, side ? off * (1 + (narrow - 1) * .7) * W : heroBand.x * text, side ? 0 : heroBand.y * text, W, H);
    camera.updateProjectionMatrix();
    shipRoot.position.set(0, Math.sin(t * 1.7) * .09, launch * launch * 70);
    shipRoot.rotation.set(Math.sin(t * 1.3) * .015 - launch * .04, mouse.sx * .1 * (1 - smooth(.15, .25, P)), Math.sin(t * .9) * .03 - mouse.sx * .14 * (1 - launch));
    const run = smooth(.5, .97, P), thrust = .45 + smooth(.66, .86, P) * .8 + vel * .45;     // run: 0 on the stand, 1 at top speed
    plumes.forEach(pl => { pl.material.opacity = (.16 + thrust * .18) * (.85 + Math.random() * .15 * life); pl.scale.set(1, .5 + thrust * .9, 1); });
    const speedAmt = REDUCED ? 0 : run;
    blur = launch * .04; aberr = .0005 + speedAmt * .0012;
    field.scale.setScalar(1 + Math.sin(t * 2) * .03); field2.rotation.z = t * .4;
    gate.rotation.z = t * .1;
    gate.children.forEach((s, i) => { if (s.geometry === starGeo) s.rotation.y = t * 1.2 + i; });
    floorZ = (floorZ + dt * speedAmt * 34) % 2; grid.position.z = -floorZ;                   // the floor stands still while the craft does
    dustZ = (dustZ + dt * life * (.6 + speedAmt * 20)) % 35; dust.position.z = -dustZ;
    updateLines(speedAmt, dt, false);

    heroContent.style.opacity = 1 - smooth(.04, .13, P);
    heroContent.style.transform = `translateY(${wide ? -46 : 0}%) translateX(${-smooth(.04, .14, P) * 80}px)`;
    if (scrollHint) scrollHint.style.opacity = 1 - smooth(.01, .05, P);
    if (bgType) bgType.style.transform = `translateY(-50%) translateX(${-P * 30}vw)`;
    callouts.forEach((el, i) => {
      const o = win(P, calloutWin[i][0], calloutWin[i][1], .03);
      if (o < .01 && !el._on) return;
      el._on = o >= .01; el.style.opacity = o;
      tmp2.copy(calloutAnch[i]).applyMatrix4(ship.matrixWorld);
      const [x, y] = project(tmp2);
      const flip = x > W * .55;
      el.classList.toggle('flip', flip);
      el.style.transform = `translate(${x}px, ${y}px)${flip ? ' translateX(-100%)' : ''}`;
    });
    stories.forEach((el, i) => { const o = win(P, storyWin[i][0], storyWin[i][1], .035); if (o < .01 && !el._on) return; el._on = o >= .01; el.style.opacity = o; el.style.transform = `translateY(${(1 - o) * 30}px)`; });
    put(roVel, thousands(Math.round(TOP_SPEED * run)));
    put(roFld, (99.95 + .04 * Math.sin(Math.floor(t * 2) * 1.7)).toFixed(2));
    put(roCam, camNames[P < .18 ? 0 : P < .45 ? 1 : P < .7 ? 2 : 3]);
  }

  if (name === 'track' && track) {
    const { P: TP, T: TT, R: TR, U: TU, N } = track;
    haze(40, 340);
    // the craft laps the circuit on its own; holding the pointer / space boosts it
    trackSpeed = lerp(trackSpeed, REDUCED ? 0 : .55 + ST.boost * .9, ease(1.9, dt));
    if (REDUCED) { trackS = .42; trackSpeed = 0; lapT = 0; } else { trackS += dt * trackSpeed * .028; lapT += dt; }      // reduced motion: parked on a good stretch, clock at zero
    if (trackS >= 1) { trackS -= 1; lap++; lapT = trackS / (trackSpeed * .028); }            // over the line: a new lap, a new clock
    const fi = trackS * N, i0 = Math.floor(fi) % N, i1 = (i0 + 1) % N, f = fi % 1;
    const pos = camPos.copy(TP[i0]).lerp(TP[i1], f).clone(), tan = TT[i0].clone().lerp(TT[i1], f).normalize();
    const right = TR[i0].clone().lerp(TR[i1], f).normalize(), up = TU[i0].clone().lerp(TU[i1], f).normalize();
    const sway = REDUCED ? 0 : Math.sin(t * .8) * 1.1;
    pos.addScaledVector(up, .8 + Math.sin(t * 2.3) * .05).addScaledVector(right, sway);
    shipRoot.position.copy(pos);
    shipRoot.quaternion.setFromRotationMatrix(m4.makeBasis(right, up, tan));
    shipRoot.rotateZ(REDUCED ? 0 : -Math.cos(t * .8) * .18);
    // the camera follows a point behind the craft, between two samples as well (whole samples would judder at speed)
    const b0 = (i0 - 21 + N) % N, b1 = (b0 + 1) % N;
    camera.position.copy(TP[b0]).lerp(TP[b1], f).addScaledVector(TU[b0], 2.9 * (1 - f)).addScaledVector(TU[b1], 2.9 * f).addScaledVector(TR[b0], sway * .6);
    camTarget.copy(pos).addScaledVector(tan, 6).addScaledVector(up, .2);
    camera.up.copy(camUp.copy(up).lerp(tmp.set(0, 1, 0), .4).normalize());
    camera.lookAt(camTarget);
    const push = smooth(.55, 1.45, trackSpeed);
    camera.fov = (side ? 48 : 64) + push * 14;
    camera.clearViewOffset(); camera.updateProjectionMatrix();
    plumes.forEach(pl => { pl.material.opacity = (.34 + push * .3) * (.85 + Math.random() * .15 * life); pl.scale.set(1, 1.2 + push * .9 + Math.random() * .2 * life, 1); });
    blur = .006 + push * .03; aberr = .0003 + push * .0006;
    updateLines(REDUCED ? 0 : .35 + push * .65, dt, true);
    // on arrival the three words pass above the horizon, one after the other; then the view belongs to the craft
    arriveT += dt;
    tWords.forEach((el, i) => {
      const k = clamp((arriveT - .7 - i * 1.5) / 1.4, 0, 1), o = REDUCED ? 0 : smooth(0, .22, k) * (1 - smooth(.72, 1, k)) * .75;
      if (!o && !el._on) return;
      el._on = o > 0; el.style.opacity = o;
      el.style.transform = `translate(-50%, -50%) scale(${.96 + k * .2})`;
    });
    const kmh = Math.min(TOP_SPEED, TOP_SPEED * (trackSpeed / 1.45) ** .4);
    put(tkTime, `${String(Math.floor(lapT / 60)).padStart(2, '0')}:${(lapT % 60).toFixed(2).padStart(5, '0')}`);
    put(tkSpeed, thousands(Math.round(kmh)));
    put(tkLap, String(lap));
    tkBar.style.transform = `scaleX(${(kmh / TOP_SPEED).toFixed(3)})`;
  }

  if (name === 'eng') drawEngineering(P, dt);

  // post fx
  fx.uniforms.uTime.value = t;
  fx.uniforms.uBlur.value = REDUCED ? 0 : blur * calm + warp * warp * .09;
  fx.uniforms.uAberr.value = REDUCED ? 0 : aberr + warp * .006;
  fx.uniforms.uFlash.value = REDUCED ? 0 : flash * calm;

  key.position.copy(shipRoot.position).add(tmp.set(6, 12, 8));
  key.target.position.copy(shipRoot.position);
  for (const pl of plumes) for (const [m, k] of pl.userData.layers) m.material.uniforms.uPower.value = pl.material.opacity * k;
  draw();
}

/* ---------------- engineering ----------------
   The craft, taken apart, is fitted into the space that the text and the two columns of labels leave free.
   Every part has a fixed side and a fixed place in its column (FEISAR.BODY, js/data.js), so nothing swaps while it turns. */
const ENG = { az: -.66, el: .5, target: new THREE.Vector3(0, .5, -.4) };
let engFit = null, heroBand = null;
function fitEngineering() {
  const phone = W < 1280 || H < 560;                          // no room for columns: one card (main.js) and numbered marks on the parts
  engScene.classList.toggle('is-compact', phone);
  const left = engIntro.offsetLeft, textEnd = engIntro.offsetTop + engIntro.offsetHeight;
  const width = s => Math.max(0, ...engItems.filter(it => it.side === s).map(it => it.lab.firstElementChild.nextElementSibling?.offsetWidth || it.lab.offsetWidth));
  const colL = phone ? 0 : width('l'), colR = phone ? 0 : width('r'), card = document.querySelector('.eng-card');
  const foot = phone && card ? H - card.offsetTop + 14 : 104;
  const region = !phone ? { x: left + colL + 34, y: textEnd - 50, w: W - 2 * left - colL - colR - 68, h: H - textEnd + 50 - foot - 20 }
    : W > H ? { x: W * .46, y: 64, w: W * .54 - 16, h: H - 128 } : { x: 14, y: textEnd + 14, w: W - 28, h: Math.max(180, H - textEnd - 14 - foot) };
  const tall = phone && W < H, az = tall ? -.58 : ENG.az, el = tall ? .66 : ENG.el, fov = 32;      // upright phones: nose towards you, so the craft is as tall as it is wide
  const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  const rx = new THREE.Vector3(Math.cos(az), 0, -Math.sin(az)), ry = new THREE.Vector3().crossVectors(dir, rx);
  const f = H / 2 / Math.tan(fov * Math.PI / 360);
  let dist = 27, a, b;
  for (let n = 0; n < 7; n++) {                                // perspective: a few rounds settle it
    a = [1e9, 1e9]; b = [-1e9, -1e9];
    for (const pt of parts) for (let c = 0; c < 8; c++) {
      tmp.set(c & 1 ? pt.box.max.x : pt.box.min.x, c & 2 ? pt.box.max.y : pt.box.min.y, c & 4 ? pt.box.max.z : pt.box.min.z).add(pt.off).sub(ENG.target); tmp.y += .3;
      const k = f / (dist - tmp.dot(dir)), q = [tmp.dot(rx) * k, -tmp.dot(ry) * k];
      for (const i of [0, 1]) { a[i] = Math.min(a[i], q[i]); b[i] = Math.max(b[i], q[i]); }
    }
    dist = clamp(dist * Math.max((b[0] - a[0]) / region.w, (b[1] - a[1]) / region.h), 18, 90);
  }
  engFit = { phone, az, el, fov, dist, left, region, ox: W / 2 + (a[0] + b[0]) / 2 - region.x - region.w / 2, oy: H / 2 + (a[1] + b[1]) / 2 - region.y - region.h / 2,
    x: { l: left + colL, r: W - left - colR }, top: { l: textEnd + 40, r: 120 }, bottom: H - 128 };
}
function drawEngineering(P, dt) {
  if (!engFit) fitEngineering();
  const F = engFit, e = smooth(.1, .38, P);
  haze(F.dist + 8, F.dist + 60);
  explode(e);
  WIRE_ALL.value = e * .28;
  const az = F.az + (.6 - P) * 1.1 + mouse.sx * .3 + ST.drag, el = F.el + mouse.sy * .1;
  camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(F.dist).add(ENG.target);
  camera.lookAt(ENG.target);
  camera.fov = F.fov;
  camera.setViewOffset(W, H, F.ox, F.oy, W, H);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  shipRoot.position.set(0, .3 * e + Math.sin(t * 1.5) * .06, 0);
  shipRoot.rotation.set(0, 0, 0);
  plumes.forEach(pl => { pl.material.opacity = .12 * (1 - e); });
  field2.rotation.z = t * .3;
  updateLines(0, dt, false);
  shipRoot.updateMatrixWorld(true);

  const show = smooth(.3, .42, P), turned = 1 - smooth(.7, 1.15, Math.abs(ST.drag));       // seen from behind, the lines would cross the craft
  for (const it of engItems) {
    tmp2.copy(it.at).addScaledVector(it.part.off, e).applyMatrix4(ship.matrixWorld);
    [it.x, it.y] = project(tmp2);
  }
  if (F.phone) { drawMarks(show); return; }
  for (const s of ['l', 'r']) {
    const col = engItems.filter(it => it.side === s), gap = Math.min(64, (F.bottom - F.top[s]) / Math.max(1, col.length - 1));
    col.forEach((it, k) => { it.ly = Math.max(it.y, k ? col[k - 1].ly + gap : F.top[s]); });
    for (let k = col.length - 1, y = F.bottom; k >= 0; k--) { col[k].ly = Math.min(col[k].ly, y); y = col[k].ly - gap; }
    const lx = F.x[s], ex = lx + (s === 'l' ? 34 : -34), o = show * turned;
    for (const it of col) {
      it.lab.style.opacity = smooth(.55, 1, o);
      it.lab.style.transform = `translate(${lx}px, ${it.ly.toFixed(1)}px)`;
      const bx = ex, len = Math.hypot(bx - it.x, it.ly - it.y) + Math.abs(lx - bx);
      it.g.setAttribute('opacity', Math.min(1, show * 1.4).toFixed(3));
      it.path.setAttribute('d', `M${it.x.toFixed(1)},${it.y.toFixed(1)} L${bx.toFixed(1)},${it.ly.toFixed(1)} L${lx},${it.ly.toFixed(1)}`);
      it.path.setAttribute('stroke-dasharray', len.toFixed(0)); it.path.setAttribute('stroke-dashoffset', ((1 - o) * len).toFixed(0));
      for (const c of [it.halo, it.dot]) { c.setAttribute('cx', it.x.toFixed(1)); c.setAttribute('cy', it.y.toFixed(1)); }
      it.halo.setAttribute('r', ((9 + Math.sin(t * 3 + it.n) * 2) * show).toFixed(1)); it.dot.setAttribute('r', (3.5 * show).toFixed(2));
    }
  }
}
// phones: a number on each part; numbers that would touch are pushed apart and keep a thin line to their part
function drawMarks(show) {
  const gap = 31, R = engFit.region, pos = engItems.map(it => [it.x, it.y]);
  for (let n = 0; n < 10; n++) {
    for (let i = 0; i < pos.length; i++) for (let j = i + 1; j < pos.length; j++) {
      let dx = pos[j][0] - pos[i][0], dy = pos[j][1] - pos[i][1]; const d = Math.hypot(dx, dy) || .01;
      if (d >= gap) continue;
      const k = (gap - d) / d / 2; dx *= k; dy *= k;
      pos[i][0] -= dx; pos[i][1] -= dy; pos[j][0] += dx; pos[j][1] += dy;
    }
    for (const q of pos) { q[0] = clamp(q[0], 18, W - 18); q[1] = clamp(q[1], R.y - 4, R.y + R.h + 4); }
  }
  engItems.forEach((it, i) => {
    const [x, y] = pos[i], away = Math.hypot(x - it.x, y - it.y) > 9;
    it.lab.style.opacity = show;
    it.lab.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    it.g.setAttribute('opacity', away ? show.toFixed(3) : 0);
    it.path.setAttribute('d', `M${it.x.toFixed(1)},${it.y.toFixed(1)} L${x.toFixed(1)},${y.toFixed(1)}`); it.path.setAttribute('stroke-dasharray', 'none');
    it.halo.setAttribute('r', 0); it.dot.setAttribute('r', 2.5); it.dot.setAttribute('cx', it.x.toFixed(1)); it.dot.setAttribute('cy', it.y.toFixed(1));
  });
}

function updateLines(amt, dt, camSpace) {
  lines.visible = amt > .01;
  if (!lines.visible) return;
  lineMat.opacity = Math.min(1, amt) * .8;
  const sp = 12 + amt * 110;
  if (camSpace) {
    lines.position.copy(camera.position); lines.quaternion.copy(camera.quaternion);
  } else { lines.position.set(0, 0, 0); lines.quaternion.identity(); }
  for (let i = 0; i < LINES; i++) {
    const d = lineData[i];
    d.z += (camSpace ? 1 : -1) * (sp * d.sp * dt % 90);
    if (camSpace) { if (d.z > 2) d.z -= 90; } else if (d.z < -45) d.z += 90;
    dummy.position.set(d.x, d.y - (camSpace ? 1 : 0), d.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, d.len * (1 + amt * 4));
    dummy.updateMatrix(); lines.setMatrixAt(i, dummy.matrix);
  }
  lines.instanceMatrix.needsUpdate = true;
}

window.FEISAR_DEBUG = () => ({ reveal: REVEAL.value, revealDone, idleMix, shipReady, lost, zone: ST.zone, idle: ST.idle, level, frameMs, flash: fx.uniforms.uFlash.value, fit: engFit, watch });
requestAnimationFrame(frame);
