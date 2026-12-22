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
          void main(){ float s = vUv.y, f = abs(dot(normalize(vN), normalize(vV))), reach = .35 + .65 * uThrust;
            float body = pow(f, mix(1.5, 2.6, uCore)) * pow(clamp(1. - s / reach, 0., 1.), mix(1.3, 1.9, uCore)) * smoothstep(0., .03, s);
            float diamonds = .74 + .26 * sin(s * 44. - uTime * 30.), a = clamp(body * diamonds * smoothstep(.02, .35, uThrust) * mix(.85, 1.25, uCore), 0., 1.);
            vec3 c = mix(mix(vec3(.24, .03, .85), vec3(.55, .16, 1.25), 1. - s), vec3(1.2, .95, 1.9), uCore * pow(f, 2.) * (1. - s)); gl_FragColor = vec4(c, a); gInfo = vec4(0.); }` });
      const q = new THREE.Mesh(geo, m); q.rotation.x = -Math.PI / 2; q.position.set(x, y, z); q.scale.set(1, 1, flat); q.renderOrder = 7; q.userData.noPick = true; g.add(q);
    }
  };
  jet(0, .41, -2.76, .2, 2.7, .55); jet(.726, .135, -2.95, .085, 1.5, 1); jet(-.726, .135, -2.95, .085, 1.5, 1);
  return g;
}
