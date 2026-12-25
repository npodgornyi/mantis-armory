// The armory's editorial layer: six finishes, the manual, and the numbers.
// Kept apart from the scene so copy can change without floating a shader.

export const FINISHES = [
  {
    name: 'MANTIS',
    kicker: 'VERDANT STANDARD',
    tagline: 'The last thing they never see.',
    desc: 'Five greens hunting in the same direction. A woodland-issue coat that lets the terrain do the talking — and leaves nothing behind but a memory.',
    accent: '#b9f07d',
    hi: '#e3ffc2',
    deep: '#20361f',
    swatch: '#6d9f5b',
    swatch2: '#d4f5a9',
  },
  {
    name: 'SCORCHED',
    kicker: 'DESERT ISSUE',
    tagline: 'Built for the heat that breaks the rest.',
    desc: 'Sun-baked sand ceramic over high-temp steel. A hard-light prism optic and a 58 °C rating — because the desert does not negotiate.',
    accent: '#ffc06e',
    hi: '#ffe4b8',
    deep: '#3b2a16',
    swatch: '#b98543',
    swatch2: '#ffe0ac',
  },
  {
    name: 'BLACKOUT',
    kicker: 'NIGHT OPERATIONS',
    tagline: 'No glint. No trail. No second chance.',
    desc: 'Vantablack ceramic, signal-red accents and a whisper of a report. Suppressed, lamp-equipped, for the hours nobody talks about.',
    accent: '#ff665b',
    hi: '#ffc0b7',
    deep: '#3b1417',
    swatch: '#17171b',
    swatch2: '#ff4f45',
  },
  {
    name: 'POLAR',
    kicker: 'ARCTIC ISSUE',
    tagline: 'White out. Never out of place.',
    desc: 'Glacier-white ceramic over cold-forged steel. Frosted glass, pale-blue light, certified down to −40 °C.',
    accent: '#a8ddff',
    hi: '#e3f6ff',
    deep: '#17303e',
    swatch: '#d9e5e8',
    swatch2: '#64caff',
  },
  {
    name: 'ORCHID',
    kicker: 'CHROMATIC SERIES',
    tagline: 'No two angles. No two answers.',
    desc: 'A pearlescent thin-film finish that turns colour with every degree of rotation. Limited to 240 rifles, each numbered.',
    accent: '#e4a6ff',
    hi: '#f7e0ff',
    deep: '#33203e',
    swatch: '#c98cff',
    swatch2: '#8ce7ff',
  },
  {
    name: 'GOLD',
    kicker: "COMMANDER'S EDITION",
    tagline: 'Earned, never issued.',
    desc: '24-karat PVD over a 60-round drum, with enough gold to make a room go quiet. The last word in the M-07 family.',
    accent: '#ffe06a',
    hi: '#fff5b8',
    deep: '#3b3112',
    swatch: '#dcb73f',
    swatch2: '#fff0a0',
  },
];

// The signature first-seen attachments of each finish. Kept in step with the scene's THEMES[i].loadout.
// Shell merges them gently with the live state (the scene has the last word).
export const SIGNATURE_LOADOUT = [
  ['laser'],
  ['prism', 'laser'],
  ['suppressor', 'light'],
  ['prism', 'suppressor'],
  ['laser', 'light'],
  ['drum', 'light'],
];

export const LOADOUT_LABELS = {
  laser: { label: 'LASER', title: 'Laser module' },
  light: { label: 'LIGHT', title: 'Weapon light' },
  suppressor: { label: 'SUPP.', title: 'Suppressor' },
  prism: { label: 'PRISM', title: 'Prism optic' },
  drum: { label: 'DRUM', title: '60-round drum' },
};

export const DEFAULT_VIEWS = ['HERO', 'RECEIVER', 'MUZZLE', 'BROADSIDE'];

export const SPECS = [
  ['DESIGNATION', 'M-07 MANTIS'],
  ['CLASS', 'Modular carbine'],
  ['CALIBRE', '6.8×43 mm SPC'],
  ['ACTION', 'Short-stroke gas piston · rotating bolt'],
  ['OVERALL LENGTH', '840 mm extended / 635 mm folded'],
  ['BARREL', '368 mm cold-hammer forged · 1:7 in'],
  ['MASS', '3.18 kg dry'],
  ['CYCLE', '720 rpm'],
  ['FEED', '30-rd steel / 60-rd drum'],
  ['EFFECTIVE RANGE', '600 m'],
  ['FINISH', 'Cerakote · PVD · pearlescent film'],
  ['SERIAL', 'M07-0026'],
];

export const MANUAL = {
  eyebrow: 'M-07 · FIELD MANUAL · REV. 04',
  title: 'The instrument',
  lede:
    'The M-07 was never designed to be seen. It was designed to be remembered. Sixty-one parts, one short-stroke piston, and an obsession with the half-second before anything happens.',
  body:
    'Built around a 368 mm cold-hammer-forged barrel, the M-07 puts thirty rounds into a palm-sized group at six hundred metres — then disappears behind a fern. Every screw is captive, every surface is deliberate. Six finishes are six different answers to the same question.',
  notes: [
    ['01', 'The quiet part', 'A short-stroke gas piston rides above the bore, keeping carbon out of the receiver. The result is a rifle that runs clean, hot or cold.'],
    ['02', 'The half-second', 'Balance sits directly over the firing hand. Bringing the muzzle up is not a movement; it is a correction.'],
    ['03', 'The last part', 'No two finishes share a loadout. Every colour is a different way to answer the same problem.'],
  ],
  disclaimer:
    'M-07 is a fictional instrument, drawn in real time as pixel art in three dimensions. No licence is required to admire it. All six finishes, sounds and words are original.',
  credit: 'After the pixel-art film by @azygod. Built on the dotta-experiments engine by @dottermon (MIT).',
};
