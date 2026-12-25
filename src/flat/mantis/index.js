// The MANTIS M-07: a real 3D modular carbine drawn as hi-bit pixel art in front of the studio wall.
// Drag turns it, a click or Space fires, the wheel zooms; D takes it apart. Everything a film or a shell needs
// is exposed through window.mantis, and the deterministic dev hooks live on window.__flat.
import * as THREE from 'three/webgpu';
import { Fn, float, texture, vec2 } from 'three/tsl';
import { paintBackdrop } from '../stage.js';
import { STUDIO } from '../../studio.js';
import { clamp, smooth } from '../forge.js';
import { createLook, LIGHT } from './look.js';
import { createGlow, WALL_Z } from './glow.js';
import { createPost } from './post.js';
import { createWave } from './wave.js';
import { createDots, createKit, createViews } from '../switch.js';
import { THEMES } from './themes.js';
import { REST, SPILL, reached } from './spill.js';
import { HEAT } from './heat.js';
import { createSound } from './sound.js';
import { COMES, GOES, KIT } from './kit.js';
import { BACK, BEAM, BORE, CAN, LAMP, MUZZLE, PANE, PARENT, PIVOT, PORT, casing, forge } from './model.js';

const PIXEL = 2, LENS = 17, VIEW = 12.5, TURN = 0.12, ROUND = Math.PI / TURN, START = -0.47; // art pixel in CSS pixels; field of view; world units in the height of the window; how fast it turns by itself; seconds from one great moment to the next: always when a broad face comes round
const softly = Fn(({ depthTexture, shadowCoord, shadow }) => { let sum = float(0); for (let i = 0; i < 16; i++) { const a = i * 2.39996, r = (Math.sqrt((i + 0.5) / 16) * 6) / 2048; sum = sum.add(texture(depthTexture, shadowCoord.xy.add(vec2(Math.cos(a) * r, Math.sin(a) * r))).compare(shadowCoord.z)); } return sum.div(16); }); // sixteen fixed looks round the place: a wide, even edge that never sparkles
const TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rand = (a, b) => a + Math.random() * (b - a);
const spring = (t) => (t <= 0 ? 0 : 1 - Math.exp(-4.2 * t) * Math.cos(5.5 * t)), ease = (u) => u * u * u * (u * (u * 6 - 15) + 10);
const AXIS = [0.09, -0.996], FREE = 4.6; // the way a magazine leaves the well, and how far it must go before it may tumble

// Taken apart: how far each piece goes from its place, or from its place on what holds it (PARENT), and when it sets off; it comes back in the reverse order. More: drop, first slides out of the grip, then goes round behind it; one, how long it takes; from, sets off from there; round, a screw that turns about this point
const APART = (() => {
  const list = {
    stock: [-1.45, 0.85, 0, 0.02], stockPad: [-2.4, 0.8, 0, 0.08], stockCheek: [-1.15, 1.9, 0.18, 0.1], stockStrut: [-1.65, -0.95, 0.35, 0.12], buffer: [-0.75, 0.5, 0, 0.16],
    upper: [-0.1, 1.45, 0.35, 0.12], railTop: [0.1, 2.75, 0.2, 0.18], port: [0.2, 1.05, 1.05, 0.34], slide: [-0.95, 1.0, 0.6, 0.34],
    lower: [-0.1, -1.35, 0.4, 0.18], handguard: [1.05, 1.05, 0, 0.14], railBottom: [1.0, -1.0, 0, 0.22], barrel: [2.15, 0.7, 0, 0.24], muzzle: [1.15, 0, 0, 0.48],
    spring: [-0.3, 0.35, 0.75, 0.42], rod: [-0.5, 0.3, 0.55, 0.42],
    badgeR: [-0.25, -0.2, 2.15, 0.42], badgeL: [-0.25, -0.2, -2.15, 0.42],
    grip: [-0.45, -1.8, 0.45, 0.48], gripBase: [-0.45, -2.55, 0.55, 0.54], triggerGuard: [-0.25, -1.15, 0.85, 0.5], trigger: [-0.35, -0.85, 1.05, 0.58], blade: [0, -0.25, 0.6, 0.62],
    selector: [-1.2, 0.05, 1.6, 0.56], magRelease: [0.05, -0.05, 1.65, 0.54], boltRelease: [-0.3, 0.6, 1.45, 0.5],
    pinsR: [0, 0, 2.1, 0.5], pinsL: [0, 0, -2.1, 0.5], gripScrewsR: [0, 0, 2.2, 0.52], gripScrewsL: [0, 0, -2.2, 0.52],
    pad: [0.25, -2.6, 0.35, 0.36], padFoot: [0.15, -0.95, 0.35, 0.64],
    mag: [0.45, -2.7, -0.15, 0.38], drumHub: [0.5, 0, 0.5, 0.66], drumBelt: [0.9, -0.2, 0.1, 0.62],
    holo: [0.25, 2.0, 0.3, 0.28], holoBase: [0, -0.55, 0.7, 0.5], holoKnob: [-0.1, -0.1, 1.3, 0.58], holoCell: [0.2, 0.2, 1.05, 0.6], holoScrewsR: [0, 0, 1.1, 0.54], holoScrewsL: [0, 0, -1.1, 0.54],
    prism: [0.25, 2.15, 0.3, 0.28], prismBase: [0, -0.55, 0.7, 0.5], prismKnob: [-0.1, 0.1, 1.3, 0.58], prismLens: [0.8, 0, 0.7, 0.54],
    laser: [0.85, 1.55, 0.2, 0.4], laserHead: [0.95, 0, 0, 0.54], laserMount: [0, -0.35, 0.5, 0.5],
    light: [1.0, -1.55, 0, 0.42], lightHead: [1.0, 0, 0, 0.54], lightMount: [0, 0.35, 0.55, 0.5],
    can: [2.6, 0.2, 0, 0.55], canNut: [-0.65, 0, 0, 0.68], canRing: [-0.2, 0, 0.9, 0.7], canCore: [0.35, 0, 0, 0.72], baffles: [0.25, 0, 0, 0.76],
    round0: [2.05, -4.3, 0.55, 0.55], round1: [2.8, -4.75, 0.85, 0.61], round2: [3.55, -4.1, 0.55, 0.67], round3: [1.65, -5.05, 0.35, 0.73], round4: [3.0, -5.35, 0.45, 0.79],
  };
  return Object.entries(list).map(([name, [x, y, z, wait]]) => ({ name, x, y, z, wait, small: /(pin|Screw|Knob|Cell|blade|trigger|selector|release|round)/.test(name) ? 0.6 + ((x * 7.3 + wait * 13.7) % 1) * 0.4 : 0.1 + ((wait * 9.1) % 1) * 0.3 }));
})(), ONE = 0.55, WHOLE = Math.max(...APART.map((a) => a.wait)) + ONE,
  DRIVEN = new Set(['mag', 'pad', 'can', 'laser', 'light', 'holo', 'prism', 'slide', 'barrel', 'trigger', 'blade']),
  INSIDE = /^(spring|rod|baffles|canCore|round\d)$/,
  TINY = /^(pins|gripScrews|holoScrews)/;

