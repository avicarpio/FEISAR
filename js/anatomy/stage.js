/* ==========================================================
   FEISAR anatomy — the drawing engine
   One geometry pass writes the shaded colour and, in a second target, the surface normal, the part it
   belongs to and its depth. From those the final pass draws contact shading and the ink: a line wherever
   two parts meet, a silhouette breaks or a surface turns. The ink is computed per pixel, so it stays one
   crisp line wide at any zoom. Frames are drawn only when something has changed.
   ========================================================== */
import * as THREE from 'three';

const TAU = Math.PI * 2;
export const U = {                       // shared by every material
  uTime: { value: 0 }, uField: { value: 0 }, uThrust: { value: 0 }, uFly: { value: 0 },
  uDeep: { value: 0 }, uHover: { value: new THREE.Vector2(-1, -1) }, uPaper: { value: new THREE.Color('#f4f7fb') },
};

/* ---------------- material patch ---------------- */
const VERT_HEAD = 'attribute vec3 aMat; attribute vec2 aFx; varying vec3 vMat; varying vec2 vFx; varying vec3 vCraft, vCraftN;\n';
const FRAG_HEAD = `layout(location = 1) out highp vec4 gInfo;
uniform float uTime, uField, uThrust, uFly, uFade, uDeep; uniform vec2 uHover; uniform vec3 uPaper;
float hashId(float i) { return fract(floor(i + .5) * .61803398875 + .137) * .98 + .01; }
`;
const FX = `
  // what lights up when the craft runs (see kit.js): 1 field, 2 power, 3 plasma, 4 display, 5 coolant, 6 data, 7 eye
  if (vFx.x > .5 && vFx.x < 8.) {
    int k = int(vFx.x + .5); vec3 glow = vec3(0.); float lit = 0.;
    if (k == 1) { lit = uField; glow = vec3(.46, .06, 1.15) * uField * (.8 + .2 * sin(uTime * 5. + vCraft.z * 6.)); }
    else if (k == 3) { lit = .35 + .65 * uThrust; glow = mix(vec3(.2, .03, .5), vec3(1.15, .5, 2.4), uThrust) * (.35 + .9 * uThrust) * (.92 + .08 * sin(uTime * 31. + vCraft.z * 40.)); }
    else if (k == 4) glow = vec3(.03, .42, .85) * (.4 + .6 * uField);
    else if (k == 7) { lit = .5; glow = vec3(.05, .95, .35) * (.45 + .4 * uField + .15 * sin(uTime * 3.)); }
    else { float w = fract(vFx.y * 2.1 - uTime * (k == 5 ? .55 : 1.1)), p = smoothstep(.55, .95, w) * (1. - smoothstep(.95, 1., w)); lit = p * uField * .9; glow = (k == 2 ? vec3(1.6, .75, .02) : k == 5 ? vec3(.05, .75, 1.3) : vec3(.9, 1., 1.25)) * p * uField; }
    diffuseColor.rgb *= 1. - .9 * lit; totalEmissiveRadiance += glow;
  }`;
