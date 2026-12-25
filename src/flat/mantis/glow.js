// Everything that is made of light: the laser and its dot, the lamp, the picture in the holographic sight, the flash of a shot, sparks and smoke. It only ever adds light, so it can lie over any of the looks.
// Drawn twice: on the art grid with hard, dithered steps for the pixel look (`hide` keeps it behind the gun there), and inside the scenes of the smooth looks.
import * as THREE from 'three/webgpu';
import { Fn, abs, atan, attribute, cameraPosition, clamp, cross, dot, exp, float, floor, fract, fwidth, length, max, min, mix, modelWorldMatrixInverse, mx_noise_float, normalize, positionGeometry, positionLocal, positionView, positionWorld, screenCoordinate, screenUV, sin, smoothstep, step, uniform, varying, vec2, vec3, vec4 } from 'three/tsl';
import { SPILL } from './spill.js';
import { HEAT } from './heat.js';
import { PANE } from './model.js';

export const RED = [1, 0.13, 0.09], WARM = [1, 0.9, 0.66], BLUE = [0.22, 0.56, 1.0], WALL_Z = -6.5; // RED stays the sight reticle; BLUE is the laser
const V3 = () => uniform(new THREE.Vector3());
// a star with a body: six points, hollow in between, 24 flat faces
function starry() {
  const P = [], N = [], c = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (const [k, long] of [[0, 1], [1, 1.35], [2, 1]]) for (const s of [1, -1]) for (let i = 0; i < 4; i++) {
    const tip = [0, 0, 0], ring = [[1, 1], [1, -1], [-1, -1], [-1, 1]], at = ([u, v]) => { const p = [0, 0, 0]; p[k] = s; p[(k + 1) % 3] = u; p[(k + 2) % 3] = v; return new THREE.Vector3(...p).multiplyScalar(0.17); }; tip[k] = s * long;
    let T = [new THREE.Vector3(...tip), at(ring[i]), at(ring[(i + 1) % 4])]; c.crossVectors(a.subVectors(T[1], T[0]), b.subVectors(T[2], T[0])).normalize(); if (c.dot(T[1]) < 0) { T = [T[0], T[2], T[1]]; c.negate(); } for (const p of T) { P.push(p.x, p.y, p.z); N.push(c.x, c.y, c.z); }
  }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('facet', new THREE.Float32BufferAttribute(N, 3)); g.instanceCount = 0; return g;
}
export function createGlow() {
  const G = { time: uniform(0), unit: uniform(0.01), shift: V3(), from: V3(), to: V3(), dir: V3(), laser: uniform(0), lampAt: V3(), lampTo: V3(), lamp: uniform(0), muzzle: V3(), ahead: V3(), flash: uniform(0), size: uniform(1), seed: uniform(0), nose: V3(), tail: V3(), streak: uniform(0), slim: uniform(1), plain: uniform(0), right: uniform(new THREE.Vector3(1, 0, 0)), up: uniform(new THREE.Vector3(0, 1, 0)) }, MOST = 96;
  const strip = new THREE.PlaneGeometry(1, 2, 24, 1).translate(0.5, 0, 0), card = new THREE.PlaneGeometry(2, 2), puffs = new THREE.InstancedBufferGeometry(); puffs.index = card.index; puffs.setAttribute('position', card.attributes.position); puffs.instanceCount = 0;
  const [seat, kind] = ['seat', 'sort'].map((n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage); puffs.setAttribute(n, a); return a; }); // seat: place, size. sort: age 0..1, seed, spark or smoke, strength
  const GEMS = 28, gems = starry(), [spot, roll, fire] = ['spot', 'roll', 'fire'].map((n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(GEMS * 4), 4).setUsage(THREE.DynamicDrawUsage); gems.setAttribute(n, a); return a; }); // spot: place, size. roll: how it is turned. fire: strength
  const red = vec3(...RED), blue = vec3(...BLUE), warm = vec3(...WARM);

  const set = (hide = null, square = false) => { // square: flash and smoke in square pieces, for the look of blocks
    const cut = (v, n) => (square ? floor(v.mul(n)).add(0.5).div(n) : v); // positionGeometry, because positionLocal is overwritten by positionNode before the varyings read it
    const group = new THREE.Group(), shift = hide ? G.shift : vec3(0);
    const finish = (c) => { if (!hide) return vec4(c, 0); const two = (v) => { const a = floor(v); return fract(a.x.mul(0.5).add(a.y.mul(a.y).mul(0.75))); }, s = floor(screenCoordinate.xy), d = two(s.mul(0.5)).mul(0.25).add(two(s)); const m = max(max(c.x, c.y), c.z).max(1e-4).toVar(); return vec4(c.div(m).mul(floor(m.min(1.2).mul(9).add(d)).div(9)).mul(hide(screenUV, positionView.z.negate())), 0); }; // steps of brightness only, so that no colour drifts off
    const add = (geo, place, paint, home = group) => {
      const m = new THREE.NodeMaterial(); Object.assign(m, { transparent: true, depthWrite: false, depthTest: !hide, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
      if (place) m.positionNode = Fn(place)(); m.fragmentNode = Fn(() => finish(paint()))(); const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.renderOrder = 5; home.add(mesh); return mesh;
    };
    // a band from a to b that always shows its face; it is w0 wide at its start and w1 at its end
    const band = (a, b, w0, w1) => () => { const p = mix(a, b, positionGeometry.x), side = cross(b.sub(a), cameraPosition.sub(p)); return p.add(side.div(max(length(side), 1e-4)).mul(positionGeometry.y).mul(mix(w0, w1, positionGeometry.x))).add(shift); };
    const mist = (k) => mx_noise_float(positionWorld.mul(k).add(vec3(G.time.mul(-0.35), G.time.mul(0.22), G.time.mul(0.3)))).mul(0.5).add(0.62);
    const t = varying(positionGeometry.x), s = varying(positionGeometry.y);

    const W = 0.24; add(strip, band(G.from, G.to, float(W), float(W)), () => {
      const reach = length(G.to.sub(G.from)), far = t.mul(reach), d = abs(s).mul(W), thin = max(float(0.02), G.unit.mul(0.62)), soft = hide ? G.unit.mul(0.05) : fwidth(d), core = smoothstep(thin.add(soft), thin.sub(soft), d), air = mist(2.2), dust = smoothstep(0.42, 0.6, mx_noise_float(positionWorld.mul(9).add(vec3(G.time.mul(0.9), G.time.mul(-0.5), 0)))); // dust that lights up as it drifts through
      const fade = exp(far.mul(-0.05)); return blue.mul(exp(d.mul(-13)).sub(0.044).max(0).mul(air).mul(0.5)).add(mix(blue, vec3(0.72, 0.9, 1.0), 0.55).mul(core).mul(air.mul(0.35).add(0.7).add(dust.mul(0.5)))).mul(fade).mul(G.laser);
    });
    const flat = (size, z = 0) => G.right.mul(positionGeometry.x.mul(size)).add(G.up.mul(positionGeometry.y.mul(size))).add(cross(G.right, G.up).mul(z)); // a card that faces the camera; right and up are those of the camera
    const face = (at, size) => () => at.add(flat(size, 0.3)).add(shift), q = varying(positionGeometry.xy), toward = (dir, at) => smoothstep(0.55, 1, dot(dir, normalize(cameraPosition.sub(at))));
    const flare = (at, dir, power, colour, base) => add(card, face(at, toward(dir, at).mul(1.05).add(base)), () => { const r = length(q), k = toward(dir, at), ray = exp(abs(q.y).mul(-26)).mul(exp(abs(q.x).mul(-6))).add(exp(abs(q.x).mul(-34)).mul(exp(abs(q.y).mul(-6))).mul(0.5)); return colour.mul(exp(r.mul(-7)).mul(1.5).add(ray.mul(k).mul(1.3)).sub(0.012).max(0)).add(exp(r.mul(-19)).mul(k)).mul(power).mul(smoothstep(1, 0.7, r)); });
    flare(G.from, G.dir, G.laser, blue, 0.34); flare(G.lampAt, normalize(G.lampTo.sub(G.lampAt)), G.lamp, warm, 0.62);
    add(strip, band(G.lampAt, G.lampTo, float(0.34), float(3.1)), () => { const e = float(1).sub(s.mul(s)).max(0); return warm.mul(e.mul(e)).mul(smoothstep(1, 0, t).pow(1.7)).mul(t.mul(2.2).add(0.5).min(1)).mul(mist(0.9).mul(0.45).add(0.5)).mul(0.36).mul(G.lamp); });

    // the shot: a star at the muzzle, another shape every time, and a tongue ahead of it, in three flat colours with hard edges
    const flame = (k) => mix(vec3(0.95, 0.3, 0.04), mix(vec3(1, 0.68, 0.16), vec3(1.15, 1.1, 0.85), step(0.55, k)), step(0.27, k)).mul(step(0, k));
    add(card, face(G.muzzle.add(G.ahead.mul(G.size.mul(0.3))), G.size.mul(2.1)), () => { const v = cut(q, 11), r = length(v).toVar(), a = atan(v.y, v.x).toVar(), spike = abs(sin(a.mul(2.5).add(G.seed))).pow(5).mul(0.55).add(abs(sin(a.mul(4).add(G.seed.mul(2.3)))).pow(9).mul(0.4)), edge = spike.add(0.26).mul(mx_noise_float(vec2(a.mul(2.2), G.seed)).mul(0.35).add(0.85)).mul(G.flash.mul(0.5).add(0.5)), k = edge.sub(r).div(edge); return flame(k).mul(step(0.12, G.flash)).add(vec3(1, 0.5, 0.15).mul(exp(length(q).mul(-4)).sub(0.02).max(0)).mul(0.4).mul(G.flash)); });
    add(strip, band(G.muzzle, G.muzzle.add(G.ahead.mul(G.size.mul(2.7))), G.size.mul(0.36), G.size.mul(0.14)), () => { const u = cut(t, 16), n = mx_noise_float(vec2(u.mul(4), G.seed)).mul(0.35), k = float(1).sub(u).mul(0.9).sub(abs(cut(s, 3).add(n.mul(u))).mul(0.8)); return flame(k).mul(step(0.12, G.flash)); });
    // the light round a barrel that has become too hot: it breathes, and flickers at its rim
    add(card, face(G.muzzle.sub(G.ahead.mul(0.1)), HEAT.much.mul(0.35).add(0.5)), () => { const v = cut(q, 12), r = length(v), lick = mx_noise_float(vec3(v.mul(2.4).sub(vec2(0, HEAT.time.mul(1.3))), HEAT.time.mul(0.7))).mul(0.3).add(1), k = exp(r.mul(-4.2).mul(lick)).sub(0.02).max(0).mul(smoothstep(1, 0.7, r)); return mix(vec3(1, 0.16, 0.03), vec3(1, 0.6, 0.2), k.mul(1.3).min(1)).mul(k).mul(HEAT.much.mul(HEAT.much)).mul(0.42).mul(sin(HEAT.time.mul(5.1)).mul(0.08).add(1)); });
    // what the bullet leaves in the air for a moment: a thin thread that burns brightest right behind it
    add(strip, band(G.tail, G.nose, G.slim.mul(0.02), G.slim.mul(0.075)), () => { const e = float(1).sub(abs(s)).max(0), k = t.mul(t); return mix(vec3(1, 0.45, 0.12), vec3(1, 0.93, 0.72), k.mul(e)).mul(k).mul(e.mul(1.5).min(1)).mul(G.streak); });
    const place = attribute('seat', 'vec4'), sort = varying(attribute('sort', 'vec4'));
    add(puffs, () => place.xyz.add(flat(place.w)).add(shift), () => { const v = cut(q, 4), r = square ? max(abs(v.x), abs(v.y)) : length(v), n = mx_noise_float(vec3(v.mul(1.7).add(sort.y), sort.x.mul(1.6).add(sort.y))), full = float(0.85).sub(r).sub(n.mul(0.45)).sub(sort.x.mul(0.5)), smoke = vec3(0.6, 0.66, 0.76).mul(step(0, full).mul(0.09).add(step(0.28, full).mul(0.09))), spark = mix(vec3(1, 0.42, 0.1), vec3(1, 0.95, 0.7), sort.x.oneMinus()).mul(step(r, 0.6)), ember = mix(SPILL.glow, vec3(1, 0.95, 0.85), smoothstep(0.55, 0, sort.x)).mul(step(r, 0.6)).mul(1.3); 
      const w = abs(square ? cut(q, 5) : q), arm = w.x.pow(0.42).add(w.y.pow(0.42)), star = mix(vec3(1, 0.62, 0.16), vec3(1, 0.97, 0.82), step(arm, sort.y)).mul(step(arm, 1.02)); // the glint of a star that catches the light, a thin cross; sort.y: how much of it is white
      return mix(smoke, mix(spark, mix(ember, star, step(2.5, sort.z)), step(1.5, sort.z)), step(0.5, sort.z)).mul(sort.w); });
    const turn = attribute('roll', 'vec4'), swing = (v) => v.add(cross(turn.xyz, cross(turn.xyz, v).add(v.mul(turn.w))).mul(2)), seatOf = attribute('spot', 'vec4'), n = varying(swing(attribute('facet', 'vec3'))), hotly = varying(attribute('fire', 'vec4'));
    add(gems, () => seatOf.xyz.add(swing(positionGeometry).mul(seatOf.w)).add(shift), () => { const f = normalize(n), day = dot(f, normalize(vec3(-0.45, 0.75, 0.55))).mul(0.5).add(0.5), flash = max(dot(f, normalize(vec3(-0.2, 0.42, 0.88))), 0).pow(22); return mix(vec3(0.62, 0.17, 0.02), vec3(1, 0.72, 0.24), day.mul(day)).mul(day.mul(0.75).add(0.3)).add(vec3(1, 0.95, 0.8).mul(flash)).mul(hotly.x); }).material.side = THREE.FrontSide;
    return group;
  };
  // The glass of the sight: a tint, two glints that slide as it turns, and the ring with its dot, which floats behind the glass whichever side one looks from
  const pane = (hide = null) => {
    const holder = new THREE.Group(), geo = new THREE.PlaneGeometry(PANE.w * 2, PANE.h * 2).rotateY(Math.PI / 2).translate(PANE.x, PANE.y, 0), m = new THREE.NodeMaterial(); Object.assign(m, { transparent: true, depthWrite: false, depthTest: !hide, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    m.fragmentNode = Fn(() => {
      const eye = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz, d = normalize(positionLocal.sub(eye)), p = positionLocal.zy.sub(vec2(0, PANE.y)).toVar(), lean = d.zy.div(abs(d.x).add(0.3)).mul(0.16), at = p.add(lean).toVar(), r = length(at), px = max(fwidth(at.x).add(fwidth(at.y)).mul(0.5), 1e-4), line = (x, w) => smoothstep(px.mul(0.6), px.mul(-0.6), abs(x).sub(max(float(w), px.mul(0.55))));
      const ticks = max(line(at.x, 0.011).mul(step(abs(abs(at.y).sub(0.255)), 0.05)), line(at.y, 0.011).mul(step(abs(abs(at.x).sub(0.255)), 0.05))), mark = mix(max(max(line(r.sub(0.2), 0.012), ticks), smoothstep(px, 0, r.sub(0.03))), smoothstep(px, 0, r.sub(0.042)), G.plain), flicker = sin(G.time.mul(31)).mul(0.03).add(sin(G.time.mul(2.3)).mul(0.05)).add(0.95);
      const slide = p.x.mul(0.8).add(p.y).add(d.y.mul(1.6)).add(d.z.mul(1.1)), glint = step(abs(fract(slide.mul(0.8)).sub(0.5)), 0.05).add(step(abs(fract(slide.mul(0.8)).sub(0.62)), 0.016)), rim = smoothstep(0.1, 0, min(float(PANE.w).sub(abs(p.x)), float(PANE.h).sub(abs(p.y))));
      const c = vec3(0.02, 0.085, 0.1).add(vec3(0.1, 0.32, 0.36).mul(rim).mul(0.35)).add(vec3(0.2, 0.42, 0.44).mul(glint).mul(0.42)).add(vec3(1, 0.2, 0.1).mul(mark).mul(flicker).mul(1.25)).add(red.mul(mix(exp(abs(r.sub(0.2)).mul(-16)).mul(0.12), exp(r.mul(-17)).mul(0.5), G.plain)));
      return vec4(c.mul(hide ? hide(screenUV, positionView.z.negate()) : 1), 0);
    })();
    const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.renderOrder = 6; holder.add(mesh); return holder;
  };
  let n = 0, m = 0;
  return { G, set, pane, begin() { n = m = 0; }, gem(p, size, q, power) { if (m < GEMS) { spot.setXYZW(m, p.x, p.y, p.z, size); roll.setXYZW(m, q.x, q.y, q.z, q.w); fire.setXYZW(m++, power, 0, 0, 0); } }, puff(p, size, age, seed, spark, power) { if (n < MOST) { seat.setXYZW(n, p.x, p.y, p.z, size); kind.setXYZW(n++, age, seed, +spark, power); } }, end() { gems.instanceCount = m; spot.needsUpdate = roll.needsUpdate = fire.needsUpdate = true; puffs.instanceCount = n; seat.needsUpdate = kind.needsUpdate = true; } };
}