export default function create({ still = false, solo = false, chrome = true, keys = true } = {}) {
  const renderer = new THREE.WebGPURenderer({ antialias: false, alpha: true, forceWebGL: new URLSearchParams(location.search).has('webgl'), powerPreference: 'high-performance' });
  const cv = renderer.domElement; cv.className = 'flat turn'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'MANTIS M-07: a modular carbine in pixel art, built in 3D. Drag to turn it, scroll to zoom, click or press Space to fire, press D to take it apart.');
  renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; document.body.append(cv);

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(LENS, 1, 14, 74), sun = new THREE.DirectionalLight('#fff', 1);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 10, bottom: -10, near: 1, far: 44 }); sun.shadow.bias = -0.0013; sun.shadow.normalBias = 0.018; sun.shadow.filterNode = softly; sun.position.copy(LIGHT).multiplyScalar(20); scene.add(sun, sun.target);
  const look = createLook(sun), shapes = forge(), shell = casing(), CASES = 14, glow = createGlow(), G = glow.G, wave = createWave(G);
  // real object bounds, read back from the geometry: every fit and framing decision below uses these rather than the pistol's old numbers
  const BOUNDS = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 };
  for (const list of Object.values(shapes)) for (const [, g] of list) { g.computeBoundingBox(); const b = g.boundingBox; BOUNDS.x0 = Math.min(BOUNDS.x0, b.min.x); BOUNDS.x1 = Math.max(BOUNDS.x1, b.max.x); BOUNDS.y0 = Math.min(BOUNDS.y0, b.min.y); BOUNDS.y1 = Math.max(BOUNDS.y1, b.max.y); }
  // one gun for each look, built from the same named groups, so that every one of them moves alike
  const assemble = (home, make) => { const sword = new THREE.Group(), body = new THREE.Group(), groups = {}; for (const name of Object.keys(shapes)) { groups[name] = new THREE.Group(); groups[name].userData.piece = true; make(name, groups[name]); for (const m of groups[name].children) { m.matrixAutoUpdate = false; if (TINY.test(name)) m.castShadow = false; } } for (const name of Object.keys(shapes)) (groups[PARENT[name]] || body).add(groups[name]); sword.add(body); home.add(sword); return { sword, body, groups }; };
  const solid = (m) => { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };
  const { sword, body, groups } = assemble(scene, (name, g) => { for (const [kind, geo] of shapes[name]) g.add(solid(new THREE.Mesh(geo, look.kinds[kind]))); });
  const cases = solid(new THREE.InstancedMesh(shell, look.kinds.metal, CASES)); cases.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(cases);
  const others = [], all = [{ sword, body, groups, cases }];
  // The bullet in flight, one for every look: the same piece that lies in the row of rounds, turned about its own middle. Always drawn, if only as nothing, so that the first shot does not wait for it
  const slugs = all.map((o, i) => { const g = o.groups.round0.clone(), box = new THREE.Box3(), mid = V(); g.traverse((m) => { m.visible = true; if (m.isMesh) { m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox); m.frustumCulled = false; m.castShadow = false; } }); box.getCenter(mid).negate(); g.matrixAutoUpdate = false; g.matrix.makeScale(1e-5, 1e-5, 1e-5); (i ? o.scene : scene).add(g); return { g, mid }; });
  // A second magazine of each kind: for a reload the empty one falls while the full one, which looks the same, comes up
  for (const o of all) { o.spare = {}; for (const k of ['pad', 'mag']) { const inner = Object.keys(PARENT).filter((n) => PARENT[n] === k && INSIDE.test(n)).map((n) => o.groups[n]), was = inner.map((g) => g.visible); inner.forEach((g) => { g.visible = false; }); const g = o.groups[k].clone(); inner.forEach((x, i) => { x.visible = was[i]; }); o.groups[k].parent.add(g); o.spare[k] = g; } }
  const lights3 = new THREE.Scene(), layer = { G, scene: lights3, pane: null, fill(hide) { this.pane = glow.pane(hide); lights3.add(glow.set(hide), this.pane); } };

  // ---- what is on it. Each part: wanted or not, and how far it has come
  const on = Object.fromEntries(KIT.map((k) => [k.id, { want: false, u: 0, lit: 9 }])), here = (id) => ease(on[id].u); let kit = null, notify = () => {};
  const sound = createSound('mantis-sound'), say = (name, ...rest) => { if (!held && !still && warm <= 0) sound.play(name, ...rest); };
  const fit = (id, want, now = still) => {
    const part = KIT.find((k) => k.id === id); if (want && part.rail) for (const k of KIT) if (k.rail && k.id !== id && on[k.id].want) fit(k.id, false, now);
    if (!now && id !== 'mag' && want !== on[id].want) say(want ? 'come' : 'off');
    on[id].want = want; if (now) { on[id].u = want ? 1 : 0; on[id].lit = 9; if (id === 'mag') { swap.t = 99; swap.long = want; } } kit?.show(id, want); notify();
  };
  // Changing the magazine: the old one drops out of the tilted gun and falls away, the new one comes up from below, waits a moment at the well and is struck home; then the slide is drawn
  const swap = { t: 99, long: false, same: false, lock: 0, tilt: 0, pop: 9 }, SLAM = 1.42, /* a reload: the slide goes back and stays open, and shuts at this moment */ COME = 0.62, WELL = 0.98, HOME = 1.16, rack = { t: 9 }, magWay = (t) => (t < WELL ? 0.62 + 4.6 * (1 - smooth(COME - 0.12, WELL, t)) : 0.62 * (1 - ((Math.min(t, HOME) - WELL) / (HOME - WELL)) ** 2.4));
  const kick = { a: 0, v: 0, back: 0, w: 0, up: 0, l: 0 }, wink = { t: 9, at: V(), on: 'lower' }, spark = (on, x, y, z) => { wink.t = 0; wink.on = on; wink.at.set(x, y, z); }; // the gun gives way to a shot, and a little when a part snaps in
  const place3 = (g, { p = [0, 0, 0], x = 0, z = 0 }, about) => { g.rotation.set(x, 0, z); g.position.set(...p); if (about) { const c = Math.cos(z), s = Math.sin(z); g.position.x += about.x - (about.x * c - about.y * s); g.position.y += about.y - (about.x * s + about.y * c); } if (x) { const c = Math.cos(x), s = Math.sin(x); g.position.y += BORE - BORE * c; g.position.z += -BORE * s; } };
  let warm = 3; // the first pictures, not yet seen, show every part, so that nothing has to be prepared when it is first used
  function dress(dt) {
    warm--;
    let holding = false; for (const k of KIT) if (k.rail && !on[k.id].want && on[k.id].u > 0.35) holding = true; // the rail has to be free first
    for (const k of KIT) {
      const s = on[k.id], was = s.u, slow = k.slow || 1; if (s.want) { if (!(k.rail && holding)) s.u = Math.min(1, s.u + dt / COMES / slow); } else s.u = Math.max(0, s.u - dt / GOES / slow); s.lit = s.u > 0.985 ? s.lit + dt : 0;
      if (k.id === 'mag') continue; if (k.id === 'can' && s.want && was < 0.7 && s.u >= 0.7) say('thread');
      if (s.want && was < 0.985 && s.u >= 0.985 && dt) { kick.v += 0.9; kick.w += k.id === 'holo' ? 0 : 1.6; if (k.id === 'holo') kick.l -= 1.3; spark(k.id, ...k.spot); say('fit'); if (k.id === 'laser') say('lamp'); if (k.id === 'light') say('lamp'); }
      const lie = k.at(s.u), size = Math.max(0.01, smooth(0, 0.5, s.u)); for (const o of all) { const g = o.groups[k.id]; g.visible = s.u > 0.02 || warm > 0; place3(g, lie); g.scale.setScalar(size); g.position.add(A.set(...k.tip).applyEuler(g.rotation).multiplyScalar(1 - size)); }
    }
    if (swap.t > (swap.same ? 2 : 1.8) && swap.long !== on.mag.want) { swap.same = false; swap.t = apart.p > 0 ? 99 : 0; if (apart.p > 0) { swap.pop = 0; say('fit'); } swap.long = on.mag.want; } // pressed again on the way: one after the other
    const was = swap.t; swap.t = Math.min(99, swap.t + dt); const t = swap.t; const { same } = swap, back = same ? SLAM : HOME; swap.tilt = smooth(same ? -0.16 : 0, 0.3, t) * (1 - smooth(back + 0.03, back + 0.5, t)); swap.lock = same ? smooth(-0.15, -0.01, t) * (1 - smooth(SLAM, SLAM + 0.045, t)) : 0;
    if (same && was < SLAM + 0.045 && t >= SLAM + 0.045) { kick.v -= 2.4; kick.w -= 4.2; kick.l -= 1.2; spark('slide', 1.35, 1.35, 0.47); } if (same && was < SLAM && t >= SLAM) say('forth');
    if (was < HOME && t >= HOME) { say('magIn'); kick.v += 2.6; kick.l += 5.2; spark('lower', 0.55, 0.02, 0.48); if (!same) rack.t = -0.2; for (let i = 0; i < 6; i++) puffs.push({ p: world(V(), 0.55 + rand(-0.4, 0.4), -0.05, rand(-0.3, 0.4)), v: V(rand(-2, 2), rand(-2.4, 0.4), rand(-1, 2)), age: 0, life: rand(0.14, 0.32), size: rand(0.018, 0.034), seed: 0, spark: true }); }
    if (was < 0.05 && t >= 0.05) say('magOut'); if (was < WELL - 0.16 && t >= WELL - 0.16) say('magAt');
    const name = swap.long ? 'mag' : 'pad', other = swap.long ? 'pad' : 'mag', fall = Math.max(0, t - 0.05), clear = Math.sqrt(FREE / 18), d = t > HOME ? 0 : magWay(t), hand = 1 - smooth(COME - 0.13, COME + 0.1, t); // clear: when the old one has left the grip and may tumble; hand: the new one is brought from the front, so the two never cross
    for (const o of all) {
      const g = o.groups[name], old = same ? o.spare[name] : o.groups[other]; for (const x of [o.spare.pad, o.spare.mag, o.groups[other]]) if (x !== old) x.visible = warm > 0; g.visible = t > COME - 0.12 || warm > 0; g.position.set(AXIS[0] * d + 2.6 * hand, AXIS[1] * d, 0); g.rotation.set(0, 0, 0.3 * hand); old.visible = t < 1.4 || warm > 0;
      const s = 18 * Math.min(fall, clear) ** 2, free = Math.max(0, fall - clear); old.position.set(AXIS[0] * s, AXIS[1] * s, 0); old.rotation.set(0, 0, 0);
      if (free) { A.set(AXIS[0], AXIS[1], 0).multiplyScalar(36 * clear * free); B.set(-2.4 * free, -12 * free * free, 0).applyQuaternion(Q.copy(sword.quaternion).invert()); const c = free * 2.6, X0 = -2.1, Y0 = -2.3; old.rotation.z = c; old.position.add(A).add(B); old.position.x += X0 - (X0 * Math.cos(c) - Y0 * Math.sin(c)); old.position.y += Y0 - (X0 * Math.sin(c) + Y0 * Math.cos(c)); }
    }
  }

  // ---- a shot: trigger, flash, slide back and forward again, a case in the air, smoke
  // The trigger: the finger first presses the small safety blade flush and takes up the slack (while the button is down), then it breaks and hits its stop at once. It stays back until the slide has come home, comes forward to where it catches again, waits a moment and goes all the way out.
  const finger = { on: 0, from: 0, now: 0 }, squeeze = (s) => { const { from } = finger; if (s < 0.018) return from + (1 - from) * (s / 0.018); if (s < 0.17) return 1; if (s < 0.27) return 1 - 0.5 * smooth(0.17, 0.215, s); const u = (s - 0.27) / 0.055; return u > 9 ? 0 : 0.5 * Math.exp(-u) * Math.cos(u * 1.5); };
  const shot = { t: 9, loud: 1 }, shells = [], puffs = [], A = V(), B = V(), C = V(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), S = V(1, 1, 1), NONE = V(), DIR = V(), AT = V();
  const slug = { far: 99, fast: 0, at: V(), dir: V(), q: new THREE.Quaternion() }; // seen for about a tenth of a second: slower than a real one, or there would be nothing to see
  const world = (out, x, y, z) => body.localToWorld(out.set(x, y, z)), heading = (out, x, y, z) => out.set(x, y, z).applyQuaternion(sword.quaternion); // the true place, not the one on the grid of the art pixels
  // A press that lasts keeps firing, by hand or with the drum, and the gun may be turned meanwhile. Not with reduced motion: it flashes eleven times a second
  const spray = { by: null, wait: 0, next: 0 }, feeds = () => !apart.want && apart.p === 0 && !still;
  function fire(auto = false) {
    if (apart.p > 0) return takeApart(false); if (swap.same && swap.t < SLAM + 0.1) return say('lamp'); /* empty: only a click */ if (shot.t < (auto ? 0.05 : 0.13) || !post) return; shot.quick = auto; warmth.now = Math.min(1, warmth.now + 0.036); shot.n = auto ? shot.n + 1 : 0; const k = auto ? 0.45 : 1; const quiet = here('can'), mouth = MUZZLE + (CAN - MUZZLE) * quiet; say(quiet > 0.5 ? 'quiet' : 'shot', auto ? { gain: 0.8 } : undefined); if (!held && shot.n % 3 === 0) sound.late('shell', rand(0.42, 0.55)); finger.from = Math.min(0.5, Math.max(0, finger.now)); shot.t = 0; shot.loud = 1 - 0.8 * quiet; G.seed.value = Math.random() * 60; G.size.value = 1 - 0.62 * quiet; if (!still || held) wave.fire((1 - 0.6 * quiet) * (auto ? 0.6 : 1));
    kick.v += (3.1 - quiet * 1.1) * k * (auto ? rand(0.7, 1.3) : 1); kick.w += (5 - quiet * 1.6) * k; world(AT, mouth, BORE, 0); heading(DIR, 1, 0, 0); if (!still || held) { slug.far = 0; slug.fast = (46 - quiet * 10) * (auto ? 1.9 : 1); slug.at.copy(AT); slug.dir.copy(DIR); slug.q.copy(sword.quaternion); }
    for (let i = 0; i < (auto ? 2 : 7); i++) puffs.push({ p: AT.clone().addScaledVector(DIR, 0.1 + i * 0.12), v: DIR.clone().multiplyScalar(rand(0.6, 2.4)).add(A.set(rand(-0.3, 0.3), rand(0, 0.5), rand(-0.3, 0.3))), age: 0, life: rand(0.7, 1.5), size: rand(0.16, 0.3), seed: rand(0, 90), spark: false });
    for (let i = 0; i < 9 * (1 - quiet * 0.7) * (auto ? 0.6 : 1); i++) puffs.push({ p: AT.clone(), v: DIR.clone().multiplyScalar(rand(5, 13)).add(A.set(rand(-2.4, 2.4), rand(-1.6, 2.6), rand(-2.4, 2.4))), age: 0, life: rand(0.14, 0.4), size: rand(0.02, 0.045), seed: 0, spark: true });
    if (shells.length >= CASES) shells.shift(); shells.push({ p: V(), v: V(), q: sword.quaternion.clone(), axis: V(rand(-0.4, 0.4), rand(-1, 1), rand(-1, -0.5)).normalize(), spin: rand(11, 19), age: -0.05 });
  }
  // A bullet that meets the wall ends there in sparks and dust. It leaves no mark: holes were tried and taken out again
  // The lens is so long that a bullet flying at the viewer would hardly grow before it is cut off. So it is seen from an eye that stands much closer: it swells, slides out of the picture and is past
  const toEye = (p) => { const D = camera.position.z - 13.6, k = p.z > 0 ? D / Math.max(0.8, D - p.z) : 1; p.x = camera.position.x + (p.x - camera.position.x) * k; p.y = camera.position.y + (p.y - camera.position.y) * k; if (p.z > 0) p.z *= 0.35; toEye.k = k; return p; }; toEye.k = toEye.big = 1;
  const pierce = (p, dir) => {
    sound.late('hit', 0.02); C.set(dir.x, dir.y, -dir.z);
    for (let i = 0; i < 12; i++) puffs.push({ p: p.clone(), v: C.clone().multiplyScalar(rand(1, 6)).add(A.set(rand(-3, 3), rand(-2, 3.4), rand(0, 2))), age: 0, life: rand(0.18, 0.5), size: rand(0.02, 0.045), seed: 0, spark: true });
    for (let i = 0; i < 6; i++) puffs.push({ p: p.clone(), v: C.clone().multiplyScalar(rand(0.5, 2)).add(A.set(rand(-0.8, 0.8), rand(-0.4, 0.9), rand(0.2, 1))), age: 0, life: rand(0.6, 1.3), size: rand(0.16, 0.32), seed: rand(0, 90), spark: false });
  };
  function reload() { if (apart.p > 0) return takeApart(false); if (still || !post || swap.t < 2 || swap.long !== on.mag.want) return; swap.same = true; swap.t = -0.16; say('back'); }
  // Every shot warms the barrel a little: about ten in a row before it shows, thirty until it is as hot as it gets, and some six seconds to cool down again. Really hot it wears a crown: tiny stars that pop up and go out round the muzzle, before and behind it, each in its place
  const STARS = 16, DUST = Array.from({ length: 28 }, () => ({ t: 1, life: 1, big: 0, p: V(), q: new THREE.Quaternion() })), E = new THREE.Euler(), warmth = { now: 0, smoke: 0, pop: 0, crown: 0 }, tipAt = V();
  const cool = (dt) => {
    warmth.now *= Math.exp(-dt * (shot.t < 0.3 ? 0.05 : 0.36)); if (warmth.now < 0.004) warmth.now = 0; const q = here('can'), much = apart.p > 0 ? 0 : smooth(0.2, 1, warmth.now); HEAT.much.value += (much - HEAT.much.value) * (1 - Math.exp(-dt * 9)); HEAT.time.value += dt; HEAT.tip.value = MUZZLE + (CAN - MUZZLE) * q; HEAT.wide.value = 0.42 + 0.22 * q; wave.simmer(still ? 0 : smooth(0.15, 0.8, much));
    warmth.crown = clamp(warmth.crown + (much > 0.62 ? dt / 0.6 : much < 0.4 ? -dt / 0.9 : 0)); if (still || apart.p > 0 || much < 0.1) return; world(tipAt, HEAT.tip.value + 0.02, BORE, 0);
    if (shot.t > 0.25 && (warmth.smoke -= dt * (0.4 + much)) <= 0) { warmth.smoke = 0.09; puffs.push({ p: tipAt.clone().add(A.set(rand(-0.1, 0.1), rand(0, 0.15), 0)), v: V(rand(-0.15, 0.15), rand(0.8, 1.5), rand(-0.1, 0.1)), age: 0, life: rand(0.8, 1.4), size: rand(0.07, 0.14), seed: rand(0, 90), spark: false }); }
    if (much > 0.35 && (warmth.pop -= dt * much) <= 0) { warmth.pop = rand(0.03, 0.13); puffs.push({ p: world(V(), HEAT.tip.value - rand(0, 0.35), BORE + rand(-0.2, 0.3), rand(-0.3, 0.3)), v: V(rand(-0.8, 0.8), rand(0.6, 1.8), rand(-0.4, 0.9)), age: 0, life: rand(0.2, 0.45), size: rand(0.012, 0.024), seed: 0, spark: true }); } // it crackles
  };
  const crown = (dt) => {
    if (warmth.crown <= 0 || still || apart.p > 0) return;
    for (const [i, d] of DUST.entries()) {
      d.t += dt / d.life; if (d.t >= 1) { const a = rand(0, 6.28), c = rand(-1, 1), e = Math.sqrt(1 - c * c); d.t = -rand(0, 0.7); d.life = rand(0.11, 0.24); d.big = i < STARS ? rand(0.022, 0.05) : rand(0.009, 0.014); d.p.set(e * Math.cos(a), c, e * Math.sin(a)).multiplyScalar(rand(0.36, 0.8)); d.q.setFromEuler(E.set(rand(-0.5, 0.5), rand(-0.6, 0.6), rand(-0.3, 0.3))); }
      if (d.t < 0) continue; const pop = (d.t < 0.28 ? 1.25 * smooth(0, 0.28, d.t) : 1.25 * (1 - smooth(0.35, 1, d.t))) * warmth.crown; B.copy(tipAt).add(d.p); if (i >= STARS) { glow.puff(B, d.big, 0, 0, true, pop); continue; } // the rest is only a speck
      glow.gem(B, d.big * pop, d.q, 1.1); if (d.t < 0.45) glow.puff(B, d.big * 1.9 * pop, 0.2, 0.8, 3, 0.8 * pop);
    }
  };
  function shoot(dt, t) {
    cool(dt);
    if (spray.by && !feeds()) spray.by = null; if (spray.by && (spray.wait -= dt) <= 0) { if ((spray.next -= dt) <= 0) { spray.next = Math.max(0, spray.next + 0.09); fire(true); } }
    shot.t += dt; const pulled = rack.t; rack.t += dt; if (pulled < 0 && rack.t >= 0) say('back'); if (pulled < 0.25 && rack.t >= 0.25) say('forth'); if (pulled < 0.3 && rack.t >= 0.3 && dt) { kick.v -= 1.5; kick.w -= 2.6; spark('slide', 1.35, 1.35, 0.47); } // the bolt snaps forward
    const s = shot.t, hand = 0.92 * smooth(0, 0.19, rack.t) * (1 - smooth(0.25, 0.3, rack.t)), open = Math.max(hand, swap.lock, s < 0.045 ? smooth(0, 0.045, s) : 1 - (shot.quick ? smooth(0.05, 0.088, s) : smooth(0.075, 0.2, s))), press = (tap || spray.by) && apart.p === 0 && !fresh ? 1 : 0, burst = Math.max(0, 1 - s / 0.085);
    finger.on += (press - finger.on) * (1 - Math.exp(-dt * (press ? 26 : 14))); finger.now = Math.max(squeeze(s), finger.on * (spray.by && spray.wait <= 0 ? 1 : 0.42)); const pull = finger.now, flush = clamp(pull / 0.16);
    for (const o of all) { o.groups.slide.position.set(-0.68 * open, 0, 0); const b = o.groups.barrel; b.position.set(-0.08 * smooth(0, 0.3, open), -0.04 * smooth(0, 0.4, open), 0); b.rotation.z = 0.012 * open; place3(o.groups.trigger, { p: [0, 0, 0], z: -0.48 * pull }, PIVOT); o.groups.blade.position.set(-0.05 * flush, -0.03 * flush, 0); o.groups.blade.rotation.set(0, 0, 0); o.groups.can.position.add(b.position); } // the sight sits on the receiver; the can follows the barrel
    G.flash.value = burst * (0.45 + 0.55 * shot.loud); look.U.flash.value = Math.max(burst * burst * shot.loud, HEAT.much.value ** 2 * 0.07); // a hot barrel lights the gun too
    // recoil: a heavy spring that comes back without a second swing
    if (dt) { const n = Math.ceil(dt / 0.004), h = dt / n; for (let i = 0; i < n; i++) { kick.v += (-150 * kick.a - 17 * kick.v) * h; kick.a += kick.v * h; kick.w += (-170 * kick.back - 19 * kick.w) * h; kick.back += kick.w * h; kick.l += (-210 * kick.up - 17 * kick.l) * h; kick.up += kick.l * h; } }
    for (let i = shells.length - 1; i >= 0; i--) { const c = shells[i]; const was = c.age; c.age += dt; if (c.age < 0) continue; if (was < 0) { world(c.p, PORT.x - 0.55, PORT.y + 0.05, PORT.z + 0.06); heading(c.v, rand(-1.6, -0.8), rand(5, 6.2), rand(4, 5.4)); c.q.copy(sword.quaternion); } /* leaves the port when it stands open */ c.v.y -= 15 * dt; c.p.addScaledVector(c.v, dt); c.q.premultiply(Q.setFromAxisAngle(c.axis, c.spin * dt)); if (c.p.y < -14) shells.splice(i, 1); }
    for (const o of all) { let n = 0; for (const c of shells) if (c.age >= 0) o.cases.setMatrixAt(n++, M.compose(c.p, c.q, S)); if (!n) o.cases.setMatrixAt(n++, M.compose(A.set(0, 0, 0), Q.identity(), NONE)); /* never none at all: the first case would make the picture wait */ o.cases.count = n; o.cases.instanceMatrix.needsUpdate = true; }
    let flies = slug.far < 70; if (flies) { slug.far += slug.fast * dt; A.copy(slug.at).addScaledVector(slug.dir, slug.far); if (A.z <= WALL_Z) { A.copy(slug.at).addScaledVector(slug.dir, (WALL_Z - slug.at.z) / slug.dir.z); A.z += 0.05; pierce(A, slug.dir); flies = false; } else if (A.z > camera.position.z - 14.6) flies = false; if (!flies) slug.far = 99; } // it ends in the wall, far away, or past the eye: towards the eye it grows until it has gone by
    toEye(A.copy(slug.at).addScaledVector(slug.dir, slug.far));
    G.streak.value = flies ? 0.9 * (0.45 + 0.55 * shot.loud) * Math.max(0.4, 1 - slug.far / 40) : 0; if (flies) { const near = toEye.k; G.nose.value.copy(A); toEye.big = near; G.tail.value.copy(slug.at).addScaledVector(slug.dir, Math.max(0, slug.far - 1.7)); toEye(G.tail.value); }
    slugs.forEach(({ g, mid }, i) => { if (flies) { g.matrix.compose(i ? A : B.copy(A).add(G.shift.value), slug.q, C.setScalar(1.25 * toEye.big)).multiply(M.makeTranslation(mid.x, mid.y, mid.z)); } else g.matrix.makeScale(1e-5, 1e-5, 1e-5); g.matrixWorldNeedsUpdate = true; });
    glow.begin(); glow.puff(A.set(0, 0, 0), 0, 0, 0, false, 0); crown(dt);
    if (puffs.length > 95 - DUST.length) puffs.splice(0, puffs.length - 95 + DUST.length);
    for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.age += dt; const k = p.age / p.life; if (k >= 1) { puffs.splice(i, 1); continue; } p.v.multiplyScalar(Math.exp(-dt * (p.spark ? 3 : 3.4))); p.v.y += dt * (p.ember ? 3 : p.spark ? -6 : 0.9); if (p.ember) p.v.x += Math.sin(p.age * 17 + p.life * 40) * dt * 9; p.p.addScaledVector(p.v, dt); glow.puff(p.p, p.spark ? p.size * (1 - k * 0.6) : p.size * (1 + k * 3.2), k, p.seed, p.ember ? 2 : p.spark, p.spark ? 1 - k * k : (1 - k) ** 1.5 * smooth(0, 0.08, k)); }
    glow.end();
  }
  // ---- taken apart and put together again, one after the other
  const apart = { want: false, p: 0, u: 0 }; let whole = false;
  const takeApart = (want) => { if (want === apart.want) return; apart.want = want; notify(); kit?.press('apart', want); if (want && tZoom > 1.05) { leave(1.3); tZoom = 1; tPan.set(0, 0); view = -1; undo?.mark(-1); } if (still) apart.p = want ? 1 : 0; };
  function spread(dt, t) {
    const was = apart.p, pop = smooth(0, 0.16, swap.pop); swap.pop += dt; apart.p = clamp(apart.p + (apart.want ? dt : -dt) / WHOLE); apart.u = ease(clamp(apart.p * 1.9)); /* the view makes room before the pieces arrive */ if (was > 0 && !apart.p && dt) { kick.v += 1.2; kick.l += 1.8; rack.t = -0.12; spark('slide', -2.36, 1.3, 0.46); } // the last one closes it
    const open = apart.p > 0 || warm > 0; if (!open && !was && swap.pop > 0.3 && whole) { all.forEach((o) => { o.groups.pad.scale.setScalar(1); o.groups.mag.scale.setScalar(1); }); return; } whole = !open; // nothing to add to where they are
    APART.forEach(({ name, x, y, z, wait, drop, one = ONE, from, round, small }, i) => {
      if (INSIDE.test(name)) { for (const o of all) o.groups[name].visible = open; if (!open) return; }
      const s = clamp((apart.p * WHOLE - wait) / one), q = s - 1, k = s ? 1 + 2.1 * q * q * q + 1.1 * q * q : 0, old = clamp((was * WHOLE - wait) / one), air = still ? 0 : s * 0.03, [fx, fy] = from || [0, 0]; // bursts out of its place, goes a little too far and settles; on the way back it falls in ever faster
      const kin = on[PARENT[name] || name]; if (!held && !old !== !s && (!kin || kin.want)) sound.tick(s ? 'part' : 'home', 1 - small); // only of what is on
      for (const o of all) {
        const g = o.groups[name]; if (!DRIVEN.has(name)) g.position.set(0, 0, 0); if (from) g.visible = s > 0 || warm > 0; if (drop) { g.scale.setScalar(Math.max(0.01, pop)); g.position.add(A.set(-2.5, -3.6, 0).multiplyScalar(1 - pop)); }
        if (round) place3(g, { z: -Math.sign(z) * 9 * (1 - (1 - s) ** 2) }, { x: round[0], y: round[1] }); const float = Math.sin(t * 1.2 + i * 1.9) * air;
        if (drop) { // straight out, back past the edge of the grip while it is still below it, and only then up
          const out = FREE * smooth(0, 0.36, s) ** 1.3, v = clamp((s - 0.34) / 0.66), up = (y - AXIS[1] * FREE) * smooth(0.4, 1, v); g.position.x += AXIS[0] * out + (x - y * 0.309) * smooth(0, 0.66, v) + up * 0.309 + (AXIS[1] * FREE * 0.309 - AXIS[0] * FREE) * smooth(0, 0.66, v); g.position.y += AXIS[1] * out + up + (s > 0.5 ? float : 0);
        } else { g.position.x += fx + (x - fx) * k; g.position.y += fy + (y - fy) * k + float; g.position.z += z * k; }
      }
    });
  }
  // laser and lamp, in the world
  function shineOn(t) {
    const start = (s) => (!s.u || s.u < 0.985 ? 0 : s.lit < 0.04 ? 1 : s.lit < 0.08 ? 0.1 : s.lit < 0.12 ? 0.85 : s.lit < 0.15 ? 0.3 : 1), e = start(on.laser), f = start(on.light), /* two blinks, then it burns; out at once when it leaves its place */ breath = still ? 1 : 0.96 + Math.sin(t * 2.1) * 0.03 + Math.sin(t * 47) * 0.012; look.U.laser.value = e; look.U.lamp.value = f; G.laser.value = e * breath; G.lamp.value = f; heading(DIR, 1, 0, 0);
    groups.laserHead.localToWorld(A.set(BEAM.x, BEAM.y, 0)); let far = 26, hit = 0; if (DIR.z < -0.05) { const d = (WALL_Z - A.z) / DIR.z; if (d > 0 && d < 60) { far = d; hit = e; } } B.copy(A).addScaledVector(DIR, far); G.from.value.copy(A); G.to.value.copy(B); G.dir.value.copy(DIR); post.U.hit.value.set(B.x, B.y, B.z, hit * breath);
    groups.lightHead.localToWorld(A.set(LAMP.x, LAMP.y, 0)); G.lampAt.value.copy(A); G.lampTo.value.copy(A).addScaledVector(DIR, 8.5); world(A, MUZZLE + (CAN - MUZZLE) * here('can'), BORE, 0); G.muzzle.value.copy(A); G.ahead.value.copy(DIR); G.time.value = still ? 20 : t;
    G.shift.value.set(0, 0, 0); G.unit.value = unit;
    [layer, ...others].forEach((o, i) => { const from = i ? o.groups.holo : groups.holo; o.pane.visible = from.visible; o.pane.matrixAutoUpdate = false; from.updateWorldMatrix(true, false); o.pane.matrix.copy(from.matrixWorld); o.pane.matrixWorldNeedsUpdate = true; });
    const wide = (2 * Math.tan((LENS * Math.PI) / 360) * (camera.position.z - WALL_Z)) / camera.zoom; post.U.window.value.set(camera.position.x, camera.position.y, wide * camera.aspect, wide);
  }

  // ---- hand
  const rest = new THREE.Quaternion(), pose = new THREE.Quaternion(), goal = new THREE.Quaternion(), aim = new THREE.Quaternion(), turn = V(), pan = new THREE.Vector2(), tPan = new THREE.Vector2(), fingers = new Map(), X = V(1), Y = V(0, 1), Z = V(0, 0, 1), LIE = new THREE.Quaternion().setFromAxisAngle(Z, 0.1);
  let zoom = 1, tZoom = 1, free = !still, roll = START + 4 * TURN, clock = 9, lift = 0, room = 1, hold = 'home', view = -1, trip = null, pinch = null, w = 1, h = 1, unit = 0.01, fitH = VIEW, tap = null;
  const spin = (r) => Q.setFromAxisAngle(Y, r - Math.sin(r * 2) * 0.43 - 0.46).multiply(LIE); // lingers where a broad face is seen a little from the front
  const lay = () => { const a = innerWidth / innerHeight; rest.setFromAxisAngle(X, 0.17); fitH = Math.max(VIEW, 9.2 / a); };
  const push = (dx, dy) => { goal.premultiply(Q.setFromAxisAngle(Y, dx)).premultiply(Q.setFromAxisAngle(X, dy)).normalize(); }; // turns freely, the way the hand goes
  const point = (x, y) => [((x / innerWidth) * 2 - 1) * (fitH / 2) * (innerWidth / innerHeight), (1 - (y / innerHeight) * 2) * (fitH / 2)];
  const zoomBy = (k, x, y) => { settle(); const was = tZoom; tZoom = clamp(tZoom * k, 0.7, 7 / room); const [a, b] = point(x, y), e = (1 / tZoom - 1 / was) / room; if (tZoom > 1) { tPan.x += a * e; tPan.y += b * e; } if (tZoom <= 1) tPan.set(0, 0); else if (k < 1) tPan.multiplyScalar(clamp((tZoom - 1) / Math.max(was - 1, 1e-3))); tPan.clampScalar(-6, 6); };
  // A trip to another view: turn, size and place set off and arrive together, softly, and a long way leads a little further out
  const leave = (time) => { trip = still ? null : { u: 0, time, pose: pose.clone(), far: 1 / zoom, pan: pan.clone(), speed: 0 }; turn.set(0, 0, 0); };
  const travel = (dt, target) => { const o = trip; o.u = Math.min(1, o.u + dt / o.time); const u = o.u, k = ease(u); o.speed = 16 * u * u * (1 - u) ** 2; pose.slerpQuaternions(o.pose, target, k); zoom = 1 / (o.far + (1 / tZoom - o.far) * k + Math.sin(Math.PI * k) * Math.min(0.3, (o.pan.distanceTo(tPan) * room * 0.3) / fitH)); pan.lerpVectors(o.pan, tPan, k); if (u === 1) trip = null; };
  const settle = () => { view = -1; undo?.mark(-1); if (!trip) return; trip = null; tZoom = zoom; tPan.copy(pan); if (!free) goal.copy(pose); }; // a hand on the gun ends it where it is
  const grab = () => { settle(); free = false; goal.copy(pose); };
  // The gun has weight: a spring without overshoot pulls it after the hand, and when let go it keeps the speed it had, slowly runs out and stops softly.
  const PULL = { hand: 10, step: 6, home: 3.4 }, AX = V(), DQ = new THREE.Quaternion();
  const steer = (dt, target) => {
    const n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n, k = PULL[hold];
    for (let i = 0; i < n; i++) {
      if (k) { DQ.copy(pose).invert().premultiply(target); if (DQ.w < 0) DQ.set(-DQ.x, -DQ.y, -DQ.z, -DQ.w); AX.set(DQ.x, DQ.y, DQ.z); const l = AX.length(), an = 2 * Math.atan2(l, DQ.w); if (l > 1e-7) AX.multiplyScalar(an / l); turn.addScaledVector(AX, k * k * h).multiplyScalar(1 / (1 + 2 * k * h)); }
      else turn.multiplyScalar(Math.exp(-h * 2.2));
      const v = turn.length(); if (v > 1e-5) pose.premultiply(DQ.setFromAxisAngle(AX.copy(turn).divideScalar(v), v * h)).normalize();
    }
  };
  // a press that does not move is a shot and leaves the gun as it lies; the hand takes hold as soon as it moves
  const down = (e) => { if (e.button > 2) return; cv.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button }); pinch = null; tap = fingers.size === 1 && !e.button ? { x: e.clientX, y: e.clientY } : null; if (tap && feeds()) Object.assign(spray, { by: 'hand', wait: 0.17, next: 0 }); if (!tap) { grab(); hold = 'hand'; cv.classList.add('dragging'); } };
  const moveTo = (e) => {
    const f = fingers.get(e.pointerId); if (!f) return; if (tap) { if (Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 5) return; tap = null; if (spray.by === 'hand' && spray.wait > 0) spray.by = null; /* moved before it began: it only turns */ grab(); hold = 'hand'; cv.classList.add('dragging'); }
    const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY; const u = fitH / innerHeight / tZoom / room;
    if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; if (pinch) { zoomBy(d / pinch.d, mx, my); if (tZoom > 1) { tPan.x += (mx - pinch.x) * u; tPan.y -= (my - pinch.y) * u; } } pinch = { d, x: mx, y: my }; return; }
    if (f.b) { settle(); tPan.x += dx * u; tPan.y -= dy * u; tPan.clampScalar(-6, 6); return; } // right or middle button shifts it
    const k = 2.4 / Math.min(innerWidth, innerHeight) / Math.max(1, tZoom ** 0.5), wide = clamp(innerWidth / innerHeight, 1, 1.8); push(dx * k, dy * k * wide); // the same share of the window turns it equally far both ways
  };
  const up = (e) => { if (!fingers.delete(e.pointerId)) return; pinch = null; const sprayed = spray.by === 'hand' && spray.wait <= 0; if (spray.by === 'hand' && !fingers.size) spray.by = null; if (tap) { tap = null; if (e.type === 'pointerup' && !sprayed) fire(); return; } if (!fingers.size) { hold = 'glide'; turn.clampLength(0, 2.6); cv.classList.remove('dragging'); } };
  const home = () => { settle(); undo?.mark(0); hold = 'home'; tZoom = 1; tPan.set(0, 0); roll = 0.6; free = !still; goal.copy(rest); };
  const hush = () => { sound.set(!sound.on); kit?.press('sound', sound.on); notify(); };
  const again = () => { takeApart(false); home(); leave(0.95); roll = START + 4 * TURN; view = -1; undo?.mark(0); say('turn'); notify(); }; // place, turn and size glide back together, by the shortest way and without a show; the great light comes soon after
  // Views chosen beforehand. turn: to the side, tipped, leaning; at: the place that comes to the middle; span: how many units are seen round it
  const SHOTS = [
    { name: 'Hero', icon: 'inspect', hero: true, turn: [-0.46, 0.17, 0.1], at: () => { middle(C); return [C.x, C.y, 0]; }, span: 12.5 },
    { name: 'Receiver', icon: 'target', turn: [-0.34, 0.15, 0.07], at: () => [0.75, 1.35, 0], span: 7.4 },
    { name: 'Muzzle', icon: 'muzzle', turn: [-0.82, 0.16, 0.04], at: () => [7.55 + 1.2 * here('can'), 1.3, 0], span: 8.8 },
    { name: 'Magazine', icon: 'grip', turn: [2.46, 0.07, 0.12], at: () => [0.5, -1.25, 0], span: 9.2 },
  ];
  const centre = V(0.5, -0.8, 0), frameShot = ({ turn: [side, tip, lean], at, span, hero = false }) => {
    free = false; hold = 'home'; goal.setFromAxisAngle(X, tip).multiply(Q.setFromAxisAngle(Y, side)).multiply(Q.setFromAxisAngle(Z, lean));
    tZoom = clamp(Math.min(fitH, fitH * (innerWidth / innerHeight)) / room / span, 0.7, 7 / room); A.set(...at()).sub(middle(C)).applyQuaternion(goal); tPan.set(-A.x, -A.y - lift);
    if (hero) { tZoom = 1; tPan.set(0, 0); }
  };
  const go = (n) => { leave(0.6); view = n; undo?.mark(n + 1); frameShot(SHOTS[n]); say('turn'); if (!still) clock = ROUND - 0.35; notify(); }; // the great light runs as it arrives
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', moveTo); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('wheel', (e) => { e.preventDefault(); zoomBy(Math.exp(-e.deltaY * (e.deltaMode ? 0.036 : 0.0013)), e.clientX, e.clientY); }, { passive: false });
  const letGo = (e) => { if (spray.by && (e.type === 'blur' || (e.key === ' ' && spray.by === 'key'))) spray.by = null; }, bye = () => { stopped = true; renderer.setAnimationLoop(null); renderer.backend.device?.destroy(); }; // bye: a page that goes gives the graphics card back at once
  const key = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(), part = KIT.find((p) => p.key === k);
    if (k === ' ') { if (e.target?.tagName === 'BUTTON' && e.target.matches(':focus-visible')) return; e.preventDefault(); if (e.repeat) return; fire(); if (feeds()) Object.assign(spray, { by: 'key', wait: 0.17, next: 0 }); return; } if (e.repeat && k.length === 1) return;
    if (k === 'r') return reload(); if (k === '0' || k === 'home') return again(); if (k === 'd' || k === 'e') return takeApart(!apart.want); if (k === 'v') return hush(); if (k === 't') return dots?.next(); if (part) return fit(part.id, !on[part.id].want); if (SHOTS[+k - 1]) return go(+k - 1);
    const s = { arrowleft: [-0.22, 0], arrowright: [0.22, 0], arrowup: [0, -0.22], arrowdown: [0, 0.22] }[k]; if (s) { e.preventDefault(); if (hold !== 'step') grab(); hold = 'step'; push(...s); }
  };

  // ---- lights on the metal. They start slowly and shoot away; the faster one is, the longer its tail.
  const dash = (u, c, from, time, a, b, power, tail = 0.09) => { const x = (c - from) / time; if (x < 0 || x > 1) return u.value.set(-99, 1, 0); const speed = ((b - a) * power * x ** (power - 1)) / time; return u.value.set(a + (b - a) * x ** power, 0.35 + speed * tail, smooth(0, 0.1, x)); };
  const lights = (c) => {
    c %= 13;
    dash(look.U.sweep, c, 0, 1.75, -4.4 - 4.5 * apart.u, 11.5 + 3 * apart.u, 2);
    if (c < 4) dash(look.U.edge, c, 0.85, 1, -3, 5.6, 1.9, 0.12); else dash(look.U.edge, c, 6.9, 1.3, -3, 5.6, 2.1, 0.12);
    if (c < 4) dash(look.U.ring, c, 0.9, 0.9, -0.3, 7.6, 1.5, 0.12); else dash(look.U.ring, c, 7.9, 1.2, -0.3, 7.6, 1.6, 0.12);
    if (c < 4) dash(look.U.charm, c, 0.1, 0.9, -4, 4, 1.4, 0.1); else dash(look.U.charm, c, 9.6, 1.1, -4, 4, 1.4, 0.1);
  };
  const flare = (c, from, time) => { const x = (c - from) / time; return x < 0 || x > 1 ? 0 : x < 0.22 ? smooth(0, 0.22, x) : (1 - (x - 0.22) / 0.78) ** 1.6; }; // bursts out, dies away
  const star = (i, p, size, holder = 'frame') => { if (size < 0.5) return post.U.stars.array[i].set(-99, -99, 0, 0); groups[holder].localToWorld(p).project(camera); post.U.stars.array[i].set((p.x * 0.5 + 0.5) * w, (0.5 - p.y * 0.5) * h, Math.round(size), 30 + size * 3); };
  const stars = (c) => {
    c %= 13;
    const e = look.U.edge.value, big = clamp(zoom * room, 1, 2.2) * (h / 540), side = DIR.set(0, 0, 1).applyQuaternion(sword.quaternion).z > 0 ? 1 : -1;
    star(0, A.set(1.55, 1.36, 0.49 * side), (flare(c, 1.62, 0.95) * 13 + flare(c, 8, 0.8) * 9) * big, 'slide'); // each star sits on its part and goes where that goes
    star(1, A.set(e.x, 1.6, 0.45 * side), e.x > -3.2 && e.x < 8.6 ? (4 + Math.sin(e.x * 5) * 1.6) * big : 0, 'upper');
    star(2, A.set(1.03, 0.5, 0.57 * side), (flare(c, 0.7, 0.7) * 6 + flare(c, 9.9, 0.9) * 6) * big, 'magRelease');
    star(3, A.copy(wink.at).setZ(wink.at.z * side), flare(wink.t, 0, 0.5) * 11 * big, wink.on); // a part has snapped in
  };

  // ---- picture
  let firm = 0, place = [0, 0], post = null, stopped = false, time = still ? 3 : 2.4, last = 0, fresh = true, held = false, paused = true;
  function resize(fixed = null) {
    const dpr = fixed ? 1 : window.devicePixelRatio || 1, W = fixed || Math.max(1, Math.round(innerWidth * dpr)), H = fixed || Math.max(1, Math.round(innerHeight * dpr)), px = fixed ? 1 : Math.max(1, Math.min(Math.round(PIXEL * dpr), Math.floor(Math.min(W * 1.15, H) / 300)));
    w = Math.ceil(W / px); h = Math.ceil(H / px); renderer.setPixelRatio(1); renderer.setSize(w * px, h * px, false); cv.style.width = `${(w * px) / dpr}px`; cv.style.height = `${(h * px) / dpr}px`; const was = rest.clone(); lay(); if (free || goal.angleTo(was) < 1e-4) goal.copy(rest); if (view >= 0) frameShot(SHOTS[view]);
    camera.aspect = w / h; camera.userData.far = fitH / 2 / Math.tan((LENS * Math.PI) / 360); post.size(w, h, px); post.backdrop(paintBackdrop(w, h, THEMES[dye.to].wall));
  }
  // ---- the looks. A line of light runs from the back to the muzzle and leaves another one behind it.
  const CHANGE = 1.1; let since = CHANGE;
  // Another colour: the old coat burns off, see spill.js, while the wall fades over. One asked for during a change waits for it, and the change hurries
  const dye = { to: 0, k: 1, next: null, end: 9 }, ROOT = document.documentElement.style, UI = ['--mark-is', '--rim-is', '--lit-is'], SPREAD = 0.72, FROM = -0.7;
  // Crossfade the wall, word and tile grid in 2D, then hand the blended frame to the one backdrop texture.
  // (The shader-side old/new mix proved unreliable in the live loop; blending the canvases is exact and keeps the word crisp.)
  const blendWall = (a, b, k) => {
    const cv = dye.blend || (dye.blend = document.createElement('canvas'));
    if (cv.width !== a.width || cv.height !== a.height) { cv.width = a.width; cv.height = a.height; }
    const g = cv.getContext('2d'); g.globalAlpha = 1; g.drawImage(a, 0, 0); g.globalAlpha = clamp(k, 0, 1); g.drawImage(b, 0, 0); g.globalAlpha = 1;
    return cv;
  };
  const colour = (n, now = false) => {
    const t = THEMES[n], at = now || still, was = THEMES[dye.to]; t.ui.forEach((c, i) => ROOT.setProperty(UI[i], c)); if (dye.k < 1 && !at) { dye.next = n; return; } dye.next = null; if (n === dye.to && !at) return;
    dye.was = was; dye.to = n; dye.k = at ? 1 : 0; dye.a = null; dye.b = null;
    if (at) post.backdrop(paintBackdrop(w, h, t.wall), false);
    else { dye.a = paintBackdrop(w, h, was.wall); dye.b = paintBackdrop(w, h, t.wall); post.backdrop(blendWall(dye.a, dye.b, 0), false); }
    post.dye(t.ramps);
    SPILL.film.value.set(at ? (t.film ? 1 : 0) : SPILL.film.value.y, t.film ? 1 : 0); SPILL.rayWas.value.copy(SPILL.ray.value); SPILL.ray.value.set(...t.ray); const g = new THREE.Color(t.burn || t.dot); SPILL.glow.value.set(g.r, g.g, g.b); SPILL.reach.value = at ? REST : FROM; SPILL.wall.value = 1;
    if (!at) { SPILL.seed.value = rand(0, 50); dye.end = apart.p > 0.05 ? 16 : 9.7 + 2.9 * here('can'); say('come'); }
  };
  // embers fly off where the fire stands: places on the slide, the frame and the grip, tried at random
  const embers = (r, dt) => { if (apart.p > 0.05) return; for (let i = 0; i < dt * 900; i++) { const part = Math.random(); let x, y; if (part < 0.55) { x = rand(-2.8, 7.8); y = rand(0.78, 1.68); } else if (part < 0.74) { x = rand(-2.7, -1.85); y = rand(-2.2, 0.2); } else if (part < 0.88) { x = rand(-5.6, -4.4); y = rand(1.2, 1.75); } else { x = rand(0.15, 1.05); y = rand(-3.5, -0.1); } if (Math.abs(reached(x, y) - r) > 0.45 || Math.random() < 0.55) continue; puffs.push({ p: world(V(), x, y, rand(-0.45, 0.45)), v: V(rand(-1.2, 1.2) + (x - 0.5) * 0.4, rand(0.6, 3.2), rand(-1, 1.5)), age: 0, life: rand(0.3, 0.85), size: rand(0.02, 0.05), seed: 0, spark: true, ember: true }); } };
  const spill = (dt) => {
    if (dye.k >= 1) return; const t = THEMES[dye.to]; dye.k = Math.min(1, dye.k + (dt / SPREAD) * (dye.next === null ? 1 : 2.5)); const r = FROM + (dye.end - FROM) * (0.7 * dye.k + 0.3 * dye.k * dye.k); embers(r, dt); SPILL.reach.value = dye.k === 1 ? REST : r; SPILL.wall.value = 1;
    if (dye.a && dye.b) post.backdrop(blendWall(dye.a, dye.b, smooth(0, 1, dye.k)), false);
    if (dye.k === 1 && dye.next !== null) colour(dye.next);
  };
  const style = (to, now = false) => { const L = post.U.look.value; if (to === L.y && !now) return; L.x = now ? to : L.y; L.y = to; since = now || still ? CHANGE : 0; };
  function change(dt) {
    since = Math.min(CHANGE, since + dt); const k = since / CHANGE, L = post.U.look.value, at = (x) => { body.localToWorld(A.set(x, 0.4, 0)).project(camera); return [(A.x * 0.5 + 0.5) * w, (0.5 - A.y * 0.5) * h]; }, [x0, y0] = at(BACK - 0.3), [x1, y1] = at(MUZZLE + (CAN - MUZZLE) * here('can') + 0.3);
    if (k >= 1) L.x = L.y; L.z = k >= 1 ? 9 : -0.12 + 1.3 * k * k * (3 - 2 * k); post.U.axis.value.set(x0, y0, x1 - x0, y1 - y0); post.seen.forEach((_, n) => { post.seen[n] = L.x === n || L.y === n; });
  }
  const middle = (out) => out.set((BACK + MUZZLE + (CAN - MUZZLE) * here('can')) / 2 + apart.u * (0.8 * here('can') + 0.35), -0.28 + 0.3 * Math.max(here('holo'), here('prism')) - 0.35 * here('mag') + 0.45 * apart.u, 0); // turns round the middle of what is there
  let dots = null, undo = null;
  function draw(dt) {
    const age = time - 0.15; wink.t += dt; dress(dt);
    if (free) { roll += dt * TURN; clock = (((roll + 1.9 * TURN) % Math.PI) + Math.PI) % Math.PI / TURN; } else clock = (clock + (still ? 0 : dt)) % ROUND; // turns slowly, lingering on both faces, until somebody takes hold of it
    const target = free ? aim.copy(goal).multiply(spin(roll)) : aim.copy(goal); if (fresh || held) { pose.copy(target); turn.set(0, 0, 0); } else if (trip) travel(dt, target); else steer(dt, target);
    const e = held ? 1 : trip ? 0 : 1 - Math.exp(-dt * 7.5); zoom = 1 / (1 / zoom + (1 / tZoom - 1 / zoom) * e); pan.lerp(tPan, e); // both on the same curve: what lies under the pointer stays there all the way
    unit = fitH / h / (zoom * room); const come = still || held ? 1 : spring(age), beatOf = (time / STUDIO.hover.period) * TAU, sway = still ? 0 : (Math.sin(beatOf) * 0.15 + Math.sin(beatOf * 0.5 + 1) * 0.05) / Math.sqrt(Math.max(1, zoom)), drift = still ? 0 : (Math.sin(beatOf * 0.5) * 0.06) / Math.sqrt(Math.max(1, zoom)), snap = (v) => Math.round(v / unit) * unit;
    shoot(dt, time); spread(dt, time); sword.quaternion.copy(pose); if (kick.a || swap.tilt) sword.quaternion.multiply(Q.setFromAxisAngle(Z, kick.a + swap.tilt * (swap.same ? 0.36 : 0.3))).multiply(Q.setFromAxisAngle(X, swap.tilt * (swap.same ? -0.42 : -0.16))); heading(DIR, 1, 0, 0); middle(centre);
    const high = sway + lift - (1 - come) * 2.2 - DIR.y * kick.back + kick.up + swap.tilt * 0.5, aside = drift - DIR.x * kick.back; for (const o of all) o.body.position.copy(centre).negate();
    // The gun is drawn on the grid of the art pixels; what is left over goes to post.js, which moves the finished picture of it. So it floats without a step.
    const x = (aside + pan.x) / unit, y = (high + pan.y) / unit, gx = Math.round(x), gy = Math.round(y), px = Math.round(pan.x / unit), py = Math.round(pan.y / unit);
    sword.position.set((gx - px) * unit, (gy - py) * unit, 0);
    // At rest it glides between the screen pixels. While the hand turns, zooms or moves it (not while it turns by itself), it keeps to whole ones, so that every pixel stays sharp in motion.
    const busy = smooth(0.03, 0.16, (free ? 0 : turn.length() * Math.max(1, zoom)) + (trip ? Math.max(0, trip.speed - 0.1) : Math.abs(Math.log(tZoom / zoom)) * 8 + (tPan.distanceTo(pan) / unit) * 0.2)), whole = (v) => v + (Math.round(v * fine) / fine - v) * firm, fine = post.U.fine.value; firm = held ? 0 : firm + (busy - firm) * (1 - Math.exp(-dt * (busy > firm ? 90 : 5)));
    post.U.off.value.set(whole(x - gx), whole(gy - y)); place = [(gx + post.U.off.value.x) * fine, (gy - post.U.off.value.y) * fine];
    const shiftX = apart.u > 0.02 ? fitH * camera.aspect * 0.032 : 0; // exploded diagram leans a little right, away from the copy block
    camera.zoom = zoom * room; camera.position.set(-snap(pan.x) - shiftX, -snap(pan.y), camera.userData.far); camera.near = 14; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); all.forEach((o, n) => { if (n < 2 || post.seen[n]) o.sword.updateMatrixWorld(true); }); SPILL.toGun.value.copy(body.matrixWorld).invert(); SPILL.fromView.value.multiplyMatrices(SPILL.toGun.value, camera.matrixWorld); SPILL.lens.value.set(1 / camera.projectionMatrix.elements[0], 1 / camera.projectionMatrix.elements[5]);
    lights(clock); shineOn(time);
    // real bounds, read back from the geometry above: room is made for the parts as they arrive and for the can/drum when fitted
    const apartX = apart.u, hasCan = here('can');
    const topY = BOUNDS.y1 + 2.1 * apartX, botY = BOUNDS.y0 - 3.7 * apartX + 1.7 * here('mag');
    const lo = botY, hi = topY;
    if (tZoom < 1.3) {
      const slow = fresh || held ? 0.5 : 1 - Math.exp(-dt * (apart.p > 0 ? 9 : swap.tilt > 0 ? 7 : 2.6)), spare = post.U.cut.value ? 0 : (78 / innerHeight) * fitH;
      const long = MUZZLE + (CAN - MUZZLE) * hasCan - BACK + 0.55 + apartX * 6.0;
      const baseWide = innerWidth >= 900 ? 0.69 : 1.04;
      const wide = innerWidth >= 900 ? baseWide + (0.96 - baseWide) * apartX : 1.04;
      const vFit = apartX > 0.02 ? 0.80 : 0.95;
      const want = (1 - 0.13 * swap.tilt) * Math.min(1.1, (fitH * vFit - spare) / (hi - lo + 0.6), (wide * fitH * camera.aspect) / (long + 0.35));
      const up = clamp((spare - (fitH - (hi - lo) * room) / 2) / room, 0, spare / 2 / room);
      lift += (-(lo + hi) / 2 + up - lift) * slow;
      room += (want - room) * (want < room ? (fresh || held ? 0.5 : 1 - Math.exp(-dt * 9)) : slow);
    }
    fresh = false; look.U.close.value = zoom * room > 1.8 ? 1 : 0;
    spill(dt); change(dt); stars(clock); post.U.time.value = still ? 20 : time;
    const near = clamp(zoom * room, 0.6, 4); post.U.drop.value.set(10 * near, 17 * near).multiplyScalar(h / 540).multiplyScalar(1 + sway * 0.6); post.U.soft.value = near * (h / 540); post.U.show.value = clamp(age);
    wave.step(dt); post.render();
  }
  function frame(now) { const dt = Math.min((now - (last || now)) / 1000, 0.05); last = now; time += dt; draw(dt); }
  const wake = () => { if (post) { resize(); fresh = true; } };
  function paint(frames = 2, step = 0.04) { for (let i = 0; i < frames; i++) { renderer._nodes?.nodeFrame.update(); draw(i === frames - 1 ? 0.0001 : step); } }
  function live() { if (!post || !paused) return; paused = false; held = false; last = 0; renderer.setAnimationLoop(frame); }
  const ALIAS = { suppressor: 'can', drum: 'mag' };
  const PUBLIC = (id) => (id === 'can' ? 'suppressor' : id === 'mag' ? 'drum' : id);
  const activeList = () => KIT.filter((k) => on[k.id].want).map((k) => PUBLIC(k.id));
  const readTheme = () => { let n = 0; try { n = clamp(Math.round(+localStorage.getItem('mantis-theme')) || 0, 0, THEMES.length - 1); } catch { /* private */ } return n; };
  const api = { ready: false };
  function state() {
    const f = new THREE.Vector3(1, 0, 0).applyQuaternion(pose);
    return { ready: api.ready, theme: dye.to, themeName: THEMES[dye.to].name, loadout: activeList(), apart: !!apart.want, view, views: SHOTS.map((s) => s.name), parts: APART.length, az: Math.round(((Math.atan2(f.z, f.x) * 180) / Math.PI + 360) % 360), zoom: +zoom.toFixed(2), sound: sound.on };
  }
  notify = () => window.dispatchEvent(new CustomEvent('mantis-change', { detail: state() }));
  function applyLoadout(ids, instant = false) {
    const set = new Set((ids || []).map((id) => ALIAS[id] || id));
    if (set.has('prism')) set.delete('holo'); else set.add('holo');
    for (const k of KIT) { const want = set.has(k.id); if (on[k.id].want !== want) fit(k.id, want, instant); }
    return state();
  }
  function theme(n, instant = false) {
    n = clamp(Math.round(+n) || 0, 0, THEMES.length - 1);
    if (!instant && paused) live();
    colour(n, instant || still);
    dots?.show(n);
    applyLoadout(THEMES[n].loadout, instant || still);
    try { localStorage.setItem('mantis-theme', String(n)); } catch { /* private window */ }
    if ((instant || still) && paused) paint(1);
    notify(); return state();
  }
  function loadout(ids, instant = false) {
    if (!instant && paused) live();
    applyLoadout(ids, instant || still);
    if ((instant || still) && paused) paint(1);
    notify(); return state();
  }
  function setApart(want, instant = false) {
    if (instant || still) {
      paused = true; held = true;
      apart.want = !!want; apart.p = want ? 1 : 0; apart.u = ease(clamp(apart.p * 1.9)); swap.pop = 0;
      kit?.press('apart', !!want); undo?.mark(1);
      free = false; hold = 'home'; view = 0;
      const [side, tip, lean] = SHOTS[0].turn; goal.setFromAxisAngle(X, tip).multiply(Q.setFromAxisAngle(Y, side)).multiply(Q.setFromAxisAngle(Z, lean));
      pose.copy(goal); turn.set(0, 0, 0); trip = null; tZoom = 1; zoom = 1; tPan.set(0, 0); pan.set(0, 0); room = 1; lift = 0; roll = START + 4 * TURN;
      paint(12, 0.05);
    } else { if (paused) live(); takeApart(!!want); }
    notify(); return state();
  }
  function apiView(n) {
    n = clamp(Math.round(+n) || 0, 0, SHOTS.length - 1);
    if (paused) { view = n; free = false; hold = 'home'; frameShot(SHOTS[n]); pose.copy(goal); zoom = tZoom; pan.copy(tPan); turn.set(0, 0, 0); trip = null; paint(8, 0.04); }
    else go(n);
    notify(); return state();
  }
  function apiReset() { if (paused) live(); again(); notify(); return state(); }
  function apiFire() { if (paused) live(); fire(); return state(); }
  function apiBurst(n = 6, gap = 0.085) {
    if (paused) live();
    return new Promise((done) => { let i = 0; const next = () => { if (i >= n || stopped) return done(state()); fire(true); i++; setTimeout(next, Math.max(15, gap * 1000)); }; next(); });
  }
  function apiReload() { if (paused) live(); reload(); notify(); return state(); }
  function apiSound(on) { if (on === undefined) return sound.on; sound.set(!!on); kit?.press('sound', sound.on); notify(); return sound.on; }
  function apiSetPose(az = 0, el = 0.16, z = 1) {
    if (paused) live();
    free = false; hold = 'home'; goal.setFromAxisAngle(X, el).multiply(Q.setFromAxisAngle(Y, az)); tZoom = clamp(z, 0.7, 7 / room); tPan.set(0, 0); view = -2; return state();
  }
  Object.assign(api, { theme, loadout, apart: setApart, fire: apiFire, burst: apiBurst, view: apiView, reset: apiReset, reload: apiReload, sound: apiSound, setPose: apiSetPose, state });
  window.mantis = api;

  function installFlat() {
    window.__flat = {
      theme: (n) => theme(n, true),
      spread(n, t) { theme(n, true); paint(2); return state(); },
      fire: () => fire(),
      peek: () => post?.peek?.(),
      wallFix() { post.backdrop(paintBackdrop(w, h, THEMES[dye.to].wall), false); draw(0.0001); return post.peek(); },
      bbox() {
        scene.updateMatrixWorld(true);
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, any = false; const v = new THREE.Vector3();
        for (const [name, list] of Object.entries(shapes)) {
          const g = groups[name]; let vis = true; for (let p = g; p; p = p.parent) if (!p.visible) vis = false; if (!vis) continue;
          for (const [, geo] of list) { const pos = geo.attributes.position; for (let i = 0; i < pos.count; i += 3) { v.fromBufferAttribute(pos, i).applyMatrix4(g.matrixWorld).project(camera); if (v.z < -1 || v.z > 1) continue; any = true; const sx = (v.x * 0.5 + 0.5) * innerWidth, sy = (0.5 - v.y * 0.5) * innerHeight; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); } }
        }
        return any ? { x0: Math.round(x0), x1: Math.round(x1), y0: Math.round(y0), y1: Math.round(y1), w: Math.round(x1 - x0), h: Math.round(y1 - y0), wf: +((x1 - x0) / innerWidth).toFixed(3), cx: +(((x0 + x1) / 2) / innerWidth * 100).toFixed(1) } : null;
      },
      wear(list, open = false) {
        paused = true; renderer.setAnimationLoop(null); held = false;
        swap.t = 99; swap.same = false; swap.tilt = 0; swap.lock = 0; swap.pop = 0;
        apart.want = !!open; apart.p = open ? 1 : 0; apart.u = ease(clamp(apart.p * 1.9)); kit?.press('apart', !!open);
        applyLoadout(list || [], true);
        held = true; paint(4, 0.05);
        return state();
      },
      play(what, t) {
        this.at(4); held = false; const w = ALIAS[what] || what;
        what === 'reset' ? again() : what === 'reload' ? reload() : what === 'mag' ? fit('mag', !on.mag.want) : what === 'apart' ? takeApart(!apart.want) : on[w] ? fit(w, !on[w].want) : go(what);
        const n = Math.max(1, Math.round(t / 0.01)); for (let i = 0; i < n; i++) { renderer._nodes.nodeFrame.update(); time += t / n; draw(t / n); }
        return state();
      },
      shot(n, when = 5, after = null) {
        this.at(4); view = n; free = false; frameShot(SHOTS[n]); clock = when; tZoom = Math.max(1.15, tZoom); pan.copy(tPan);
        for (let i = 0; i < 6; i++) { renderer._nodes.nodeFrame.update(); draw(0.0001); }
        if (after !== null) this.after(after);
      },
      hot(k) { held = false; for (let i = 0; i < 90; i++) { warmth.now = k; shot.t = 0.2; renderer._nodes.nodeFrame.update(); draw(0.016); } held = true; },
      after(t) { shot.t = 9; fire(); const n = Math.max(1, Math.round(t / 0.01)); for (let i = 0; i < n; i++) { renderer._nodes.nodeFrame.update(); draw(t / n); } },
      state: () => ({ ...state(), dyeK: +dye.k.toFixed(2), spillWall: +SPILL.wall.value.toFixed(2), spillReach: +SPILL.reach.value.toFixed(2), eye: camera.position.z, slug: slug.far, dir: slug.dir.toArray(), t: performance.now(), apartP: +apart.p.toFixed(2), swap: swap.t, long: swap.long, high: sword.position.y, side: sword.position.x, place, turn: turn.length(), pose: pose.toArray(), room, lift, kick: kick.a, open: groups.slide.position.x, shells: shells.length, puffs: puffs.length, heat: +HEAT.much.value.toFixed(2), crown: +warmth.crown.toFixed(2), on: Object.fromEntries(Object.entries(on).map(([k, s]) => [k, +s.u.toFixed(2)])) }),
      at(t, p = null) {
        renderer.setAnimationLoop(null); paused = true; held = true;
        if (p) { view = -2; const [a = 0, b = 0, c = 0, z = 1, x = 0, y = 0, when = 5] = p; free = false; clock = (when - t + Math.max(0, t - 3) + ROUND) % ROUND; goal.copy(rest).multiply(spin(0)); push(a, b); goal.multiply(Q.setFromAxisAngle(Z, c)); tZoom = z; tPan.set(x, y); }
        else { view = -1; free = true; goal.copy(rest); tZoom = 1; tPan.set(0, 0); }
        roll = START + t * TURN; shells.length = puffs.length = 0; fresh = true; time = Math.max(0, t - 3); const n = Math.round((t - time) / 0.033); if (free) roll -= (t - time) * TURN;
        for (let i = 0; i < n; i++) { renderer._nodes.nodeFrame.update(); time += (t - time) / (n - i); draw(i === n - 1 ? 0.0001 : 0.033); }
        if (!n) { renderer._nodes.nodeFrame.update(); draw(0.0001); }
      },
      async time(n = 120) { renderer.setAnimationLoop(null); paused = true; const q = renderer.backend.device?.queue, a = performance.now(); for (let i = 0; i < n; i++) { renderer._nodes.nodeFrame.update(); time += 1 / 60; draw(1 / 60); if (i % 10 === 9) await q?.onSubmittedWorkDone(); } return (performance.now() - a) / n; },
      async cover(size) {
        renderer.setAnimationLoop(null); paused = true; removeEventListener('resize', wake); resize(360); fitH = 12.6; camera.userData.far = fitH / 2 / Math.tan((LENS * Math.PI) / 360); post.U.cut.value = 1; colour(0, true); applyLoadout(['holo', 'laser'], true);
        this.at(4, [-0.4, 0.05, 0.12, 1.5, 0.1, 0]);
        const out = Object.assign(document.createElement('canvas'), { width: size, height: size }), g = out.getContext('2d'); g.imageSmoothingEnabled = false; renderer._nodes.nodeFrame.update(); draw(0); g.drawImage(cv, 0, 0, size, size); return out.toDataURL('image/webp', 0.94);
      },
    };
  }

  (async () => {
    await renderer.init(); if (stopped) return renderer.dispose();
    post = createPost(renderer, scene, camera, layer, [], wave); resize();
    if (chrome) {
      dots = createDots('mantis-theme', THEMES, (n) => theme(n));
      undo = createViews(again, SHOTS, (n) => go(n), 'amber', '0');
      kit = createKit('mantis-kit-v2', KIT, ['holo', 'laser'], (id, want) => fit(id, want), [{ id: 'apart', name: 'Take apart (D)', icon: 'apart', act: () => takeApart(!apart.want) }, { id: 'sound', name: 'Sound (V)', icon: 'sound', act: () => hush(), on: sound.on }], 'amber');
      colour(dots.value, true);
      applyLoadout(THEMES[dots.value].loadout, true);
    } else {
      const n = readTheme(); colour(n, true); applyLoadout(THEMES[n].loadout, true);
    }
    pose.copy(goal);
    draw(0); draw(0); draw(0); await renderer.backend.device?.queue.onSubmittedWorkDone(); if (stopped) return;
    addEventListener('resize', wake); if (keys) { addEventListener('keydown', key); addEventListener('keyup', letGo); } addEventListener('blur', letGo); addEventListener('pagehide', bye);
    renderer.setAnimationLoop(frame); paused = false; last = 0;
    installFlat(); api.ready = true; notify(); window.dispatchEvent(new CustomEvent('mantis-ready'));
    requestAnimationFrame(() => cv.classList.add('ready'));
  })();

  return { stop() {
    stopped = true; api.ready = false; sound.stop(); dots?.remove(); UI.forEach((n) => ROOT.removeProperty(n)); undo?.remove(); kit?.remove();
    removeEventListener('resize', wake); removeEventListener('keydown', key); removeEventListener('keyup', letGo); removeEventListener('blur', letGo); removeEventListener('pagehide', bye);
    renderer.setAnimationLoop(null); cv.classList.remove('ready');
    setTimeout(() => { cv.remove(); scene.traverse((o) => o.geometry?.dispose()); lights3.traverse((o) => o.geometry?.dispose()); if (post) renderer.dispose(); }, 400);
  } };
}
