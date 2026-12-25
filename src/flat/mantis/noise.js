// Soft noise out of a small picture in three dimensions, -1 to 1, repeating every 8 units. It stands in for mx_noise_float wherever many materials need it: that one is worked out in the shader, and the card took seconds longer to prepare them all.
import * as THREE from 'three/webgpu';
import { float, texture3D } from 'three/tsl';

const N = 64, CELLS = 8, data = new Uint8Array(N ** 3);
{
  let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, g = Array.from({ length: CELLS ** 3 }, () => { const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - z * z); return [r * Math.cos(a), r * Math.sin(a), z]; }), step = N / CELLS, ease = (t) => t * t * t * (t * (t * 6 - 15) + 10), mix = (a, b, t) => a + (b - a) * t;
  const e = Array.from({ length: step }, (_, i) => ease(i / step)), at = (x, y, z, fx, fy, fz) => { const v = g[((z % CELLS) * CELLS + (y % CELLS)) * CELLS + (x % CELLS)]; return v[0] * fx + v[1] * fy + v[2] * fz; };
  for (let k = 0, n = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++, n++) {
    const x = (i / step) | 0, y = (j / step) | 0, z = (k / step) | 0, a = (i % step) / step, b = (j % step) / step, c = (k % step) / step, u = e[i % step], v = e[j % step], w = e[k % step], row = (dy, dz) => mix(at(x, y + dy, z + dz, a, b - dy, c - dz), at(x + 1, y + dy, z + dz, a - 1, b - dy, c - dz), u);
    data[n] = Math.round(127.5 + 127.5 * Math.max(-1, Math.min(1, mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w) * 1.15)));
  }
}
const map = new THREE.Data3DTexture(data, N, N, N); Object.assign(map, { format: THREE.RedFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, needsUpdate: true });
export const noise = (p) => texture3D(map, p.div(CELLS), float(0)).r.mul(2).sub(1);
