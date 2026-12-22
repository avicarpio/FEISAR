/* ==========================================================
   FEISAR FX350 (2207) — the engineering model behind the anatomy
   Fiction, but every number the scene shows comes from here and agrees with the others
   (tools/anatomy-check.mjs proves it).

   Lift. Four field emitters push against the passive magnet lattice cast into every federal track. As in an
   Inductrack maglev the push dies away with height, F(h) = 4·F0·(I/Inom)²·e^(−2kh), k = 2π/λ, so the craft settles
   where it equals the weight: h = h0 + ln(I/Inom)/k.
   Thrust. Magnets squeeze ionised air into a hydrogen–boron chamber; a magnetic nozzle throws it out at 9.6 km/s.
   Top speed is where thrust equals drag, ½ρ·CdA·v².
   Balance. The Tru-Fly wheel's angular momentum L = I·ω resists roll.
   ========================================================== */
export const G0 = 9.80665, RHO = 1.225;
export const SHIP = {
  length: 9.6, beam: 4.03, height: 1.89,                    // m, measured on the craft model
  dry: 1180, pilot: 82, lambda: 2.4, hoverNom: 1.2, stand: .8, iNom: 2.4, emitters: 4, fieldVolts: 600,
  thrustMain: 54, thrustPod: 12, exhaust: 9.6, cdA: .62,
  gyro: { mass: 42, radius: .18, rpm: 42000, motorKW: 550 }, bank: { cells: 4, kWhEach: 4.65 },
  tapMW: 12, fuelMgS: 8.9, cartridgeG: 40, shieldMJ: 6, shieldMW: 3.2, pulseKJ: 40, pulseHz: 8, brakeArea: .64,
  airL: 4, airBar: 300, breath: 16,                         // the pilot's bottle: litres, bar, litres a minute
};
/** mass budget: [kg, m from the nose] per system */
export const MASSES = {
  sensors: [[30, .55]], trim: [[18, 1.35], [12, 2.05], [8, 8.6]], armacall: [[32, 3.45]], cell: [[74, 5.05]], canopy: [[44, 5.15]], outriggers: [[34, 5.75]],
  emitters: [[72, 4.82], [64, 7.72]], bank: [[104, 6.6]], core: [[84, 6.5]], shield: [[36, 7.5]], intake: [[58, 6.9]], thrust: [[160, 8], [44, 8.75]], pods: [[104, 8]], thermal: [[48, 7.4]], keel: [[154, 5.6]],
};
export const kg = id => MASSES[id].reduce((s, [m]) => s + m, 0);
export const MASS = SHIP.dry + SHIP.pilot, WEIGHT_KN = MASS * G0 / 1000, K = 2 * Math.PI / SHIP.lambda;
export const THRUST = SHIP.thrustMain + 2 * SHIP.thrustPod;
export const hoverGap = i => Math.max(SHIP.stand, i > 0 ? SHIP.hoverNom + Math.log(i / SHIP.iNom) / K : 0);
export const I_LIFTOFF = SHIP.iNom * Math.exp(-K * (SHIP.hoverNom - SHIP.stand));
export const topSpeed = (share = 1) => Math.sqrt(2 * THRUST * share * 1000 / (RHO * SHIP.cdA)) * 3.6;                        // km/h
export const airflow = THRUST / SHIP.exhaust;                                                                             // kg/s
export const jetMW = .5 * airflow * (SHIP.exhaust * 1000) ** 2 / 1e6;
export const gyroL = .5 * SHIP.gyro.mass * SHIP.gyro.radius ** 2 * SHIP.gyro.rpm * 2 * Math.PI / 60;                       // N·m·s
export const gyroSpin = .5 * .5 * SHIP.gyro.mass * SHIP.gyro.radius ** 2 * (SHIP.gyro.rpm * 2 * Math.PI / 60) ** 2 / (SHIP.gyro.motorKW * 1000);   // s
export const bankKWh = SHIP.bank.cells * SHIP.bank.kWhEach;
export const fieldMW = SHIP.emitters * SHIP.iNom * SHIP.fieldVolts / 1000;
export const hoverAlone = bankKWh * 3.6 / fieldMW;                                                                         // s of hover with the engine dead
export const airMin = SHIP.airL * SHIP.airBar / SHIP.breath;                                                               // minutes of breathing air
export const rimSpeed = SHIP.gyro.radius * SHIP.gyro.rpm * 2 * Math.PI / 60;                                              // m/s
export const halveCm = Math.LN2 / (2 * K) * 100;                                                                           // extra height that halves the push
export const launchG = THRUST / WEIGHT_KN;
export const cartridgeMin = SHIP.cartridgeG * 1000 / SHIP.fuelMgS / 60;
export const EMITTER_X = [3.87, 5.76, 7.72, 7.72];
export const centreOfMass = () => { let m = SHIP.pilot, x = SHIP.pilot * 5.2; for (const l of Object.values(MASSES)) for (const [a, b] of l) { m += a; x += a * b; } return x / m; };
