// The LEGO flame piece (LDraw part 6126a). Fire is animated like stop motion: a new pose twelve times a second, never stretched.
import * as THREE from '../vendor/three.module.js';
import { part } from './ldraw.js';
export const FRAME12 = (t) => Math.floor(t * 12);
let mat = null;
export const fireMat = () =>
  (mat ||= new THREE.MeshStandardMaterial({
    color: 0xff6a12,
    emissive: 0xff4a00,
    emissiveIntensity: 0.75,
    roughness: 0.12,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    envMapIntensity: 1.2,
  }));
const TURN = [0, 2.4, 4.4, 1.2, 5.5, 3.3, 0.7],
  TIP = [0.05, -0.13, 0.1, -0.05, 0.15, -0.1];
let geo = null;
// Stands upright on its peg. next(n, i) puts it in its pose for frame n.
export function brickFlame(i = 0) {
  geo ||= part('6126a').map((e) => {
    const g = e.g.clone().rotateX(Math.PI / 2);
    g.userData.shared = true;
    return g;
  });
  const o = new THREE.Group();
  for (const g of geo) {
    const m = new THREE.Mesh(g, fireMat());
    m.userData.keep = true;
    o.add(m);
  }
  o.scale.setScalar(i ? 0.03 : 0.042);
  o.next = (n, k) => {
    o.rotation.set(TIP[(n + k * 2) % 6], TURN[(n + k * 3) % 7], TIP[(n * 5 + k) % 6]);
  };
  o.next(0, i);
  return o;
}
