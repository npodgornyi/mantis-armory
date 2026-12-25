// The Hornet once more, as a low poly model of blocks with painted textures: few flat faces, square texels that stick to the surface and all have one size, no outlines, colours that drift from tone to tone.
// Same space and the same named groups as model.js, so that whatever index.js moves there moves here too. Rounder things become prisms with eight sides, cuts and labels are painted.
import * as THREE from 'three/webgpu';
import { Fn, abs, attribute, clamp, dot, float, floor, fwidth, max, mix, normalWorld, normalize, positionLocal, positionWorld, select, shadow, smoothstep, step, texture, uv, vec2, vec3, vec4 } from 'three/tsl';
import { ID, LIGHT, RAMPS } from './look.js';
import { SPILL, burnt, filmed, fired } from './spill.js';
import { glowing, heat } from './heat.js';
import { BEAM, BORE, BUTTERFLY, CAN, LAMP, MUZZLE, SIGHT, back, front, PINS, SCREWS } from './model.js';
import { clamp as hold, hash } from '../forge.js';

export const TEXEL = 15; // texels in one unit
const TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), SIDE = 512;
// tone 0..1 -> one of sixteen steps between the seven of the ramp
const shade = (r, t) => { const k = (t / 15) * 6, i = Math.min(5, Math.floor(k)), f = k - i; return r[i].map((v, c) => Math.round(v + (r[i + 1][c] - v) * f)); };
// calm planes: wide strokes that differ a little, a few odd texels only
const stroke = (i, j, s) => (hash((i >> 3) + s * 31, (j >> 1) + s * 17) - 0.5) * 0.07 + (hash(i * 7 + s, j * 5 + s * 3) > 0.93 ? 0.06 : 0);
const plain = (ramp, tone, { gloss = 0, rim = 0.14, fall = 0.06, seed = 1 } = {}) => (i, j, w, h, f) => { let t = tone + stroke(i + f * 13, j, seed) - (j / Math.max(1, h - 1) - 0.4) * fall; if (w > 3 && h > 2) { if (j === 0) t += rim; else if (j === h - 1) t -= rim * 0.8; else if (i === 0) t += rim * 0.5; else if (i === w - 1) t -= rim * 0.4; } return [ramp, t, gloss]; };

