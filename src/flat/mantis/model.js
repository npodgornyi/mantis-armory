// The MANTIS M-07: x along the barrel (muzzle at +x), y up, z to the right-hand side, about 27 mm to a unit.
// A long modular carbine built from named groups so the same geometry can be assembled, exploded, fired and dressed.
import * as THREE from 'three/webgpu';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { ID } from './look.js';

const TAU = Math.PI * 2;
export const BORE = 1.29, MUZZLE = 9.56, CAN = 12.42, BACK = -6.26;
export const BEAM = new THREE.Vector3(6.47, 2.13, 0), LAMP = new THREE.Vector3(7.04, 0.43, 0), PORT = new THREE.Vector3(1.46, 1.33, 0.48), PIVOT = new THREE.Vector3(-0.97, 0.22, 0), PANE = { x: 1.08, y: 2.56, h: 0.36, w: 0.385 };

// What is held by what: these travel wherever their holder goes.
export const PARENT = {
  muzzle: 'barrel', blade: 'trigger', padFoot: 'pad', drumHub: 'mag', drumBelt: 'mag',
  holoBase: 'holo', holoKnob: 'holo', holoCell: 'holo', holoScrewsR: 'holo', holoScrewsL: 'holo',
  prismBase: 'prism', prismKnob: 'prism', prismLens: 'prism',
  laserHead: 'laser', laserMount: 'laser', lightHead: 'light', lightMount: 'light',
  canNut: 'can', canRing: 'can', canCore: 'can', baffles: 'can',
};

let part = 0;
export class Parts {
  constructor() { this.kinds = {}; }
  next() { part++; return this; }
  add(kind, geo, ramp, { bias = 0, aux = null, crease = 0.6 } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone(); const p = g.attributes.position, uv = g.attributes.uv, n = p.count, A = new Float32Array(n * 3), O = new Float32Array(n * 3), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i); O.set([ID[ramp], bias, part % 97], i * 3); A.set(aux ? aux(v, uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0) : [v.x, v.y, v.z], i * 3); }
    for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
    g = toCreasedNormals(g, crease); g.setAttribute('aux', new THREE.BufferAttribute(A, 3)); g.setAttribute('tone', new THREE.BufferAttribute(O, 3)); (this.kinds[kind] ||= []).push(g); return this;
  }
  finish() { return Object.entries(this.kinds).map(([kind, list]) => [kind, mergeGeometries(list)]); }
}

function outline(pts, path = new THREE.Shape()) {
  const n = pts.length, V = pts.map(([x, y]) => new THREE.Vector2(x, y));
  pts.forEach(([, , r = 0], i) => {
    const p = V[i], a = V[(i + n - 1) % n], b = V[(i + 1) % n], go = (q) => (i ? path.lineTo(q.x, q.y) : path.moveTo(q.x, q.y));
    if (!r) return go(p); const A = a.clone().sub(p), B = b.clone().sub(p); go(p.clone().addScaledVector(A.normalize(), r)); const e = p.clone().addScaledVector(B.normalize(), r); path.quadraticCurveTo(p.x, p.y, e.x, e.y);
  });
  path.closePath(); return path;
}
const winding = (pts) => { let s = 0; pts.forEach(([x, y], i) => { const [u, v] = pts[(i + 1) % pts.length]; s += x * v - u * y; }); return s; };
export function slab(pts, z0, z1, { b = 0.03, holes = [], curve = 5 } = {}) {
  if (z0 > z1) [z0, z1] = [z1, z0]; const s = outline(winding(pts) < 0 ? [...pts].reverse() : pts); for (const h of holes) s.holes.push(outline(winding(h) > 0 ? [...h].reverse() : h, new THREE.Path()));
  return new THREE.ExtrudeGeometry(s, { depth: z1 - z0 - b * 2, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1, curveSegments: curve }).translate(0, 0, z0 + b);
}
export const box = (x0, x1, y0, y1, z0, z1, b = 0.02) => slab([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1, { b });
export const disc = (x, y, r, z0, z1, { b = 0.02, n = 18 } = {}) => slab(Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * r, y + Math.sin((i / n) * TAU) * r]), z0, z1, { b });
export const turned = (list, y, { z = 0, n = 26 } = {}) => new THREE.LatheGeometry(list.map(([x, r]) => new THREE.Vector2(Math.max(r, 1e-4), x)), n).rotateZ(-Math.PI / 2).translate(0, y, z);
const around = (v, u) => [u, v.x, 1];
const coil = ([x0, y0], [x1, y1], r, turns, wire) => { const l = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0), pts = Array.from({ length: turns * 10 + 1 }, (_, i) => new THREE.Vector3((i / (turns * 10)) * l, Math.cos((i / 10) * TAU) * r, Math.sin((i / 10) * TAU) * r)); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 12, wire, 5).rotateZ(a).translate(x0, y0, 0); };

// a pin or screw from the side s: a head with a slot, standing proud of the receiver
const screw = (P, x, y, r, z0, z1, s, ramp = 'steel') => {
  P.next().add('metal', disc(x, y, r, z0 * s, z1 * s, { n: 14, b: 0.012 }), ramp, { bias: 0.04 });
  P.add('flat', box(x - r * 0.66, x + r * 0.66, y - 0.014, y + 0.014, (z1 - 0.004) * s, (z1 + 0.004) * s, 0.001), 'rubber', { bias: 0.05 });
};

