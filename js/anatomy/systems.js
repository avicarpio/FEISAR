/* ==========================================================
   FEISAR anatomy — the sixteen systems: what they are called, who makes them, what they do
   ========================================================== */
import * as M from './model.js';
// a file that fails to load gets one more try; if it fails again the whole scene falls back (boot.js)
const part = f => import(`./parts/${f}.js`).catch(() => new Promise(ok => setTimeout(ok, 900)).then(() => import(`./parts/${f}.js?again`)));
const [{ buildKeel }, { buildThrust }, { buildSensors, buildTrim }, { buildCell, buildCanopy }, { buildArmacall, buildOutriggers, buildShield }, { buildEmitters, buildBank }, { buildCore, buildThermal }, { buildIntake }, { buildPods }, { buildHarness }] =
  await Promise.all(['keel', 'thrust', 'nose', 'cell', 'control', 'lift', 'core', 'air', 'pods', 'harness'].map(part));

const n = (v, d = 0) => v.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });

/** the story in five questions; choosing one lights the systems that answer it */
export const CHAPTERS = [
  { id: 'lift', name: 'Lift', ask: 'What holds it up?', text: 'The track does. Four emitters push against magnets cast into every league circuit: two in the keel, each a row of six coils, and one round coil in each wing. Pilots call it anti-gravity. Engineers call it magnets, and the pilots do not listen.' },
  { id: 'balance', name: 'Balance', ask: 'Why doesn’t it tip over?', text: 'A wheel behind the seat spins 700 times a second and refuses to tilt. At the same time a computer adjusts the lift 4,000 times a second.' },
  { id: 'thrust', name: 'Thrust', ask: 'What drives it?', text: 'Air comes in behind the cockpit, magnets squeeze it, hydrogen and boron fuse and heat it to plasma, and it leaves by the tail at 9.6 kilometres a second.' },
  { id: 'survive', name: 'Survive', ask: 'What keeps the pilot alive?', text: 'A sealed cell inside a shell built to break around it, under glass that takes a hit, wrapped in a shield that takes the blow first.' },
  { id: 'body', name: 'Body', ask: 'What holds it all together?', text: 'The skin does. One carbon-ceramic hull carries the load, and seven rings inside it keep its shape. Two wing pods hold the outer coils, the brakes and the steering jets.' },
];

