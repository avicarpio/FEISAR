/* FEISAR fan site — data
   Ship names, leagues, stats and technical data from the Wipeout games
   (via Wipeout Central / Fandom). Prices are fictional, and so are the FX350's engineering figures:
   those come from js/anatomy/model.js. */
window.FEISAR = (() => {
  const IMG = 'assets/ships/';

  // small: width in pixels of a picture that is too small to be enlarged; it is shown as a print from the archive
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
      img: IMG + 'ls5600.webp', small: 320,
      desc: 'Twin side-mounted mid-size engines with enhanced quad fins. The slowest craft of its season, and the most powerful engine on the grid.',
      stats: [['Speed', 3, 10], ['Thrust', 8, 10], ['Handling', 10, 10], ['Shield', 3, 10]],
      tech: [['Engine', 'Syrus 2800 Mk.II'], ['Configuration', '2 × 1,400 bhp · super reheat'], ['Stabilisers', 'Pro-Am SR320'], ['Braking', 'Airflow 220 SRBS'], ['Weapons', 'FEISAR 4 Armacall Computer']],
      pilots: ['Sofia de la Rente', 'Paul Jackson'], price: 148900000,
    },
    {
      id: 'f5000', code: 'F5000', name: 'FEISAR F5000', league: 'F5000', year: 2097, game: 'Wipeout 2097 · Wipeout 64', cls: 'F5000 League',
      img: IMG + 'f5000.webp', small: 230,
      desc: 'Excellent turning ability and easy to control. Most circuits can be flown without touching the airbrakes.',
      stats: [['Speed', 3, 10], ['Thrust', 6, 10], ['Handling', 7, 10], ['Shield', 6, 10]],
      tech: [['Aerodynamics', '7 / 10'], ['Hull', 'Single-hull design'], ['Rating', 'Beginner']],
      pilots: ['FEISAR F5000 squad'], price: 231600000,
    },
    {
      id: 'f7200', code: 'F7200', name: 'FEISAR F7200', league: 'F7200', year: 2116, game: 'Wipeout 3', cls: 'F7200 League',
      img: IMG + 'f7200.webp', small: 260,
      desc: 'The strongest thrust of all and shields equal to the toughest on the grid. Off the mark so quickly a wall barely slows it.',
      stats: [['Speed', 1, 5], ['Thrust', 5, 5], ['Handling', 4, 5], ['Shield', 4, 5]],
      tech: [['Thrust', 'Class leading'], ['Shield', 'Joint strongest, F7200'], ['Rating', 'Beginner']],
      pilots: ['FEISAR F7200 squad'], price: 268400000,
    },
    {
      id: 'ls59', code: 'LS-59', name: 'LS-59', league: 'F9000', year: 2160, game: 'Wipeout Fusion', cls: 'F9000 League',
      img: IMG + 'ls59.webp', small: 260, champion: true,
      desc: 'Excellent lateral stability engineering. The craft that carried Daniel Johnson and FEISAR to the 2164 AG Racing League title.',
      stats: [['Speed', 5, 6], ['Thrust', 3, 6], ['Handling', 5, 6], ['Shield', 5, 6]],
      tech: [['Engine', '1800 RamJet Special™'], ['Stabilisers', 'Levitron Technology Corp. V100'], ['Braking', 'Air-Flow Research 44'], ['Weapons', 'Armacall VII'], ['Shield', 'Garrett VR-7'], ['Top speed', '1,062 → 1,572 km/h'], ['Mass', '1,187 kg']],
      dims: '12.0 × 5.9 × 2.4 m', pilots: ['Daniel Johnson', 'Carlos Beneto'], price: 342700000,
    },
    {
      id: 'fx300', code: 'FX300', name: 'FEISAR FX300', league: 'FX300', year: 2197, game: 'Wipeout Pure', cls: 'FX300 League',
      img: IMG + 'fx300.webp', small: 260,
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
      tech: [['Design', 'Torino, Italy'], ['Engineering', 'Västerås, Sweden'], ['Composites', 'Barcelona, Catalan Republic'], ['Thrust', 'Syrus chambers · 78 kN'], ['Top speed', '1,632 km/h'], ['Mass', '1,262 kg'], ['Galactic engineer', 'Nyla Ostrander-Vey']],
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

  // helmet: colours of the shell, its stripe and its lower edge, from the livery of the craft
  const PILOTS = [
    { name: 'Ami Nakajima', league: 'AGRC', years: '2048 — 2050', note: 'AGRC lead pilot', ship: 'agility', result: 'Flew the Speed, the Agility and the Fighter', helmet: ['#f2d21b', '#1c7fa6', '#20242c'] },
    { name: 'Sofia de la Rente', league: 'F3600', years: '2052', note: 'LS-5600 Mk.IV', ship: 'ls5600', result: 'Opened the F3600 years', helmet: ['#1f1a8c', '#e8d81f', '#d0137c'] },
    { name: 'Paul Jackson', league: 'F3600', years: '2052', note: 'LS-5600 Mk.IV', ship: 'ls5600', result: 'Opened the F3600 years', helmet: ['#e8d81f', '#d0137c', '#1f1a8c'] },
    { name: 'Carlos Beneto', league: 'F9000', years: '2160 — 2164', note: '"I am the real lead pilot"', ship: 'ls59', result: 'In the team that won the 2164 title', helmet: ['#23439a', '#e3c51d', '#14224d'] },
    { name: 'Daniel Johnson', league: 'F9000', years: '2160 — 2164', note: '2164 Pilots\' Champion', gold: true, ship: 'ls59', result: '1st · AG Racing League 2164', helmet: ['#ffcc00', '#ffffff', '#0a1530'] },
    { name: 'Riley Webb', league: 'FX400', years: '2207', note: 'Races the FX350 and the FX400', ship: 'fx350', result: 'Flies the craft you can launch here', helmet: ['#2f9fe0', '#ffffff', '#f2b51d'] },
  ];

  return { SHIPS, HQS, PILOTS };
})();
