// The Mantis: x along the barrel (the muzzle at +x), y up, z to the right hand side, about 27 mm to a unit. Built in groups that move on their own: frame, trigger, slide, barrel, pad, and one for every attachment.
import * as THREE from 'three/webgpu';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { ID } from './look.js';

const TAU = Math.PI * 2;
export const BORE = 1.1, MUZZLE = 4.4, CAN = 8.22, BEAM = new THREE.Vector3(3.76, -0.6, 0), LAMP = new THREE.Vector3(3.8, -0.64, 0), PORT = new THREE.Vector3(0.7, 1.3, 0.42), PIVOT = new THREE.Vector3(0.3, -0.5, 0), SIGHT = new THREE.Matrix4().makeTranslation(-1.2, 1.49, 0).scale(new THREE.Vector3(0.9, 0.8, 0.88)).multiply(new THREE.Matrix4().makeTranslation(1.2, -1.49, 0)), PANE = { x: -0.786, y: 2.234, h: 0.368, w: 0.396 }; // SIGHT: the sight is drawn a little larger than it sits on the slide
export const front = (y) => -0.98 + (y + 1.05) * 0.309, back = (y) => -2.8 + (y + 0.25) * 0.298; // the raked edges of the grip

// What is held by what: these go wherever their holder goes. Names that end in R or L stand on that side of the gun, a number before it counts them
export const PARENT = { nameA: 'slide', nameB: 'slide', stickR: 'plateR', stickL: 'plateL', extractor: 'slide', sightF: 'slide', sightR: 'slide', cover: 'slide', striker: 'slide', cap: 'barrel', blade: 'trigger', holoBase: 'holo', holoKnob: 'holo', holoCell: 'holo', laserHead: 'laser', laserTail: 'laser', laserCell: 'laser', lightHead: 'light', lightTail: 'light', lightCell: 'light', tube: 'can', baffles: 'can', padFoot: 'pad', padCoil: 'pad', padLift: 'pad', magFoot: 'mag', magCoil: 'mag', magLift: 'mag' };
export const PINS = [[-0.3, 0.31, 0.066], [0.52, 0.31, 0.066], [2.0, 0.24, 0.058], [-2.36, 0.36, 0.055], [3.2, 0.24, 0.055]], SCREWS = { grip: [[-1.65, -0.86], [-2.18, -2.5]], holoScrew: [[-1.34, 1.9], [-0.46, 1.9]], laserScrew: [[2.12, -0.21], [3.14, -0.21]], lightScrew: [[2.52, -0.2]] };
for (const n of ['holoScrew', 'laserScrew', 'lightScrew']) SCREWS[n].forEach((_, i) => { for (const e of 'RL') PARENT[n + i + e] = n.slice(0, -5); });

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

// a closed outline from points [x, y, rounding]
function outline(pts, path = new THREE.Shape()) {
  const n = pts.length, V = pts.map(([x, y]) => new THREE.Vector2(x, y));
  pts.forEach(([, , r = 0], i) => {
    const p = V[i], a = V[(i + n - 1) % n], b = V[(i + 1) % n], go = (q) => (i ? path.lineTo(q.x, q.y) : path.moveTo(q.x, q.y));
    if (!r) return go(p); const A = a.clone().sub(p), B = b.clone().sub(p); go(p.clone().addScaledVector(A.normalize(), r)); const e = p.clone().addScaledVector(B.normalize(), r); path.quadraticCurveTo(p.x, p.y, e.x, e.y);
  });
  path.closePath(); return path;
}
const winding = (pts) => { let s = 0; pts.forEach(([x, y], i) => { const [u, v] = pts[(i + 1) % pts.length]; s += x * v - u * y; }); return s; };
// an outline in x and y with a thickness from z0 to z1 and its edges broken by b
export function slab(pts, z0, z1, { b = 0.03, holes = [], curve = 5 } = {}) {
  if (z0 > z1) [z0, z1] = [z1, z0]; const s = outline(winding(pts) < 0 ? [...pts].reverse() : pts); for (const h of holes) s.holes.push(outline(winding(h) > 0 ? [...h].reverse() : h, new THREE.Path()));
  return new THREE.ExtrudeGeometry(s, { depth: z1 - z0 - b * 2, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1, curveSegments: curve }).translate(0, 0, z0 + b);
}
const across = (pts, x0, x1, o) => slab(pts, x0, x1, o).rotateY(Math.PI / 2); // the same with the outline in z and y, from x0 to x1
export const box = (x0, x1, y0, y1, z0, z1, b = 0.02) => slab([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1, { b });
export const disc = (x, y, r, z0, z1, { b = 0.02, n = 18 } = {}) => slab(Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * r, y + Math.sin((i / n) * TAU) * r]), z0, z1, { b });
// turned on a lathe round a line along x: [x, radius]
export const turned = (list, y, { z = 0, n = 26 } = {}) => new THREE.LatheGeometry(list.map(([x, r]) => new THREE.Vector2(Math.max(r, 1e-4), x)), n).rotateZ(-Math.PI / 2).translate(0, y, z);
// a spring from one place to another, both [x, y]
const coil = ([x0, y0], [x1, y1], r, turns, wire) => { const l = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0), pts = Array.from({ length: turns * 10 + 1 }, (_, i) => new THREE.Vector3((i / (turns * 10)) * l, Math.cos((i / 10) * TAU) * r, Math.sin((i / 10) * TAU) * r)); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 12, wire, 5).rotateZ(a).translate(x0, y0, 0); };
// a screw or a pin that goes in from the side s: a head from z0 to z1 with a slot, and what stands in the hole
const screw = (P, x, y, r, z0, z1, s, ramp = 'steel') => { P.next().add('metal', disc(x, y, r, z0 * s, z1 * s, { n: 12, b: 0.014 }), ramp, { bias: 0.04 }); P.add('flat', box(x - r * 0.72, x + r * 0.72, y - 0.014, y + 0.014, (z1 - 0.004) * s, (z1 + 0.004) * s, 0.001), 'rubber', { bias: 0.05 }); P.next().add('metal', disc(x, y, r * 0.58, (z0 - 0.32) * s, (z0 + 0.01) * s, { n: 8, b: 0.01 }), 'steel', { bias: -0.1 }); };
const around = (v, u) => [u, v.x, 1];
const slot = (x, y0, y1, w, lean) => [[x, y0], [x + w, y0], [x + w + lean, y1], [x + lean, y1]];

