/* ==========================================================
   FEISAR — WebGL world
   One fixed canvas behind the interface. The scene controller in main.js publishes
   window.FEISAR_STAGE = { zone, p, boost, idle, kick }. This file draws the launch scene (zone "hero": the studio and
   its scroll story); zone "anatomy" is drawn by js/anatomy with the same renderer.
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

// the same question as the two preloads in index.html, so only one of the models is downloaded
const PHONE = matchMedia('(pointer: coarse) and (max-width: 900px)').matches;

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

/* ---------------- studio set ---------------- */
const studio = new THREE.Group();
scene.add(studio);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.ShadowMaterial({ color: 0x0a2a6a, opacity: .18 }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -1.3; ground.receiveShadow = true;
const grid = new THREE.GridHelper(200, 100, 0x7aa0e0, 0xbccde8);
grid.position.y = -1.305; grid.material.transparent = true; grid.material.opacity = .45;
// the launch deck: the name of the agency painted along a blue strip, which runs away under the craft
const DECK_W = 6.6, DECK_L = 26.4, DECKS = 5;
const deckArt = document.createElement('canvas'); deckArt.width = 1024; deckArt.height = 4096;
const deckMap = new THREE.CanvasTexture(deckArt);
deckMap.colorSpace = THREE.SRGBColorSpace; deckMap.wrapT = THREE.RepeatWrapping; deckMap.repeat.set(1, DECKS); deckMap.anisotropy = 8;
const paintDeck = () => {
  const c = deckArt.getContext('2d', { willReadFrequently: true }), w = 1024, h = 4096;
  c.fillStyle = '#0047bb'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, 26, h); c.fillRect(w - 26, 0, 26, h);
  c.fillStyle = '#ffcc00'; for (let y = 0; y < h; y += 256) { c.fillRect(56, y, 14, 150); c.fillRect(w - 70, y, 14, 150); }
  c.save(); c.translate(w / 2, h * .46); c.rotate(-Math.PI / 2); c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = '760px Michroma, Eurostile, sans-serif'; const k = 3300 / c.measureText('FEISAR').width; c.scale(k, Math.min(1.25, 700 / (760 * .72))); c.fillText('FEISAR', 0, 24);
  c.restore();
  c.save(); c.translate(w / 2, h * .955); c.strokeStyle = '#ffcc00'; c.lineWidth = 40; for (let i = -1; i < 2; i++) { c.beginPath(); c.moveTo(-250, i * 84 + 60); c.lineTo(0, i * 84 - 60); c.lineTo(250, i * 84 + 60); c.stroke(); } c.restore();
  deckMap.needsUpdate = true;
};
paintDeck(); document.fonts?.load('400 100px Michroma').then(paintDeck, () => {});
const deck = new THREE.Mesh(new THREE.PlaneGeometry(DECK_W, DECK_L * DECKS), new THREE.MeshBasicMaterial({ map: deckMap }));
deck.rotation.set(-Math.PI / 2, 0, Math.PI); deck.position.set(0, -1.31, DECK_L * .8);
const glowColor = (r, g, b) => new THREE.Color(r, g, b);
const fieldMat = new THREE.MeshBasicMaterial({ color: glowColor(.2, .9, 1.6), transparent: true, opacity: .5, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
const field = new THREE.Mesh(new THREE.RingGeometry(2.7, 2.74, 128), fieldMat);
field.rotation.x = -Math.PI / 2; field.position.y = -1.29;
const field2 = new THREE.Mesh(new THREE.RingGeometry(3.6, 3.62, 128, 1, 0, Math.PI * 1.3), new THREE.MeshBasicMaterial({ color: 0x0047bb, transparent: true, opacity: .45, side: THREE.DoubleSide, depthWrite: false }));
field2.rotation.x = -Math.PI / 2; field2.position.y = -1.29;
studio.add(ground, deck, grid, field, field2);

// 12-star gate
const starShape = new THREE.Shape();
for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .19 : .46; i ? starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r) : starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: .12, bevelEnabled: true, bevelThickness: .04, bevelSize: .03, bevelSegments: 2 });
starGeo.center();
const starMat = new THREE.MeshStandardMaterial({ color: 0xffcc00, metalness: 0, roughness: .45, envMapIntensity: .5, emissive: 0xffb800, emissiveIntensity: .62, fog: false });
const gate = new THREE.Group(), GATE_R = 4.4;
for (let i = 0; i < 12; i++) {
  const a = i / 12 * Math.PI * 2, m = new THREE.Mesh(starGeo, starMat);
  m.position.set(Math.cos(a) * GATE_R, Math.sin(a) * GATE_R, 0); m.castShadow = true; gate.add(m);
}
gate.add(new THREE.Mesh(new THREE.TorusGeometry(GATE_R, .015, 8, 200), new THREE.MeshBasicMaterial({ color: glowColor(.3, .7, 2), toneMapped: false })));
const GATE_Z = 18;
gate.position.set(0, 1.4, GATE_Z); gate.scale.setScalar(1.3);
studio.add(gate);
const gateStars = gate.children.filter(o => o.geometry === starGeo);
let flareAt = 0;                                               // the craft has just flown through: the stars answer one after another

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
const REVEAL = { value: 6 }, TIME = { value: 0 };
const plumes = [];
let shipReady = false;

