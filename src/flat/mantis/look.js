// Pixel art out of real geometry. Materials do not write colours: they write a tone (0..1), the ramp it belongs to and the part it is, and post.js looks the colour up. Seven tones a ramp, hard steps, no blending.
import * as THREE from 'three/webgpu';
import { Discard, Fn, If, abs, attribute, cameraPosition, dot, float, floor, fract, fwidth, length, max, min, mix, mx_noise_float, normalWorld, normalize, positionLocal, positionWorld, reflect, select, shadow, sin, smoothstep, step, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { noise } from './noise.js';
import { SPILL, burnt } from './spill.js';

export const ramp = (s) => s.split(' ').map((c) => [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16)));
export const RAMPS = {
  amber: ramp('32161c 63302a a45f2e d3922f efbb42 fbdf79 fff7cf'), gun: ramp('0d0e13 181a20 25282f 363a42 4e535b 7b8188 c4c8c6'), rubber: ramp('08090c 111216 1c1e23 2b2e34 40444b 5d626a 8d9299'),
  steel: ramp('14171d 282d37 454d5a 6b7686 9ba8b6 d0d9e0 ffffff'), brass: ramp('2e1812 5c3418 935f1c c48d2f e6ba52 f9e08c fffad8'), red: ramp('2a070e 590f1b 971a26 d72f35 fa5a48 ffa57e ffeeda'),
  lamp: ramp('2a2620 5b5340 978a60 d1c284 f3e7ad fff8dc ffffff'), bone: ramp('2f2a2c 57504c 8a8274 b8b09b d9d2bb f0ebd8 ffffff'),
};
export const ID = Object.fromEntries(Object.keys(RAMPS).map((k, i) => [k, i]));
export const LIGHT = new THREE.Vector3(-0.42, 0.78, 0.6).normalize(), RAKE = 0.3;

// honeycomb: 0 in the middle of a cell, 1 at its walls
export const honeycomb = (p) => { const s = vec2(1, 1.7320508), h = s.mul(0.5), a = fract(p.div(s)).mul(s).sub(h), b = fract(p.sub(h).div(s)).mul(s).sub(h), q = abs(select(dot(a, a).lessThan(dot(b, b)), a, b)); return max(dot(q, s.mul(0.5)), q.x).mul(2); };
// the same, and the middle of the cell
const comb = (p) => { const s = vec2(1, 1.7320508), h = s.mul(0.5), a = fract(p.div(s)).mul(s).sub(h), b = fract(p.sub(h).div(s)).mul(s).sub(h), v = select(dot(a, a).lessThan(dot(b, b)), a, b).toVar(), q = abs(v); return { wall: max(dot(q, s.mul(0.5)), q.x).mul(2), cell: p.sub(v) }; };
export const grip = () => { const p = positionLocal; return vec2(p.x.sub(p.y.mul(RAKE)), p.y); }; // straightens the raked grip

