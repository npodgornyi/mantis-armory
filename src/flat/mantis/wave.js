// The pressure wave of a shot: a small ball of dense, trembling air that bursts out of the muzzle. It is a real body in space, drawn out along the line of fire with ripples running round that line, so it lies as the gun lies and the gun hides it.
// It is not to be seen itself, only what it does: what comes out is how far the picture behind is bent, in art pixels (r, g), and a trace of light and shade (b); post.js bends the finished picture with it.
import * as THREE from 'three/webgpu';
import { Fn, abs, attribute, cameraViewMatrix, cos, cross, mix, mx_noise_float, normalize, positionGeometry, positionView, screenUV, sin, smoothstep, step, varying, vec2, vec3, vec4 } from 'three/tsl';

const SHOTS = 4, LIFE = 0.42, WIDE = [0.25, 1.2], LONG = [0.35, 1.6], BEND = 0.34; // from the first moment to the last, in units of the gun
export function createWave(G) {
  const scene = new THREE.Scene(), sheet = new THREE.PlaneGeometry(1, 1, 48, 32).translate(0.5, 0.5, 0), geo = new THREE.InstancedBufferGeometry(); geo.index = sheet.index; geo.setAttribute('position', sheet.attributes.position); geo.instanceCount = 1; // one that bends nothing is drawn at the start, so that the first shot does not wait for its shader
  const [seat, way, sort] = ['seat', 'way', 'sort'].map((n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array((SHOTS + 1) * 4), 4).setUsage(THREE.DynamicDrawUsage); geo.setAttribute(n, a); return a; }); way.setXYZW(0, 1, 0, 0, 0.1); // seat: middle, how wide. way: where it flies, how long. sort: strength, seed, age 0 to 1
  const shots = [], air = { much: 0, t: 0 }; let turn = 0; // air: what trembles over a hot barrel
  const fill = (hide) => {
    const m = new THREE.NodeMaterial(); Object.assign(m, { transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    const s = attribute('seat', 'vec4'), d = attribute('way', 'vec4'), k = varying(attribute('sort', 'vec4')), a = positionGeometry.x.mul(Math.PI * 2), b = positionGeometry.y.mul(Math.PI);
    const u = normalize(cross(d.xyz, mix(vec3(0, 1, 0), vec3(1, 0, 0), step(0.9, abs(d.y))))), v = cross(d.xyz, u), out = u.mul(cos(a)).add(v.mul(sin(a)));
    m.positionNode = Fn(() => s.xyz.add(out.mul(sin(b).mul(s.w))).add(d.xyz.mul(cos(b).mul(d.w))))();
    const n = varying(out.mul(sin(b)).div(s.w).add(d.xyz.mul(cos(b)).div(d.w))), ball = varying(out.mul(sin(b)).add(d.xyz.mul(cos(b)))), along = varying(b);
    m.fragmentNode = Fn(() => {
      const f = cameraViewMatrix.mul(vec4(normalize(n), 0)).xyz.toVar(), full = smoothstep(0, 0.55, f.z).toVar(), on = hide(screenUV, positionView.z.negate()); // fades out towards its rim, so it has no edge
      const q = ball.mul(2.1).add(vec3(k.y, k.z.mul(2.5), 0)), haze = vec2(mx_noise_float(q), mx_noise_float(q.add(vec3(17, 31, 5)))).toVar(), ripple = sin(along.mul(7).add(haze.x.mul(1.4)).add(k.z.mul(9))).toVar(); // two or three ripples, torn by the turbulence
      const push = f.xy.mul(ripple.mul(0.85).add(0.45)).add(haze.mul(0.75)).mul(full).mul(k.x).toVar();
      return vec4(push.div(G.unit).mul(on), push.x.mul(-0.5).add(push.y.mul(0.8)).mul(on), 0);
    })();
    const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; scene.add(mesh);
  };
  return {
    scene, fill, get busy() { return shots.length > 0 || air.much > 0.01; }, simmer(much) { air.much = much; },
    fire(loud) { if (shots.length === SHOTS) shots.shift(); shots.push({ t: 0, loud, seed: (turn += 7.3), at: G.muzzle.value.clone(), dir: G.ahead.value.clone().normalize() }); },
    step(dt) {
      for (const o of shots) o.t += dt; while (shots.length && shots[0].t >= LIFE) shots.shift();
      shots.forEach((o, i) => {
        const x = o.t / LIFE, go = 1 - (1 - x) ** 2.6, size = 0.5 + 0.5 * o.loud, wide = (WIDE[0] + (WIDE[1] - WIDE[0]) * go) * size, long = (LONG[0] + (LONG[1] - LONG[0]) * go) * size, fly = long * 0.8;
        seat.setXYZW(i, o.at.x + o.dir.x * fly, o.at.y + o.dir.y * fly, o.at.z + o.dir.z * fly, wide); way.setXYZW(i, o.dir.x, o.dir.y, o.dir.z, long); sort.setXYZW(i, BEND * o.loud * Math.min(1, x * 9) * (1 - x) ** 1.2, o.seed, x, 0);
      });
      let n = shots.length; if (air.much > 0.01) { const a = G.muzzle.value, d = G.ahead.value; air.t += dt; seat.setXYZW(n, a.x - d.x * 0.5, a.y - d.y * 0.5 + 1.15, a.z - d.z * 0.5, 0.45); way.setXYZW(n, 0, 1, 0, 0.95); sort.setXYZW(n, 0.06 * air.much, 3, -air.t * 0.8, 0); n++; }
      if (!n) sort.setXYZW(0, 0, 0, 0, 0); geo.instanceCount = Math.max(1, n); seat.needsUpdate = way.needsUpdate = sort.needsUpdate = true;
    },
  };
}
