import { smooth } from '../forge.js';
import { BORE, CAN } from './model.js';

// The parts that can be put on. `rail`: two of them share it, one drives the other out. at(u): how it lies while it comes (u from 0, far away, to 1, in place). It is small at first and grows out of its `tip`,
// the end that points where it came from, so that it leaves in its own direction and never shrinks into the gun
const gap = (u, close) => (u > 0.74 ? close * (1 - ((u - 0.74) / 0.26) ** 2.2) : close + (1 - close) * ((0.74 - u) / 0.74) ** 2), rail = (u) => { const g = gap(u, 0.07); return { p: [3.1 * g, -0.5 * g * g, 0], z: -0.12 * g * g }; }; // shoots up to a hand's breadth from its place and is pushed home; the same way back, faster
export const KIT = [
  { id: 'holo', name: 'Holo sight (H)', key: 'h', icon: 'holo', spot: [-1.2, 2.0, 0.6], tip: [-1.1, 2.75, 0], at: (u) => { const g = gap(u, 0.09); return { p: [-0.3 * g, 2.6 * g, 0], z: 0.2 * g * g }; } },
  { id: 'laser', name: 'Laser (L)', key: 'l', icon: 'laser', rail: true, spot: [2.6, -0.4, 0.5], tip: [3.74, -0.6, 0], at: rail },
  { id: 'light', name: 'Flashlight (F)', key: 'f', icon: 'lamp', rail: true, spot: [2.6, -0.4, 0.5], tip: [3.82, -0.64, 0], at: rail },
  { id: 'can', name: 'Silencer (S)', key: 's', icon: 'can', spot: [4.3, 1.1, 0.5], tip: [CAN, BORE, 0], slow: 1.4, at: (u) => ({ p: [3 * gap(u, 0.12), 0, 0], x: -8 * (1 - smooth(0.5, 1, u)) }) }, // flies up to the thread and is screwed on
  { id: 'mag', name: 'Long magazine (M)', key: 'm', icon: 'mag' }, // changed against the short one, see `swap`
], COMES = 0.4, GOES = 0.27;