const FONT = {
  A: '111101111101101', B: '110101110101110', C: '111100100100111', D: '110101101101110', E: '111100110100111', F: '111100110100100', G: '111100101101111', H: '101101111101101', I: '111010010010111', J: '001001001101111', K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '111101101101101', O: '111101101101111', P: '111101111100100', R: '110101110101101', S: '111100111001111', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010', Z: '111001010100111',
  0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111', '-': '000000111000000', '.': '000000000000010',
};
const glyphs = (P, text, cx, cy, z, cell, s, ramp, bias = 0) => { const wide = text.length * 4 - 1; [...text].forEach((c, k) => [...(FONT[c] || '')].forEach((on, i) => { if (on !== '1') return; const x = (k * 4 + (i % 3) - wide / 2) * cell * s, y = (2.5 - Math.floor(i / 3)) * cell; P.add('glyph', new THREE.BoxGeometry(cell, cell, 0.02).translate(cx + x + (cell / 2) * s, cy + y - cell / 2, z * s), ramp, { bias }); })); };
const stick = (P, rows, cx, cy, z, cell, s, ink) => { const w = rows[0].length; P.next(); rows.forEach((r, j) => [...r].forEach((c, i) => { if (ink[c]) P.add('matte', new THREE.BoxGeometry(cell, cell, 0.02).translate(cx + (i + 0.5 - w / 2) * cell * s, cy + (rows.length / 2 - j - 0.5) * cell, z * s), ink[c][0], { bias: ink[c][1] }); })); };

const EMBLEM = [
  '....c.....c....',
  '.....c...c.....',
  '....ccc.ccc....',
  '...ccccccccc...',
  '..ccccccccccc..',
  '..cckccccckcc..',
  '..cckkccckkcc..',
  '...ccckkkccc...',
  '....ccccccc....',
  '.....ccccc.....',
  '......ccc......',
  '.......c.......',
];
const EMBLEM_INK = { c: ['bone', 0.34], k: ['rubber', 0.03] };

