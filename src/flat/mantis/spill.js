// The change from one colour theme to another: the old coat burns off. A fire starts in the middle of the gun and eats its way out to both ends in half a second: the coat goes dark just ahead of it, its edge is white hot and ragged, and behind it the new colours lie under embers that cool down. It burns on the gun itself, not on the screen; the wall only fades over.
import * as THREE from 'three/webgpu';
import { clamp, exp, length, max, mix, smoothstep, step, uniform, vec3, vec4 } from 'three/tsl';
import { noise } from './noise.js';

const v3 = (x) => uniform(new THREE.Vector3(x, x, x)), MIDDLE = [0.35, 0.35];
// reach: how far the fire has come, REST when nothing burns; film: how much of the thin film, before and now; decals: which set, before and now; wall: 0 to 1, how far the wall has faded over; toGun, fromView: from the world and from the camera's space into that of the gun; lens: half the size of the picture at distance 1
export const REST = 99, SPILL = { reach: uniform(REST), seed: uniform(0), wall: uniform(1), decals: uniform(new THREE.Vector2(0, 0)), glow: v3(1), film: uniform(new THREE.Vector2(0, 0)), ray: v3(1), rayWas: v3(1), toGun: uniform(new THREE.Matrix4()), fromView: uniform(new THREE.Matrix4()), lens: uniform(new THREE.Vector2(1, 1)) };
export const reached = (x, y, z = 0) => Math.hypot(x - MIDDLE[0], (y - MIDDLE[1]) * 1.1, z); // how far the fire has to go to a place on the gun
export const onGun = (at, z) => SPILL.fromView.mul(vec4(at.x.sub(0.5).mul(2).mul(z).mul(SPILL.lens.x), at.y.sub(0.5).mul(-2).mul(z).mul(SPILL.lens.y), z.negate(), 1)).xyz;
// p: a place on the gun. x: 1 where it wears the new colours, y: how hot it is, z: how dark the coat has gone
export const burnt = (p) => {
  const lick = SPILL.reach.mul(0.35), q = p.add(SPILL.seed).toVar(), rag = noise(q.mul(1.15).add(vec3(0, lick.negate(), 0))).mul(0.62).add(noise(q.mul(3.3).sub(vec3(0, lick.mul(1.6), 0))).mul(0.26)).toVar(), fine = noise(q.mul(8.5).sub(vec3(0, lick.mul(3), 0))).toVar();
  const age = SPILL.reach.sub(length(p.sub(vec3(...MIDDLE, 0)).mul(vec3(1, 1.1, 1)))).add(rag).add(fine.mul(0.09)).toVar(), now = step(0, age), after = max(age, 0), before = max(age.negate(), 0), on = step(SPILL.reach, REST - 1);
  const ember = exp(after.mul(-0.8)).mul(smoothstep(0.05, 0.55, fine.add(rag.mul(0.5)))).mul(0.6), hot = max(exp(after.mul(-2.4)), ember).mul(now).add(exp(before.mul(-7)).mul(0.75).mul(now.oneMinus()));
  return vec3(now, clamp(hot, 0, 1).mul(on), smoothstep(1.0, 0.1, before).mul(now.oneMinus()).mul(on));
};
// what it does to a colour: ash first, then fire from a deep glow over the bright one to white
export const fired = (c, b) => { const h = b.y; return mix(c.mul(b.z.mul(0.8).oneMinus()), SPILL.glow, smoothstep(0.08, 0.7, h).mul(0.85)).add(SPILL.glow.mul(h).mul(0.45)).add(vec3(1, 0.93, 0.8).mul(smoothstep(0.66, 0.97, h))); };
// a thin film over a grey tone: hue runs once round for 1
export const filmed = (tone, hue, much) => { const c = vec3(0, 0.33, 0.67).add(hue).mul(Math.PI * 2).cos(); return mix(tone, tone.mul(c.mul(0.42).add(0.76)), much); };
