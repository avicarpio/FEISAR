/* ==========================================================
   FEISAR anatomy — the sixteen systems: what they are called, who makes them, what they do
   ========================================================== */
import * as M from './model.js';
// each file of parts is optional: a system whose model fails to load is left out, the rest still opens
const part = f => import(`./parts/${f}.js`).catch(e => { console.warn(`anatomy: parts/${f}.js`, e.message); return {}; });
const [{ buildKeel }, { buildThrust }, { buildSensors, buildTrim }, { buildCell, buildCanopy }, { buildArmacall, buildOutriggers, buildShield }, { buildEmitters, buildBank }, { buildCore, buildThermal }, { buildIntake }, { buildPods }, { buildHarness }] =
  await Promise.all(['keel', 'thrust', 'nose', 'cell', 'control', 'lift', 'core', 'air', 'pods', 'harness'].map(part));

const n = (v, d = 0) => v.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });

/** the story in five questions; choosing one lights the systems that answer it */
export const CHAPTERS = [
  { id: 'lift', name: 'Lift', ask: 'What holds it up?', text: 'The track does. Four coils in the belly push against magnets cast into every federal circuit. No fan, no wing: switch the coils off and it lands.' },
  { id: 'balance', name: 'Balance', ask: 'Why doesn’t it tip over?', text: 'A wheel behind the seat spins 700 times a second and refuses to tilt. Around it, a computer trims the field 4,000 times a second.' },
  { id: 'thrust', name: 'Thrust', ask: 'What drives it?', text: 'Air comes in behind the cockpit, magnets squeeze it, a clean fusion burn heats it, and it leaves by the tail at 9.6 kilometres a second.' },
  { id: 'survive', name: 'Survive', ask: 'What keeps the pilot alive?', text: 'A sealed cell inside a shell built to break around it, under glass that takes a hit, wrapped in a shield that spends the blow first.' },
  { id: 'body', name: 'Body', ask: 'What holds it all together?', text: 'One carbon-ceramic hull does the work of a frame. Everything bolts to seven rings; two wing pods carry the outer coils, the brakes and the guns’ recoil.' },
];