export function createLook(sun) {
  const off = () => uniform(new THREE.Vector3(-99, 1, 0)), U = { sweep: off(), edge: off(), ring: off(), charm: off(), close: uniform(0), plain: uniform(0), flash: uniform(0), laser: uniform(0), lamp: uniform(0) }, L = vec3(...LIGHT.toArray()), sh = smoothstep(0.08, 0.92, shadow(sun));
  const tone = attribute('tone', 'vec3'), aux = attribute('aux', 'vec3'), p = positionLocal, N = normalize(normalWorld), V = normalize(cameraPosition.sub(positionWorld)); // tone: ramp, bias, part. aux: where on the part, see model.js
  const day = max(dot(N, L), 0).mul(mix(float(0.22), float(1), sh)).toVar(), matte = () => day.mul(0.54).add(0.23).add(N.y.mul(0.07)).add(max(dot(N, V), 0).mul(0.08));
  const metal = () => {
    const R = reflect(V.negate(), N).toVar(), lamp = smoothstep(0.5, 0.86, dot(R, L)), strip = smoothstep(0.16, 0.05, abs(R.x.add(R.y.mul(0.35)).sub(0.42)));
    return R.y.mul(0.2).add(0.3).add(lamp.mul(0.42)).add(strip.mul(0.2)).add(sin(R.x.mul(7).add(R.y.mul(3))).mul(0.07)).mul(mix(float(0.68), float(1), sh)).add(day.mul(0.16));
  };
  // Light that runs over the metal. Each is (where it is, how long its tail is, how strong): `sweep` from the back to the muzzle, `edge` along the top of the slide, `ring` round what is turned, `charm` over the levers.
  const run = (s, g) => {
    const x = s.sub(g.x).toVar(), back = x.negate().div(g.y).toVar(), line = (at, wide) => smoothstep(wide, wide * 0.6, abs(x.sub(at)));
    return { glow: select(x.greaterThan(0), smoothstep(0.3, 0, x), smoothstep(1, 0, back)).mul(g.z), core: line(-0.04, 0.085).mul(g.z), lead: line(0.3, 0.026).mul(g.z), streaks: max(smoothstep(0.045, 0.025, abs(back.sub(0.3).mul(g.y))), smoothstep(0.03, 0.016, abs(back.sub(0.55).mul(g.y)))).mul(g.z) };
  };
  const shine = (s, g, form, k = 1) => { const q = run(s, g); return q.glow.mul(q.glow).mul(0.24 * k).mul(form.mul(1.3).add(0.15)).add(q.core.mul(0.38 * k).mul(form.mul(0.9).add(0.35))).add(q.lead.mul(0.16 * k)); };
  // `away`: how far the part being drawn has gone from its place, so that a light crosses the gun from the back to the front also when it is taken apart
  const away = uniform(new THREE.Vector3()).onObjectUpdate(({ object }, self) => { const v = self.value.set(0, 0, 0); for (let o = object.parent; o?.userData.piece; o = o.parent) v.add(o.position); });
  // Colour of a thin film, 0 to 1 once round the colours: it wanders with the angle and a little from place to place. The pixel look carries it in the fraction of the ramp's number, see `colour` in post.js
  const film = (n, q) => fract(dot(n, V).mul(0.9).add(n.x.mul(0.5)).add(n.y.mul(0.35)).add(q.x.mul(0.17)).add(q.y.mul(0.1)).add(noise(q.mul(0.6)).mul(0.3)).add(2));
  const slant = () => { const q = p.add(away); return q.x.add(q.y.mul(0.55)).add(q.z.mul(0.2)); }, top = () => smoothstep(1.3, 1.38, p.y).mul(step(p.y, 1.56));
  const blast = () => U.flash.mul(smoothstep(-2, 4, p.x)).mul(N.x.abs().mul(0.3).add(max(N.y, 0).mul(0.35)).add(0.12)); // the flash of a shot on the gun itself
  const set = uniform(-1).onObjectUpdate(({ object }) => object.parent?.userData.set ?? -1); // which set of decals a mesh belongs to, -1 for all else
  const make = (fn, worn = false) => { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.colorNode = Fn(() => { if (worn) If(set.greaterThan(-0.5), () => { const b = burnt(SPILL.toGun.mul(vec4(positionWorld, 1)).xyz); Discard(abs(set.sub(mix(SPILL.decals.x, SPILL.decals.y, b.x))).greaterThan(0.5)); }); const r = fn(); return vec3(r[0].add(r[2] ? 0 : tone.y).add(blast()), (r[1] ?? tone.x).add(film(N, p.add(away)).mul(0.9)), tone.z); })(); return m; };
  const turnedLight = (m, k) => shine(aux.x.mul(6.283), U.ring, m, k).mul(step(0.5, aux.z)); // only on what is turned, whose aux.z is 1
  return { U, run, away, film, make, base: { day, matte, metal, sh, N, V, p, tone, aux }, kinds: {
    matte: make(() => [matte()], true), glyph: make(() => [matte().mul(0.6)], true), flat: make(() => [day.mul(0.12).add(0.06)]),
    metal: make(() => { const m = metal().toVar(); return [m.add(shine(slant(), U.sweep, m, 1.1)).add(shine(p.x.add(away.x).negate(), U.charm, m, 0.8).mul(step(p.y, 0.6)))]; }),
    // painted steel: dull at rest, a grain of the spray and a few bright scratches from close by, the light runs over it in a wide band
    coat: make(() => {
      const m = metal().toVar(), v = matte().mul(0.78).add(m.mul(0.3)).toVar(), n = mx_noise_float(p.mul(vec3(1.3, 3.4, 2))), scratch = step(0.62, mx_noise_float(vec3(p.x.mul(5).add(p.y.mul(9)), p.y.mul(46).sub(p.x.mul(20)), 3))).mul(U.close);
      v.addAssign(step(0.22, n).mul(0.04)); v.subAssign(step(n, -0.26).mul(0.04)); v.addAssign(scratch.mul(0.12)); const q = run(slant(), U.sweep);
      return [v.add(q.glow.pow(1.4).mul(0.3)).add(q.streaks.mul(0.14)).add(q.core.mul(0.34)).add(q.lead.mul(0.16)).add(run(p.x, U.edge).glow.mul(top()).mul(0.5))];
    }),
    // Whole tones only: every cell is one flat tone and its wall one darker, at any angle. (Smaller steps than a tone came and went as it turned, and the lines jumped to dots.) The cells do not change tone together: the light goes over them one after the other
    honey: make(() => {
      const at = grip().mul(3.5).toVar(), { wall, cell } = comb(at), h = wall.toVar(), c = floor(cell.mul(2).add(0.5)).toVar(), own = fract(sin(dot(c, vec2(12.9, 78.2))).mul(437.5)), side = step(0.8, abs(normalize(attribute('normal', 'vec3')).z));
      const m = matte().toVar(), level = floor(m.add(tone.y).mul(7).add(c.y.mul(0.045).add(c.x.mul(0.03)).mul(U.plain.oneMinus())).add(own.mul(0.22).mul(U.plain.oneMinus()))).max(1), line = step(float(1).sub(max(float(0.14), fwidth(h))), h).mul(step(U.plain, 0.5).max(step(fwidth(at.x).add(fwidth(at.y)), 0.42))); // plain: too small to show as cells, they stay away
      return [mix(m, level.sub(line).add(0.5).div(7).sub(tone.y), side)];
    }),
    ribbed: make(() => [matte().add(step(fract(p.x.mul(9)), 0.4).mul(-0.14))]),
    knurl: make(() => { const m = metal().toVar(), a = aux.x.mul(26), b = aux.y.mul(7), k = max(step(fract(a.add(b)), 0.3), step(fract(a.sub(b)), 0.3)); return [m.sub(k.mul(0.16)).add(turnedLight(m, 1.2)).add(shine(slant(), U.sweep, m, 1))]; }),
    // glass with a light behind it. aux.x: how far from its middle
    lens: make(() => { const on = select(abs(tone.x.sub(ID.lamp)).lessThan(0.5), U.lamp, U.laser), r = aux.x; return [mix(day.mul(0.3).add(0.28).add(step(r, 0.45).mul(0.1)), float(1.05).sub(r.mul(0.42)), on)]; }),
  } };
}