export function forge() {
  const G = {}, on = (name) => (G[name] ||= new Parts()), both = (f) => { f(1); f(-1); };
  let P = on('upper');

  // ---- upper receiver: the green shell between the stock and handguard
  P.next().add('coat', slab([[-2.88, 0.93], [-2.88, 1.53], [-2.72, 1.66], [2.16, 1.66], [2.36, 1.5], [2.36, 0.96], [2.12, 0.9]], -0.44, 0.44, { b: 0.075 }), 'coat', { bias: 0.02 });
  P.next().add('metal', slab([[-2.8, 0.9], [-2.8, 0.99], [2.19, 0.99], [2.28, 0.9]], -0.455, 0.455, { b: 0.02 }), 'gun', { bias: 0.04 });
  P.next().add('metal', slab([[-2.98, 1.02], [-2.98, 1.58], [-2.87, 1.7], [-2.72, 1.66], [-2.72, 0.94]], -0.35, 0.35, { b: 0.04 }), 'gun', { bias: 0.02 });
  // shallow pressed side panel lines and a couple of rivets
  both((s) => P.next().add('metal', slab([[-2.45, 1.04], [2.02, 1.04], [2.02, 1.1], [-2.45, 1.1]], 0.44 * s, 0.452 * s, { b: 0.008 }), 'gun', { bias: 0.08 }));

  // ---- lower receiver: magwell, trigger housing, rear tang
  P = on('lower');
  P.next().add('coat', slab([[-2.87, 0.32], [-2.87, 1.0], [2.28, 1.0], [2.28, 0.72], [1.3, 0.72], [1.16, 0.18], [1.03, 0.05], [0.05, 0.05], [-0.03, 0.16], [-1.55, 0.16], [-1.73, 0.24], [-2.32, 0.24], [-2.52, 0.32], [-2.68, 0.32], [-2.87, 0.43]], -0.44, 0.44, { b: 0.07 }), 'coat', { bias: -0.02 });
  P.next().add('metal', slab([[0.02, 0.04], [1.05, 0.04], [1.115, 0.25], [1.01, 0.33], [0.08, 0.33], [0.0, 0.12]], -0.475, 0.475, { b: 0.05 }), 'gun', { bias: 0.02 });
  both((s) => {
    P.next().add('coat', slab([[1.52, 0.77], [2.18, 0.77], [2.18, 0.86], [1.52, 0.86]], 0.438 * s, 0.454 * s, { b: 0.008 }), 'lamp', { bias: 0.02 });
  });
  P.next(); glyphs(P, '6.8 SPC', 1.86, 0.6, 0.45, 0.031, 1, 'bone', 0.18);
  P.next().add('metal', box(1.28, 2.3, 0.21, 0.27, -0.2, 0.2, 0.02), 'gun', { bias: 0.04 });

  // ---- top picatinny rail over receiver + handguard
  P = on('railTop');
  P.next().add('metal', box(-2.63, 7.86, 1.64, 1.74, -0.27, 0.27, 0.018), 'gun', { bias: 0.03 });
  for (let x = -2.48; x < 7.8; x += 0.215) P.add('metal', new THREE.BoxGeometry(0.125, 0.16, 0.32).translate(x, 1.81, 0), 'gun', { bias: 0.09 });
  P.next().add('metal', box(-2.66, -2.4, 1.58, 1.72, -0.3, 0.3, 0.02), 'steel', { bias: -0.06 });

  // ---- lower accessory rail under the handguard
  P = on('railBottom');
  P.next().add('metal', box(2.98, 7.26, 0.675, 0.78, -0.22, 0.22, 0.02), 'gun', { bias: 0.02 });
  for (let x = 3.1; x < 7.2; x += 0.22) P.add('metal', new THREE.BoxGeometry(0.12, 0.125, 0.27).translate(x, 0.625, 0), 'gun', { bias: 0.02 });

  // ---- handguard: vented M-LOK shell, twin side walls with real holes
  P = on('handguard');
  const mlok = []; for (let i = 0; i < 7; i++) { const x = 2.72 + i * 0.68; mlok.push([[x + 0.05, 1.07], [x + 0.54, 1.07], [x + 0.60, 1.13], [x + 0.60, 1.29], [x + 0.54, 1.35], [x + 0.05, 1.35], [x, 1.29], [x, 1.13]]); }
  const holes2 = [3.05, 4.35, 5.65, 6.95].map((x) => Array.from({ length: 8 }, (_, i) => [x + Math.cos((i / 8) * TAU) * 0.09, 0.9 + Math.sin((i / 8) * TAU) * 0.09]));
  both((s) => P.next().add('coat', slab([[2.36, 0.74], [2.36, 1.62], [2.48, 1.7], [7.7, 1.7], [7.94, 1.55], [7.94, 0.92], [7.8, 0.76]], 0.38 * s, 0.48 * s, { b: 0.04, holes: [...mlok, ...holes2] }), 'coat', { bias: 0.01 }));
  P.next().add('coat', box(2.4, 7.87, 1.5, 1.65, -0.39, 0.39, 0.02), 'coat', { bias: 0.06 });
  P.next().add('coat', box(2.4, 7.87, 0.74, 0.9, -0.39, 0.39, 0.02), 'coat', { bias: -0.04 });
  P.next().add('coat', slab([[7.78, 0.8], [7.96, 0.92], [7.96, 1.52], [7.78, 1.65]], -0.43, 0.43, { b: 0.04 }), 'coat', { bias: 0.02 });
  both((s) => P.next().add('coat', slab([[7.7, 1.14], [7.8, 1.14], [7.8, 1.42], [7.7, 1.42]], 0.43 * s, 0.454 * s, { b: 0.008 }), 'lamp', { bias: 0.02 }));

  // ---- barrel, gas block and muzzle brake
  P = on('barrel');
  P.next().add('metal', turned([[7.84, 0.2], [8.0, 0.24], [8.62, 0.24], [9.02, 0.25], [9.02, 0.2]], BORE, { n: 22 }), 'steel', { bias: -0.02, aux: around });
  P.next().add('matte', slab([[8.0, 0.98], [8.35, 0.98], [8.35, 1.5], [8.2, 1.6], [8.05, 1.5], [8.0, 1.32]], -0.28, 0.28, { b: 0.03 }), 'gun', { bias: 0.04 });
  P.next().add('metal', turned([[7.9, 0.07], [8.05, 0.09], [8.58, 0.09], [8.58, 0.07]], 1.55, { n: 14 }), 'steel', { bias: 0.04 });
  P = on('muzzle');
  P.next().add('metal', turned([[8.96, 0.25], [9.02, 0.34], [9.12, 0.36], [9.18, 0.27], [9.27, 0.27], [9.29, 0.39], [9.49, 0.42], [9.56, 0.36], [9.56, 0.19]], BORE, { n: 18 }), 'gun', { bias: 0.02 });
  both((s) => { for (const x of [9.24, 9.36]) P.next().add('flat', box(x, x + 0.085, BORE - 0.085, BORE + 0.085, 0.34 * s, 0.39 * s, 0.004), 'rubber', { bias: 0.08 }); });

  // ---- the bolt carrier and its charging handle (called slide by the motion code)
  P = on('slide');
  P.next().add('metal', box(-2.55, 1.9, 1.05, 1.5, -0.24, 0.24, 0.02), 'steel', { bias: -0.1 });
  P.next().add('metal', box(1.04, 1.98, 1.14, 1.51, 0.43, 0.476, 0.014), 'steel', { bias: 0.02 });
  P.next().add('flat', box(1.24, 1.52, 1.27, 1.295, 0.474, 0.481, 0.002), 'rubber', { bias: 0.02 });
  P.next().add('matte', slab([[-3.02, 1.2], [-2.86, 1.2], [-2.8, 1.28], [-2.8, 1.56], [-3.02, 1.56]], -0.48, 0.48, { b: 0.035 }), 'gun', { bias: 0.02 });
  P.next().add('matte', box(-3.14, -2.96, 1.24, 1.52, -0.22, 0.22, 0.02), 'rubber', { bias: 0.03 });

  // ---- ejection port plate
  P = on('port');
  P.next().add('metal', slab([[0.34, 1.03], [0.34, 1.62], [2.08, 1.62], [2.2, 1.52], [2.2, 1.03]], 0.436, 0.444, { b: 0.014 }), 'gun', { bias: 0.05 });
  P.next().add('flat', box(0.48, 2.08, 1.09, 1.57, 0.443, 0.455, 0.003), 'rubber', { bias: 0.05 });

  // ---- the badge: dark plate, mantis emblem and MANTIS wordmark, both sides
  for (const s of [1, -1]) {
    P = on(s > 0 ? 'badgeR' : 'badgeL');
    P.next().add('metal', slab([[-0.88, 0.3], [-0.88, 1.33], [-0.78, 1.4], [0.58, 1.4], [0.72, 1.28], [0.72, 0.46], [0.6, 0.3]], 0.432 * s, 0.476 * s, { b: 0.035 }), 'gun', { bias: 0.06 });
    P.next().add('metal', box(-0.92, 0.76, 1.36, 1.42, 0.44 * s, 0.482 * s, 0.012), 'steel', { bias: -0.04 });
    P.next(); stick(P, EMBLEM, -0.04, 0.95, 0.488, 0.045, s, EMBLEM_INK);
    P.next(); glyphs(P, 'MANTIS', -0.04, 0.47, 0.488, 0.056, s, 'bone', 0.26);
    P.next().add('coat', box(-0.82, -0.66, 0.36, 0.43, 0.478 * s, 0.484 * s, 0.004), 'lamp', { bias: 0.04 });
  }

  // ---- stock: buffer tube, top beam, butt block, rubber butt pad, cheek rest and skeleton strut
  P = on('buffer');
  P.next().add('metal', turned([[-4.7, 0.24], [-4.62, 0.3], [-4.2, 0.3], [-4.12, 0.34], [-4.02, 0.34], [-3.98, 0.24], [-3.02, 0.24], [-2.92, 0.34], [-2.83, 0.34], [-2.83, 0.2]], 1.24, { n: 22 }), 'gun', { bias: 0.02 });
  P.next().add('metal', turned([[-3.08, 0.33], [-3.02, 0.42], [-2.88, 0.42], [-2.84, 0.34]], 1.24, { n: 22 }), 'steel', { bias: -0.03 });
  P = on('stock');
  const vent = [0, 1, 2].map((i) => { const x = -5.22 + i * 0.22; return [[x, 1.33], [x + 0.12, 1.33], [x + 0.12, 1.54], [x, 1.54]]; });
  P.next().add('metal', slab([[-5.72, 1.21], [-5.72, 1.62], [-5.45, 1.72], [-4.85, 1.72], [-4.74, 1.62], [-4.74, 1.24], [-4.9, 1.16], [-5.5, 1.16]], -0.36, 0.36, { b: 0.06, holes: vent }), 'gun', { bias: 0.02 });
  P.next().add('metal', slab([[-6.02, 1.74], [-5.62, 1.74], [-5.56, 1.26], [-5.56, -0.25], [-5.82, -0.46], [-6.02, -0.36]], -0.35, 0.35, { b: 0.06 }), 'gun', { bias: 0.02 });
  P.next().add('metal', disc(-5.86, 0.7, 0.11, -0.42, 0.42, { n: 14, b: 0.02 }), 'steel', { bias: -0.04 });
  both((s) => P.next().add('coat', slab([[-5.5, 1.23], [-4.9, 1.23], [-4.9, 1.28], [-5.5, 1.28]], 0.37 * s, 0.395 * s, { b: 0.01 }), 'lamp', { bias: 0.02 }));
  P = on('stockStrut');
  P.next().add('metal', slab([[-5.66, -0.22], [-5.34, -0.34], [-3.0, 0.34], [-2.96, 0.62], [-3.14, 0.71], [-3.33, 0.6], [-5.58, 0.02]], -0.29, 0.29, { b: 0.06 }), 'gun', { bias: 0.03 });
  both((s) => P.next().add('coat', slab([[-5.52, -0.16], [-5.37, -0.22], [-3.22, 0.49], [-3.34, 0.56]], 0.3 * s, 0.33 * s, { b: 0.015 }), 'lamp', { bias: 0.03 }));
  P = on('stockCheek');
  P.next().add('matte', slab([[-5.45, 1.6], [-5.36, 1.97], [-5.2, 2.04], [-4.5, 2.04], [-4.36, 1.96], [-4.3, 1.6]], -0.36, 0.36, { b: 0.07 }), 'rubber', { bias: 0.08 });
  for (let i = 0; i < 5; i++) P.next().add('matte', box(-5.22 + i * 0.15, -5.13 + i * 0.15, 2.04, 2.1, -0.24, 0.24, 0.02), 'rubber', { bias: 0.02 });
  both((s) => P.next().add('coat', slab([[-5.0, 1.68], [-4.5, 1.68], [-4.5, 1.77], [-5.0, 1.77]], 0.36 * s, 0.385 * s, { b: 0.01 }), 'coat', { bias: 0.04 }));
  P = on('stockPad');
  P.next().add('matte', slab([[-6.16, 1.8], [-5.98, 1.8], [-5.96, -0.34], [-6.16, -0.44], [-6.22, -0.26]], -0.42, 0.42, { b: 0.07 }), 'rubber', { bias: 0.03 });
  for (let i = 0; i < 5; i++) P.next().add('coat', box(-6.18, -6.12, 0.0 + i * 0.34, 0.065 + i * 0.34, -0.3, 0.3, 0.01), 'lamp', { bias: 0.06 });
  P.next().add('metal', box(-6.24, -6.18, -0.05, 0.1, -0.2, 0.2, 0.01), 'steel', { bias: 0.02 });

  // ---- pistol grip with honeycomb panels and orange base cap
  P = on('grip');
  const gripPts = [[-2.32, 0.25], [-1.63, 0.25], [-1.58, 0.02], [-1.76, -0.45], [-2.0, -1.25], [-2.3, -2.33], [-2.68, -2.5], [-3.05, -2.36], [-2.98, -2.02], [-2.7, -1.18], [-2.43, -0.35], [-2.28, 0.02]];
  P.next().add('matte', slab(gripPts, -0.35, 0.35, { b: 0.08 }), 'rubber', { bias: 0.02 });
  P.next().add('coat', slab([[-2.31, 0.27], [-1.62, 0.27], [-1.6, 0.4], [-2.33, 0.4]], -0.37, 0.37, { b: 0.04 }), 'coat', { bias: 0.02 });
  both((s) => P.next().add('honey', slab([[-2.24, -0.24], [-1.9, -0.24], [-1.98, -0.62], [-2.14, -1.33], [-2.42, -2.16], [-2.68, -2.25], [-2.79, -2.06], [-2.52, -1.17], [-2.3, -0.4]], 0.35 * s, 0.4 * s, { b: 0.035 }), 'rubber', { bias: 0.08 }));
  P = on('gripBase');
  P.next().add('coat', slab([[-3.09, -2.49], [-2.2, -2.49], [-2.24, -2.66], [-2.7, -2.72], [-3.08, -2.62]], -0.38, 0.38, { b: 0.05 }), 'lamp', { bias: 0.02 });
  P.next().add('matte', box(-3.06, -2.25, -2.74, -2.68, -0.32, 0.32, 0.02), 'rubber', { bias: 0.04 });

  // ---- trigger guard, trigger, safety blade, selector, releases
  P = on('triggerGuard');
  P.next().add('metal', slab([[-1.57, 0.24], [-1.57, -0.46], [-1.42, -0.7], [-0.32, -0.7], [-0.14, -0.52], [-0.14, 0.22], [-0.31, 0.22], [-0.31, -0.42], [-0.43, -0.54], [-1.3, -0.54], [-1.39, -0.42], [-1.39, 0.24]], -0.17, 0.17, { b: 0.035 }), 'gun', { bias: 0.03 });
  P = on('trigger');
  P.next().add('metal', slab([[-1.06, 0.22], [-0.82, 0.22], [-0.86, 0.02], [-0.92, -0.2], [-1.08, -0.42], [-1.2, -0.47], [-1.23, -0.38], [-1.11, -0.3], [-1.0, -0.12], [-0.98, 0.05], [-1.08, 0.2]], -0.13, 0.13, { b: 0.03 }), 'steel', { bias: 0.02 });
  P = on('blade');
  P.next().add('metal', slab([[-1.0, 0.14], [-0.9, 0.1], [-0.94, -0.1], [-1.04, -0.18], [-1.08, -0.1]], -0.045, 0.045, { b: 0.012 }), 'gun', { bias: 0.04 });
  P = on('selector');
  both((s) => {
    P.next().add('metal', disc(-1.88, 0.68, 0.16, 0.44 * s, 0.52 * s, { n: 16, b: 0.02 }), 'steel', { bias: -0.04 });
    P.next().add('metal', slab([[-1.88, 0.72], [-1.88, 0.84], [-1.62, 0.88], [-1.58, 0.8], [-1.82, 0.7]], 0.47 * s, 0.51 * s, { b: 0.01 }), 'gun', { bias: 0.02 });
    P.next(); glyphs(P, 'S', -2.14, 0.67, 0.47, 0.04, s, 'bone', 0.2); glyphs(P, 'F', -1.5, 0.67, 0.47, 0.04, s, 'bone', 0.2);
  });
  P = on('magRelease');
  both((s) => {
    P.next().add('metal', disc(1.03, 0.5, 0.17, 0.44 * s, 0.52 * s, { n: 16, b: 0.02 }), 'gun', { bias: 0.05 });
    P.next().add('metal', disc(1.03, 0.5, 0.105, 0.52 * s, 0.57 * s, { n: 14, b: 0.012 }), 'lamp', { bias: 0.03 });
  });
  P = on('boltRelease');
  both((s) => P.next().add('metal', slab([[-0.72, 0.86], [-0.72, 0.94], [-0.28, 0.94], [-0.24, 0.88], [-0.34, 0.84], [-0.66, 0.84]], 0.445 * s, 0.5 * s, { b: 0.02 }), 'steel', { bias: -0.02 }));

  // ---- box magazine (called pad by the motion code): dark body, brass in the windows, orange base
  P = on('pad');
  P.next().add('metal', slab([[0.12, 0.06], [0.93, 0.06], [0.98, -0.55], [1.02, -1.6], [1.09, -2.7], [1.13, -3.35], [0.98, -3.72], [0.32, -3.66], [0.17, -3.35], [0.1, -2.5], [0.05, -1.5], [0.06, -0.5]], -0.3, 0.3, { b: 0.055 }), 'gun', { bias: 0.02 });
  both((s) => {
    P.next().add('flat', box(0.39, 0.86, -3.28, -0.78, 0.298 * s, 0.309 * s, 0.01), 'rubber', { bias: 0.08 });
    for (const y of [-1.01, -1.46, -1.91, -2.36, -2.81]) P.next().add('metal', turned([[-0.235, 0], [-0.235, 0.058], [-0.21, 0.062], [-0.2, 0.052], [-0.17, 0.062], [0.04, 0.055], [0.22, 0.026], [0.255, 0]], y, { n: 12 }).translate(0.62, 0, 0.323 * s), 'brass', { bias: 0.1 });
  });
  P.next().add('flat', box(0.2, 0.96, -3.47, -3.4, -0.29, 0.29, 0.01), 'rubber', { bias: 0.06 });
  P = on('padFoot');
  P.next().add('coat', slab([[0.19, -3.64], [1.0, -3.7], [1.15, -3.86], [0.97, -3.99], [0.3, -3.94]], -0.34, 0.34, { b: 0.05 }), 'lamp', { bias: 0.02 });
  P.next().add('matte', box(0.32, 0.96, -4.02, -3.93, -0.28, 0.28, 0.02), 'rubber', { bias: 0.03 });

  // ---- 60-round drum magazine (called mag by the motion code)
  P = on('mag');
  P.next().add('metal', disc(0.86, -1.55, 1.16, -0.34, 0.28, { n: 36, b: 0.075 }), 'gun', { bias: 0.02 });
  P.next().add('coat', slab([[0.1, 0.06], [0.94, 0.06], [1.02, -0.45], [0.96, -0.62], [0.15, -0.6], [-0.04, -0.45]], -0.27, 0.27, { b: 0.05 }), 'coat', { bias: 0.02 });
  both((s) => {
    P.next().add('coat', disc(0.86, -1.55, 1.02, 0.28 * s, 0.39 * s, { n: 36, b: 0.05 }), 'coat', { bias: 0.02 });
    P.next().add('matte', disc(0.86, -1.55, 0.66, 0.385 * s, 0.43 * s, { n: 30, b: 0.03 }), 'rubber', { bias: 0.04 });
  });
  P = on('drumBelt');
  both((s) => {
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * TAU + 0.12, r = 0.83;
      const g = new THREE.BoxGeometry(0.22, 0.115, 0.09).translate(0.86 + Math.cos(a) * r, -1.55 + Math.sin(a) * r, 0.4 * s).rotateZ(a);
      P.next().add('metal', g, 'brass', { bias: 0.05 });
    }
  });
  P = on('drumHub');
  both((s) => {
    P.next().add('coat', disc(0.86, -1.55, 0.28, 0.425 * s, 0.5 * s, { n: 22, b: 0.03 }), 'lamp', { bias: 0.03 });
    P.next().add('metal', disc(0.86, -1.55, 0.13, 0.495 * s, 0.55 * s, { n: 16, b: 0.02 }), 'steel', { bias: 0.03 });
  });

  // ---- holo sight: green hood, dark inner rim, glass (glow pane), screws, battery and knob
  P = on('holoBase');
  P.next().add('metal', slab([[0.46, 1.82], [0.46, 1.9], [0.56, 2.02], [1.6, 2.02], [1.74, 1.9], [1.74, 1.82]], -0.33, 0.33, { b: 0.04 }), 'gun', { bias: 0.04 });
  P.next().add('metal', box(0.68, 1.5, 1.79, 1.86, -0.25, 0.25, 0.02), 'steel', { bias: -0.04 });
  P = on('holo');
  P.next().add('coat', slab([[0.48, 2.02], [0.44, 2.08], [0.44, 2.96], [0.58, 3.12], [1.58, 3.12], [1.72, 2.96], [1.72, 2.02]], -0.42, 0.42, { b: 0.05, holes: [[[0.63, 2.14], [0.63, 2.9], [0.72, 2.98], [1.42, 2.98], [1.53, 2.88], [1.53, 2.14]]] }), 'coat', { bias: 0.02 });
  P.next().add('metal', slab([[0.58, 2.08], [0.58, 3.02], [1.57, 3.02], [1.57, 2.08]], -0.43, 0.43, { b: 0.015, holes: [[[0.63, 2.14], [0.63, 2.9], [0.72, 2.98], [1.42, 2.98], [1.53, 2.88], [1.53, 2.14]]] }), 'gun', { bias: 0.02 });
  P.next().add('coat', slab([[0.68, 3.1], [0.74, 3.27], [1.42, 3.27], [1.52, 3.1]], -0.3, 0.3, { b: 0.04 }), 'coat', { bias: 0.05 });
  both((s) => P.next().add('metal', slab([[0.52, 2.16], [0.55, 2.22], [0.55, 2.92], [0.52, 2.98]], 0.425 * s, 0.465 * s, { b: 0.012 }), 'lamp', { bias: 0.02 }));
  P = on('holoKnob');
  P.next().add('knurl', disc(1.42, 2.06, 0.15, 0.48, 0.64, { n: 20, b: 0.02, }), 'steel', { aux: (v) => [Math.atan2(v.y - 2.06, v.x - 1.42) / TAU, v.x, 1], bias: -0.04 });
  P = on('holoCell');
  P.next().add('metal', disc(0.62, 2.06, 0.13, -0.5, -0.43, { n: 16, b: 0.02 }), 'lamp', { bias: 0.02 });
  P = on('holoScrewsR'); screw(P, 0.58, 1.94, 0.055, 0.43, 0.5, 1); screw(P, 1.64, 1.94, 0.055, 0.43, 0.5, 1);
  P = on('holoScrewsL'); screw(P, 0.58, 1.94, 0.055, 0.43, 0.5, -1); screw(P, 1.64, 1.94, 0.055, 0.43, 0.5, -1);

  // ---- prism scope: shorter chunky optic, own mount, lens and knobs
  P = on('prismBase');
  P.next().add('metal', box(0.48, 1.72, 1.84, 1.93, -0.32, 0.32, 0.04), 'gun', { bias: 0.04 });
  P.next().add('metal', box(0.64, 1.54, 1.78, 1.86, -0.24, 0.24, 0.02), 'steel', { bias: -0.04 });
  P = on('prism');
  P.next().add('metal', turned([[-0.2, 0.25], [-0.12, 0.4], [-0.01, 0.46], [0.55, 0.46], [0.64, 0.34], [1.28, 0.34], [1.36, 0.44], [1.95, 0.48], [2.1, 0.54], [2.22, 0.48], [2.26, 0.34]], 2.47, { n: 26 }), 'gun', { bias: 0.03 });
  P.next().add('coat', turned([[0.85, 0.45], [0.86, 0.5], [0.98, 0.5], [0.99, 0.45]], 2.47, { n: 26 }), 'lamp', { bias: 0.02 });
  P.next().add('metal', turned([[1.98, 0.49], [2.02, 0.55], [2.12, 0.55], [2.16, 0.49]], 2.47, { n: 26 }), 'steel', { bias: -0.02 });
  P.next().add('metal', new THREE.CylinderGeometry(0.19, 0.21, 0.32, 22, 1).translate(1.08, 2.94, 0), 'steel', { bias: -0.03 });
  P.next().add('metal', new THREE.CylinderGeometry(0.15, 0.15, 0.08, 20, 1).translate(1.08, 3.12, 0), 'gun', { bias: 0.02 });
  P.next().add('coat', box(0.5, 0.56, 2.44, 2.6, 0.45, 0.49, 0.01), 'lamp', { bias: 0.04 });
  P = on('prismKnob');
  P.next().add('knurl', disc(1.22, 2.47, 0.19, 0.52, 0.68, { n: 22, b: 0.02 }), 'steel', { aux: (v) => [Math.atan2(v.y - 2.47, v.x - 1.22) / TAU, v.x, 1], bias: -0.03 });
  P = on('prismLens');
  P.next().add('lens', turned([[2.26, 0.32], [2.31, 0.3], [2.32, 0.22], [2.3, 0]], 2.47, { n: 24 }), 'red', { aux: (v) => [Math.hypot(v.y - 2.47, v.z) / 0.32, 0, 0], bias: 0.02 });

  // ---- laser module on the forward top rail
  P = on('laser');
  P.next().add('matte', slab([[4.72, 1.92], [4.86, 1.92], [4.9, 1.99], [4.9, 2.25], [5.0, 2.36], [6.13, 2.36], [6.25, 2.25], [6.25, 1.99], [6.3, 1.92]], -0.27, 0.27, { b: 0.045 }), 'gun', { bias: 0.04 });
  P.next().add('metal', box(5.05, 5.72, 2.345, 2.4, -0.19, 0.19, 0.01), 'steel', { bias: -0.05 });
  P.next().add('coat', box(5.78, 6.08, 2.34, 2.39, -0.21, 0.21, 0.01), 'lamp', { bias: 0.04 });
  P.next().add('flat', box(4.98, 5.04, 2.05, 2.12, 0.27, 0.276, 0.004), 'red', { bias: 0.5 });
  P = on('laserMount');
  P.next().add('metal', box(5.18, 5.68, 1.86, 1.94, -0.3, 0.3, 0.02), 'steel', { bias: -0.04 });
  P = on('laserHead');
  P.next().add('knurl', turned([[6.26, 0.24], [6.32, 0.26], [6.44, 0.26], [6.46, 0.22], [6.46, 0.17]], 2.13, { n: 22 }), 'steel', { aux: around, bias: -0.02 });
  P.next().add('lens', turned([[6.47, 0], [6.46, 0.1], [6.42, 0.17]], 2.13, { n: 20 }), 'red', { aux: (v) => [Math.hypot(v.y - 2.13, v.z) / 0.17, 0, 0], bias: 0.02 });

  // ---- weapon light slung under the handguard
  P = on('light');
  P.next().add('matte', turned([[5.32, 0.1], [5.4, 0.24], [5.52, 0.27], [6.56, 0.27], [6.68, 0.34], [6.84, 0.4], [6.98, 0.38], [7.02, 0.28], [7.02, 0.16]], LAMP.y, { n: 24 }), 'gun', { bias: 0.03 });
  P.next().add('knurl', turned([[5.56, 0.265], [5.58, 0.3], [6.18, 0.3], [6.2, 0.265]], LAMP.y, { n: 24 }), 'rubber', { aux: around, bias: 0.08 });
  P.next().add('coat', turned([[6.24, 0.29], [6.25, 0.345], [6.42, 0.345], [6.44, 0.29]], LAMP.y, { n: 24 }), 'lamp', { bias: 0.02 });
  P = on('lightMount');
  P.next().add('metal', box(5.66, 6.4, 0.56, 0.72, -0.2, 0.2, 0.03), 'gun', { bias: 0.03 });
  P = on('lightHead');
  P.next().add('knurl', turned([[6.98, 0.38], [7.04, 0.46], [7.13, 0.46], [7.16, 0.38], [7.16, 0.24]], LAMP.y, { n: 24 }), 'steel', { aux: around, bias: -0.02 });
  P.next().add('lens', turned([[7.17, 0], [7.17, 0.2], [7.12, 0.36]], LAMP.y, { n: 24 }), 'lamp', { aux: (v) => [Math.hypot(v.y - LAMP.y, v.z) / 0.36, 0, 0], bias: 0.02 });

  // ---- suppressor: fat can that slips over the brake, threaded collar and end ring
  P = on('can');
  P.next().add('metal', turned([[9.3, 0.36], [9.38, 0.5], [9.55, 0.56], [11.95, 0.56], [12.12, 0.5], [12.18, 0.38], [12.18, 0.24], [12.08, 0.2]], BORE, { n: 28 }), 'gun', { bias: 0.02 });
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU; P.next().add('matte', new THREE.BoxGeometry(1.9, 0.035, 0.1).translate(10.76, 0.555, 0).rotateX(a).translate(0, BORE, 0), 'rubber', { bias: 0.03 }); }
  P.next().add('coat', turned([[10.88, 0.55], [10.9, 0.585], [11.08, 0.585], [11.1, 0.55]], BORE, { n: 28 }), 'lamp', { bias: 0.02 });
  P = on('canNut');
  P.next().add('knurl', turned([[9.2, 0.35], [9.25, 0.57], [9.34, 0.62], [9.56, 0.62], [9.62, 0.56]], BORE, { n: 28 }), 'steel', { aux: around, bias: -0.03 });
  P = on('canRing');
  P.next().add('metal', turned([[12.08, 0.42], [12.18, 0.42], [12.43, 0.36], [12.43, 0.28], [12.3, 0.26]], BORE, { n: 28 }), 'steel', { bias: -0.02 });
  P = on('canCore');
  P.next().add('metal', turned([[9.7, 0.2], [9.8, 0.27], [11.8, 0.27], [11.9, 0.2]], BORE, { n: 20 }), 'steel', { bias: 0.02 });
  P = on('baffles');
  for (let i = 0; i < 5; i++) { const x = 9.86 + i * 0.42; P.next().add('metal', turned([[x, 0.07], [x + 0.16, 0.33], [x + 0.24, 0.34], [x + 0.24, 0.28], [x + 0.05, 0.08]], BORE, { n: 18 }), i % 2 ? 'steel' : 'gun', { bias: 0.05 }); }

  // ---- recoil spring and guide rod, inside the upper
  P = on('spring');
  P.next().add('metal', coil([-1.62, 1.23], [0.9, 1.23], 0.17, 13, 0.027), 'steel', { bias: 0.03 });
  P = on('rod');
  P.next().add('metal', turned([[-1.72, 0], [-1.72, 0.12], [-1.64, 0.13], [-1.58, 0.055], [0.96, 0.055], [1.02, 0]], 1.23, { n: 14 }), 'steel', { bias: 0.05 });

  // ---- pins and screws, both sides
  const PIN_SPECS = [[-2.64, 0.88, 0.075], [-1.28, 0.6, 0.055], [1.98, 0.86, 0.06], [0.48, 0.57, 0.052], [-4.6, 1.46, 0.062], [-5.9, 0.95, 0.052]];
  P = on('pinsR'); for (const [x, y, r] of PIN_SPECS) screw(P, x, y, r, 0.44, 0.51, 1);
  P = on('pinsL'); for (const [x, y, r] of PIN_SPECS) screw(P, x, y, r, 0.44, 0.51, -1);
  P = on('gripScrewsR'); for (const [x, y] of [[-2.35, -0.6], [-2.65, -1.9]]) screw(P, x, y, 0.07, 0.35, 0.43, 1, 'lamp');
  P = on('gripScrewsL'); for (const [x, y] of [[-2.35, -0.6], [-2.65, -1.9]]) screw(P, x, y, 0.07, 0.35, 0.43, -1, 'lamp');

  // ---- five loose 5.56 rounds, seen in the exploded diagram
  for (let i = 0; i < 5; i++) {
    P = on('round' + i);
    P.next().add('metal', turned([[-0.3, 0], [-0.3, 0.075], [-0.27, 0.08], [-0.25, 0.08], [-0.23, 0.062], [-0.2, 0.076], [0.16, 0.07], [0.19, 0.05], [0.34, 0.03], [0.42, 0]], 0, { n: 14 }), 'brass', { bias: 0.05 });
  }

  const all = Object.fromEntries(Object.entries(G).map(([k, p]) => [k, p.finish()]));
  return all;
}

// an empty case, flying out
export function casing() { const P = new Parts(); P.next().add('metal', turned([[-0.3, 0], [-0.3, 0.125], [-0.27, 0.13], [-0.25, 0.13], [-0.23, 0.105], [-0.2, 0.12], [0.3, 0.115], [0.3, 0.085], [0, 0.08]], 0, { n: 14 }), 'brass', { bias: 0.04 }); return P.finish()[0][1]; }