/** plain: what it is, on the drawing; name: what its makers call it, on the card; view: [azimuth°, elevation°, zoom]; tag: where its label hangs ('t'op or 'b'ottom row); lift: how it slides out when chosen */
export const SYSTEMS = [
  { id: 'sensors', no: 1, ch: 'balance', plain: 'Nose sensors', name: 'Nose sensors', city: 'Gothenburg', land: 'Sweden', build: buildSensors, view: [30, 14, 5.4], tag: 'b',
    text: 'A laser eye reads the track ahead. The computer knows about a crest before the pilot sees it, and has the lift ready in time.',
    facts: [['Looks ahead', '180 m'], ['Warning at top speed', '0.4 s'], ['Mass', `${M.kg('sensors')} kg`]] },
  { id: 'trim', no: 2, ch: 'balance', plain: 'Trim coils', name: 'Levitron trim coils', city: 'Vienna', land: 'Austria', build: buildTrim, view: [56, 30, 5], at: [0, .2, 3.78], look: [0, .16, 3.5], tag: 't',
    text: 'Three small coils, this one in the nose and one in each wingtip, nudge the craft faster than the big ones can. A sliding weight balances it for each pilot.',
    facts: [['Corrections', '400 a second'], ['Push, each', '0.62 kN'], ['Ballast', '12 kg']] },
  { id: 'armacall', no: 3, ch: 'balance', plain: 'Flight computer', name: 'Armacall VII', city: 'Warsaw', land: 'Poland', build: buildArmacall, view: [50, 34, 4.6], tag: 't',
    text: 'The flight computer. Three identical cards vote on every order: how much current each coil gets, how far each brake opens, when the guns may fire.',
    facts: [['Field corrections', '4,000 a second'], ['That is one every', '11 cm at full speed'], ['Computers', '3, and two must agree']] },
  { id: 'cell', no: 4, ch: 'survive', plain: 'Pilot', name: 'Pilot cell', city: 'Lisbon', land: 'Portugal', build: buildCell, view: [50, 28, 3.3], at: [.12, .78, .28], tag: 't',
    text: 'The strongest part of the craft. The pilot lies back 38 degrees so the blood stays in the head: at full thrust every kilo weighs six.',
    facts: [['Push on the pilot', `${n(M.launchG, 1)} g`], ['Pilot with suit', `${M.SHIP.pilot} kg`], ['Cell', `${M.kg('cell')} kg`]] },
  { id: 'canopy', no: 5, ch: 'survive', plain: 'Canopy', name: 'Canopy', city: 'Torino', land: 'Italy', extra: 'Frame by Helsinki, Finland', panel: 'canopy', build: buildCanopy, view: [48, 22, 3.8], at: [.12, .66, 1.42], tag: 't',
    text: 'Nine panes of Italian glass in a Finnish frame. It opens in one piece, because it is the only way in and out.',
    facts: [['Panes', '9'], ['Opens', '62°'], ['Mass', `${M.kg('canopy')} kg`]] },
  { id: 'outriggers', no: 6, ch: 'body', plain: 'Cannons', name: 'Armacall outriggers', city: 'Warsaw', land: 'Poland', build: buildOutriggers, view: [64, 26, 4.2], at: [.63, .4, .1], look: [.62, .34, .34], tag: 'b',
    text: 'Two pulse cannons on arms beside the cockpit. The loops hanging under them collect a weapon each time the craft crosses a pad.',
    facts: [['Pulse', `${M.SHIP.pulseKJ} kJ`], ['Rate', `${M.SHIP.pulseHz} a second`], ['Mass, pair', `${M.kg('outriggers')} kg`]] },
  { id: 'emitters', no: 7, ch: 'lift', plain: 'Lift coils', name: 'AG field emitters', city: 'Delft', land: 'Netherlands', build: buildEmitters, view: [58, -12, 2.1], openView: [56, 32, 1.9], at: [1.19, -.03, -1.53], look: [.3, 0, .2], tag: 'b',
    text: `Two in the keel, each a row of six coils, and one round coil in each wing. Every ${n(M.halveCm)} cm of extra height halves their push, so a craft that bounces settles back by itself.`,
    facts: [['Hover height', `${n(M.SHIP.hoverNom, 2)} m`], ['Current, each', `${n(M.SHIP.iNom, 1)} kA`], ['Weight carried', `${n(M.MASS)} kg`]] },
  { id: 'bank', no: 8, ch: 'lift', plain: 'Capacitors', name: 'Capacitor bank', city: 'Brussels', land: 'Belgium', build: buildBank, view: [62, 26, 4.4], at: [.68, .2, -.82], look: [.4, .14, -.66], tag: 'b',
    text: 'Four cells, one for each emitter. They give the extra current a corner needs, and if the engine dies they hold the craft up long enough to land.',
    facts: [['Stored', `${n(M.bankKWh, 1)} kWh`], ['Hover without engine', `${n(M.hoverAlone, 1)} s`], ['Mass', `${M.kg('bank')} kg`]] },
  { id: 'core', no: 9, ch: 'balance', plain: 'Balance wheel', name: 'Tru-Fly™ core', city: 'Vienna', land: 'Austria', extra: 'Designed by Thomas Debenham', build: buildCore, view: [56, 24, 4.6], tag: 't',
    text: 'A 42 kg wheel in a vacuum, 700 turns a second. Like a spinning top it will not let the craft roll over. The trim coils look after the nose. This is the handling FEISAR is known for.',
    facts: [['Speed', `${n(M.SHIP.gyro.rpm)} rpm`], ['Rim speed', `${n(M.rimSpeed)} m/s`], ['Spins up in', `${n(M.gyroSpin)} s`]] },
  { id: 'shield', no: 10, ch: 'survive', plain: 'Shield', name: 'Garrett VR-9 shield', city: 'Athens', land: 'Greece', build: buildShield, view: [50, 34, 4.2], tag: 't',
    text: 'Throws a skin of charged air around the craft. It takes the hit instead of the hull, then needs two seconds to come back.',
    facts: [['One strike', `${n(M.SHIP.shieldMJ, 1)} MJ`], ['Recharge', `${n(M.SHIP.shieldMJ / M.SHIP.shieldMW, 1)} s`], ['League rating', '8 / 10']] },
  { id: 'intake', no: 11, ch: 'thrust', plain: 'Intakes', name: 'Intakes and compressor', city: 'Toulouse', land: 'France', build: buildIntake, view: [58, 30, 3.2], at: [.36, .5, -.94], tag: 't',
    text: 'The two dark slots behind the cockpit swallow the air. A spark makes it conduct, and five magnets squeeze it without touching it.',
    facts: [['Air', `${n(M.airflow, 1)} kg a second`], ['Magnetic stages', '5'], ['Moving parts that squeeze', 'none']] },
  { id: 'thrust', no: 12, ch: 'thrust', plain: 'Engine', name: 'Syrus thrust chambers', city: 'Toulouse', land: 'France', build: buildThrust, view: [60, 24, 2.7], at: [.24, .44, -2.02], tag: 't',
    text: 'Hydrogen and boron fuse and heat the air to plasma, with no radioactive waste. The two small bottles on its side hold all the fuel. Most of the jet leaves by the centre nozzle; two small ones in the wings turn the craft.',
    facts: [['Thrust', `${n(M.THRUST)} kN`], ['Top speed', `${n(M.topSpeed())} km/h`], ['Fuel at full throttle', `40 g in ${n(M.cartridgeMin)} min`]] },
  { id: 'pods', no: 13, ch: 'body', plain: 'Wing pods', name: 'Wing pods and airbrakes', city: 'Barcelona', land: 'Catalan Republic', extra: 'Starboard pod by Stuttgart, Germany', build: buildPods, view: [66, 30, 2.4], at: [1.05, .1, -2.1], look: [.6, .1, -1.8], tag: 'b',
    text: 'They carry the outer coils low and wide. The yellow hatches are the brakes: open the left one and the craft swings left, open both and it stops.',
    facts: [['Brake opens', '55°'], ['Slows at 600 km/h', '1.7 g'], ['Mass, pair', `${M.kg('pods')} kg`]] },
  { id: 'thermal', no: 14, ch: 'lift', plain: 'Cooling', name: 'Cold plant', city: 'Frankfurt', land: 'Germany', build: buildThermal, view: [60, 22, 4.8], at: [.06, .16, -.58], tag: 'b',
    text: 'The coils are superconductors: they only work when very cold. Two circuits share this tray, a cold one for the coils and a hot one that takes the heat of the engine to the wings.',
    facts: [['Coils kept at', '40 K (−233 °C)'], ['Engine heat to radiators', '3.1 MW'], ['Mass with lines', `${M.kg('thermal')} kg`]] },
  { id: 'harness', no: 15, ch: 'lift', plain: 'Cables and pipes', name: 'Lines and harness', city: 'Bremen', land: 'Germany', build: buildHarness, view: [58, 28, 1.7], at: [.42, .16, 1.55], look: [.1, .3, .5], tag: 'b',
    text: 'Yellow carries power, light blue cold, orange heat, white orders. Power runs down the left side and orders down the right, so no single hit cuts both.',
    facts: [['Power', `${M.SHIP.tapMW} MW from the exhaust`], ['Data trunks', '3'], ['Clamped every', '25 cm']] },
  { id: 'keel', no: 16, ch: 'body', plain: 'Hull', name: 'Monocoque', city: 'Västerås', land: 'Sweden', extra: 'Laid up in Barcelona', build: buildKeel, view: [54, 26, .93], at: [0, 1.0, -1.97], look: [.35, .3, 1.5], tag: 't',
    text: 'The skin carries the load. Seven rings and a few tubes keep its shape and give everything a place to bolt to.',
    facts: [['Mass', `${M.kg('keel')} kg`], ['Length', `${n(M.SHIP.length, 2)} m`], ['Width', `${n(M.SHIP.beam, 2)} m`]] },
];
