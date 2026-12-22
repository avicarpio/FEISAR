/* FEISAR fan site — data
   Ship names, leagues, stats and technical data from the Wipeout games
   (via Wipeout Central / Fandom). Prices are fictional, and so are the FX350's engineering figures:
   those come from js/anatomy/model.js. */
window.FEISAR = (() => {
  const IMG = 'assets/ships/';

  // dots: of the oldest craft only small pictures exist, so they are printed as dots of one colour (tools/archive_prints.py)
  const SHIPS = [
    {
      id: 'speed', code: 'AGRC-S', name: 'FEISAR Speed', league: 'AGRC', year: 2048, game: 'Wipeout 2048', cls: 'Speed class',
      img: IMG + 'speed.webp',
      desc: 'Sublime handling for anyone starting out in anti-gravity racing. A consummate all-rounder that catches the competition through the corners.',
      stats: [['Speed', 8, 10], ['Handling', 7, 10], ['Shield', 4, 10], ['Firepower', 6, 10]],
      tech: [['Class', 'Speed'], ['Championship', 'Anti-Gravity Racing Championship'], ['Status', 'Entry-level federal issue']],
      pilots: ['Ami Nakajima'], price: 186500000,
    },
    {
      id: 'agility', code: 'AGRC-A', name: 'FEISAR Agility', league: 'AGRC', year: 2048, game: 'Wipeout 2048', cls: 'Agility class',
      img: IMG + 'agility.webp',
      desc: 'Trades a little top-end speed for extra manoeuvrability. Hyper-dynamic airbrakes make it ideal for the most technical circuits.',
      stats: [['Speed', 5, 10], ['Handling', 9, 10], ['Shield', 6, 10], ['Firepower', 7, 10]],
      tech: [['Class', 'Agility'], ['Airbrakes', 'Hyper-dynamic'], ['Best for', 'Technical circuits · Zone']],
      pilots: ['Ami Nakajima'], price: 192800000,
    },
    {
      id: 'fighter', code: 'AGRC-F', name: 'FEISAR Fighter', league: 'AGRC', year: 2048, game: 'Wipeout 2048', cls: 'Fighter class',
      img: IMG + 'fighter.webp',
      desc: 'The all-rounder FEISAR spirit with an added punch. A heavy-weapons variant: the hero craft of the AGRC era.',
      stats: [['Speed', 5, 10], ['Handling', 6, 10], ['Shield', 8, 10], ['Firepower', 8, 10]],
      tech: [['Class', 'Fighter'], ['Role', 'Heavy weapons / Combat'], ['Status', 'Hero craft, AGRC']],
      pilots: ['Ami Nakajima'], price: 214000000,
    },
    {
      id: 'prototype', code: 'AGRC-P', name: 'FEISAR Prototype', league: 'AGRC', year: 2048, game: 'Wipeout 2048', cls: 'Prototype class',
      img: IMG + 'prototype.webp',
      desc: 'An experimental fuel system that charges from speed pads. Every pad raises its top speed, beyond the stated speed class of any race.',
      stats: [['Speed', 11, 10], ['Handling', 7, 10], ['Shield', 4, 10], ['Firepower', 6, 10]],
      tech: [['Class', 'Prototype · Speed'], ['Trait', 'Speed-pad charged top speed'], ['Reset', 'New lap · heavy impact']],
      pilots: ['Classified'], price: null,
    },
    {
      id: 'ls5600', code: 'LS-5600', name: 'LS-5600 Mk.IV', league: 'F3600', year: 2052, game: 'Wipeout', cls: 'F3600 League',
      img: IMG + 'ls5600-dots.webp', dots: true,
      desc: 'Twin side-mounted mid-size engines with enhanced quad fins. The slowest craft of its season, and the most powerful engine on the grid.',
      stats: [['Speed', 3, 10], ['Thrust', 8, 10], ['Handling', 10, 10], ['Shield', 3, 10]],
      tech: [['Engine', 'Syrus 2800 Mk.II'], ['Configuration', '2 × 1,400 bhp · super reheat'], ['Stabilisers', 'Pro-Am SR320'], ['Braking', 'Airflow 220 SRBS'], ['Weapons', 'FEISAR 4 Armacall Computer']],
      pilots: ['Sofia de la Rente', 'Paul Jackson'], price: 148900000,
    },
    {
      id: 'f5000', code: 'F5000', name: 'FEISAR F5000', league: 'F5000', year: 2097, game: 'Wipeout 2097 · Wipeout 64', cls: 'F5000 League',
      img: IMG + 'f5000-dots.webp', dots: true,
      desc: 'Excellent turning ability and easy to control. Most circuits can be flown without touching the airbrakes.',
      stats: [['Speed', 3, 10], ['Thrust', 6, 10], ['Handling', 7, 10], ['Shield', 6, 10]],
      tech: [['Aerodynamics', '7 / 10'], ['Hull', 'Single-hull design'], ['Rating', 'Beginner']],
      pilots: ['FEISAR F5000 squad'], price: 231600000,
    },
    {
      id: 'f7200', code: 'F7200', name: 'FEISAR F7200', league: 'F7200', year: 2116, game: 'Wipeout 3', cls: 'F7200 League',
      img: IMG + 'f7200-dots.webp', dots: true,
      desc: 'The strongest thrust of all and shields equal to the toughest on the grid. Off the mark so quickly a wall barely slows it.',
      stats: [['Speed', 1, 5], ['Thrust', 5, 5], ['Handling', 4, 5], ['Shield', 4, 5]],
      tech: [['Thrust', 'Class leading'], ['Shield', 'Joint strongest, F7200'], ['Rating', 'Beginner']],
      pilots: ['FEISAR F7200 squad'], price: 268400000,
    },
    {
      id: 'ls59', code: 'LS-59', name: 'LS-59', league: 'F9000', year: 2160, game: 'Wipeout Fusion', cls: 'F9000 League',
      img: IMG + 'ls59-dots.webp', dots: true, champion: true,
      desc: 'Excellent lateral stability engineering. The craft that carried Daniel Johnson and FEISAR to the 2164 AG Racing League title.',
      stats: [['Speed', 5, 6], ['Thrust', 3, 6], ['Handling', 5, 6], ['Shield', 5, 6]],
      tech: [['Engine', '1800 RamJet Special™'], ['Stabilisers', 'Levitron Technology Corp. V100'], ['Braking', 'Air-Flow Research 44'], ['Weapons', 'Armacall VII'], ['Shield', 'Garrett VR-7'], ['Top speed', '1,062 → 1,572 km/h'], ['Mass', '1,187 kg']],
      dims: '12.0 × 5.9 × 2.4 m', pilots: ['Daniel Johnson', 'Carlos Beneto'], price: 342700000,
    },
    {
      id: 'fx300', code: 'FX300', name: 'FEISAR FX300', league: 'FX300', year: 2197, game: 'Wipeout Pure', cls: 'FX300 League',
      img: IMG + 'fx300-dots.webp', dots: true,
      desc: 'You know where you are with a FEISAR. A benchmark combination of agility and reliability, tested in late 2196.',
      stats: [['Speed', 2, 5], ['Thrust', 4, 5], ['Handling', 5, 5], ['Shield', 3, 5]],
      tech: [['Development', '2194 — 2196'], ['Chassis', 'Agile · high thrust'], ['Best for', 'Technical circuits']],
      pilots: ['FEISAR FX300 squad'], price: 418500000,
    },
    {
      id: 'fx350', code: 'FX350/400', name: 'FEISAR FX350', league: 'FX350 · FX400', year: 2207, game: 'Wipeout Pulse · Wipeout HD', cls: 'FX350 / FX400',
      img: IMG + 'fx350-craft.webp',
      desc: 'The best-handling race chassis of the FX350 and FX400 series. Four field emitters hold its 1,262 kg at 1.2 metres above the track, and it turns in before you have finished asking.',
      stats: [['Speed', 7, 10], ['Thrust', 8, 10], ['Handling', 10, 10], ['Shield', 8, 10]],
      tech: [['Design', 'Torino, Italy'], ['Engineering', 'Västerås, Sweden'], ['Composites', 'Barcelona, Catalan Republic'], ['Thrust', 'Syrus chambers · 78 kN'], ['Top speed', '1,632 km/h'], ['Mass', '1,262 kg'], ['Balance', 'Tru-Fly™ core']],
      size: ['9.6 m', '4.03 m', '1.89 m'],                         // drawn as a plan from three sides
      pilots: ['Riley Webb'], price: 524000000,
    },
    {
      id: 'fury', code: 'FX350 FURY', name: 'FX350 Fury', league: 'FX350 Fury', year: 2207, game: 'Wipeout HD Fury', cls: 'Fury upgrade',
      img: IMG + 'fury.webp',
      desc: 'A much-needed speed boost and a thrust upgrade, with the same lightning reflexes. A considerable threat on any circuit.',
      stats: [['Speed', 8, 10], ['Thrust', 8.5, 10], ['Handling', 10, 10], ['Shield', 8, 10]],
      tech: [['Upgrade', 'Fury package'], ['Speed', '+1 over FX350'], ['Thrust', '+0.5 over FX350']],
      pilots: ['Riley Webb'], price: 611900000,
    },
  ];

  // the twelve headquarters, in the order the map visits them. part: what the city builds (js/anatomy/systems.js), pictured in assets/parts/
  const HQS = [
    { city: 'Västerås', land: 'Sweden', lon: 16.54, lat: 59.61, op: true, part: 'keel', makes: 'Hull and final assembly', text: 'Operational headquarters for 2207. Every part arrives here, and leaves as one craft.' },
    { city: 'Amsterdam', land: 'Netherlands', lon: 4.9, lat: 52.37, left: true, part: 'emitters', makes: 'Lift coils', text: 'Drawn in Amsterdam, wound in Delft. Four of them hold the craft 1.2 metres above the track.' },
    { city: 'Brussels', land: 'Belgium', lon: 4.35, lat: 50.85, left: true, part: 'bank', makes: 'Capacitors', text: 'Extra power for the hard corners. If the engine dies, they hold the craft up long enough to land.' },
    { city: 'Paris', land: 'France', lon: 2.35, lat: 48.86, left: true, sum: '€157bn', makes: 'The money', text: 'Budget, shares and federal bonds. This is what Europe has put into the research since 2197.' },
    { city: 'Lisbon', land: 'Portugal', lon: -9.14, lat: 38.72, part: 'cell', makes: 'Pilot cell', text: 'The strongest part of the craft, and the academy that trains the person inside it.' },
    { city: 'Barcelona', land: 'Catalan Republic', lon: 2.17, lat: 41.39, part: 'pods', makes: 'Wing pods', text: 'Carbon-ceramic shells for the outer coils, the airbrakes and the jets that turn the craft.' },
    { city: 'Toulouse', land: 'France', lon: 1.44, lat: 43.6, left: true, part: 'thrust', makes: 'Syrus engine', text: '78 kN of thrust from hydrogen and boron, with no radioactive waste.' },
    { city: 'Torino', land: 'Italy', lon: 7.69, lat: 45.07, part: 'canopy', makes: 'Design and canopy', text: 'The studio that drew the craft and its colours. It also cuts the nine panes of the canopy.' },
    { city: 'Frankfurt', land: 'Germany', lon: 8.68, lat: 50.11, part: 'thermal', makes: 'Cold plant', text: 'The lift coils only work at −233 °C. This tray keeps them there, right beside the engine.' },
    { city: 'Vienna', land: 'Austria', lon: 16.37, lat: 48.21, part: 'core', makes: 'Balance wheel', text: '42 kg in a vacuum, turning 700 times a second. It is why a FEISAR handles like nothing else.' },
    { city: 'Warsaw', land: 'Poland', lon: 21.01, lat: 52.23, part: 'armacall', makes: 'Flight computer', text: 'Three identical cards vote on every move, 4,000 times a second. Two have to agree.' },
    { city: 'Athens', land: 'Greece', lon: 23.73, lat: 37.98, left: true, part: 'shield', makes: 'Shield', text: 'A skin of charged air around the craft. It takes the hit instead of the hull.' },
  ];

  // the star outside the twelve: only for those who look for it
  const LEFT = { city: 'London', land: 'United Kingdom', lon: -0.13, lat: 51.51, makes: 'Nothing', text: 'Left us to bring back Icaras. We kept the seat warm.' };

  // livery: the colours of the craft each of them flew: ground, edge and band
  const PILOTS = [
    { name: 'Ami Nakajima', league: 'AGRC', years: '2048 to 2050', ship: 'agility', note: 'First name on the wall', text: 'Raced all three: the Speed, the Agility and the Fighter.', livery: ['#f2d21b', '#ffffff', '#1c7fa6'] },
    { name: 'Sofia de la Rente', league: 'F3600', years: '2052', ship: 'ls5600', note: 'Once round the world, non-stop', text: 'The first woman to do it in an anti-gravity craft.', livery: ['#241d9c', '#e8d81f', '#d0137c'] },
    { name: 'Paul Jackson', league: 'F3600', years: '2052', ship: 'ls5600', note: 'The other LS-5600', text: 'Flew the slowest craft of its season, and took the corners faster than anyone.', livery: ['#e8d81f', '#d0137c', '#1f1a8c'] },
    { name: 'Carlos Beneto', league: 'F9000', years: '2160 to 2164', ship: 'ls59', note: '17 medals. None of them gold', text: '“I am the lead and will be for all recorded time.” He was second pilot.', livery: ['#23439a', '#e3c51d', '#122049'] },
    { name: 'Daniel Johnson', league: 'F9000', years: '2160 to 2164', ship: 'ls59', note: 'Rookie in 2160. Champion in 2164', text: 'The pilot who brought the title home to Europe.', livery: ['#ffcc00', '#ffffff', '#0047bb'] },
    { name: 'Riley Webb', league: 'FX400', years: '2207', ship: 'fx350', note: 'Pilot and team boss', text: 'Gives the orders, then flies them. In the craft you launched here.', livery: ['#2f9fe0', '#ffffff', '#f2b51d'] },
  ];

  // research, year by year: billions of euros, what they bought, and where to see it (part: js/anatomy/systems.js, ship: the spec sheet)
  const YEARS = [
    { bn: 9.4, text: 'Racing is back, and so are we: the FX300 starts its first season.', ship: 'fx300' },
    { bn: 10.1, text: 'Vienna spins up the balance wheel: 700 turns a second, in a vacuum.', part: 'core' },
    { bn: 10.8, text: 'Toulouse fuses hydrogen and boron. No radioactive waste.', part: 'thrust' },
    { bn: 11.6, text: 'Frankfurt keeps a coil at −233 °C, right beside the engine.', part: 'thermal' },
    { bn: 12.9, text: 'Magnets squeeze the air on its way in. No blades, nothing to break.', part: 'intake' },
    { bn: 13.8, text: 'Three computers vote on every move, 4,000 times a second.', part: 'armacall' },
    { bn: 15.1, text: 'Trim coils correct the nose 400 times a second.', part: 'trim' },
    { bn: 16.4, text: 'Barcelona puts the outer coils inside the wings.', part: 'pods' },
    { bn: 17.2, text: 'Lisbon seals the pilot cell. The craft may break. The pilot may not.', part: 'cell' },
    { bn: 18.7, text: 'Athens brings a broken shield back in two seconds.', part: 'shield' },
    { bn: 21.3, text: 'All of it in one craft: the FX350. Handling, ten out of ten.', ship: 'fx350' },
  ].map((y, i) => ({ year: 2197 + i, ...y }));

  return { SHIPS, HQS, LEFT, PILOTS, YEARS };
})();
