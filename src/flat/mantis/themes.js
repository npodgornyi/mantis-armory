// The six finishes of the MANTIS M-07. Order is also the order of the finish rail:
// MANTIS, SCORCHED, BLACKOUT, POLAR, ORCHID, GOLD. Every finish changes the painted coat, the metal,
// the wall, the light shafts and the pieces that come fitted by default.
import { RAMPS, ramp } from './look.js';

const theme = (name, dot, ramps, more) => ({ name, dot, ...more, ramps: { ...RAMPS, ...Object.fromEntries(Object.entries(ramps).map(([k, v]) => [k, ramp(v)])) } });

const GUN = '0b0d10 15191e 21272e 303841 45505c 667482 9dabb7';
const RUBBER = '06080a 0c0f12 151a1f 232a31 343e47 515d69 7f8b96';
const STEEL = '11171d 232e37 3a4955 5c6e7c 8799a7 bccbd4 f0f5f6';
const BRASS = '2e190c 5b3213 8e521d be7d2d e6b24e f8db8b fff5da';
const LAMP = '3a1806 702d0b a84812 d96b1c f3942c ffc05a ffeea8';

export const THEMES = [
  theme('MANTIS', '#73d465', {
    coat: '0b2114 153d24 255c32 3c8140 61a84a 96cf5a d6ef85', gun: GUN, rubber: RUBBER, steel: STEEL, brass: BRASS,
    red: '2c080d 5c111c 8c1e27 c53033 e25a44 f89170 ffe4d4', lamp: LAMP, bone: '2a2720 514b3a 83795c b4a983 dbceaa f3e8c9 fffbea',
  }, {
    loadout: ['laser'], burn: '#baff76', ray: [0.72, 1, 0.8], dot: '#73d465', ui: ['#173d27', '#84e27655', '#c6f5a6'],
    wall: { floor: '#123323', far: '#071810', line: '#020b07', lineStrength: 0.58, word: 'MANTIS', wordInk: '#6cc65c' },
  }),
  theme('SCORCHED', '#de9a3d', {
    coat: '2a1a0e 4a2d15 71471d 9b6528 c48738 dbb05b f4d590', gun: GUN, rubber: RUBBER, steel: STEEL, brass: BRASS,
    red: '33140a 671f0f 9e2b13 cf411d ec602c ff8b4d ffd49b', lamp: LAMP, bone: '2a231b 524435 83704f b49e75 d9c79c f2e4c2 fff8e0',
  }, {
    loadout: ['prism', 'laser'], burn: '#ffb24f', ray: [1, 0.84, 0.58], dot: '#de9a3d', ui: ['#4a2e12', '#ffc56955', '#ffe2a3'],
    wall: { floor: '#3a2713', far: '#1a1008', line: '#090402', lineStrength: 0.56, word: 'SCORCHED', wordInk: '#e4a343' },
  }),
  theme('BLACKOUT', '#e33b34', {
    coat: '07080a 0e1013 171a1e 23272c 343a41 535b65 8c96a2', gun: '040506 090a0c 111316 1b1e22 292d33 434952 717b85',
    rubber: '030304 070708 0b0c0e 111214 191b1e 292c30 474d54', steel: '08090a 101214 1a1c20 282b31 3b4048 666d78 b4bbc5',
    brass: '24170d 4a2e16 73481e 9d6728 c58b3e e4b866 f7e5a5', red: '3a0608 6d0b0d a71310 e0211a ff3b28 ff7452 ffd1b4',
    lamp: '3a0608 6d0b0d a71310 e0211a ff3b28 ff7452 ffd1b4', bone: '1d1d1b 3c3b35 666252 938d73 bdb698 e4ddc3 fff9e5',
  }, {
    loadout: ['suppressor', 'light'], burn: '#ff5a3c', ray: [1, 0.62, 0.56], dot: '#e33b34', ui: ['#44141b', '#ff6c5a55', '#ffc6b8'],
    wall: { floor: '#381017', far: '#180609', line: '#090203', lineStrength: 0.6, word: 'BLACKOUT', wordInk: '#ff483b' },
  }),
  theme('POLAR', '#69bfe3', {
    coat: '24333c 415a66 688792 98b7c1 c3d9df e7f2f4 ffffff', gun: '0d1722 172939 273e52 3e596d 5d798d 8aa6b6 c5d8e2',
    rubber: '0a1016 131c24 1d2a35 2c3c49 415566 5e7687 93a7b5', steel: '121a21 23313c 3c5362 5e7a8b 8ca7b7 bfd2dc f4fafc',
    brass: BRASS, red: '3a0c0d 701517 a5221f db3527 fa5a3b ff8e64 ffd7b2', lamp: LAMP, bone: '2a2c2e 55595c 8a8f91 b6b9ba dadbda f1f1ec ffffff',
  }, {
    loadout: ['prism', 'suppressor'], burn: '#9be8ff', ray: [0.8, 0.93, 1], dot: '#69bfe3', ui: ['#1c425a', '#8bd8fa55', '#c8f3ff'],
    wall: { floor: '#1d3f55', far: '#0a1d2b', line: '#030b12', lineStrength: 0.58, word: 'POLAR', wordInk: '#8ed8ef' },
  }),
  theme('ORCHID', 'linear-gradient(135deg, #ffb0dd, #a994ff 40%, #84dcff 70%, #d8ffd0)', {
    coat: '372e57 5d5180 8d82ac b6aecd d5d1e9 eeecfa ffffff', gun: '211d3b 36305b 514b7a 6a6592 8686ad a7a8c8 d7d8ee',
    rubber: '120f22 1e1a31 2e2947 423c5e 5d5679 7e7898 b1acc6', steel: '1a1b2f 2c3048 454b68 646d8c 8b96b3 b9c2d9 eef3ff',
    brass: '3a2944 6c4b76 a17ba7 d6add0 f1d3e7 fff1fb ffffff', red: '3a0f2e 751a48 b52b6f e24187 fb6da5 ff9dc4 ffe5f0',
    lamp: '3a1d3b 75335d b35b86 e188a4 f5b5b9 ffd9c7 fff5e8', bone: '2a2540 4c4466 7e7598 b2aace d8d2e8 f0edf7 ffffff',
  }, {
    loadout: ['laser', 'light'], burn: '#ef9bff', ray: [1, 0.82, 1], dot: 'linear-gradient(135deg, #ffb0dd, #a994ff 40%, #84dcff 70%, #d8ffd0)', film: true, ui: ['#3a2457', '#d79bff55', '#f0cfff'],
    wall: { floor: '#2b1842', far: '#120a21', line: '#06030c', lineStrength: 0.58, word: 'ORCHID', wordInk: '#dc86f1' },
  }),
  theme('GOLD', '#e9bd39', {
    coat: '2b1b05 55370a 875d11 b88519 d9aa2b f2cf53 fff1a1', gun: '07130d 102419 1d3524 2e4c32 446644 678b67 9fb89d',
    rubber: '0b0e0a 151a13 22291f 303b2c 46523f 63705b 929d87', steel: '191a11 322f1c 544f2b 807841 abb279 d7d5a0 f6f3d1',
    brass: '3a2406 6f480c a56c12 d3921d edb937 fbdf74 fff8c2', red: '35140a 6f260d a83b11 d9561c f1782b ffa458 ffdca8',
    lamp: LAMP, bone: '2e291c 5a4e36 8f7b54 bfac7a e2d2a4 f7edcf fffbef',
  }, {
    loadout: ['drum', 'light'], burn: '#ffd557', ray: [1, 0.89, 0.5], dot: '#e9bd39', ui: ['#5c460d', '#ffe17655', '#fff0ad'],
    wall: { floor: '#6b5315', far: '#2d2207', line: '#0d0902', lineStrength: 0.55, word: 'GOLD', wordInk: '#ffe46b' },
  }),
];