class Kit {
  constructor() { this.cv = Object.assign(document.createElement('canvas'), { width: SIDE, height: SIDE }); this.g = this.cv.getContext('2d'); this.img = this.g.createImageData(SIDE, SIDE); this.x = this.y = this.row = 0; this.key = new Uint8Array(SIDE * SIDE); this.other = new Uint8Array(SIDE * SIDE); this.mask = new Uint8Array(SIDE * SIDE); } // other: with the second set of decals; mask: what the thin film lies on
  // a piece of the texture, with a border of one texel so that nothing bleeds in
  paint(w, h, f, face = 0) {
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h)); if (this.x + w + 2 > SIDE) { this.x = 0; this.y += this.row; this.row = 0; } if (this.y + h + 2 > SIDE) throw new Error('the texture is full');
    for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) { const [ramp, tone, gloss = 0, ramp2 = ramp, tone2 = tone] = f(hold(i, 0, w - 1), hold(j, 0, h - 1), w, h, face), n = (this.y + j + 1) * SIDE + this.x + i + 1; this.key[n] = ID[ramp] * 16 + hold(Math.round(tone * 15), 0, 15); this.other[n] = ID[ramp2] * 16 + hold(Math.round(tone2 * 15), 0, 15); this.img.data[n * 4 + 3] = 128 + gloss * 127; }
    const r = { x: this.x + 1, y: this.y + 1, w, h }; this.x += w + 2; this.row = Math.max(this.row, h + 2); return r;
  }
  // the colours of a theme, laid over what was painted
  dye(all, decals = false) { if (this.map) { this.was.image.data.set(this.map.image.data); this.filmWas.image.data.set(this.mask); this.was.needsUpdate = this.filmWas.needsUpdate = true; } const list = new Uint8Array(256 * 3); for (const [name, id] of Object.entries(ID)) for (let t = 0; t < 16; t++) list.set(shade(all[name], t), (id * 16 + t) * 3); const d = this.img.data; for (let i = 0, k = decals ? this.other : this.key; i < k.length; i++) { const c = k[i] * 3; d[i * 4] = list[c]; d[i * 4 + 1] = list[c + 1]; d[i * 4 + 2] = list[c + 2]; this.mask[i] = k[i] < 16 ? 255 : 0; } if (this.map) this.map.needsUpdate = this.film.needsUpdate = true; }
  finish() { this.film = new THREE.DataTexture(this.mask, SIDE, SIDE, THREE.RedFormat); this.film.minFilter = this.film.magFilter = THREE.NearestFilter; this.film.needsUpdate = true; this.filmWas = new THREE.DataTexture(new Uint8Array(this.mask), SIDE, SIDE, THREE.RedFormat); this.filmWas.minFilter = this.filmWas.magFilter = THREE.NearestFilter; this.filmWas.needsUpdate = true; this.dye(RAMPS); const t = this.map = new THREE.DataTexture(new Uint8Array(this.img.data.buffer), SIDE, SIDE); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; this.was = new THREE.DataTexture(new Uint8Array(t.image.data), SIDE, SIDE); this.was.colorSpace = t.colorSpace; this.was.minFilter = this.was.magFilter = THREE.LinearFilter; this.was.needsUpdate = true; /* not clone(): that shares the picture */ return t; }
}
const LETTERS = { H: '101101111101101', O: '111101101101111', R: '110101110101101', N: '110101101101101', E: '111100110100111', T: '111010010010010', P: '111101111100100', I: '111010010010111', S: '111100111001111', M: '101111111101101', A: '010101111101101' };
class Mesh {
  constructor(kit) { this.kit = kit; this.p = []; this.t = []; this.r = []; }
  tri(a, b, c, region, at) { for (const v of [a, b, c]) { this.p.push(v.x, v.y, v.z); this.r.push(v.x, v.y, v.z); const [i, j] = at(v); this.t.push(region.x + i, region.y + j); } }
  // a flat piece with straight edges, seen against the clock from outside; u and v: the directions in which its texture runs
  flat(pts, painter, face = 0) {
    const n = V().crossVectors(V().subVectors(pts[1], pts[0]), V().subVectors(pts[2], pts[0])).normalize(), u = Math.abs(n.x) > 0.8 ? V(0, 0, -Math.sign(n.x)) : V(Math.abs(n.z) > 0.3 ? Math.sign(n.z) : 1), v = V().crossVectors(n, u).normalize(); u.crossVectors(v, n).normalize();
    const q = pts.map((p) => new THREE.Vector2(p.dot(u), p.dot(v))), x0 = Math.min(...q.map((p) => p.x)), y1 = Math.max(...q.map((p) => p.y)), w = Math.max(...q.map((p) => p.x)) - x0, h = y1 - Math.min(...q.map((p) => p.y));
    const r = this.kit.paint(w * TEXEL, h * TEXEL, painter, face), at = (p) => [((p.dot(u) - x0) / w) * r.w, ((y1 - p.dot(v)) / h) * r.h]; for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(q, [])) this.tri(pts[a], pts[b], pts[c], r, at);
  }
  // an outline in x and y with a thickness. side(x, y, s): the painter of its two faces, in the measure of the model; edge: of what lies between them
  slab(pts, z0, z1, side, edge, { inset = 0 } = {}) {
    let s = 0; pts.forEach(([x, y], i) => { const [u, v] = pts[(i + 1) % pts.length]; s += x * v - u * y; }); if (s < 0) pts = [...pts].reverse(); const n = pts.length, x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0])), y1 = Math.max(...pts.map((p) => p[1]));
    const face = (k) => (i, j, w, h) => {
      const x = k > 0 ? x0 + (i + 0.5) / TEXEL : x1 - (i + 0.5) / TEXEL, y = y1 - (j + 0.5) / TEXEL, c = side(x, y, i, j, w, h, k); if (c[0] !== 'gun' || c[1] < 0.3) return c;
      let near = 1 / TEXEL, tone = 0; pts.forEach(([a, b], q) => { const [u, v] = pts[(q + 1) % n], l = Math.hypot(u - a, v - b), t = hold(((x - a) * (u - a) + (y - b) * (v - b)) / l / l, 0, 1), d = Math.hypot(x - a - (u - a) * t, y - b - (v - b) * t); if (d < near) { near = d; const up = (a - u) / l, left = (b - v) / l; tone = up > 0.5 ? 0.24 : up < -0.5 ? -0.17 : left > 0 ? 0.12 : -0.08; } }); return [c[0], c[1] + tone, c[2]]; // grey parts get a light upper edge and a dark lower one
    };
    this.flat(pts.map(([x, y]) => V(x, y, z1)), face(1)); this.flat([...pts].reverse().map(([x, y]) => V(x, y, z0)), face(-1));
    pts.forEach(([x, y], i) => { const [u, v] = pts[(i + 1) % n]; this.flat([V(u, v, z1), V(x, y, z1), V(x, y, z0), V(u, v, z0)], edge, i + 2); });
  }
  box(x0, x1, y0, y1, z0, z1, painter) { this.slab([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], Math.min(z0, z1), Math.max(z0, z1), (x, y, i, j, w, h, k) => painter(i, j, w, h, k > 0 ? 0 : 1), painter); }
  // a prism along x. ring: [z, y] against the clock seen from the muzzle's side; painter(i, j, w, h, side number); ends: painters of back and front
  bar(ring, x0, x1, painter, ends = [painter, painter], grow = 1, mid = [0, 0]) {
    const at = (x, k) => ring.map(([z, y]) => V(x, mid[1] + (y - mid[1]) * k, mid[0] + (z - mid[0]) * k)), a = at(x0, 1), b = at(x1, grow), n = ring.length;
    for (let i = 0; i < n; i++) { const m = (i + 1) % n; this.flat([a[i], b[i], b[m], a[m]], painter, i); }
    if (ends[1]) this.flat([...b].reverse(), ends[1], 20); if (ends[0]) this.flat(a, ends[0], 21);
  }
  tube(list, y, painter, ends, z = 0) { for (let k = 0; k < list.length - 1; k++) { const [x0, r0] = list[k], [x1, r1] = list[k + 1], ring = Array.from({ length: 8 }, (_, i) => { const a = -((i + 0.5) / 8) * TAU; return [z + Math.cos(a) * r0 * 1.06, y + Math.sin(a) * r0 * 1.06]; }); this.bar(ring, x0, x1, painter, [k ? null : (ends?.[0] || painter), k === list.length - 2 ? (ends?.[1] || painter) : null], r1 / r0, [z, y]); } }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2)); g.setAttribute('rest', new THREE.Float32BufferAttribute(this.r, 3)); g.computeVertexNormals(); return g; }
}
const hole = (ramp = 'gun', tone = 0.55) => (i, j, w, h) => { const d = Math.max(Math.abs((i + 0.5) / w - 0.5), Math.abs((j + 0.5) / h - 0.5)); return d < 0.3 ? ['rubber', 0.02, 0] : d < 0.4 ? [ramp, 0.2, 0.3] : [ramp, tone + (j < h / 2 ? 0.12 : -0.08), 0.8]; };
const glass = (ramp) => (i, j, w, h) => { const d = Math.max(Math.abs((i + 0.5) / w - 0.5), Math.abs((j + 0.5) / h - 0.5)); return d > 0.4 ? ['gun', 0.2, 0] : [ramp, d < 0.17 ? 0.92 : 0.62, -1]; }; // gloss below zero: it glows while its light is on

