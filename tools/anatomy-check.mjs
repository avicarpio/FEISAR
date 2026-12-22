// node tools/anatomy-check.mjs — the FX350's numbers must agree with each other
import * as M from '../js/anatomy/model.js';
const rows = [
  ['dry mass', Object.keys(M.MASSES).reduce((s, k) => s + M.kg(k), 0), M.SHIP.dry, .5],
  ['centre of mass over centre of lift (m)', M.centreOfMass(), M.EMITTER_X.reduce((a, b) => a + b) / 4, .02],
  ['lift at the nominal hover (kN)', M.WEIGHT_KN, 12.376, .01], ['liftoff current (kA)', M.I_LIFTOFF, .842, .002],
  ['breathing air (min)', M.airMin, M.cartridgeMin, .5], ['rim speed (m/s)', M.rimSpeed, 790, 3],
  ['top speed (km/h)', M.topSpeed(), 1632, 1], ['angular momentum (N·m·s)', M.gyroL, 2993, 2], ['spin-up (s)', M.gyroSpin, 12, .3],
  ['hover on the bank (s)', M.hoverAlone, 11.6, .1], ['height that halves the push (cm)', M.halveCm, 13.2, .1], ['airflow (kg/s)', M.airflow, 8.1, .05], ['jet power (MW)', M.jetMW, 374, 1], ['launch (g)', M.launchG, 6.3, .05],
];
let bad = 0; for (const [k, v, want, tol] of rows) { const ok = Math.abs(v - want) <= tol; bad += !ok; console.log(ok ? 'ok ' : 'BAD', k.padEnd(42), v.toFixed(3), ok ? '' : `expected ${want}`); }
process.exit(bad ? 1 : 0);
