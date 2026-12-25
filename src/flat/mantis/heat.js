// The end of the barrel glows after many shots: dark red veins first, then a trembling orange, almost yellow at the very tip. It cools from the back to the tip. The light round it, the crown of stars and the hot air come from glow.js and wave.js.
import { clamp, dot, float, length, mix, smoothstep, uniform, vec2, vec3 } from 'three/tsl';
import { noise } from './noise.js';
import { BORE } from './model.js';

export const HEAT = { much: uniform(0), tip: uniform(4), wide: uniform(0.5), time: uniform(0) }; // much: 0 cold, 1 as hot as it gets; tip: where the barrel, or the silencer on it, ends; wide: how far from the bore it still glows
// p: a place on the gun, 0 to 1
export const heat = (p) => {
  const from = HEAT.tip.sub(float(0.3).add(HEAT.much.mul(0.45))), base = smoothstep(from, HEAT.tip.add(0.1), p.x).mul(smoothstep(HEAT.wide.add(0.16), HEAT.wide, length(p.yz.sub(vec2(BORE, 0))))).mul(HEAT.much).toVar();
  const t = HEAT.time, vein = float(1).sub(noise(p.mul(vec3(2.6, 4.2, 4.2)).add(vec3(t.mul(0.55), t.mul(0.2), 0))).abs().mul(3.4)).max(0), slow = noise(p.mul(1.7).add(vec3(t.mul(-0.4), 0, t.mul(0.5))));
  return clamp(base.mul(slow.mul(0.45).add(0.72)).add(vein.mul(vein).mul(0.3).mul(smoothstep(0.02, 0.35, base))), 0, 1);
};
// the light and dark of the metal still show through
export const glowing = (c, h) => { const hot = mix(mix(vec3(0.5, 0.02, 0.02), vec3(1, 0.3, 0.04), smoothstep(0.2, 0.55, h)), vec3(1.05, 0.86, 0.46), smoothstep(0.6, 0.98, h)); return mix(c, hot.mul(dot(c, vec3(0.3, 0.5, 0.2)).mul(1.15).add(0.4)), smoothstep(0.03, 0.42, h).mul(0.94)); };