/** the windows in the belly, straight under the lift coils: two in the keel, a round one in each pod (see lift.js); and the two holes in the tail where the pod jets come out (see podJet in thrust.js) */
const WINDOWS = `bool window(vec3 p) {
  if (p.y < .06 && abs(p.x) < .2835 && (p.z < 2.342 && p.z > .81 || p.z < .762 && p.z > -.77)) return true;
  if (p.z < -2.9 && length(vec2(abs(p.x) - .726, p.y - .135)) < .0955) return true;
  vec3 q = vec3(abs(p.x) - 1.075, p.y + .0857, p.z + 1.615), n = vec3(.40013, .91563, .04029); float h = dot(q, n); return abs(h) < .07 && length(q - n * h) < .27;
}\n`;
export function windowed(m) {
  const was = m.onBeforeCompile, key = m.customProgramCacheKey?.();
  m.onBeforeCompile = (sh, r) => { was?.(sh, r); sh.vertexShader = 'varying vec3 vWin;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWin = position;'); sh.fragmentShader = 'varying vec3 vWin;\n' + WINDOWS + sh.fragmentShader.replace('void main() {', 'void main() {\n if (window(vWin)) discard;'); };
  m.customProgramCacheKey = () => `win-${key}`; return m;
}
/** position lights as on ships and aircraft: red to port, green to starboard. The livery came with them the other way round (js/world.js does the same) */
export function navLit(m) {
  const was = m.onBeforeCompile, key = m.customProgramCacheKey?.(), swap = v => `#include <${v}_fragment>`;
  m.onBeforeCompile = (sh, r) => {
    was?.(sh, r); sh.vertexShader = 'varying vec3 vNav;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vNav = position;');
    sh.fragmentShader = `varying vec3 vNav;\nvec3 navLights(vec3 c) { return vNav.z < -1.9 && abs(vNav.x) > .5 && max(c.r, c.g) > 2. * c.b && (c.r > 4. * c.g || c.g > 3. * c.r) ? c.grb : c; }\n` + sh.fragmentShader
      .replace(swap('map'), swap('map') + '\n diffuseColor.rgb = navLights(diffuseColor.rgb);').replace(swap('emissivemap'), swap('emissivemap') + '\n totalEmissiveRadiance = navLights(totalEmissiveRadiance);');
  };
  m.customProgramCacheKey = () => `nav-${key}`; return m;
}
function patch(m, { attrs = true, id = 0, inner = false } = {}) {
  m.userData.fade = { value: 0 }; m.userData.id = { value: id }; m.userData.cut = { value: -99 };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, { uFade: m.userData.fade, uId: m.userData.id, uCut: m.userData.cut });
    sh.vertexShader = 'varying float vCutZ;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCutZ = position.z;');
    if (attrs) sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMat = aMat; vFx = aFx; vCraft = position; vCraftN = normal;');
    let f = 'varying float vCutZ; uniform float uCut;\n' + FRAG_HEAD + (attrs ? 'varying vec3 vMat; varying vec2 vFx; varying vec3 vCraft, vCraftN;\n#define PART vMat.z\n' : 'uniform float uId;\n#define PART uId\n') + sh.fragmentShader.replace('void main() {', 'void main() {\n if (vCutZ < uCut) discard;');
    if (attrs) f = f.replace('#include <color_fragment>', `#include <color_fragment>
      if (vFx.x > 8.5) {
        vec3 g = abs(normalize(vNormal)); vec2 q = vCraft.zy; float vert = abs(vCraftN.y); q = vert > .72 ? vCraft.zx : vCraft.zy / max(.35, length(vCraftN.xz));
        q *= 7.5; vec3 l = abs(fract(vec3(q.y, q.y * .5 + q.x * .866, q.y * .5 - q.x * .866)) - .5); float e = min(l.x, min(l.y, l.z)), w = fwidth(e) * 1.2 + .035, rib = 1. - smoothstep(w, w + fwidth(e) * 1.5 + .012, e);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.28 + .03, rib * smoothstep(.17, .05, fwidth(e)));
      }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMat.y;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.x;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + FX);
    f = f.replace('#include <opaque_fragment>', `
      if (PART >= uHover.x && PART <= uHover.y) outgoingLight = mix(outgoingLight, vec3(.0, .24, .78), .16) + vec3(.0, .015, .05);
      if (uCut > -90.) outgoingLight += vec3(.05, .5, 1.6) * smoothstep(.07, 0., vCutZ - uCut);
      outgoingLight = mix(outgoingLight, uPaper * .93, uFade * .8);
      #include <opaque_fragment>`)
      .replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', '')
      .replace('#include <dithering_fragment>', `${m.transparent ? 'gInfo = vec4(0.);' : 'gInfo = vec4(normalize(nonPerturbedNormal).xy, hashId(PART) + 2. * floor(uFade + .5), max(.02, vViewPosition.z - uDeep));'}`);
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => `anat-${attrs}-${m.transparent}-${inner}`;
  return m;
}
/** material for everything modelled with the kit */
export const partMaterial = () => patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, envMapIntensity: .85 }));
/** textured craft shells and decals: keep their own maps */
export const texturedMaterial = (src, id) => patch(src, { attrs: false, id });