const wireMat = new THREE.ShaderMaterial({
  uniforms: { uReveal: REVEAL, uTime: TIME },
  transparent: true, depthWrite: false, toneMapped: false,
  vertexShader: 'varying vec3 vW; void main(){ vW = (modelMatrix * vec4(position,1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform float uReveal, uTime; varying vec3 vW;
    void main(){ if (vW.z > uReveal) discard;
      gl_FragColor = vec4(.1, 1.1, 2.2, .95 * (.7 + .3 * sin(uTime * 30. + vW.z * 12.))); }`,
});

// vCraft is the place on the craft at rest (the parts are modelled around its origin, see onCraft)
const LIGHTS = `
    // position lights as on ships and aircraft: red to port, green to starboard (the livery came with them the other way round)
    vec3 navLights(vec3 c) { return vCraft.z < -1.9 && abs(vCraft.x) > .5 && max(c.r, c.g) > 2. * c.b && (c.r > 4. * c.g || c.g > 3. * c.r) ? c.grb : c; }
`;
function patchReveal(m) {
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uReveal: REVEAL });
    sh.vertexShader = 'varying vec3 vRevealW, vCraft;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vRevealW = (modelMatrix * vec4(transformed, 1.0)).xyz; vCraft = position;');
    sh.fragmentShader = 'uniform float uReveal; varying vec3 vRevealW, vCraft;\n' + LIGHTS + sh.fragmentShader
      .replace('void main() {', 'void main() {\n if (vRevealW.z < uReveal) discard;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (m.name === 'Glow' ? ' totalEmissiveRadiance = navLights(totalEmissiveRadiance);\n' : '') + ' totalEmissiveRadiance += vec3(.25, .9, 1.6) * 5. * (1. - smoothstep(0., .22, vRevealW.z - uReveal));')
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + (m.name === 'Glow' ? ' diffuseColor.rgb = navLights(diffuseColor.rgb);' : m.name === 'Body' ? ' if (!gl_FrontFacing) diffuseColor.rgb = vec3(.1, .11, .12);' : ''));       // inside faces: bare composite
  };
  m.customProgramCacheKey = () => 'reveal-' + m.name;
  m.needsUpdate = true;
}

const onCraft = async gltf => {
  const root = gltf.scene;
  // the anatomy scene opens the same craft: keep a copy at rest, with its own materials and the same textures
  const atRest = root.clone(true); atRest.traverse(o => { if (o.isMesh) o.material = o.material.clone(); });
  window.FEISAR_WORLD = { renderer, model: atRest, gate: gateOnScreen };
  for (const node of root.children) {                            // modelled around the origin of the craft; the anatomy keeps the untouched geometry
    node.geometry = node.geometry.clone().translate(node.position.x, node.position.y, node.position.z);
    node.position.set(0, 0, 0);
  }
  ship.add(root);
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
};
const onBytes = xhr => {
  // hosts that compress the GLB send no length: fall back to its known size
  const total = xhr.total || (PHONE ? 7.6e5 : 1.9e6);
  window.dispatchEvent(new CustomEvent('feisar:model-progress', { detail: Math.min(.97, xhr.loaded / total) }));
};
// one more try after two seconds; without the craft the scenes show still pictures of it
(function loadCraft(tries) {
  new GLTFLoader().load(PHONE ? 'assets/models/feisar_fx350-phone.glb' : 'assets/models/feisar_fx350.glb', onCraft, onBytes, err => {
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

/* ---------------- DOM hooks ---------------- */
const stories = [...document.querySelectorAll('.story')];
const storyWin = [[.2, .42], [.46, .66], [.72, .87]];
const heroContent = document.getElementById('heroContent');
const roVel = document.getElementById('roVel'), speedo = document.getElementById('heroSpeed');

/* ---------------- sizing ---------------- */
let W = 0, H = 0, sized = false;
const resize = () => {
  const q = STEPS[level], px = Math.min(devicePixelRatio || 1, q.px);
  W = innerWidth; H = innerHeight; sized = true;
  renderer.setPixelRatio(px); renderer.setSize(W, H, false);
  composer.setSize(W * px, H * px);
  if (q.bloom < 1) bloom.setSize(W * px * q.bloom, H * px * q.bloom);
  camera.aspect = W / H; camera.updateProjectionMatrix();
  heroBand = null;
};
addEventListener('resize', () => { sized = false; });          // applied by the next frame that draws

/* ---------------- quality ----------------
   A few steps, each cheaper than the one before. The first choice is made behind the boot screen with timed frames;
   after that every 3D scene is watched once, for its first second or two. It only ever goes down, so it never flickers. */
const STEPS = PHONE ? [
  { px: 2, ao: false, bloom: .5, shadow: 1024, msaa: 2 },
  { px: 1.5, ao: false, bloom: .5, shadow: 1024, msaa: 2 },
  { px: 1, ao: false, bloom: .35, shadow: 1024, msaa: 2 },
  { px: 1, ao: false, bloom: .35, shadow: 512, msaa: 0 },
] : [
  { px: 1.5, ao: true, bloom: 1, shadow: 2048, msaa: 4 },
  { px: 1, ao: true, bloom: 1, shadow: 2048, msaa: 4 },
  { px: 1, ao: false, bloom: .5, shadow: 2048, msaa: 4 },
  { px: 1, ao: false, bloom: .5, shadow: 1024, msaa: 2 },
  { px: .7, ao: false, bloom: .35, shadow: 1024, msaa: 0 },
];
let level = 0;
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
// reading one pixel back waits for the GPU, so this is the true cost of a frame
const pixel = new Uint8Array(4);
const frameCost = () => { const t0 = performance.now(), gl = renderer.getContext(); draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); return performance.now() - t0; };
async function warmUp() {
  setLevel(level); resize();
  camera.position.set(9, 3, 11); camera.lookAt(0, .3, 0);
  await compile();
  frameCost();                                                 // uploads the textures: not counted
  for (;;) {
    let best = 1e9;
    for (let i = 0; i < 3 && best > 12; i++) { await new Promise(r => { requestAnimationFrame(r); setTimeout(r, 120); }); best = Math.min(best, frameCost()); }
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
  // a steady 30 fps comes from the system (battery saver) or from a GPU that just misses 60: the cost of a frame right now tells which
  const capped = Math.abs(mid - 33.3) < 1.5 && watch.times[n * .8 | 0] - watch.times[n * .2 | 0] < 2 && Math.min(frameCost(), frameCost()) < 8;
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

/* ---------------- frame ---------------- */
const tmp = new THREE.Vector3();
let last = performance.now(), t = 0, vel = 0, prevZone = null, frameMs = 16, idleT = 0, idleMix = 0;
let heroBand = null, floorZ = 0, deckZ = 0, dustZ = 0, lastKick = 0, kickAt = -1e9;
const ST = window.FEISAR_STAGE || (window.FEISAR_STAGE = { zone: null, p: 0, boost: 0, kick: 0 });
const TOP_SPEED = 1632;                                        // km/h, from the engineering model (js/anatomy/model.js)
let P = 0;                                                     // how far the launch has gone, eased

// the fog begins behind the craft, however far the camera has to stand on a narrow screen
const haze = (near, far) => { scene.fog.near = near; scene.fog.far = far; };

// where the twelve stars of the gate stand on the screen, and how big: main.js lets them fly on from there
function gateOnScreen() {
  if (!shipReady || lost || !W) return null;
  return gateStars.map(o => { o.getWorldPosition(tmp); const r = .46 * 1.3 * o.scale.x / (tmp.distanceTo(camera.position) * Math.tan(camera.fov * Math.PI / 360)) * H / 2; tmp.project(camera); return [(tmp.x * .5 + .5) * W, (-tmp.y * .5 + .5) * H, r]; });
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
    // launch scene at rest: solid craft and hologram take turns, two seconds each, with a scan in between;
    // as soon as the launch starts (scroll or hold) the craft is solid and stays solid
    const idle = ST.idle && !REDUCED && calm > .5;
    idleT = idle ? idleT + dt : 0;
    const c = idleT % 5.4, target = idle && c > 2 && c < 4.7 ? 1 : 0;                        // 2 s solid, .7 s scan, 2 s hologram, .7 s scan
    idleMix = clamp(idleMix + clamp(target - idleMix, -dt / (idle ? .7 : .3), dt / .7), 0, 1);
    scanGroup.visible = idleMix > .001 && idleMix < .999;
    REVEAL.value = idleMix > .001 ? lerp(-3.9, 5.6, idleMix) : -1e3;
    scanGroup.position.z = REVEAL.value;
  }

  P = name !== prevZone ? ST.p : lerp(P, ST.p, ease(5.5, dt)); prevZone = name;
  const wide = W > 900, side = wide || W > H * 1.2;            // side: text on the left, craft on the right (desktop and phones held sideways)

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
  field.scale.setScalar(1 + Math.sin(t * 2) * .03); field2.rotation.z = t * .4;
  gate.rotation.z = t * .1;
  const through = shipRoot.position.z > GATE_Z - 2;
  if (through && !flareAt) flareAt = now; else if (!through && P < .8) flareAt = 0;
  const since = flareAt && !REDUCED ? (now - flareAt) / 1000 : -1;
  gateStars.forEach((s, i) => { const u = since - i * .03, hit = u > 0 ? Math.min(1, u / .05) * Math.exp(-3.2 * u) : 0; s.rotation.y = t * 1.2 + i + (u > 0 ? (1 - Math.exp(-4 * u)) * Math.PI * 2 : 0); s.scale.setScalar(1 + hit * .7); });
  starMat.emissiveIntensity = .62 + (since > 0 ? 1.6 * Math.exp(-2.6 * since) : 0);
  floorZ = (floorZ + dt * speedAmt * 34) % 2; grid.position.z = -floorZ;                   // the floor stands still while the craft does
  deckZ = (deckZ + dt * speedAmt * 34 / DECK_L) % 1; deckMap.offset.y = -deckZ; deck.scale.x = lerp(.72, 1, smooth(.4, .7, P));
  dustZ = (dustZ + dt * life * (.6 + speedAmt * 20)) % 35; dust.position.z = -dustZ;
  updateLines(speedAmt, dt);

  heroContent.style.opacity = 1 - smooth(.04, .13, P);
  heroContent.style.transform = `translateY(${wide ? -46 : 0}%) translateX(${-smooth(.04, .14, P) * 80}px)`;
  stories.forEach((el, i) => { const o = win(P, storyWin[i][0], storyWin[i][1], .035); if (o < .01 && !el._on) return; el._on = o >= .01; el.style.opacity = o; el.style.transform = `translateY(${(1 - o) * 30}px)`; });
  put(roVel, Math.round(TOP_SPEED * run));
  speedo.style.opacity = smooth(.66, .7, P);                   // painted over the deck once the camera stands behind the craft

  // post fx
  fx.uniforms.uTime.value = t;
  fx.uniforms.uBlur.value = REDUCED ? 0 : launch * .04 * calm + warp * warp * .09;
  fx.uniforms.uAberr.value = REDUCED ? 0 : .0005 + speedAmt * .0012 + warp * .006;
  fx.uniforms.uFlash.value = REDUCED ? 0 : flash * calm;

  key.position.copy(shipRoot.position).add(tmp.set(6, 12, 8));
  key.target.position.copy(shipRoot.position);
  for (const pl of plumes) for (const [m, k] of pl.userData.layers) m.material.uniforms.uPower.value = pl.material.opacity * k;
  draw();
}

function updateLines(amt, dt) {
  lines.visible = amt > .01;
  if (!lines.visible) return;
  lineMat.opacity = Math.min(1, amt) * .8;
  const sp = 12 + amt * 110;
  for (let i = 0; i < LINES; i++) {
    const d = lineData[i];
    d.z -= sp * d.sp * dt % 90; if (d.z < -45) d.z += 90;
    dummy.position.set(d.x, d.y, d.z);
    dummy.scale.set(1, 1, d.len * (1 + amt * 4));
    dummy.updateMatrix(); lines.setMatrixAt(i, dummy.matrix);
  }
  lines.instanceMatrix.needsUpdate = true;
}

window.FEISAR_DEBUG = () => ({ reveal: REVEAL.value, revealDone, idleMix, shipReady, lost, zone: ST.zone, idle: ST.idle, level, frameMs, flash: fx.uniforms.uFlash.value, watch });
requestAnimationFrame(frame);