/** view: [azimuth°, elevation°, zoom]; tag: where its label hangs ('t'op or 'b'ottom row); lift: how it slides out when chosen */
export const SYSTEMS = [
  { id: 'sensors', no: 1, ch: 'balance', name: 'Nose sensors', city: 'Gothenburg', land: 'Sweden', build: buildSensors, view: [30, 14, 5.4], tag: 'b',
    text: 'A laser eye reads the track ahead. The computer knows about a crest before the pilot sees it, and has the lift ready in time.',
    facts: [['Looks ahead', '180 m'], ['Warning at top speed', '0.4 s'], ['Mass', `${M.kg('sensors')} kg`]] },
  { id: 'trim', no: 2, ch: 'balance', name: 'Levitron trim coils', city: 'Vienna', land: 'Austria', build: buildTrim, view: [56, 30, 5], at: [0, .2, 3.78], look: [0, .16, 3.5], tag: 't',
    text: 'Three small coils, one in the nose and one in each wingtip, nudge the craft faster than the big ones can. A sliding weight balances it for each pilot.',
    facts: [['Corrections', '400 a second'], ['Push, each', '0.62 kN'], ['Ballast', '12 kg']] },
  { id: 'armacall', no: 3, ch: 'balance', name: 'Armacall VII', city: 'Warsaw', land: 'Poland', build: buildArmacall, view: [50, 34, 4.6], tag: 't',
    text: 'The flight computer. Three identical cards vote on every order: how much current each coil gets, how far each brake opens, when the guns may fire.',
    facts: [['Field corrections', '4,000 a second'], ['That is one every', '11 cm at full speed'], ['Computers', '3, by majority']] },
  { id: 'cell', no: 4, ch: 'survive', name: 'Pilot cell', city: 'Lisbon', land: 'Portugal', build: buildCell, view: [50, 28, 3.3], tag: 't',
    text: 'The strongest part of the craft. The pilot lies back 38 degrees so the blood stays in the head: at full thrust every kilo weighs six.',
    facts: [['Push on the pilot', `${n(M.launchG, 1)} g`], ['Pilot with suit', `${M.SHIP.pilot} kg`], ['Cell', `${M.kg('cell')} kg`]] },
  { id: 'canopy', no: 5, ch: 'survive', name: 'Canopy', city: 'Torino', land: 'Italy', extra: 'Frame by Helsinki, Finland', panel: 'canopy', build: buildCanopy, view: [48, 22, 3], tag: 't',
    text: 'Nine panes of Italian glass in a Finnish frame. It opens in one piece, because it is the only way in and out.',
    facts: [['Panes', '9'], ['Opens', '62°'], ['Mass', `${M.kg('canopy')} kg`]] },
  { id: 'outriggers', no: 6, ch: 'body', name: 'Armacall outriggers', city: 'Warsaw', land: 'Poland', build: buildOutriggers, view: [64, 26, 4.2], at: [.63, .4, .1], look: [.62, .34, .34], tag: 'b',
    text: 'Two pulse cannons on arms beside the cockpit. The loops hanging under them collect a weapon each time the craft crosses a pad.',
    facts: [['Pulse', `${M.SHIP.pulseKJ} kJ`], ['Rate', `${M.SHIP.pulseHz} a second`], ['Mass, pair', `${M.kg('outriggers')} kg`]] },
  { id: 'emitters', no: 7, ch: 'lift', name: 'Field emitters', city: 'Delft', land: 'Netherlands', build: buildEmitters, view: [58, -12, 2.1], openView: [56, 32, 1.9], at: [.3, .1, 1.1], look: [.3, 0, .2], tag: 'b',
    text: `Two long coils in the keel and one under each roundel. Every ${n(M.halveCm)} cm of extra height halves their push, so a craft that bounces settles back by itself.`,
    facts: [['Hover height', `${n(M.SHIP.hoverNom, 2)} m`], ['Current, each', `${n(M.SHIP.iNom, 1)} kA`], ['Weight carried', `${n(M.MASS)} kg`]] },
  { id: 'bank', no: 8, ch: 'lift', name: 'Capacitor bank', city: 'Brussels', land: 'Belgium', build: buildBank, view: [62, 26, 4.4], at: [.68, .2, -.7], look: [.4, .14, -.66], tag: 'b',
    text: 'Four cells, one for each emitter. They give the punch a corner needs, and if the engine dies they hold the craft up long enough to land.',
    facts: [['Stored', `${n(M.bankKWh, 1)} kWh`], ['Hover without engine', `${n(M.hoverAlone, 1)} s`], ['Mass', `${M.kg('bank')} kg`]] },
  { id: 'core', no: 9, ch: 'balance', name: 'Tru-Fly™ core', city: 'Vienna', land: 'Austria', extra: 'Designed by Thomas Debenham', build: buildCore, view: [56, 24, 4.6], tag: 't',
    text: 'A 42 kg wheel in a vacuum, 700 turns a second. Like a spinning top it will not be tipped. This is the handling FEISAR is known for.',
    facts: [['Speed', `${n(M.SHIP.gyro.rpm)} rpm`], ['Angular momentum', `${n(M.gyroL)} N·m·s`], ['Spins up in', `${n(M.gyroSpin)} s`]] },
  { id: 'shield', no: 10, ch: 'survive', name: 'Garrett VR-9 shield', city: 'Athens', land: 'Greece', build: buildShield, view: [50, 34, 4.2], tag: 't',
    text: 'Throws a skin of charged air around the craft. It spends a hit before the hull has to, then takes two seconds to come back.',
    facts: [['One strike', `${n(M.SHIP.shieldMJ, 1)} MJ`], ['Recharge', `${n(M.SHIP.shieldMJ / M.SHIP.shieldMW, 1)} s`], ['Rated', '8 / 10']] },
  { id: 'intake', no: 11, ch: 'thrust', name: 'Intakes and compressor', city: 'Toulouse', land: 'France', build: buildIntake, view: [58, 30, 3.2], tag: 't',
    text: 'The two dark slots behind the cockpit swallow the air. A spark makes it conduct, and five magnets squeeze it without touching it.',
    facts: [['Air', `${n(M.airflow, 1)} kg a second`], ['Magnetic stages', '5'], ['Moving parts at speed', 'none']] },
  { id: 'thrust', no: 12, ch: 'thrust', name: 'Syrus thrust chambers', city: 'Toulouse', land: 'France', build: buildThrust, view: [60, 24, 2.7], tag: 't',
    text: 'Hydrogen meets boron and burns to plasma, with no radioactive waste. Most of it leaves by the centre nozzle; two small jets in the pods turn the craft.',
    facts: [['Thrust', `${n(M.THRUST)} kN`], ['Top speed', `${n(M.topSpeed())} km/h`], ['Fuel at full throttle', `40 g in ${n(M.cartridgeMin)} min`]] },
  { id: 'pods', no: 13, ch: 'body', name: 'Wing pods and airbrakes', city: 'Barcelona', land: 'Catalan Republic', extra: 'Starboard pod by Stuttgart, Germany', build: buildPods, view: [66, 30, 2.4], at: [1.05, .1, -2.1], look: [.6, .1, -1.8], tag: 'b',
    text: 'They carry the outer coils low and wide. The yellow hatches are the brakes: open the left one and the craft swings left, open both and it stops.',
    facts: [['Brake opens', '55°'], ['Slows at 600 km/h', '1.7 g'], ['Mass, pair', `${M.kg('pods')} kg`]] },
  { id: 'thermal', no: 14, ch: 'lift', name: 'Cold plant', city: 'Frankfurt', land: 'Germany', build: buildThermal, view: [60, 22, 4.8], tag: 'b',
    text: 'The coils only carry this much current near absolute zero. A metre away the engine runs hot enough to melt steel. This keeps them apart.',
    facts: [['Coils kept at', '40 K (−233 °C)'], ['Heat moved', '3.1 MW'], ['Mass with lines', `${M.kg('thermal')} kg`]] },
  { id: 'harness', no: 15, ch: 'lift', name: 'Lines and harness', city: 'Bremen', land: 'Germany', build: buildHarness, view: [58, 28, 1.7], at: [.42, .16, .75], look: [.1, .3, .5], tag: 'b',
    text: 'Yellow carries power, light blue carries cold, white carries orders. Power runs down the left side and orders down the right, so no single hit cuts both.',
    facts: [['Power', `${M.SHIP.tapMW} MW from the exhaust`], ['Data trunks', '3'], ['Clamped every', '25 cm']] },
  { id: 'keel', no: 16, ch: 'body', name: 'Monocoque', city: 'Västerås', land: 'Sweden', extra: 'Laid up in Barcelona', build: buildKeel, view: [54, 26, 1.35], at: [.5, .5, -.26], look: [0, .3, .9], tag: 'b',
    text: 'One carbon-ceramic hull does the work of a frame. Seven rings, each cut to the inside of the skin, take every bolt on the craft.',
    facts: [['Mass', `${M.kg('keel')} kg`], ['Length', `${n(M.SHIP.length, 2)} m`], ['Width', `${n(M.SHIP.beam, 2)} m`]] },
];