/** the workshop floor: contact shadow, survey grid, and the track lattice that lights up under the emitters */
export function floorMaterial() {
  const m = new THREE.ShadowMaterial({ color: 0x0a2050, opacity: .3, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.userData.spots = { value: [] }; m.userData.see = { value: 1 };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uField: U.uField, uTime: U.uTime, uSpots: m.userData.spots, uSee: m.userData.see });
    sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vW = (modelMatrix * vec4(position, 1.)).xyz;');
    sh.fragmentShader = `layout(location = 1) out highp vec4 gInfo; varying vec3 vW; uniform float uField, uTime, uSee; uniform vec4 uSpots[4];
      float grid(vec2 p, float w) { vec2 d = fwidth(p), g = abs(fract(p - .5) - .5); return max(1. - smoothstep(d.x * w, d.x * (w + 1.), g.x), 1. - smoothstep(d.y * w, d.y * (w + 1.), g.y)); }\n` + sh.fragmentShader
      .replace(/gl_FragColor = vec4\( color, opacity \* \( 1\.0 - getShadowMask\(\) \) \);/, `
        float sh = gl_FrontFacing ? opacity * (1. - getShadowMask()) : 0.; vec2 e = vec2(vW.x / 6.6, (vW.z - .85) / 7.6); float far = 1. - smoothstep(.45, 1., length(e));
        float g = grid(vW.xz / 1.026, .4) * .26 + grid(vW.xz / .2565, .2) * .06; vec3 line = vec3(.03, .15, .45); float a = g * far * .8;
        float lit = 0.; for (int i = 0; i < 4; i++) { vec2 d = vW.xz - uSpots[i].xy; lit += exp(-dot(d, d) / (uSpots[i].z * uSpots[i].z)); }
        vec2 cell = fract(vW.xz / .2565) - .5; float tile = smoothstep(.5, .43, max(abs(cell.x), abs(cell.y))), wave = .7 + .3 * sin(vW.z * 12.25 - uTime * 7.);
        float glow = clamp(lit, 0., 1.) * uField * (.25 + .75 * tile) * wave;
        vec3 c = mix(line, vec3(0.), step(a, .0001)); a = a + sh * (1. - a); c = a > 0. ? (line * (g * far * .8) + color * sh * (1. - g * far * .8)) / a : color;
        c = mix(c, vec3(.42, .08, .95), clamp(glow * 1.6, 0., 1.)); a = max(a, glow * .9);
        gl_FragColor = vec4(c, a * uSee * (gl_FrontFacing ? 1. : .5));      // from below it is a pane of glass with the grid on it`)
      .replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', 'gInfo = vec4(0.);');
  };
  return m;
}

/* ---------------- light ---------------- */
function studio(renderer) {
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.BoxGeometry(40, 22, 40), new THREE.MeshBasicMaterial({ color: 0xa9b4c6, side: THREE.BackSide })));
  const soft = (w, h, k, p, tint = [1, 1, 1]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...tint).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); env.add(m); };
  soft(18, 14, 3.4, [2, 10, 2]); soft(2, 14, 6, [-13, 3, 4]); soft(2, 14, 5, [13, 3, 0]); soft(18, 1.4, 4, [0, 4, 13]); soft(20, 3, 1.5, [0, -8, 0], [.8, .9, 1.2]);
  const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(env, .03).texture; pm.dispose();
  return t;
}

