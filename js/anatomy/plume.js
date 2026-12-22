/* The three jets: soft sheath and pale core, painted as ink on the light page (additive light would vanish). */
import * as THREE from 'three';
import { U } from './stage.js';

export function buildPlumes() {
  const g = new THREE.Group();
  const jet = (x, y, z, r, len, flat) => {
    for (const core of [0, 1]) {
      const geo = new THREE.CylinderGeometry(r * (core ? .12 : .25), r * (core ? .55 : 1), len * (core ? .62 : 1), 40, 28, true); geo.translate(0, len * (core ? .31 : .5), 0);
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: U.uTime, uThrust: U.uThrust, uCore: { value: core } },
        vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
        fragmentShader: `layout(location = 1) out highp vec4 gInfo; uniform float uTime, uThrust, uCore; varying vec2 vUv; varying vec3 vN, vV;
          void main(){ float s = vUv.y, f = abs(dot(normalize(vN), normalize(vV))), reach = .3 + .7 * uThrust, q = clamp(1. - s / reach, 0., 1.);
            // shock diamonds stand still in the jet, one after the other, and shrink towards the end
            float d = abs(fract(s * 7. - .28) - .5) * 2., shock = smoothstep(.55, 1., 1. - d) * q, run = .88 + .12 * sin(s * 60. - uTime * 34.);
            float sheath = mix(pow(f, .9), pow(1. - f, 1.4) * 1.3, .45) * pow(q, .75), heart = pow(f, 1.8) * pow(q, 1.1) * (.62 + .9 * shock);
            float a = clamp(mix(sheath * .86, heart * 1.35, uCore) * run * smoothstep(.02, .35, uThrust), 0., 1.);
            vec3 c = mix(mix(vec3(.10, .01, .62), vec3(.34, .05, 1.05), q), mix(vec3(.85, .55, 1.7), vec3(1.5, 1.35, 1.9), max(shock, q * q)), uCore); gl_FragColor = vec4(c, a); gInfo = vec4(0.); }` });
      const q = new THREE.Mesh(geo, m); q.rotation.x = -Math.PI / 2; q.position.set(x, y, z); q.scale.set(1, 1, flat); q.renderOrder = 7; q.userData.noPick = true; g.add(q);
    }
  };
  jet(0, .41, -2.62, .19, 3.4, .55); jet(.726, .135, -2.86, .08, 2.0, 1); jet(-.726, .135, -2.86, .08, 2.0, 1);
  return g;
}