const FONT = { H: '101101111101101', O: '111101101101111', R: '110101110101101', N: '111101101101101', E: '111100110100111', T: '111010010010010', 9: '111101111001111', M: '111111101101101', P: '111101111100100', I: '111010010010111', S: '111100111001111', A: '111101111101101' };
// Stickers of the second set of decals (themes.js, `decals`), drawn as pixels: a to c lighter and lighter, k dark. A white edge is laid round them, as if they were cut out
const cutOut = (rows) => { const w = rows[0].length + 2, at = (x, y) => rows[y - 1]?.[x - 1] || '.', full = (x, y) => at(x, y) !== '.'; return Array.from({ length: rows.length + 2 }, (_, y) => Array.from({ length: w }, (_, x) => (full(x, y) ? at(x, y) : [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => full(x + a, y + b)) ? 'w' : '.')).join('')); };
export const BUTTERFLY = cutOut(['....k.k....', 'aaa..k..aaa', 'abbaakaabba', 'abcbakabcba', 'aabbakabbaa', '.aaaakaaaa.', '..abakaba..', '.aabakabaa.', '.aaa.k.aaa.']), STAR = ['...c...', '...c...', '..ccc..', 'ccccccc', '..ccc..', '...c...', '...c...'];
const stick = (P, rows, cx, cy, z, cell, s) => { const w = rows[0].length, ink = { a: ['amber', 0.06], b: ['amber', 0.2], c: ['bone', 0.4], w: ['bone', 0.3], k: ['rubber', 0.02] }; P.next(); rows.forEach((r, j) => [...r].forEach((c, i) => { if (ink[c]) P.add('matte', new THREE.BoxGeometry(cell, cell, 0.02).translate(cx + (i + 0.5 - w / 2) * cell * s, cy + (rows.length / 2 - j - 0.5) * cell, z * s), ink[c][0], { bias: ink[c][1] }); })); };
export const glyphs = (P, text, cx, cy, z, cell, s, ramp, bias = 0) => { const wide = text.length * 4 - 1; [...text].forEach((c, k) => [...(FONT[c] || '')].forEach((on, i) => { if (on !== '1') return; const x = (k * 4 + (i % 3) - wide / 2) * cell * s, y = (2.5 - Math.floor(i / 3)) * cell; P.add('glyph', new THREE.BoxGeometry(cell, cell, 0.02).translate(cx + x + (cell / 2) * s, cy + y - cell / 2, z * s), ramp, { bias }); })); };

