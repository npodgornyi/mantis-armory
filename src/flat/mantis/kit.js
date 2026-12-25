import { smooth } from '../forge.js';
import { BORE, CAN, MUZZLE } from './model.js';

// A part that can be fitted. u goes 0 (far away) to 1 (home). gap: it shoots up to a hand's breadth from its seat,
// then is pushed home; the same way back, faster. `rail`: two parts share a seat and drive one another out.
const gap = (u, close) => (u > 0.74 ? close * (1 - ((u - 0.74) / 0.26) ** 2.2) : close + (1 - close) * ((0.74 - u) / 0.74) ** 2);

export const KIT = [
  { id: 'holo', name: 'Holo sight (H)', key: 'h', icon: 'holo', rail: true, spot: [1.08, 1.96, 0.44], tip: [1.08, 1.92, 0],
    at: (u) => { const g = gap(u, 0.09); return { p: [-0.16 * g, 2.6 * g, 0], z: 0.18 * g * g }; } },
  { id: 'prism', name: 'Prism scope (P)', key: 'p', icon: 'target', rail: true, slow: 1.05, spot: [1.08, 1.96, 0.44], tip: [1.08, 1.92, 0],
    at: (u) => { const g = gap(u, 0.1); return { p: [0.1 * g, 3.3 * g, 0], z: -0.14 * g * g }; } },
  { id: 'laser', name: 'Laser (L)', key: 'l', icon: 'laser', spot: [5.55, 2.1, 0.52], tip: [5.55, 1.92, 0],
    at: (u) => { const g = gap(u, 0.09); return { p: [0.3 * g, 1.5 * g, 0], z: 0.14 * g * g }; } },
  { id: 'light', name: 'Weapon light (F)', key: 'f', icon: 'lamp', spot: [6.1, 0.65, 0.48], tip: [6.05, 0.72, 0],
    at: (u) => { const g = gap(u, 0.09); return { p: [0.25 * g, -1.25 * g, 0], z: -0.12 * g * g }; } },
  { id: 'can', name: 'Suppressor (S)', key: 's', icon: 'can', slow: 1.4, spot: [9.5, BORE, 0.52], tip: [MUZZLE, BORE, 0],
    at: (u) => ({ p: [2.8 * gap(u, 0.12), 0, 0], x: -7 * (1 - smooth(0.45, 1, u)) }) },
  { id: 'mag', name: 'Drum magazine (M)', key: 'm', icon: 'mag' },
], COMES = 0.4, GOES = 0.27;