/* ---------------- full-screen passes ---------------- */
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
class Pass {
  constructor(fragment, uniforms) {
    this.m = new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, glslVersion: THREE.GLSL3, blending: THREE.NoBlending,
      vertexShader: 'out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'precision highp float; in vec2 vUv; out vec4 o;\n' + fragment });
    this.scene = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m); q.frustumCulled = false; this.scene.add(q);
  }
  run(renderer, target) { renderer.setRenderTarget(target); renderer.render(this.scene, quadCam); }
}
const POS = `uniform sampler2D tInfo; uniform mat4 uInvP; uniform float uDeep;
vec3 ray(vec2 uv) { vec4 h = uInvP * vec4(uv * 2. - 1., 1., 1.); vec3 r = h.xyz / h.w; return r / -r.z; }
vec3 nrm(vec2 xy) { return vec3(xy, sqrt(max(0., 1. - dot(xy, xy)))); }
`;
const AO = POS + `uniform vec2 uRes; uniform float uRad, uProj; uniform int uN;
float rnd(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main() {
  vec4 c = texture(tInfo, vUv); if (c.w < .01) { o = vec4(1., 0., 0., 1.); return; }
  vec3 P = ray(vUv) * (c.w + uDeep), N = nrm(c.xy); float a = rnd(gl_FragCoord.xy) * 6.2831, R = clamp(uRad * uProj / (c.w + uDeep), 3., 90.), s = 0.;
  for (int i = 0; i < uN; i++) {
    float t = (float(i) + .5) / float(uN), an = a + float(i) * 2.39996; vec2 uv = vUv + vec2(cos(an), sin(an)) * R * sqrt(t) / uRes;
    float d = texture(tInfo, uv).w; if (d < .01) continue;
    vec3 v = ray(uv) * (d + uDeep) - P; float vv = dot(v, v), f = max(0., 1. - vv / (uRad * uRad)); s += f * f * max(0., dot(v, N) / sqrt(vv + 1e-6) - .08);
  }
  o = vec4(clamp(1. - 2.1 * s / float(uN), 0., 1.), c.w, 0., 1.);
}`;
const BLUR = `uniform sampler2D tAO; uniform vec2 uDir;
void main() { vec2 c = texture(tAO, vUv).rg; float s = c.r, w = 1.; for (int i = -4; i <= 4; i++) { if (i == 0) continue; vec2 q = texture(tAO, vUv + uDir * float(i)).rg; float k = exp(-abs(q.g - c.g) * 26.) * (1. - abs(float(i)) * .17); s += q.r * k; w += k; } o = vec4(s / w, c.g, 0., 1.); }`;
const FINAL = POS + `uniform sampler2D tColor, tAO; uniform vec2 uPx; uniform float uUnit, uInk, uAoK; uniform vec3 uInkCol;
vec3 neutral(vec3 c) { float x = min(c.r, min(c.g, c.b)), of = x < .08 ? x - 6.25 * x * x : .04; c -= of; float p = max(c.r, max(c.g, c.b)); if (p < .76) return c; float d = .24, n = 1. - d * d / (p + d - .76); c *= n / p; float g = 1. - 1. / (.15 * (p - n) + 1.); return mix(c, vec3(n), g); }
vec3 srgb(vec3 c) { return mix(1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, c * 12.92, step(c, vec3(.0031308))); }
void main() {
  vec4 col = texture(tColor, vUv); vec4 c = texture(tInfo, vUv);
  float ao = mix(1., texture(tAO, vUv).r, uAoK);
  // ink: compare the pixel with its right, upper and diagonal neighbours
  vec4 r = texture(tInfo, vUv + vec2(uPx.x, 0.)), u = texture(tInfo, vUv + vec2(0., uPx.y)), d = texture(tInfo, vUv + uPx);
  // pale parts add 2 to their number. An edge pixel is an average with whatever is behind it, so divide by its cover first;
  // shadow and glass add cover of their own, and 2 leaves room for that
  vec4 cover = max(vec4(col.a, texture(tColor, vUv + vec2(uPx.x, 0.)).a, texture(tColor, vUv + vec2(0., uPx.y)).a, texture(tColor, vUv + uPx).a), .05);
  vec4 pale = step(1.03, vec4(c.z, r.z, u.z, d.z) / cover); float fade = max(max(pale.x, pale.y), max(pale.z, pale.w));
  float idd = max(abs(fract(c.z) - fract(d.z)), abs(fract(r.z) - fract(u.z)));
  float z = min(min(c.w < .01 ? 1e3 : c.w, r.w < .01 ? 1e3 : r.w), min(u.w < .01 ? 1e3 : u.w, d.w < .01 ? 1e3 : d.w));
  float j1 = abs(c.w - d.w), j2 = abs(r.w - u.w), jump = max(j1, j2);
  vec3 n0 = nrm(c.xy), n1 = nrm(d.xy), n2 = nrm(r.xy), n3 = nrm(u.xy);
  float slope = uUnit * 2.8 / max(.12, min(min(n0.z, n1.z), min(n2.z, n3.z)));
  float bg = z < 999. && min(min(c.w, d.w), min(r.w, u.w)) < .01 ? 1. : 0.;
  float turn = 1. - min(dot(n0, n1), dot(n2, n3));
  float sil = max(bg, smoothstep(slope + .05, slope + .16, jump));
  float self = smoothstep(slope + .006, slope + .02, jump);
  float part = smoothstep(.004, .02, idd);
  float crease = smoothstep(.06, .34, turn);
  float fine = smoothstep(.0085, .0022, uUnit);                       // the closer you look, the more creases are drawn
  // outline against the paper is the heaviest line; inside the machine the weight follows how far apart two parts are
  float deep = smoothstep(.05, .9, jump);
  float ink = max(max(bg * .92, sil * mix(mix(.42, .72, deep), .85, fine)), max(max(part * mix(.34, .72, fine), self * mix(.3, .62, fine)), crease * mix(.1, .42, fine)));
  ink *= uInk * (fade > .5 ? .3 : 1.);
  float a = col.a; vec3 rgb = a > .001 ? col.rgb / a : vec3(0.);
  rgb *= mix(vec3(.38, .42, .52), vec3(1.), ao);
  rgb = srgb(neutral(rgb));
  float A = max(a, ink); rgb = mix(rgb * (a > .001 ? 1. : 0.), uInkCol, A > .001 ? clamp(ink + (1. - ink) * (1. - a) * step(.001, ink), 0., 1.) : 0.);
  vec3 paper = mix(vec3(.865, .905, .95), vec3(.972, .98, .99), smoothstep(.0, .62, vUv.y)); paper = mix(paper, vec3(.985, .99, .997), .55 * smoothstep(.9, .2, distance(vUv, vec2(.6, .5))));
  o = vec4(mix(paper, rgb, A), 1.);
}`;