export function forge() {
  const G = {}, on = (name) => (G[name] ||= new Parts()), both = (f) => { f(1); f(-1); };
  // ---- slide: a core, and side plates whose cuts show it
  let P = on('slide');
  const windows = [1.72, 2.36].map((x) => slot(x, 0.93, 1.27, 0.42, 0.13));
  P.next().add('coat', slab([[-2.9, 0.62], [-2.9, 1.36], [-2.76, 1.5], [0.06, 1.5], [0.06, 1.2], [1.34, 1.2], [1.34, 1.5], [3.72, 1.5], [3.9, 1.32], [3.9, 0.62]], -0.44, 0.44, { b: 0.1, holes: windows.map((w) => w.map(([x, y], i) => [x + (i === 0 || i === 3 ? 0.03 : -0.03), y + (i < 2 ? 0.03 : -0.03)])) }), 'amber', { bias: -0.16 });
  const cuts = [...Array.from({ length: 4 }, (_, i) => slot(-2.68 + i * 0.17, 0.86, 1.26, 0.085, 0.12)), ...Array.from({ length: 3 }, (_, i) => slot(3.12 + i * 0.17, 0.88, 1.24, 0.08, 0.11)), ...windows];
  P.next().add('coat', slab([[-2.84, 0.8], [-2.84, 1.24], [-2.72, 1.37], [0.02, 1.37], [0.12, 1.04], [1.28, 1.04], [1.38, 1.37], [3.66, 1.37], [3.84, 1.2], [3.84, 0.8]], 0.41, 0.48, { b: 0.022, holes: cuts }), 'amber');
  P.next().add('coat', slab([[-2.84, 0.8], [-2.84, 1.24], [-2.72, 1.37], [3.66, 1.37], [3.84, 1.2], [3.84, 0.8]], -0.48, -0.41, { b: 0.022, holes: cuts }), 'amber');
  both((s) => {
    P.next().add('matte', slab([[-1.92, 0.85], [-1.84, 1.29], [-0.42, 1.29], [-0.34, 1.04], [-0.46, 0.85]], 0.47 * s, 0.496 * s, { b: 0.01 }), 'bone', { bias: 0.02 }); { const old = P; P = on('nameA'); P.next(); glyphs(P, 'HORNET', -1.14, 1.07, 0.496, 0.055, s, 'rubber', 0.1); P = on('nameB'); P.next(); glyphs(P, 'PRISMA', -1.14, 1.07, 0.496, 0.055, s, 'rubber', 0.1); stick(P, STAR, 0.12, 1.02, 0.482, 0.05, s); stick(P, STAR, 0.52, 0.93, 0.482, 0.03, s); P = on(s > 0 ? 'stickR' : 'stickL'); stick(P, BUTTERFLY, (front(-1.62) + back(-1.62)) / 2, -1.62, 0.488, 0.075, s); P = old; }
    P.next().add('coat', slab([[0.3, 0.84], [0.42, 0.95], [1.5, 0.95], [1.6, 0.86], [3.0, 0.86], [3.0, 0.84]], 0.475 * s, 0.505 * s, { b: 0.012 }), 'amber', { bias: 0.1 });
    P.next().add('metal', slab([[-2.7, 0.66], [-2.7, 0.75], [3.6, 0.75], [3.7, 0.66]], 0.43 * s, 0.455 * s, { b: 0 }), 'gun', { bias: -0.08 });
  });
  P.next().add('flat', box(-2.6, 3.6, 0.612, 0.63, -0.3, 0.3, 0.004), 'rubber', { bias: 0.1 });
  P.next().add('ribbed', box(1.5, 3.2, 1.49, 1.53, -0.13, 0.13, 0.01), 'rubber', { bias: 0.08 });
  P.next().add('metal', turned([[3.86, 0.36], [3.93, 0.36], [3.95, 0.33], [3.95, 0.26]], BORE), 'gun', { bias: 0.05, aux: around }); P.next().add('metal', turned([[3.95, 0], [3.95, 0.08], [3.92, 0.1], [3.86, 0.1]], 0.74, { n: 14 }), 'steel', { bias: -0.05 });

  P = on('extractor'); P.next().add('metal', slab([[-0.3, 1.09], [-0.24, 1.18], [0.08, 1.18], [0.08, 1.09]], 0.47, 0.52, { b: 0.012 }), 'steel'); // extractor
  P = on('cover'); P.next().add('metal', box(-2.94, -2.86, 0.7, 1.3, -0.26, 0.26), 'gun'); P.next().add('metal', turned([[-2.98, 0], [-2.98, 0.07], [-2.9, 0.09]], 1.0), 'steel');
  P = on('sightF'); P.next().add('matte', slab([[3.3, 1.48], [3.36, 1.76], [3.5, 1.76], [3.66, 1.48]], -0.07, 0.07), 'rubber'); P.next().add('flat', turned([[3.29, 0], [3.31, 0.042], [3.36, 0.042]], 1.67, { n: 10 }), 'red', { bias: 0.6 });
  P = on('sightR'); P.next().add('matte', slab([[-2.78, 1.48], [-2.74, 1.6], [-2.4, 1.6], [-2.28, 1.48]], -0.32, 0.32), 'rubber'); both((s) => { P.next().add('matte', slab([[-2.76, 1.58], [-2.72, 1.8], [-2.5, 1.8], [-2.38, 1.58]], 0.1 * s, 0.32 * s), 'rubber'); P.next().add('flat', turned([[-2.78, 0], [-2.77, 0.04], [-2.7, 0.04]], 1.7, { z: 0.21 * s, n: 10 }), 'red', { bias: 0.6 }); });
  P = on('striker'); P.next().add('metal', turned([[-2.72, 0], [-2.72, 0.14], [-2.52, 0.14], [-2.5, 0.075], [-1.56, 0.075], [-1.5, 0.035], [-1.3, 0.03], [-1.28, 0]], 1.0, { n: 14 }), 'steel'); P.next().add('metal', coil([-2.44, 1.0], [-1.72, 1.0], 0.125, 7, 0.024), 'brass', { bias: 0.04 });

  // ---- barrel with its chamber in the port, and a thread for what is screwed on
  P = on('barrel'); P.next().add('metal', slab([[0.1, 0.9], [0.1, 1.38], [0.18, 1.46], [1.22, 1.46], [1.3, 1.36], [1.3, 0.9]], -0.37, 0.37, { b: 0.06 }), 'steel', { bias: -0.02 }); P.next().add('metal', slab([[0.44, 1.3], [0.5, 1.475], [0.94, 1.475], [1.0, 1.3]], 0.05, 0.385, { b: 0.02 }), 'brass', { bias: 0.05 });
  P.next().add('metal', turned([[1.2, 0.25], [4.02, 0.25], [4.02, 0.2], [MUZZLE, 0.2], [MUZZLE, 0.13], [4.1, 0.12]], BORE), 'steel', { aux: around }); P.next().add('flat', turned([[4.2, 0], [4.2, 0.125]], BORE), 'rubber', { bias: 0.02 });
  P = on('cap'); P.next().add('knurl', turned([[4.0, 0.2], [4.0, 0.27], [4.04, 0.3], [4.3, 0.3], [4.34, 0.27], [4.34, 0.2]], BORE), 'amber', { aux: around, bias: 0.04 });

  // ---- frame, trigger guard and grip in one piece; panels, rail, pins and levers on it
  P = on('frame');
  P.next().add('matte', slab([[3.72, 0.62], [-2.78, 0.62], [-3.2, 0.58, 0.04], [-3.38, 0.42, 0.08], [-2.86, 0.14, 0.2], [-2.8, -0.25, 0.1], [back(-3.0), -3.0], [back(-3.0) + 0.06, -3.1], [front(-3.1) + 0.04, -3.1], [front(-2.2) + 0.03, -2.2, 0.1], [front(-1.6) - 0.06, -1.6, 0.1], [-0.98, -1.02, 0.12], [1.16, -1.12, 0.16], [1.54, -0.82, 0.16], [1.54, -0.04], [3.6, -0.04], [3.72, 0.08]], -0.4, 0.4, { b: 0.09, holes: [[[-0.7, -0.1, 0.1], [-0.84, -0.46, 0.1], [-0.76, -0.84, 0.16], [1.02, -0.93, 0.2], [1.32, -0.7, 0.16], [1.32, -0.1, 0.1]]] }), 'gun');
  both((s) => {
    P.next().add('matte', slab([[-2.46, 0.52], [-2.6, 0.24], [-2.3, 0.1], [-0.86, 0.1], [-0.66, 0.2], [1.42, 0.2], [1.62, 0.06], [3.42, 0.06], [3.5, 0.14], [3.5, 0.4], [1.56, 0.4], [1.4, 0.54]], 0.38 * s, 0.445 * s, { b: 0.025 }), 'gun', { bias: 0.07 });
    P.next().add('coat', slab([[-2.1, 0.44], [-2.2, 0.26], [-1.02, 0.26], [-0.9, 0.44]], 0.44 * s, 0.47 * s, { b: 0.012 }), 'amber', { bias: -0.06 });
  });
  for (let i = 0; i < 4; i++) P.next().add('matte', new THREE.BoxGeometry(0.06, 0.1, 0.44).translate(1.55, -0.28 - i * 0.15, 0), 'rubber', { bias: 0.04 });
  P.next().add('matte', box(1.66, 3.56, -0.16, 0.0, -0.25, 0.25), 'gun', { bias: -0.05 }); for (let i = 0; i < 5; i++) P.next().add('matte', across([[-0.34, -0.2], [-0.27, -0.28], [0.27, -0.28], [0.34, -0.2], [0.27, -0.12], [-0.27, -0.12]], 1.72 + i * 0.38, 1.94 + i * 0.38, { b: 0.012 }), 'gun', { bias: 0.02 });

  // ---- what shows when it is taken apart: the works on top of the frame, hidden in the slide, the springs, plates, levers, pins and screws
  P.next().add('flat', box(-2.5, 2.6, 0.61, 0.635, -0.26, 0.26, 0.004), 'rubber', { bias: 0.1 }); both((s) => { P.next().add('metal', box(-2.5, -1.1, 0.6, 0.74, 0.27 * s, 0.34 * s, 0.01), 'steel'); P.next().add('metal', box(1.2, 2.5, 0.6, 0.72, 0.27 * s, 0.34 * s, 0.01), 'steel'); });
  P = on('sear'); P.next().add('metal', slab([[-2.3, 0.5], [-2.3, 0.94], [-2.1, 1.02], [-1.96, 0.8], [-1.7, 0.74], [-1.7, 0.5]], -0.12, 0.12), 'steel', { bias: -0.06 });
  P = on('eject'); P.next().add('metal', slab([[-1.52, 0.46], [-1.42, 0.88], [-1.24, 0.88], [-1.18, 0.46]], 0.06, 0.2), 'steel', { bias: -0.1 });
  P = on('block'); P.next().add('metal', box(0.5, 1.1, 0.5, 0.82, -0.2, 0.2), 'gun', { bias: 0.1 }); P.next().add('metal', box(0.62, 0.98, 0.8, 0.86, -0.12, 0.12), 'steel');
  P = on('rod'); P.next().add('metal', turned([[1.36, 0], [1.36, 0.13], [1.44, 0.13], [1.46, 0.05], [3.78, 0.05], [3.8, 0]], 0.76, { n: 14 }), 'steel', { bias: -0.04 });
  P = on('coil'); P.next().add('metal', coil([1.5, 0.76], [2.62, 0.76], 0.115, 11, 0.026), 'brass', { bias: 0.04 });
  P = on('strap'); P.next().add('matte', slab([[back(-0.62) - 0.03, -0.62], [back(-0.62) + 0.1, -0.62], [back(-2.78) + 0.1, -2.78], [back(-2.78) - 0.03, -2.78]], -0.25, 0.25, { b: 0.015 }), 'rubber', { bias: 0.02 }); for (let i = 0; i < 7; i++) { const y = -0.75 - i * 0.3; P.next().add('matte', new THREE.BoxGeometry(0.06, 0.16, 0.5).rotateZ(-0.29).translate(back(y) + 0.02, y, 0), 'rubber', { bias: 0.04 }); } // ribs down the back
  P = on('well'); P.next().add('matte', slab([[front(-2.9) + 0.14, -2.9, 0.04], [back(-2.9) - 0.04, -2.9, 0.04], [back(-3.24) - 0.14, -3.26], [front(-3.24) + 0.26, -3.26]], -0.5, 0.5, { b: 0.07 }), 'gun', { bias: 0.04 });
  both((s) => {
    const at = (name) => on(name + (s > 0 ? 'R' : 'L'));
    P = at('plate'); P.next().add('honey', slab([[front(-0.7) - 0.18, -0.68, 0.1], [front(-1.5) - 0.24, -1.5, 0.1], [front(-2.76) - 0.18, -2.76, 0.12], [back(-2.76) + 0.2, -2.76, 0.12], [back(-0.44) + 0.2, -0.44, 0.14], [-1.6, -0.36, 0.2]], 0.36 * s, 0.48 * s, { b: 0.05 }), 'rubber', { bias: 0.1 });
    P = at('stop'); P.next().add('metal', slab([[-0.72, 0.42], [-0.66, 0.56], [0.36, 0.56], [0.42, 0.49], [0.02, 0.46], [-0.1, 0.4]], 0.43 * s, 0.52 * s, { b: 0.02 }), 'steel', { bias: -0.08 }); // slide stop
    P = at('lever'); P.next().add('metal', slab([[0.92, 0.3], [0.92, 0.46], [1.3, 0.46], [1.36, 0.38], [1.3, 0.3]], 0.43 * s, 0.5 * s, { b: 0.02 }), 'steel', { bias: -0.08 }); // takedown lever
    P = at('release'); P.next().add('metal', disc(-1.13, -0.24, 0.15, 0.36 * s, 0.46 * s), 'gun', { bias: 0.05 }); P.next().add('knurl', disc(-1.13, -0.24, 0.105, 0.42 * s, 0.53 * s), 'amber', { aux: (v) => [Math.abs(v.z) > 0.51 ? v.x * 1.4 : 0, Math.abs(v.z) > 0.51 ? v.y * 1.4 : 0, 0] }); // magazine release
    PINS.forEach(([x, y, r], i) => screw(at('pin' + i), x, y, r, 0.42, 0.475, s)); SCREWS.grip.forEach(([x, y], i) => screw(at('grip' + i), x, y, 0.07, 0.45, 0.505, s, 'amber'));
  });
  // rounds: whole ones, and one more that comes apart itself
  const bx = front(-0.72) - 0.56, brass = [[-0.46, 0], [-0.46, 0.13], [-0.42, 0.135], [-0.4, 0.105], [-0.37, 0.13], [0.16, 0.125]], tip = (P) => P.next().add('metal', turned([[0.04, 0], [0.04, 0.1], [0.14, 0.112], [0.28, 0.1], [0.38, 0.055], [0.42, 0]], -0.72, { n: 16 }).translate(bx, 0, 0), 'amber', { bias: -0.12 });
  for (let i = 0; i < 4; i++) { P = on('round' + i); P.next().add('metal', turned(brass, -0.72, { n: 16 }).translate(bx, 0, 0), 'brass', { bias: 0.06 }); tip(P); }
  P = on('case'); P.next().add('metal', turned([...brass.slice(1), [0.16, 0.095], [-0.2, 0.09]], -0.72, { n: 16 }).translate(bx, 0, 0), 'brass', { bias: 0.06 }); P.next().add('flat', turned([[-0.43, 0], [-0.43, 0.13]], -0.72, { n: 12 }).translate(bx, 0, 0), 'rubber', { bias: 0.1 }); tip(on('bullet')); on('primer').next().add('metal', turned([[-0.5, 0], [-0.5, 0.07], [-0.44, 0.075], [-0.4, 0.06], [-0.4, 0]], -0.72, { n: 12 }).translate(bx, 0, 0), 'steel');
  P = on('trigger'); P.next().add('coat', slab([[0.0, 0.05], [0.34, 0.05], [0.33, -0.22, 0.1], [0.55, -0.62, 0.05], [0.44, -0.74, 0.05], [0.2, -0.48, 0.12], [0.02, -0.16]], -0.13, 0.13, { b: 0.03 }), 'amber'); P = on('blade'); P.next().add('metal', slab([[0.3, -0.1], [0.38, -0.16], [0.37, -0.28, 0.08], [0.54, -0.54], [0.46, -0.58], [0.26, -0.3]], -0.045, 0.045, { b: 0.012 }), 'steel');
  const foot = (y, h, z, grow = 0) => [[front(y) + 0.12 + grow, y], [back(y) + 0.02 - grow, y], [back(y - h) - 0.02 - grow, y - h + 0.06], [back(y - h) + 0.06 - grow, y - h], [front(y - h) + 0.06 + grow, y - h], [front(y - h) + 0.14 + grow, y - h + 0.08]];
  P = on('padFoot'); P.next().add('coat', slab(foot(-3.27, 0.3), -0.42, 0.42, { b: 0.06 }), 'amber', { bias: -0.02 });

  // The magazines reach up into the grip, with two rounds between the lips: seen while they are changed
  const upper = (Q, foot) => {
    Q.next().add('metal', slab([[front(-0.8) - 0.06, -0.8], [back(-0.95) + 0.24, -0.95], [back(foot) + 0.24, foot], [front(foot) - 0.06, foot]], -0.3, 0.3, { b: 0.05 }), 'gun', { bias: 0.04 }); both((s) => { Q.next().add('metal', slab([[front(-1.2) - 0.5, -1.2], [front(-1.2) - 0.66, -1.2], [front(foot + 0.3) - 0.66, foot + 0.3], [front(foot + 0.3) - 0.5, foot + 0.3]], 0.28 * s, 0.325 * s, { b: 0.012 }), 'steel', { bias: -0.12 }); for (let i = 0; i < 4; i++) { const y = -1.3 - i * 0.4; Q.next().add('flat', disc(front(y) - 0.98, y, 0.07, 0.28 * s, 0.31 * s, { n: 10, b: 0.004 }), 'brass', { bias: 0.4 }); } });
    for (const [y, z] of [[-0.72, 0.06], [-0.9, -0.08]]) Q.next().add('metal', turned([[-0.44, 0], [-0.44, 0.12], [0.14, 0.12], [0.36, 0.03], [0.38, 0]], 0, { n: 12 }).translate(front(y) - 0.56, y, z), 'brass', { bias: 0.06 });
  };
  upper(on('pad'), -3.3); upper(on('mag'), -3.2);
  for (const name of ['pad', 'mag']) { const x = (y) => (front(y) + back(y)) / 2 + 0.02; on(name + 'Coil').next().add('metal', coil([x(-2.3), -2.3], [x(-2.95), -2.95], 0.2, 5, 0.032), 'steel', { bias: 0.04 }); P = on(name + 'Lift'); P.next().add('coat', slab([[front(-1.1) - 0.16, -1.1], [back(-1.18) + 0.32, -1.18], [back(-1.3) + 0.32, -1.32], [front(-1.3) - 0.16, -1.32]], -0.22, 0.22), 'amber'); P.next().add('matte', slab([[front(-1.3) - 0.3, -1.3], [back(-1.3) + 0.5, -1.3], [back(-1.44) + 0.5, -1.46], [front(-1.44) - 0.3, -1.46]], -0.14, 0.14), 'rubber'); }

  // ---- attachments. The long magazine: slits with the brass behind them
  P = on('mag'); const w0 = 0.24, slit = (a, b, d) => [[front(b) - 1.04 + d, b], [front(b) - 0.5 + d, b], [front(a) - 0.5 - d, a], [front(a) - 1.04, a]]; // a little askew: three holes with their edges in one line are more than the triangulation can take
  P.next().add('metal', slab([[front(-3.1) - w0 + 0.2, -3.1], [back(-3.1) + w0, -3.1], [back(-4.9) + w0, -4.9], [front(-4.9) - w0 + 0.2, -4.9]], -0.32, 0.32, { b: 0.06, holes: [slit(-3.46, -3.8, 0), slit(-3.92, -4.26, 0.006), slit(-4.38, -4.68, -0.005)] }), 'gun', { bias: 0.02 });
  for (let i = 0; i < 6; i++) { const y = -3.55 - i * 0.235; P.next().add('metal', turned([[-0.42, 0], [-0.42, 0.12], [0.2, 0.12], [0.42, 0]], 0, { n: 12 }).translate(front(y) - 0.62, y, i % 2 ? 0.07 : -0.07), 'brass', { bias: 0.05 }); }
  P = on('magFoot'); P.next().add('coat', slab(foot(-4.84, 0.34), -0.42, 0.42, { b: 0.06 }), 'amber', { bias: -0.02 }); both((s) => P.next().add('matte', slab([[front(-4.94) - 0.2, -4.96], [back(-4.94) + 0.3, -4.96], [back(-5.06) + 0.3, -5.06], [front(-5.06) - 0.2, -5.06]], 0.41 * s, 0.44 * s, { b: 0.01 }), 'rubber'));

  // holographic sight
  P = on('holoBase'); P.next().add('metal', slab([[-2.24, 1.49], [-2.24, 1.6], [-2.14, 1.68], [-0.36, 1.68], [-0.26, 1.6], [-0.26, 1.49]], -0.4, 0.4), 'steel', { bias: -0.16 });
  P = on('holo'); P.next().add('matte', slab([[-2.2, 1.64], [-2.28, 1.82], [-2.16, 2.12], [-1.42, 2.12], [-1.12, 1.9], [-0.34, 1.9], [-0.34, 1.64]], -0.47, 0.47, { b: 0.07 }), 'gun', { bias: 0.02 });
  P.next().add('matte', across([[-0.58, 1.76], [0.58, 1.76], [0.58, 2.86], [0.42, 3.04], [-0.42, 3.04], [-0.58, 2.86]], -1.06, -0.42, { b: 0.045, holes: [[[-0.45, 1.95], [0.45, 1.95], [0.45, 2.8], [0.36, 2.89], [-0.36, 2.89], [-0.45, 2.8]]] }), 'gun', { bias: 0.05 });
  both((s) => {
    P.next().add('metal', slab([[-1.62, 1.78], [-0.3, 1.78], [-0.2, 2.62], [-0.44, 2.98], [-0.86, 2.98], [-1.0, 2.46], [-1.36, 2.08]], 0.56 * s, 0.65 * s, { b: 0.025, holes: [[[-0.86, 2.1], [-0.52, 2.1], [-0.46, 2.6], [-0.72, 2.6]]] }), 'gun', { bias: 0.1 });
    SCREWS.holoScrew.forEach(([x, y], i) => screw(on('holoScrew' + i + (s > 0 ? 'R' : 'L')), x, y, 0.075, 0.63, 0.685, s, 'amber'));
    P.next().add('matte', turned([[-2.34, 0], [-2.34, 0.1], [-2.3, 0.12], [-2.2, 0.12]], 1.9, { z: 0.2 * s, n: 14 }), 'rubber', { bias: 0.1 });
  });
  P.next().add('flat', disc(-1.86, 1.88, 0.17, 0.46, 0.475, { b: 0.004 }), 'rubber', { bias: 0.05 }); P = on('holoCell'); P.next().add('metal', disc(-1.86, 1.88, 0.16, 0.3, 0.42, { n: 20 }), 'steel', { bias: 0.08 }); P = on('holoKnob'); P.next().add('knurl', disc(-1.86, 1.88, 0.2, 0.44, 0.6, { n: 22 }), 'steel', { bias: -0.06, aux: (v) => [Math.atan2(v.y - 1.88, v.x + 1.86) / TAU, v.z, 1] }); P = on('holo'); P.next().add('coat', slab([[-2.02, 1.98], [-1.94, 2.06], [-1.6, 2.06], [-1.6, 1.98]], -0.49, -0.46, { b: 0.008 }), 'amber');

  // laser, on the rail
  P = on('laser'); P.next().add('matte', slab([[1.72, -0.26], [1.64, -0.44], [1.72, -0.94], [1.8, -1.02], [3.3, -1.02], [3.6, -0.86], [3.6, -0.26]], -0.4, 0.4, { b: 0.08 }), 'gun', { bias: 0.04 });
  both((s) => {
    P.next().add('metal', slab([[1.9, -0.4], [1.9, -0.1], [2.0, -0.03], [3.26, -0.03], [3.36, -0.1], [3.36, -0.4]], 0.35 * s, 0.49 * s, { b: 0.035 }), 'gun', { bias: 0.08 }); SCREWS.laserScrew.forEach(([x, y], i) => screw(on('laserScrew' + i + (s > 0 ? 'R' : 'L')), x, y, 0.085, 0.47, 0.53, s, 'amber'));
    P.next().add('matte', slab([[1.92, -0.52], [1.92, -0.86], [2.86, -0.86], [2.96, -0.76], [2.96, -0.52]], 0.39 * s, 0.415 * s, { b: 0.01 }), 'bone'); P.next().add('flat', slab([[2.02, -0.8], [2.2, -0.56], [2.38, -0.8]], 0.41 * s, 0.428 * s, { b: 0.004 }), 'red', { bias: 0.5 }); for (const [y, x1] of [[-0.6, 2.86], [-0.69, 2.78], [-0.78, 2.84]]) P.add('flat', box(2.46, x1, y - 0.022, y + 0.022, 0.41 * s, 0.426 * s, 0.003), 'rubber', { bias: 0.2 });
  });
  const cell = (P, y) => { P.next().add('metal', turned([[1.96, 0], [1.96, 0.2], [2.3, 0.2]], y, { n: 16 }), 'amber'); P.next().add('metal', turned([[2.3, 0.2], [2.94, 0.2], [2.96, 0.08], [3.04, 0.07], [3.04, 0]], y, { n: 16 }), 'gun', { bias: 0.1 }); }; cell(on('laserCell'), BEAM.y); cell(on('lightCell'), LAMP.y);
  P = on('laserTail'); P.next().add('metal', slab([[1.5, -0.5], [1.5, -0.78], [1.7, -0.72], [1.7, -0.56]], -0.16, 0.16), 'steel', { bias: -0.05 });
  P = on('laserHead'); P.next().add('knurl', turned([[3.5, 0.29], [3.68, 0.29], [3.74, 0.25], [3.74, 0.17], [3.66, 0.16]], BEAM.y), 'steel', { aux: around }); P.next().add('lens', turned([[3.7, 0], [3.68, 0.09], [3.64, 0.17]], BEAM.y, { n: 18 }), 'red', { aux: (v) => [Math.hypot(v.y - BEAM.y, v.z) / 0.17, 0, 0] });

  // lamp, on the same rail
  P = on('light'); P.next().add('matte', turned([[1.7, 0], [1.7, 0.31], [2.56, 0.31], [2.62, 0.26], [2.86, 0.26], [2.86, 0]], LAMP.y, { n: 24 }), 'gun', { bias: 0.04 });
  on('lightTail').next().add('metal', turned([[1.56, 0], [1.56, 0.22], [1.64, 0.31], [1.7, 0.31], [1.7, 0.2], [1.8, 0.2], [1.8, 0]], LAMP.y, { n: 24 }), 'gun', { bias: 0.06 }); on('lightHead').next().add('matte', turned([[2.84, 0], [2.84, 0.24], [2.88, 0.27], [3.06, 0.44], [3.72, 0.48], [3.82, 0.46], [3.82, 0.38], [3.72, 0.36]], LAMP.y, { n: 24 }), 'gun', { bias: 0.04 });
  P.next().add('knurl', turned([[1.76, 0.3], [1.78, 0.335], [2.4, 0.335], [2.42, 0.3]], LAMP.y), 'rubber', { aux: around, bias: 0.08 }); P.next().add('coat', turned([[2.62, 0.25], [2.62, 0.3], [2.78, 0.3], [2.82, 0.25]], LAMP.y), 'amber'); P = on('lightHead'); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; P.next().add('metal', new THREE.BoxGeometry(0.5, 0.06, 0.1).translate(3.42, 0.475, 0).rotateX(a).translate(0, LAMP.y, 0), 'gun', { bias: 0.1 }); }
  P.next().add('lens', turned([[3.76, 0], [3.75, 0.2], [3.7, 0.37]], LAMP.y, { n: 22 }), 'lamp', { aux: (v) => [Math.hypot(v.y - LAMP.y, v.z) / 0.37, 0, 0] });
  P = on('light'); both((s) => { P.next().add('metal', slab([[1.94, -0.44], [1.94, -0.1], [2.04, -0.03], [3.0, -0.03], [3.1, -0.1], [3.1, -0.4]], 0.3 * s, 0.44 * s, { b: 0.035 }), 'gun', { bias: 0.08 }); SCREWS.lightScrew.forEach(([x, y], i) => screw(on('lightScrew' + i + (s > 0 ? 'R' : 'L')), x, y, 0.1, 0.42, 0.5, s, 'amber')); });
  P.next().add('matte', box(1.94, 3.1, -0.42, -0.26, -0.33, 0.33), 'gun');

  // silencer: ten flats, a knurled nut, flutes near the end
  P = on('tube'); P.next().add('metal', turned([[4.52, 0.2], [4.5, 0.36], [4.5, 0.4], [4.58, 0.46], [7.98, 0.46], [8.1, 0.39], [8.14, 0.39], [CAN, 0.36], [CAN, 0.17], [7.9, 0.15]], BORE, { n: 10 }), 'gun', { bias: 0.02, crease: 0.4 }); P.next().add('flat', turned([[8.0, 0], [8.0, 0.16]], BORE), 'rubber', { bias: 0.02 });
  P = on('can'); P.next().add('knurl', turned([[4.06, 0.22], [4.06, 0.36], [4.12, 0.42], [4.44, 0.42], [4.5, 0.36], [4.5, 0.16]], BORE), 'amber', { aux: around }); P = on('baffles'); for (let i = 0; i < 4; i++) { const x = 4.72 + i * 0.34; P.next().add('metal', turned([[x, 0.09], [x + 0.17, 0.33], [x + 0.25, 0.34], [x + 0.25, 0.28], [x + 0.06, 0.1]], BORE, { n: 18 }), i % 2 ? 'gun' : 'steel', { bias: 0.06 }); } P = on('tube'); for (const x of [4.98, 7.5]) P.next().add('coat', turned([[x, 0.43], [x, 0.485], [x + 0.13, 0.485], [x + 0.13, 0.43]], BORE, { n: 10 }), 'amber', { crease: 0.4 });
  for (let i = 0; i < 10; i++) { const a = ((i + 0.5) / 10) * TAU; P.next().add('matte', new THREE.BoxGeometry(1.7, 0.03, 0.12).translate(6.32, 0.437, 0).rotateX(a).translate(0, BORE, 0), 'rubber', { bias: 0.02 }); }
  const all = Object.fromEntries(Object.entries(G).map(([k, p]) => [k, p.finish()])); for (const k of Object.keys(all)) if (k.startsWith('holo')) for (const [, g] of all[k]) g.applyMatrix4(SIGHT); return all;
}
// an empty case, flying out
export function casing() { const P = new Parts(); P.next().add('metal', turned([[-0.3, 0], [-0.3, 0.125], [-0.27, 0.13], [-0.25, 0.13], [-0.23, 0.105], [-0.2, 0.12], [0.3, 0.115], [0.3, 0.085], [0, 0.08]], 0, { n: 14 }), 'brass', { bias: 0.04 }); return P.finish()[0][1]; }