function build(kit, name) {
  const m = new Mesh(kit), gun = plain('gun', 0.5, { gloss: 0.3, rim: 0.2 }), dark = plain('gun', 0.28), black = plain('rubber', 0.3), gold = plain('amber', 0.6, { gloss: 0.9 }), pin = plain('steel', 0.62, { gloss: 1 }), both = (f) => { f(1); f(-1); }, flat = (p) => (x, y, i, j, w, h, k) => p(i, j, w, h, k);
  if (name === 'slide') {
    // side: a light band on top, warm body, slanted cuts, label, a framed field, dark foot, all as in a painted texture
    const side = (x, y, i, j, w, h, k) => {
      const s = x - (y - 0.8) * 0.45, cut = (a, n, d) => { const q = (s - a) / d; return q >= 0 && q < n && q % 1 < 0.5 ? q % 1 : -1; }, t = stroke(i, j, 3);
      if (y < 0.68) return ['amber', 0.12 + t * 0.6, 0.2]; if (y < 0.76) return ['amber', x > -1.7 && x < 2.7 ? 0.36 : 0.24, 0.5];
      if (y > 1.24) return ['amber', 0.86 + t, 1]; if (i === 0 || i === w - 1) return ['amber', 0.72, 1];
      if (y > 0.84 && y < 1.22) { for (const [a, n, d] of [[-2.7, 3, 0.27], [3.0, 3, 0.27]]) { const c = cut(a, n, d); if (c >= 0) return ['amber', c < 0.25 ? 0.03 : 0.16, 0]; } for (const a of [1.72, 2.34]) { const q = s - a; if (q > 0 && q < 0.42) return y > 1.15 || q < 0.07 ? ['amber', 0.1, 0] : ['steel', 0.34 + (y - 0.84) * 0.7, 0.8]; if (q > -0.08 && q < 0.5) return ['amber', 0.74, 1]; } }
      if (x > -1.76 && x < 0.04 && y > 0.76 && y < 1.24) { // label
        const a = Math.floor((k > 0 ? x + 1.76 : 0.04 - x) * TEXEL), b = Math.floor((1.3 - y) * TEXEL) - 1, c = Math.floor((a - 2) / 4), g = 'HORNET'[c]; if (b >= 0 && b < 7 && a >= 0 && a < 27) { const ink = (l) => a > 1 && l && b > 0 && b < 6 && LETTERS[l][(b - 1) * 3 + ((a - 2) % 4)] === '1' && (a - 2) % 4 < 3, base = b === 0 ? 0.76 : b === 6 ? 0.44 : 0.6 + t; return ['bone', ink(g) ? 0.16 : base, 0, 'bone', ink('PRISMA'[c]) ? 0.16 : base]; } }
      { const a = Math.round((k > 0 ? x - 0.33 : 0.33 - x) * TEXEL), b = Math.round((y - 1.02) * TEXEL), base = 0.5 + (y - 0.95) * 0.16 + t; if ((!a && Math.abs(b) < 3) || (!b && Math.abs(a) < 3)) return ['amber', base, 0.8, 'bone', 0.98]; } // a star, only in the second set
      if (x > 0.62 && x < 1.62 && Math.abs(y - 0.88) < 0.04) return ['amber', 0.74, 1];
      return ['amber', 0.5 + (y - 0.95) * 0.16 + t, 0.8];
    };
    const top = (i, j, w, h) => ['amber', 0.84 + stroke(i, j, 6) + (j === 0 ? 0.08 : 0), 1], W = 0.5, T = 0.36;
    const sect = (x0, x1, high) => { // a stretch of the slide: sides from the painter above, chamfers and roof
      both((k) => { const pts = [[x0, 0.62], [x1, 0.62], [x1, Math.min(high, 1.3)], [x0, Math.min(high, 1.3)]], z = W * k, l = pts.map(([x, y]) => V(x, y, z)); if (k < 0) l.reverse(); m.flat(l, (i, j, w, h) => side(k > 0 ? x0 + (i + 0.5) / TEXEL : x1 - (i + 0.5) / TEXEL, Math.min(high, 1.3) - (j + 0.5) / TEXEL, i + 40, j, 999, h, k)); });
      if (high > 1.3) { both((k) => { const l = [V(x0, 1.3, W * k), V(x1, 1.3, W * k), V(x1, high, T * k), V(x0, high, T * k)]; if (k < 0) l.reverse(); m.flat(l, (i, j, w, h) => ['amber', 0.92 + stroke(i, j, 9), 1]); }); m.flat([V(x0, high, T), V(x1, high, T), V(x1, high, -T), V(x0, high, -T)], top); } else m.flat([V(x0, high, W), V(x1, high, W), V(x1, high, -W), V(x0, high, -W)], plain('amber', 0.3));
      m.flat([V(x0, 0.62, -W), V(x1, 0.62, -W), V(x1, 0.62, W), V(x0, 0.62, W)], plain('amber', 0.12));
    };
    sect(-2.9, 0.06, 1.5); sect(0.06, 1.34, 1.16); sect(1.34, 3.9, 1.5);
    const end = (x, s, painter, lo = 0.62) => { const l = [[W, lo], [W, 1.3], [T, 1.5], [-T, 1.5], [-W, 1.3], [-W, lo]].map(([z, y]) => V(x, y, z)); m.flat(s > 0 ? l.reverse() : l, painter, 5); };
    const plate = (i, j, w, h) => { const a = Math.min(i, w - 1 - i), y = 1.5 - (j + 0.5) / TEXEL; return a < 2 || j < 2 ? ['amber', j < 2 ? 0.84 : 0.56, 1] : a < 3 || j < 3 || j > h - 2 ? ['gun', 0.16, 0] : ['gun', 0.42 + stroke(i, j, 4) + (y - 1) * 0.2, 0.4]; };
    end(-2.9, -1, (i, j, w, h) => { const d = Math.hypot(i + 0.5 - w / 2, j + 0.5 - h * 0.55); return d < 1.6 ? ['steel', 0.7, 1] : d < 2.6 ? ['gun', 0.14, 0] : plate(i, j, w, h); }); end(3.9, 1, (i, j, w, h) => { const y = 1.5 - (j + 0.5) / TEXEL, z = (i + 0.5 - w / 2) / TEXEL, r = Math.max(Math.abs(y - BORE), Math.abs(z)); return r < 0.26 ? ['rubber', 0.04, 0] : plate(i, j, w, h); }); end(0.06, 1, plain('amber', 0.3), 1.16); end(1.34, -1, plain('amber', 0.3), 1.16);
    m.box(1.6, 3.1, 1.49, 1.53, -0.14, 0.14, (i, j) => ['rubber', i % 3 ? 0.42 : 0.12, 0]);
  }
  // small pieces, the same as in model.js: first what is seen on it, then what is hidden until it is taken apart
  if (name === 'sightF') { m.slab([[3.24, 1.49], [3.34, 1.78], [3.5, 1.78], [3.68, 1.49]], -0.09, 0.09, flat(black), black); m.box(3.22, 3.27, 1.62, 1.74, -0.05, 0.05, () => ['red', 0.75, 0]); }
  if (name === 'sightR') { m.box(-2.78, -2.34, 1.49, 1.6, -0.34, 0.34, black); both((k) => { m.box(-2.76, -2.44, 1.58, 1.8, 0.1 * k, 0.34 * k, black); m.box(-2.79, -2.75, 1.63, 1.75, 0.16 * k, 0.28 * k, () => ['red', 0.75, 0]); }); }
  if (name === 'extractor') m.box(-0.28, 0.06, 1.1, 1.19, 0.47, 0.54, pin); if (name === 'cover') m.box(-2.96, -2.86, 0.72, 1.3, -0.27, 0.27, plain('gun', 0.42, { gloss: 0.4, rim: 0.2 }));
  const turns = (x0, x1, y, r, n, c = 'brass') => { const d = (x1 - x0) / n; for (let i = 0; i < n; i++) m.box(x0 + i * d, x0 + (i + 0.55) * d, y - r, y + r, -r, r, plain(c, 0.62, { gloss: 1 })); };
  if (name === 'striker') { m.box(-2.72, -2.52, 0.86, 1.14, -0.14, 0.14, pin); m.box(-2.52, -1.52, 0.93, 1.07, -0.07, 0.07, plain('steel', 0.55, { gloss: 1 })); m.box(-1.52, -1.28, 0.96, 1.04, -0.04, 0.04, pin); turns(-2.44, -1.72, 1, 0.12, 6); }
  if (name === 'cap') m.tube([[4.0, 0.3], [4.32, 0.3]], BORE, (i, j) => ['amber', i % 2 ? 0.66 : 0.42, 1], [plain('amber', 0.4), hole('amber', 0.6)]);
  if (name === 'sear') m.box(-2.3, -1.8, 0.5, 0.96, -0.12, 0.12, pin); if (name === 'eject') m.box(-1.5, -1.24, 0.46, 0.86, 0.04, 0.2, pin); if (name === 'block') { m.box(0.5, 1.1, 0.5, 0.82, -0.2, 0.2, gun); m.box(0.62, 0.98, 0.8, 0.88, -0.12, 0.12, pin); }
  if (name === 'rod') { m.box(1.36, 1.46, 0.62, 0.9, -0.14, 0.14, pin); m.box(1.46, 3.8, 0.71, 0.81, -0.05, 0.05, plain('steel', 0.55, { gloss: 1 })); } if (name === 'coil') turns(1.52, 2.64, 0.76, 0.12, 9);
  if (name === 'strap') m.slab([[back(-0.62) - 0.05, -0.62], [back(-2.78) - 0.05, -2.78], [back(-2.78) + 0.1, -2.78], [back(-0.62) + 0.1, -0.62]], -0.27, 0.27, flat(black), (i, j, w, h) => ['rubber', h > 9 && j % 4 < 2 ? 0.2 : 0.46, 0]);
  if (name === 'well') m.slab([[front(-2.96) + 0.14, -2.96], [back(-2.96) - 0.06, -2.96], [back(-3.26) - 0.14, -3.26], [front(-3.26) + 0.24, -3.26]], -0.52, 0.52, flat(plain('gun', 0.6, { gloss: 0.3 })), gun);
  if (name === 'baffles') for (let i = 0; i < 4; i++) m.tube([[4.72 + i * 0.34, 0.12], [4.86 + i * 0.34, 0.32], [4.96 + i * 0.34, 0.32]], BORE, plain(i % 2 ? 'gun' : 'steel', 0.6, { gloss: 1, rim: 0.1 }), [hole('steel', 0.5), hole('steel', 0.5)]);
  const [, base, at, end] = /^(\D+?)(\d?)([RL])$/.exec(name) || [], e = end === 'L' ? -1 : 1, screw = (x, y, r, z0, z1, c) => { m.box(x - r, x + r, y - r, y + r, z0 * e, z1 * e, (i, j, w, h) => [c, w > 2 && Math.floor(h / 2) === j ? 0.24 : 0.66, 1]); m.box(x - r * 0.5, x + r * 0.5, y - r * 0.5, y + r * 0.5, (z0 - 0.3) * e, z0 * e, plain('steel', 0.45, { gloss: 1 })); };
  if (base === 'pin') screw(...PINS[at].slice(0, 2), 0.075, 0.42, 0.5, 'steel'); if (base === 'grip') screw(...SCREWS.grip[at], 0.085, 0.45, 0.53, 'steel'); if (base === 'holoScrew') screw(...SCREWS[base][at], 0.08, 0.68, 0.74, 'amber'); if (base === 'laserScrew') screw(...SCREWS[base][at], 0.085, 0.5, 0.55, 'amber'); if (base === 'lightScrew') screw(...SCREWS[base][at], 0.1, 0.45, 0.51, 'amber');
  if (base === 'stop') m.box(-0.7, 0.3, 0.42, 0.55, 0.42 * e, 0.5 * e, plain('gun', 0.3, { gloss: 0.4 })); if (base === 'lever') m.box(0.92, 1.3, 0.3, 0.45, 0.42 * e, 0.49 * e, plain('steel', 0.45, { gloss: 1 })); if (base === 'release') m.box(-1.24, -1, -0.38, -0.14, 0.42 * e, 0.53 * e, plain('red', 0.62));
  if (/^(round|case|bullet|primer)/.test(name)) { // a round, whole or in its three pieces
    const x = front(-0.72) - 0.56, y = -0.72, all = name.startsWith('round'); if (all || name === 'case') m.box(x - 0.46, x + 0.16, y - 0.13, y + 0.13, -0.13, 0.13, (i2, j, w, h, f) => ['brass', i2 === 0 ? 0.4 : i2 === 1 ? 0.2 : j === 0 ? 0.92 : 0.64, 1]);
    if (all || name === 'bullet') { m.box(x + (all ? 0.16 : 0.04), x + 0.3, y - 0.1, y + 0.1, -0.1, 0.1, plain('amber', 0.44, { gloss: 0.8 })); m.box(x + 0.3, x + 0.4, y - 0.06, y + 0.06, -0.06, 0.06, plain('amber', 0.6, { gloss: 0.8 })); } if (name === 'primer') m.box(x - 0.5, x - 0.42, y - 0.07, y + 0.07, -0.07, 0.07, pin);
  }
  if (name === 'padCoil' || name === 'magCoil') for (let i = 0; i < 5; i++) { const y = -2.32 - i * 0.14, x = (front(y) + back(y)) / 2; m.box(x - 0.2, x + 0.2, y - 0.07, y, -0.18, 0.18, plain('steel', 0.62, { gloss: 1 })); }
  if (name === 'padLift' || name === 'magLift') { const x = (front(-1.2) + back(-1.2)) / 2; m.box(x - 0.66, x + 0.66, -1.32, -1.12, -0.22, 0.22, gold); m.box(x - 0.44, x + 0.4, -1.46, -1.32, -0.14, 0.14, black); }
  if (name === 'holoBase') m.box(-2.24, -0.26, 1.49, 1.68, -0.42, 0.42, dark); if (name === 'holoCell') m.box(-2.02, -1.72, 1.71, 2.0, 0.3, 0.44, plain('steel', 0.7, { gloss: 1, rim: 0.1 })); if (name === 'holoKnob') m.box(-2.06, -1.68, 1.68, 2.02, 0.47, 0.62, (i, j) => ['steel', i % 2 ? 0.62 : 0.3, 1]);
  if (name === 'laserTail') m.box(1.5, 1.68, -0.8, -0.5, -0.17, 0.17, pin); if (name === 'laserHead') m.box(3.6, 3.7, BEAM.y - 0.3, BEAM.y + 0.3, -0.3, 0.3, (i, j, w, h, f) => (f === 3 || w === h ? glass('red')(i, j, w, h) : ['gun', 0.3, 0]));
  if (name === 'laserCell' || name === 'lightCell') { const y = name === 'laserCell' ? BEAM.y : LAMP.y; m.box(1.96, 2.3, y - 0.19, y + 0.19, -0.19, 0.19, gold); m.box(2.3, 2.94, y - 0.19, y + 0.19, -0.19, 0.19, plain('gun', 0.62, { gloss: 0.6 })); m.box(2.94, 3.04, y - 0.07, y + 0.07, -0.07, 0.07, pin); }
  if (name === 'lightTail') m.tube([[1.58, 0.3], [1.72, 0.3]], LAMP.y, plain('gun', 0.56, { gloss: 0.4 })); if (name === 'lightHead') m.tube([[2.82, 0.3], [3.08, 0.46], [3.8, 0.46]], LAMP.y, plain('gun', 0.56, { gloss: 0.4, rim: 0.08 }), [null, glass('lamp')]);
  if (name === 'barrel') { m.box(0.1, 1.3, 0.9, 1.45, -0.38, 0.38, plain('steel', 0.5, { gloss: 1 })); m.box(0.44, 0.96, 1.2, 1.48, 0.06, 0.41, plain('brass', 0.62, { gloss: 1 })); m.tube([[1.2, 0.24], [MUZZLE, 0.24]], BORE, plain('steel', 0.54, { gloss: 1, rim: 0.05 }), [null, hole('steel', 0.6)]); }
  if (name === 'frame') {
    const R = [[3.72, 0.62], [-2.78, 0.62], [-3.36, 0.5], [-2.82, 0.1], [-2.8, -0.25], [back(-3.0), -3.0], [front(-3.0), -3.0], [-0.98, -1.02], [-0.72, -0.86], [-0.72, -0.08], [1.34, -0.08], [1.34, -0.7], [1.0, -0.9], [-0.72, -0.86], [-0.98, -1.02], [1.12, -1.12], [1.56, -0.8], [1.56, -0.04], [3.6, -0.04], [3.72, 0.06]];
    // the outline of the upper part, the grip and the guard as three pieces, so that the opening needs no hole
    const line = (x, y, i, j, w, h, k) => { // the frame's side: panel lines, a stripe of yellow, notches as in the reference
      const t = stroke(i, j, 8); if (y > 0.54) return ['gun', 0.2, 0]; if (x > -2.2 && x < -1.0 && y > 0.24 && y < 0.42) return ['amber', y > 0.36 ? 0.72 : 0.52 + t, 0.8]; if (y > 0.4 && y < 0.47 && x > 1.5) return ['gun', 0.74, 0.5]; if (y < 0.02 && y > -0.06 && x > 1.5) return ['gun', 0.24, 0];
      if (x > 1.7 && y > 0.1 && y < 0.3) { const q = ((x - 1.7) / 0.44) % 1; if (q < 0.42) return ['gun', y > 0.24 ? 0.1 : 0.2, 0]; if (q < 0.5) return ['gun', 0.66, 0.4]; } if (y > 0.1 && y < 0.16 && x < 1.5 && x > -2.4) return ['gun', 0.3, 0]; return ['gun', 0.5 + t + (y > 0.47 ? 0.12 : 0), 0.3]; };
    m.slab([R[0], R[1], R[2], R[3], R[4], [-0.72, -0.25], [-0.72, -0.06], [1.34, -0.06], [1.56, -0.06], [3.6, -0.06], [3.72, 0.06]], -0.42, 0.42, line, gun);
    const X = (x, y) => x - back(y), stock = (x, y, i, j, w, h) => { const a = X(x, y) / (front(y) - back(y)), t = stroke(i, j, 11); if (a > 0.2 && a < 0.82 && y < -0.5 && y > -2.8) return ['gun', a < 0.26 || y > -0.58 ? 0.1 : Math.floor(y * 4) % 2 ? 0.25 : 0.22, 0]; /* the bed of the plate */ return ['gun', a < 0.1 ? 0.6 : 0.42 + t, 0.2]; };
    m.slab([R[4], [back(-3.0), -3.0], [front(-3.0), -3.0], [-0.98, -1.02], [-0.72, -0.9], [-0.72, -0.25]], -0.44, 0.44, stock, (i, j, w, h, f) => ['gun', h > 20 ? (j % 5 < 2 ? 0.2 : 0.46) : 0.4, 0.2]);
    m.slab([[-0.98, -1.02], [1.12, -1.12], [1.02, -0.92], [-0.72, -0.86]], -0.3, 0.3, flat(gun), gun); m.slab([[1.12, -1.12], [1.58, -0.8], [1.36, -0.7], [1.02, -0.92]], -0.3, 0.3, flat(gun), gun); m.slab([[1.36, -0.7], [1.58, -0.8], [1.58, -0.04], [1.36, -0.04]], -0.3, 0.3, flat(gun), (i, j, w, h) => ['gun', h > 5 && j % 3 === 1 ? 0.2 : 0.48, 0.2]);
    m.box(-2.5, 2.6, 0.62, 0.66, -0.26, 0.26, black);
    m.box(1.66, 3.56, -0.18, -0.04, -0.26, 0.26, dark); for (let i = 0; i < 5; i++) m.box(1.72 + i * 0.38, 1.94 + i * 0.38, -0.27, -0.12, -0.34, 0.34, gun);
  }
  if (name === 'plateR' || name === 'plateL') {
    const s = name === 'plateR' ? 1 : -1, at = (a, y) => [back(y) + a * (front(y) - back(y)), y];
    m.slab([at(0.19, -0.48), at(0.19, -2.82), at(0.83, -2.82), at(0.83, -0.48)], Math.min(0.4 * s, 0.5 * s), Math.max(0.4 * s, 0.5 * s), (x, y, i, j) => { const a = (x - back(y)) / (front(y) - back(y)), t = stroke(i, j, 11); const bug = BUTTERFLY[Math.floor((-1.62 + BUTTERFLY.length / 2 / TEXEL - y) * TEXEL)]?.[Math.floor((x - (back(-1.62) + 0.51 * (front(-1.62) - back(-1.62)))) * s * TEXEL + BUTTERFLY[0].length / 2)], own = bug && { a: ['amber', 0.62], b: ['amber', 0.82], c: ['bone', 0.95], w: ['bone', 0.98], k: ['rubber', 0.1] }[bug]; const base = (() => { if (a < 0.25 || y > -0.57) return ['amber', 0.82, 0.8]; if (a > 0.77 || y < -2.72) return ['amber', 0.3, 0.4]; if (y > -2.3 && y < -1.1 && (Math.floor((x - y * 0.3) * TEXEL) + Math.floor(y * TEXEL)) % 4 === 0) return ['amber', 0.36, 0.3]; return ['amber', 0.5 + t + (y + 1.6) * 0.03, 0.6]; })(); return own ? [...base, ...own] : base; }, plain('amber', 0.4));
  }
  if (name === 'blade') m.slab([[0.3, -0.1], [0.4, -0.14], [0.4, -0.3], [0.6, -0.56], [0.48, -0.62], [0.24, -0.32]], -0.06, 0.06, flat(pin), pin);
  if (name === 'trigger') m.slab([[0, 0.05], [0.36, 0.05], [0.36, -0.3], [0.56, -0.64], [0.42, -0.76], [0.14, -0.4]], -0.14, 0.14, flat(gold), gold);
  const foot = (y, h, c) => m.slab([[front(y) + 0.14, y], [back(y), y], [back(y - h) - 0.02, y - h], [front(y - h) + 0.12, y - h]], -0.46, 0.46, flat(c), c);
  if (name === 'pad' || name === 'mag') { // what reaches up into the grip, seen while the magazines are changed
    m.slab([[front(-0.8) - 0.06, -0.8], [back(-0.95) + 0.24, -0.95], [back(-3.28) + 0.24, -3.28], [front(-3.28) - 0.06, -3.28]], -0.32, 0.32, (x, y, i, j) => { const a = front(y) - x, q = (-y - 1.2) / 0.36; return a > 0.44 && a < 0.64 && y < -1.1 ? ['steel', 0.4, 0.8] : a > 0.86 && a < 1.06 && q > 0 && q % 1 < 0.4 && y > -2.8 ? ['brass', 0.7, 0.8] : ['gun', 0.44 + stroke(i, j, 14), 0.3]; }, dark);
    m.box(front(-0.7) - 0.98, front(-0.7) - 0.4, -0.84, -0.62, -0.1, 0.1, (i, j, w) => ['brass', i > w - 3 ? 0.36 : j ? 0.62 : 0.88, 1]);
  }
  if (name === 'padFoot') foot(-3.27, 0.28, plain('bone', 0.58, { rim: 0.2 }));
  if (name === 'mag') { m.slab([[front(-3.1) - 0.05, -3.1], [back(-3.1) + 0.22, -3.1], [back(-4.9) + 0.22, -4.9], [front(-4.9) - 0.05, -4.9]], -0.34, 0.34, (x, y, i, j) => { const a = front(y) - x, q = ((-y - 3.44) / 0.3) % 1; if (a > 0.5 && a < 1.06 && y < -3.44 && y > -4.7) return q < 0.6 ? ['brass', q < 0.2 ? 0.9 : q < 0.4 ? 0.66 : 0.4, 1] : ['rubber', 0.06, 0]; return ['gun', 0.36 + stroke(i, j, 14), 0.3]; }, dark); } if (name === 'magFoot') { foot(-4.84, 0.32, plain('amber', 0.6, { gloss: 0.8 })); }
  if (name === 'holo') {
    m.slab([[-2.24, 1.66], [-2.24, 1.98], [-2.1, 2.12], [-1.42, 2.12], [-1.1, 1.9], [-0.34, 1.9], [-0.34, 1.66]], -0.48, 0.48, (x, y, i, j) => (x < -1.6 && x > -2.0 && y > 1.8 && y < 2.0 ? ['amber', y > 1.92 ? 0.8 : 0.56, 0.8] : ['gun', 0.48 + stroke(i, j, 17), 0.3]), gun);
    both((k) => { m.box(-1.06, -0.42, 1.88, 2.92, 0.46 * k, 0.62 * k, (i, j, w, h, f) => ['gun', (i === 0 || j === 0 ? 0.66 : 0.46) + stroke(i, j, 19), 0.3]); m.slab([[-1.62, 1.72], [-0.3, 1.72], [-0.22, 2.6], [-0.46, 2.94], [-0.86, 2.94], [-1.02, 2.44], [-1.38, 2.08]], 0.61 * k, 0.7 * k, (x, y, i, j) => (x > -0.86 && x < -0.52 && y > 2.14 && y < 2.62 ? ['rubber', y > 2.55 ? 0.05 : 0.2, 0] : ['gun', 0.6 + stroke(i, j, 23) + (y > 2.86 ? 0.12 : 0), 0.4]), gun); m.box(-2.34, -2.22, 1.8, 2.0, 0.1 * k, 0.3 * k, plain('rubber', 0.45)); });
    m.box(-1.06, -0.42, 2.88, 3.06, -0.5, 0.5, plain('gun', 0.6)); m.box(-1.06, -0.42, 1.86, 1.94, -0.48, 0.48, dark);
  }
  if (name === 'laser') {
    m.slab([[1.7, -0.26], [1.64, -0.44], [1.72, -1.04], [3.62, -1.04], [3.62, -0.26]], -0.44, 0.44, (x, y, i, j, w, h, k) => { const u = k > 0 ? x : 5.0 - x; if (u > 1.95 && u < 2.95 && y > -0.9 && y < -0.5) { const a = Math.floor((u - 1.95) * TEXEL), b = Math.floor((-0.5 - y) * TEXEL); return b > 0 && b < 5 && Math.abs(a - 4) < b ? ['red', 0.62, 0] : a > 8 && a < 14 && b % 2 ? ['bone', 0.2, 0] : ['bone', y > -0.57 ? 0.76 : 0.58, 0]; } if (x > 3.12 && x < 3.4 && y < -0.5 && y > -0.86) return ['gun', 0.24, 0]; return ['gun', 0.48 + stroke(i, j, 27) + (y > -0.33 ? 0.14 : 0), 0.3]; }, (i, j, w, h, f) => gun(i, j, w, h, f));
    both((k) => { m.box(1.9, 3.36, -0.42, -0.04, 0.38 * k, 0.51 * k, plain('gun', 0.62, { gloss: 0.3 })); });
  }
  if (name === 'light') {
    m.tube([[1.7, 0.3], [2.62, 0.3]], LAMP.y, (i, j, w) => ['gun', i > 0 && i < 10 && i % 2 ? 0.22 : 0.48, 0.3]); m.tube([[2.62, 0.31], [2.82, 0.31]], LAMP.y, gold);
    m.box(1.94, 3.1, -0.44, -0.24, -0.34, 0.34, dark); both((k) => { m.box(1.94, 3.1, -0.42, -0.04, 0.32 * k, 0.46 * k, plain('gun', 0.62, { gloss: 0.3 })); });
  }
  if (name === 'can') m.tube([[4.08, 0.39], [4.48, 0.39]], BORE, (i, j) => ['amber', i % 2 ? 0.7 : 0.44, 1]); if (name === 'tube') m.tube([[4.46, 0.44], [CAN, 0.44]], BORE, (i, j, w, h) => { const x = i / TEXEL; return (x > 0.36 && x < 0.54) || (x > 3.02 && x < 3.2) ? ['amber', j < 2 ? 0.76 : 0.6, 1] : x > 0.9 && x < 2.7 && j > 1 && j < h - 2 && Math.floor(x * 3.3) % 2 ? ['gun', 0.14, 0] : ['gun', 0.44 + stroke(i, j, 31) + (j === 0 ? 0.12 : 0), 0.5]; }, [dark, hole('gun', 0.42)]);
  const g = m.geometry(); return name.startsWith('holo') ? g.applyMatrix4(SIGHT) : g;
}