/* ---------------- stage ---------------- */
const MIDDLE = new THREE.Vector3(0, .3, .85);
export class Stage {
  constructor({ renderer, canvas, tier = 'high' } = {}) {
    this.tier = tier; this.shared = !!renderer;
    const r = this.renderer = renderer || new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.scene = new THREE.Scene(); this.scene.environment = studio(r); this.scene.environmentIntensity = .72;
    this.camera = new THREE.PerspectiveCamera(17, 1, 4, 90);
    const key = this.key = new THREE.DirectionalLight(0xfff6ea, 2.5); key.position.set(-5, 11, 5.5); key.castShadow = true;
    const sm = tier === 'low' ? 1024 : 2048; key.shadow.mapSize.set(sm, sm); Object.assign(key.shadow.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -6.5, near: 1, far: 30 }); key.shadow.bias = -.0006; key.shadow.normalBias = .012; key.shadow.radius = 4;
    this.scene.add(key, key.target, new THREE.HemisphereLight(0xffffff, 0xaebcd6, .35));
    const rim = new THREE.DirectionalLight(0xbfd6ff, .7); rim.position.set(6, 4, -8); this.scene.add(rim);
    const fl = this.floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), floorMaterial()); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; fl.userData.noPick = true; fl.renderOrder = -1; fl.material.userData.spots.value = [0, 1, 2, 3].map(() => new THREE.Vector4(0, 99, .3, 0)); this.scene.add(fl);
    // targets
    this.rt = new THREE.WebGLRenderTarget(4, 4, { count: 2, type: THREE.HalfFloatType, samples: tier === 'low' ? 2 : 4, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.rt.textures[0].minFilter = this.rt.textures[0].magFilter = THREE.LinearFilter;
    const half = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RGFormat, depthBuffer: false });
    this.aoA = half(); this.aoB = half();
    const inv = this.camera.projectionMatrixInverse;
    this.ao = new Pass(AO, { uDeep: U.uDeep, tInfo: { value: this.rt.textures[1] }, uInvP: { value: inv }, uRes: { value: new THREE.Vector2() }, uRad: { value: .34 }, uProj: { value: 1 }, uN: { value: tier === 'low' ? 8 : 16 } });
    this.blur = new Pass(BLUR, { tAO: { value: null }, uDir: { value: new THREE.Vector2() } });
    this.final = new Pass(FINAL, { uDeep: U.uDeep, tColor: { value: this.rt.textures[0] }, tInfo: { value: this.rt.textures[1] }, tAO: { value: this.aoA.texture }, uInvP: { value: inv }, uPx: { value: new THREE.Vector2() }, uUnit: { value: .01 }, uInk: { value: 1 }, uAoK: { value: 1 }, uInkCol: { value: new THREE.Vector3(.055, .1, .22) } });
    // picking: the scene drawn into one pixel with part numbers as colour
    this.pickRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.UnsignedByteType }); this.pickBuf = new Uint8Array(4);
    const enc = 'vec4 enc(float i){ i = floor(i + .5); return vec4(mod(i, 256.) / 255., floor(i / 256.) / 255., 1., 1.); }';
    this.pickPart = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'attribute vec3 aMat; varying float vI; void main(){ vI = aMat.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying float vI; ${enc} void main(){ gl_FragColor = enc(vI); }` });
    this.pickCam = this.camera.clone();
    // the studio light is a picture drawn on the graphics card: draw it again if the card was reset
    r.domElement.addEventListener('webglcontextrestored', () => setTimeout(() => { this.scene.environment = studio(r); this.key.shadow.map?.dispose(); this.key.shadow.map = null; this.onrestore?.(); }, 60));
  }
  /** compile the shaders and send everything to the graphics card while another scene is on screen; nothing of it is shown */
  async warm() {
    const r = this.renderer, c = this.camera, d = new THREE.Vector3(1, .6, .8).setLength(26); c.position.copy(MIDDLE).add(d); c.lookAt(MIDDLE); c.updateProjectionMatrix(); c.updateMatrixWorld();
    const on = f => { this.begin(); r.setRenderTarget(this.rt); try { return f(); } finally { this.end(); } };
    try { await Promise.race([on(() => r.compileAsync(this.scene, c)), new Promise(ok => setTimeout(ok, 8000))]); } catch { /* it compiles when it is drawn */ }
    on(() => { r.shadowMap.needsUpdate = true; r.clear(); r.render(this.scene, c); for (const p of [this.ao, this.blur]) p.run(r, this.aoB); });
  }
  /** give the big buffers back while another scene is on screen */
  rest() { this.rt.setSize(4, 4); this.aoA.setSize(4, 4); this.aoB.setSize(4, 4); }
  /** the renderer belongs to the site: take its settings, give them back */
  begin() { const r = this.renderer; this.was = [r.toneMapping, r.outputColorSpace, r.shadowMap.autoUpdate, r.shadowMap.enabled, r.getClearAlpha(), r.getClearColor(this.wasC ??= new THREE.Color()).clone()]; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.setClearColor(0, 0); }
  end() { const r = this.renderer, w = this.was; r.setRenderTarget(null); r.toneMapping = w[0]; r.outputColorSpace = w[1]; r.shadowMap.autoUpdate = w[2]; r.shadowMap.enabled = w[3]; r.setClearColor(w[5], w[4]); }
  /** size of the canvas in CSS pixels */
  setSize(w, h, dpr, line = 1) {
    this.line = line;
    this.w = w; this.h = h; this.dpr = dpr; const W = Math.max(2, Math.round(w * dpr)), H = Math.max(2, Math.round(h * dpr));
    const fine = this.tier === 'low' || dpr > 1.7 ? 2 : 4; if (this.rt.samples !== fine) { this.rt.samples = fine; this.rt.dispose(); }       // small pixels need fewer samples each
    this.renderer.setPixelRatio(1); this.renderer.setSize(W, H, false); this.rt.setSize(W, H);
    const hw = Math.max(2, W >> 1), hh = Math.max(2, H >> 1); this.aoA.setSize(hw, hh); this.aoB.setSize(hw, hh);
    this.ao.m.uniforms.uRes.value.set(hw, hh); this.W = W; this.H = H; this.camera.aspect = w / h;
  }
  /** `front`: groups drawn again over everything else, so what the visitor chose is never hidden by a paler part */
  render({ shadows = false, front = null } = {}) {
    const r = this.renderer, cam = this.camera, f = this.final.m.uniforms;
    U.uDeep.value = Math.max(0, cam.position.distanceTo(MIDDLE) - 6.2);               // depth is kept in 16 bits: count it from just in front of the craft
    this.begin(); if (shadows) r.shadowMap.needsUpdate = true;
    r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, cam);
    if (front?.length) {
      const hid = [], keep = new Set(); for (const g of front) for (let o = g; o; o = o.parent) keep.add(o);
      const walk = o => { for (const c of o.children) { if (c.isLight || c.isCamera) continue; if (keep.has(c)) { if (!front.includes(c)) walk(c); } else if (c.visible) { c.visible = false; hid.push(c); } } }; walk(this.scene);
      const auto = r.autoClear; r.autoClear = false; r.clearDepth(); r.render(this.scene, cam); r.autoClear = auto; for (const o of hid) o.visible = true;
    }
    const proj = cam.projectionMatrix.elements[5] * this.H / 2;                     // pixels per unit at distance 1, zoom included
    this.ao.m.uniforms.uProj.value = proj / 2; this.ao.run(r, this.aoA);
    const b = this.blur.m.uniforms, hw = this.aoA.width, hh = this.aoA.height;
    b.tAO.value = this.aoA.texture; b.uDir.value.set(1 / hw, 0); this.blur.run(r, this.aoB);
    b.tAO.value = this.aoB.texture; b.uDir.value.set(0, 1 / hh); this.blur.run(r, this.aoA);
    const line = this.line || 1;
    f.uPx.value.set(line / this.W, line / this.H); f.uUnit.value = this.unitPerPx();
    this.final.run(r, null); this.end();
  }
  /** craft units covered by one CSS pixel at the point the camera looks at */
  unitPerPx() { return 2 * Math.tan(this.camera.fov * Math.PI / 360) * (this.focus || 20) / this.h; }
  /** part number under a CSS-pixel position (0 = nothing) */
  pick(x, y) {
    const r = this.renderer, c = this.camera, pc = this.pickCam; pc.copy(c);
    const v = c.view && c.view.enabled ? c.view : { offsetX: 0, offsetY: 0 }; pc.setViewOffset(this.w, this.h, x + (v.offsetX || 0), y + (v.offsetY || 0), 1, 1);
    this.begin(); const swap = []; this.scene.traverse(o => { if (!o.isMesh) return; if (o.userData.noPick) { swap.push([o, null]); o.visible = false; } else { swap.push([o, o.material]); o.material = o.userData.pick || this.pickPart; } });
    r.setRenderTarget(this.pickRT); r.setClearColor(0, 0); r.clear(); r.render(this.scene, pc); r.readRenderTargetPixels(this.pickRT, 0, 0, 1, 1, this.pickBuf);
    for (const [o, m] of swap) m ? (o.material = m) : (o.visible = true);
    this.end();
    return this.pickBuf[2] ? this.pickBuf[0] + this.pickBuf[1] * 256 : 0;
  }
  pickMaterial(id) { return new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB((id % 256) / 255, Math.floor(id / 256) / 255, 1, THREE.LinearSRGBColorSpace), side: THREE.DoubleSide, toneMapped: false }); }
  dispose() { if (!this.shared) this.renderer.dispose(); this.rt.dispose(); this.aoA.dispose(); this.aoB.dispose(); this.pickRT.dispose(); }
}
