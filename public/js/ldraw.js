// Real LEGO part shapes from the LDraw Parts Library (CC BY 4.0, authors in art/ldraw.json), packed by tools/ldraw-build.mjs.
// Each part is a list of pieces, one per colour. c: null means "whatever colour the part is moulded in". Units: 1 stud = 20.
import { load } from './core.js';
import * as THREE from '../vendor/three.module.js';
const P = {};
export const has = (n) => !!P[n];
export async function loadParts() {
  const [d, b] = await Promise.all([load('/art/ldraw.json').then((r) => r.json()), load('/art/ldraw.bin').then((r) => r.arrayBuffer())]);
  for (const [n, L] of Object.entries(d.parts))
    P[n] = L.map((e) => {
      const g = new THREE.BufferGeometry(),
        q = new Int16Array(b, e.po, e.n * 3),
        m = new Int8Array(b, e.no, e.n * 3);
      g.setAttribute(
        'position',
        new THREE.BufferAttribute(
          Float32Array.from(q, (v) => v / 100),
          3,
        ),
      );
      g.setAttribute(
        'normal',
        new THREE.BufferAttribute(
          Float32Array.from(m, (v) => v / 127),
          3,
        ),
      );
      g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, e.io, e.i), 1));
      return { g, c: e.c, gold: !!e.m };
    });
}
export const part = (n) => P[n] || [];
// An LDraw placement line (x y z, then the 3x3 matrix) as a game matrix: LDraw points y down and z back.
export const place = (x, y, z, a = 1, b = 0, c = 0, d = 0, e = 1, f = 0, g = 0, h = 0, i = 1) =>
  new THREE.Matrix4().set(a, -b, -c, x, -d, e, f, -y, -g, h, i, -z, 0, 0, 0, 1);