export function createBlocks(look, softly, assemble, shapes, CASES) {
  const U = look.U, scene = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff', 1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -8.1, right: 8.1, top: 8.1, bottom: -8.1, near: 1, far: 30 }); sun.shadow.bias = -0.0013; sun.shadow.normalBias = 0.02; sun.shadow.filterNode = softly; sun.position.copy(LIGHT).multiplyScalar(14); scene.add(sun, sun.target);
  const kit = new Kit(), geos = Object.fromEntries(Object.keys(shapes).filter((n) => !/^(name|stick)/.test(n)).map((n) => [n, build(kit, n)])), round = new Mesh(kit); round.box(-0.3, 0.3, -0.12, 0.12, -0.12, 0.12, (i, j, w) => ['brass', i === 0 ? 0.4 : j === 0 ? 0.9 : 0.66, 1]); const caseGeo = round.geometry();
  const map = texture(kit.finish()), mapWas = texture(kit.was), L = vec3(...LIGHT.toArray()), p0 = positionLocal;
  const paint = Fn(() => { const p = uv(), seam = floor(p.add(0.5)), f = max(fwidth(p), 1e-4); const at = seam.add(clamp(p.sub(seam).div(f), -0.5, 0.5)).div(SIDE); return mix(mapWas.sample(at), map.sample(at), burnt(SPILL.toGun.mul(vec4(positionWorld, 1)).xyz).x); }); // a texel keeps a hard edge of one screen pixel at any size
  const make = (lamp) => {
    const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
    mat.colorNode = Fn(() => {
      const t = paint().toVar(), N = normalize(normalWorld), cell = floor(attribute('rest', 'vec3').mul(TEXEL)).add(0.5).div(TEXEL), hue = floor(look.film(N, cell.add(look.away)).mul(14)).div(14); // the thin film, texel by texel in fourteen colours
      const b = burnt(SPILL.toGun.mul(vec4(positionWorld, 1)).xyz).toVar(), now = b.x, spot = floor(uv()).add(0.5).div(SIDE); t.rgb.assign(filmed(t.rgb, hue, mix(texture(kit.filmWas, spot).r.mul(SPILL.film.x), texture(kit.film, spot).r.mul(SPILL.film.y), now)));
      const day = max(dot(N, L), 0).mul(smoothstep(0.08, 0.92, shadow(sun))).toVar(), k = day.mul(0.68).add(0.36).add(N.y.mul(0.09)).add(max(N.z, 0).mul(0.12)).toVar(), c = t.rgb.mul(mix(vec3(0.38, 0.29, 0.4), vec3(1.16, 1.1, 1.02), clamp(k, 0, 1))).toVar(), g = t.a.mul(255).sub(128).div(127).toVar(), gloss = clamp(g, 0, 1);
      const p = floor(attribute('rest', 'vec3').mul(TEXEL)).add(0.5).div(TEXEL).toVar(), glow = float(0).toVar(), core = float(0).toVar(); // the lights run over it texel by texel
      const run = (s, q, wide, strong) => { const x = s.sub(q.x).toVar(), tail = select(x.greaterThan(0), smoothstep(0.35, 0, x), smoothstep(1, 0, x.negate().div(q.y))).mul(q.z).mul(strong); glow.addAssign(floor(tail.mul(5).add(0.5)).div(5)); core.addAssign(step(abs(x), wide).mul(q.z).mul(strong)); };
      const at = p.add(look.away); run(at.x.add(at.y.mul(0.55)), U.sweep, 0.12, 1); run(p.x, U.edge, 0.3, step(1.28, p.y).mul(step(p.y, 1.56)));
      c.assign(mix(c, c.mul(1.45).add(vec3(0.16, 0.13, 0.08)), clamp(glow, 0, 1).mul(gloss))); c.assign(mix(c, vec3(1, 0.98, 0.92), clamp(core, 0, 1).mul(gloss).mul(0.85)));
      c.assign(mix(c, mix(t.rgb.mul(0.55), t.rgb.mul(1.5).add(0.12), lamp), step(g, -0.5))); // glass with a light behind it
      c.assign(fired(glowing(c, heat(SPILL.toGun.mul(vec4(positionWorld, 1)).xyz)), b)); return c.add(vec3(1, 0.62, 0.25).mul(floor(U.flash.mul(smoothstep(-2, 4, p.x)).mul(abs(N.x).mul(0.6).add(max(N.y, 0).mul(0.6)).add(0.15)).mul(4)).div(4)).mul(0.4)); // a shot
    })(); return mat;
  };
  const metal = make(float(0)), lit = { laserHead: make(U.laser), lightHead: make(U.lamp) }, still = (m) => { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };
  const gun = assemble(scene, (name, g) => { if (geos[name]) g.add(still(new THREE.Mesh(geos[name], lit[name] || metal))); }), cases = still(new THREE.InstancedMesh(caseGeo, metal, CASES)); cases.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(cases);
  return { scene, cases, dye: (all, decals) => kit.dye(all, decals), ...gun };
}
