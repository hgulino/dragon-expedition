// The six locations, one landmark each, taken from the set box art.
import { THREE, Kit, C, plastic } from './models.js';
import { skullParts, flameParts, scimitarParts, balloonKit, runner } from './cast.js';
import { biplane } from './biplane.js';
import { elephant } from './elephant.js';
import { buildFlight } from './flight.js';
import { buildNature } from './nature.js';
import { buildHighland } from './highland.js';
import { rng, canvas } from './util.js';
const NAVY = 0x1c2f78,
  TERRA = 0xb4501e,
  ICE = 0x9fe4f4,
  ROCK = 0x5a6068;
const arch = (k, w, h, d, col, o = {}) => {
  const r = w / 2 - (o.leg || 0.6),
    s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(-w / 2, h);
  s.lineTo(w / 2, h);
  s.lineTo(w / 2, 0);
  s.lineTo(r, 0);
  s.absarc(0, 0, r, 0, Math.PI, false);
  s.lineTo(-w / 2, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 12 });
  g.translate(0, 0, -d / 2);
  return k.add(g, col, o);
};
const pagoda = (k, x, y, z, w, d, col, trim) => {
  for (let i = 0; i < 4; i++) k.box(w - i * w * 0.2, 0.3, d - i * d * 0.2, i % 2 ? 0x2c2f36 : col, { x, y: y + 0.15 + i * 0.3, z });
  for (const s of [-1, 1])
    k.slab(
      [
        [0, 0],
        [0.7, 0.1],
        [1.0, 0.7],
        [0.5, 0.4],
        [0, 0.32],
      ],
      0.3,
      trim,
      { x: x + s * (w / 2 - 0.1), y, z: z + d / 2 - 0.2, ry: s < 0 ? Math.PI : 0 },
    );
  return k;
};
const palm = (k, x, y, z, s = 1, col = 0x1f8f34) => {
  for (let i = 0; i < 7; i++)
    k.slab(
      [
        [0, -0.1],
        [0.8, 0.12],
        [1.9, -0.1],
        [2.5, -0.7],
        [1.7, -0.35],
        [0.8, -0.18],
      ],
      0.12,
      i % 2 ? col : 0x2fae48,
      { x, y, z, ry: i * 0.898, s, rz: 0.35 },
    );
  return k;
};
const emblem = (k, x, y, z, r, bg = 0xd9bd84) => {
  k.cyl(r, r, 0.12, bg, { x, y, z, rx: 1.571, seg: 24 });
  k.add(new THREE.TorusGeometry(r * 0.8, r * 0.07, 6, 28), C.black, { x, y, z: z + 0.08 });
  for (let i = 0; i < 6; i++)
    k.slab(
      [
        [0, 0],
        [0.2 * r, 0.3 * r],
        [0.12 * r, 0.62 * r],
        [-0.05 * r, 0.68 * r],
        [0.03 * r, 0.35 * r],
      ],
      0.08,
      C.black,
      { x, y, z: z + 0.08, rz: i * 1.047 },
    );
  return k;
};
const lamp = (k, x, y, z) =>
  k
    .box(0.62, 0.7, 0.62, 0xffc02a, { x, y, z })
    .box(0.78, 0.14, 0.78, C.black, { x, y: y + 0.42, z })
    .box(0.78, 0.14, 0.78, C.orange, { x, y: y - 0.42, z });

export const LANDMARK = {
  jungle(k) {
    k.brick(12, 3, 0xf0eee6, { h: 1.2, studs: false }).box(12.1, 0.3, 3.1, NAVY, { y: 1.3 });
    for (const s of [-1, 1]) {
      for (const z of [-0.5, 0.5]) k.cyl(0.4, 0.4, 5, TERRA, { x: s * 3.4, y: 3.9, z });
      k.brick(3, 2, 0xf0eee6, { x: s * 3.6, y: 6.4, h: 0.9 }).slab(
        [
          [0, 0],
          [1.4, 0],
          [1.4, 0.5],
          [0.4, 0.9],
          [0, 0.9],
        ],
        1.9,
        0xf0eee6,
        { x: s * 5.0, y: 6.4, ry: s < 0 ? Math.PI : 0 },
      );
      scimitarParts(k, { x: s * 3.5, y: 6.4, z: 1.4, s: 0.95, ry: s < 0 ? 0 : Math.PI });
      palm(k, s * 5.6, 2.4, 1.2, 1.2);
    }
    arch(k, 7, 3.2, 1.6, 0xf0eee6, { y: 5.6, leg: 0.9 });
    k.box(4, 0.9, 1.7, 0xf0eee6, { y: 9.2 }).box(3, 1.2, 1.5, 0xf0eee6, { y: 10.2 }).box(2.6, 0.25, 1.6, C.gold, { y: 10.5, gold: true });
    for (let i = -1; i <= 1; i++)
      k.slab(
        [
          [-0.3, 0],
          [0.3, 0],
          [0.3, 0.5],
          [0, 0.8],
          [-0.3, 0.5],
        ],
        0.1,
        0x1f8fc0,
        { x: i * 0.8, y: 9.55, z: 0.85 },
      );
    return skullParts(k, 0, 10.8, 0, 1.6);
  },
  // set 7418, measured in studs from its building steps, then shrunk to the stage
  palace(k) {
    const t = new Kit(),
      W = 0xf4f2ec,
      T = 0x9c3f1c,
      DK = 0x4a5056,
      N = 0x20307c,
      GR = 0x2f9a41,
      LD = 0.05;
    const put = (n, col, x, y, z, ry = 0, s = 1, o, rx = 0) =>
      t.ld(
        n,
        col,
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, y, z),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')),
          new THREE.Vector3(LD * s, LD * s, LD * s),
        ),
        o,
      );
    const post = (x, z, y, h, col, r = 0.62) =>
      t
        .cyl(r, r, h, col, { x, y: y + h / 2, z })
        .cyl(r + 0.16, r + 0.16, 0.4, col, { x, y: y + 0.2, z })
        .cyl(r + 0.16, r + 0.16, 0.4, col, { x, y: y + h - 0.2, z });
    t.box(32, 0.4, 14, GR, { y: 0.2, z: 1 });
    // the great gate: two round columns, the raised arch, and the ball launcher waiting inside
    for (const s of [-1, 1]) {
      post(s * 5, 5, 0.4, 10.6, W, 1);
      t.box(2.2, 1.6, 2.2, W, { x: s * 5, y: 11.8, z: 5 }).ball(0.95, W, { x: s * 5, y: 12.6, z: 5.2 });
      put('2417', 0x1f8f3c, s * 6.7, 9.9, 5.4, s * 1.2, 0.7);
      t.cyl(1.25, 1.25, 0.35, 0xf2b80c, { x: s * 4.6, y: 8.6, z: 2.4, rx: 1.571 });
    }
    arch(t, 12.2, 10.6, 1.2, W, { y: 0, leg: 1.1, z: 5.4, s: 0 });
    t.p.pop();
    {
      const q = new THREE.Shape();
      q.moveTo(-6, 0);
      q.lineTo(-6, 2.8);
      q.lineTo(6, 2.8);
      q.lineTo(6, 0);
      q.lineTo(4.4, 0);
      q.quadraticCurveTo(3.4, 1.9, 0, 1.95);
      q.quadraticCurveTo(-3.4, 1.9, -4.4, 0);
      q.closePath();
      t.add(new THREE.ExtrudeGeometry(q, { depth: 1.1, bevelEnabled: false, curveSegments: 14 }), W, { y: 9.8, z: 4.6 });
    }
    t.box(3.6, 1.6, 4, C.black, { y: 1.3, z: 2 })
      .box(1.1, 7, 0.8, C.black, { y: 5, z: 0.2, rx: -0.12 })
      .box(4, 0.5, 0.8, C.black, { y: 6.6, z: 0 });
    for (const s of [-1, 1])
      t.cyl(0.14, 0.14, 7.4, C.black, { x: s * 1.8, y: 5.6, z: 0.4, rz: s * -0.05 }).cyl(1.0, 1.0, 0.8, C.black, {
        x: s * 2.2,
        y: 1.4,
        z: 4.2,
        rz: 1.571,
      });
    for (let i = 0; i < 4; i++) t.box(2, 0.4, 1.3, 0xdcc48c, { x: i % 2 ? 0.5 : -0.4, y: 0.6, z: 4.6 + i * 1.1 });
    // deck, round balustrade and the real onion dome
    t.box(14, 0.8, 9, DK, { y: 13, z: 1.6 });
    for (let i = 0; i < 14; i++) t.stud(i - 6.5, 13.4, 5.6, DK);
    for (let i = 0; i < 4; i++) put('30056', T, 0, 15.8, 1.4, i * 1.571);
    for (const s of [-1, 1]) {
      put('30055', T, s * 5.8, 15.8, 5.4);
      t.cyl(0.2, 0.2, 0.3, C.black, { x: s * 6.6, y: 13.5, z: 5.4 });
      put('43887', 0xf2b80c, s * 6.6, 15.4, 5.4, s < 0 ? 1.571 : -1.571, 1.25, { gold: true });
    }
    t.cyl(3.4, 3.4, 2.4, W, { y: 14.6, z: 1.4 });
    put('44511', W, 0, 27.7, 1.4, 0, 1);
    put('44511', W, 0, 27.7, 1.4, Math.PI, 1);
    t.cone(0.95, 3, N, { y: 28.9, z: 1.4 }).cone(0.45, 1.8, C.yellow, { y: 30.6, z: 1.4 });
    // side towers
    for (const s of [-1, 1]) {
      const X = s * 11.2;
      t.box(7.6, 6, 0.6, W, { x: X, y: 3.4, z: -1.2 });
      arch(t, 8, 3.2, 1.2, W, { x: X, y: 4, leg: 1.3, z: 2.4 });
      t.box(1.2, 3.8, 1.2, W, { x: X - 3.4, y: 2.2, z: 2.4 }).box(1.2, 3.8, 1.2, W, { x: X + 3.4, y: 2.2, z: 2.4 });
      for (const e of [-1, 1]) {
        post(X + e * 3.6, 3.6, 0.4, 6.4, T, 0.5);
        for (const z of [-1.6, 3.2]) post(X + e * 2.7, z, 8.2, 6, T, 0.5);
      }
      if (s < 0) {
        t.box(4.6, 3.8, 0.4, 0x5a2c16, { x: X, y: 2.2, z: 2.2 }).cyl(2.3, 2.3, 0.4, 0x5a2c16, { x: X, y: 4.1, z: 2.2, rx: 1.571 });
        for (const e of [-1, 1])
          for (let i = 0; i < 3; i++) t.box(0.12, 5, 0.1, 0x36180a, { x: X + e * (0.1 + i * 0.75), y: 3.0, z: 2.46 });
        for (const e of [-1, 1]) t.ball(0.2, C.black, { x: X + e * 0.35, y: 3, z: 2.55 });
      } else {
        t.box(4.2, 5.6, 0.3, 0x2a1230, { x: X, y: 3.2, z: 2.0 });
        t.cyl(1.25, 1.25, 0.2, 0xf2b80c, { x: X, y: 3.8, z: 2.2, rx: 1.571 }).cyl(0.7, 0.7, 0.24, 0x3a7a3a, {
          x: X,
          y: 3.8,
          z: 2.26,
          rx: 1.571,
        });
        for (const [x, y] of [
          [-1.3, 5],
          [1.3, 5],
          [-1.3, 2.4],
          [1.3, 2.4],
        ])
          t.cyl(0.42, 0.42, 0.2, x * y < 0 ? 0xb8231a : 0x2458b8, { x: X + x, y, z: 2.2, rx: 1.571 });
      }
      t.box(8.6, 0.5, 6.6, W, { x: X, y: 7.4, z: 1 }).box(8.8, 0.35, 6.8, N, { x: X, y: 7.85, z: 1 });
      for (const e of [-1, 1]) put('30055', W, X + e * 2, 10.4, 4.0);
      arch(t, 7, 1.5, 1, W, { x: X, y: 14, leg: 0.75, z: 3.2 });
      t.p.pop();
      {
        const q = new THREE.Shape();
        q.moveTo(-3.6, 0);
        q.lineTo(-3.6, 2.6);
        q.lineTo(3.6, 2.6);
        q.lineTo(3.6, 0);
        q.lineTo(2.6, 0);
        q.quadraticCurveTo(1.6, 1.7, 0, 2.0);
        q.quadraticCurveTo(-1.6, 1.7, -2.6, 0);
        q.closePath();
        t.add(new THREE.ExtrudeGeometry(q, { depth: 1, bevelEnabled: false, curveSegments: 12 }), W, { x: X, y: 13.4, z: 2.7 });
      }
      t.box(7.2, 0.3, 0.08, 0xb8431a, { x: X, y: 15.75, z: 3.74 });
      for (let i = 0; i < 13; i++) t.box(0.34, 0.34, 0.08, N, { x: X - 3.3 + i * 0.55, y: 15.35, z: 3.74, rz: 0.785 });
      for (const e of [-1, 1])
        t.box(0.8, 0.8, 0.08, 0x2458b8, { x: X + e * 3.0, y: 14.6, z: 3.74, rz: 0.785 }).box(0.36, 0.36, 0.1, 0xb8231a, {
          x: X + e * 3.0,
          y: 14.6,
          z: 3.75,
          rz: 0.785,
        });
      t.box(7.6, 0.4, 6.4, N, { x: X, y: 16.2, z: 0.8 }).add(new THREE.SphereGeometry(3.05, 28, 14, 0, 6.3, 0, 1.6), W, {
        x: X,
        y: 16.4,
        z: 0.8,
      });
      t.ball(1.0, W, { x: s * 7.2, y: 1.0, z: 7.2 });
      put('30115', C.black, s * 7.2, 4.0, 7.2, s * 0.5, 1.1, {}, -1.15);
      t.cyl(0.2, 0.2, 1.6, C.black, { x: s * 15.6, y: 9.2, z: 3.8 }).cyl(0.4, 0.3, 1, 0xf2c81e, { x: s * 15.6, y: 10.3, z: 3.8 });
    }
    const m = new THREE.Matrix4().makeScale(0.56, 0.56, 0.56);
    for (const [from, to] of [
      [t.p, k.p],
      [t.g, k.g],
    ])
      for (const g of from) {
        g.applyMatrix4(m);
        to.push(g);
      }
    return k;
  },
  yeti(k) {
    const W = 0xf2f6fa,
      r = rng(31);
    for (let y = 0; y < 8; y++)
      for (const s of [-1, 1]) {
        const w = 3.6 - y * 0.24 + r() * 0.8;
        k.box(w, 1.18, 2.6 - y * 0.1, r() < 0.16 ? ROCK : r() < 0.3 ? 0xd4e2ee : W, {
          x: s * (3.6 + r() * 0.5 - y * 0.16),
          y: 0.6 + y * 1.0,
          z: r() * 0.4,
        });
      }
    arch(k, 7.4, 3.6, 2.4, W, { y: 5, leg: 1.4 });
    k.box(5.2, 1, 2, ROCK, { y: 9.0 }).box(3.4, 1.2, 1.8, W, { y: 9.8 }).box(5.4, 7, 0.3, 0x173a58, { y: 3.6, z: -1.2 });
    for (let i = 0; i < 9; i++)
      k.cone(0.24 + 0.1 * (i % 2), 1.4 + 1.5 * r(), ICE, {
        x: -2.3 + i * 0.58,
        y: 6.0 + 0.9 * Math.cos((i - 4) * 0.4),
        z: 1.0,
        rx: Math.PI,
        seg: 6,
      });
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) k.cone(0.4, 1.7 + i * 0.5, ICE, { x: s * (4.5 + i * 0.7), y: 0.9 + i * 0.1, z: 1.7 - i * 0.2, seg: 6 });
    k.cyl(0.08, 0.08, 3.6, C.black, { x: -5.2, y: 9.4 }).slab(
      [
        [0, 0],
        [2.2, 0.1],
        [1.6, 0.4],
        [2.2, 0.75],
        [0, 0.85],
      ],
      0.1,
      C.yellow,
      { x: -5.1, y: 10.2 },
    );
    k.box(2.8, 2, 2.4, 0x6b3a20, { x: 6.6, y: 1.2, z: 1.2 });
    for (const s of [-1, 1]) k.cyl(0.2, 0.2, 2.2, TERRA, { x: 6.6 + s * 1.2, y: 3.2, z: 2.0 });
    k.ball(0.6, C.gold, { x: 6.6, y: 2.8, z: 1.7, gold: true }).ball(0.42, C.gold, { x: 6.6, y: 3.6, z: 1.7, gold: true });
    return pagoda(k, 6.6, 4.3, 1.2, 4, 3.4, C.black, C.black).box(2, 0.25, 1.8, W, { x: 6.6, y: 5.55, z: 1.2 });
  },
  everest(k) {
    const W = 0xf2f6fa,
      r = rng(12);
    for (let y = 0; y < 3; y++)
      for (let i = 0; i < 5; i++)
        k.box(2.4 + r(), 1.18, 3 + r(), r() < 0.25 ? ROCK : W, { x: -4.6 + i * 2.3, y: 0.6 + y * 1.1, z: r() * 0.5 });
    k.box(9.4, 0.35, 4, 0x5f3420, { y: 3.6 });
    for (const x of [-3.8, -1.7, 1.7, 3.8]) k.box(0.62, 3.4, 0.62, x * x > 9 ? 0x8d9296 : 0x6b2a14, { x, y: 5.4, z: 1.2 });
    k.box(7.6, 3.2, 0.4, 0x4a2414, { y: 5.4, z: -0.6 });
    arch(k, 3, 1.6, 0.5, 0x6b2a14, { y: 5.4, z: 1.2, leg: 0.3 });
    k.box(8.4, 0.5, 2.9, C.orange, { y: 7.2, z: 0.3 });
    pagoda(k, 0, 7.4, 0.3, 11, 4.4, 0x24262c, C.gold);
    for (const x of [-1.8, 1.8]) k.box(0.6, 1.3, 0.6, C.orange, { x, y: 9.1, z: 0.9 });
    k.box(4.4, 1.1, 1.6, 0x6b2a14, { y: 9.0, z: 0.2 });
    pagoda(k, 0, 9.6, 0.3, 6.6, 3.4, 0x24262c, C.gold)
      .box(6.4, 0.16, 2.6, W, { y: 7.78, z: 1.35 })
      .box(3.6, 0.18, 1.8, W, { y: 10.6, z: 0.4 });
    for (let i = 0; i < 4; i++) k.cyl(0.42 - i * 0.09, 0.46 - i * 0.09, 0.34, C.gold, { y: 11.0 + i * 0.36, z: 0.3, gold: true });
    k.cone(0.16, 0.7, C.gold, { y: 12.6, z: 0.3, gold: true });
    k.ball(0.62, C.gold, { y: 4.4, z: 1, gold: true }).ball(0.42, C.gold, { y: 5.3, z: 1, gold: true });
    for (const s of [-1, 1]) {
      k.cyl(0.12, 0.12, 1.6, C.orange, { x: s * 4.8, y: 4.7, z: 2, rz: s * -0.5 });
      skullParts(k, s * 5.2, 5.4, 2, 0.8);
      flameParts(k, s * 5.2, 6.35, 2, 0.62);
    }
    for (let i = 0; i < 9; i++) k.box(0.62, 0.14, 1.6, 0x5f3420, { x: -5.6 - i * 0.7, y: 3.4 - 0.9 * Math.sin((i / 8) * 3.14), z: 1 });
    k.box(1.8, 4.2, 2.2, W, { x: -12.4, y: 2, z: 1 });
    return k;
  },
  junchi(k) {
    const R = 0xc4161c;
    k.brick(12, 3, R, { h: 0.6, studs: false }).box(8, 6.6, 0.3, 0x2a3a24, { y: 3.8, z: -1.2 });
    arch(k, 9.4, 4.6, 1.7, R, { y: 4.4, leg: 0.8 });
    for (const s of [-1, 1]) {
      k.box(1.9, 5, 1.8, 0xd9bd84, { x: s * 5.1, y: 3.1 })
        .box(0.5, 5.4, 2.0, R, { x: s * 6.1, y: 3.2 })
        .box(0.5, 5.4, 2.0, R, { x: s * 4.2, y: 3.2 })
        .box(1.5, 0.7, 1.9, 0x4a7a5a, { x: s * 5.1, y: 5.0 })
        .box(1.7, 1.9, 0.3, R, { x: s * 5.1, y: 2.4, z: 1.05 });
      emblem(k, s * 5.1, 2.4, 1.22, 0.62);
      lamp(k, s * 5.4, 6.6, 1.5);
      for (let i = 0; i < 5; i++)
        k.box(3.4 - i * 0.3, 0.55, 2.2 - i * 0.1, i % 2 ? 0x2c2f36 : C.black, { x: s * (6.0 - i * 0.95), y: 7.1 + i * 0.52, z: 0 });
    }
    k.box(4.6, 0.5, 2, C.black, { y: 9.6 }).box(3.4, 0.9, 0.5, R, { y: 10.3 });
    for (let i = 0; i < 4; i++)
      k.box(0.12, 1.0, 0.56, 0xf4e8d0, { x: -1.2 + i * 0.8, y: 10.3, rz: 0.75 }).box(0.12, 1.0, 0.56, 0xf4e8d0, {
        x: -1.2 + i * 0.8,
        y: 10.3,
        rz: -0.75,
      });
    return k;
  },
  fortress(k) {
    const R = 0xc4161c,
      T = 0xe0c890;
    for (const s of [-1, 1])
      for (let y = 0; y < 4; y++)
        for (let i = 0; i < 4; i++)
          k.box(1.5, 0.76, 1, (i + y) % 3 ? 0x8d9296 : 0xb8ae88, {
            x: s * (3.6 + i * 1.5 - y * 0.12),
            y: 0.4 + y * 0.78,
            z: 1.6 - y * 0.3,
          });
    for (let i = 0; i < 7; i++) k.box(4.4, 0.5, 0.8, 0xe0b040, { y: 0.25 + i * 0.44, z: 3.4 - i * 0.36 });
    for (const s of [-1, 1])
      k.slab(
        [
          [0, 0],
          [3.4, 0],
          [0, 3.6],
        ],
        0.5,
        R,
        { x: s * 2.45, y: 0, z: 0.6, ry: -1.571 },
      );
    const floor = (y, w, h) => {
      k.box(w, h, 2.4, T, { y: y + h / 2, z: -0.4 });
      for (let i = 0; i < 5; i++) k.cyl(0.26, 0.26, h, R, { x: (i - 2) * (w / 4 - 0.1), y: y + h / 2, z: 0.95 });
      k.box(1.9, h * 0.8, 0.3, 0x3a1810, { y: y + h * 0.4, z: 0.9 });
    };
    floor(3.2, 9.6, 2.8);
    k.box(10.4, 0.3, 3.4, 0x3f8f6a, { y: 6.1, z: 0 }).box(10.8, 0.3, 3.8, R, { y: 6.4, z: 0 });
    pagoda(k, 0, 6.5, 0, 11.4, 4, C.black, R);
    floor(7.5, 6.4, 2.0);
    k.box(7.2, 0.3, 3.0, R, { y: 9.6, z: 0 });
    pagoda(k, 0, 9.8, 0, 8.2, 3.4, C.black, R);
    k.box(4.4, 0.5, 1, C.black, { y: 11.2 });
    emblem(k, 0, 8.5, 1.15, 0.7);
    for (const s of [-1, 1]) {
      k.slab(
        [
          [0, 0],
          [0.8, -0.1],
          [1.5, 0.5],
          [1.9, 0.4],
          [1.7, 1.0],
          [1.0, 1.2],
          [0.6, 0.8],
          [0, 0.6],
        ],
        0.4,
        R,
        { x: s * 2.1, y: 11.2, ry: s < 0 ? Math.PI : 0 },
      );
      k.cyl(0.07, 0.07, 5, C.gold, { x: s * 4.3, y: 9.2, z: 1.9, rz: s * -0.16, gold: true }).slab(
        [
          [-0.5, 0],
          [0.5, 0],
          [0.5, 3.4],
          [0, 3.1],
          [-0.5, 3.4],
        ],
        0.08,
        R,
        { x: s * 4.35, y: 7.8, z: 2.0, rz: s * -0.16 },
      );
      emblem(k, s * 4.4, 9.4, 2.1, 0.42);
      lamp(k, s * 5.4, 5.6, 1.7);
    }
    return k;
  },
};
// The temple gate that the treasure wheel hangs in. The middle of the wheel is at the origin; its radius is 10 studs.
export function wheelGate() {
  const k = new Kit(),
    R = 0xc4161c,
    G = 0x2f8f6a;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 25; i++)
      k.cyl(i % 6 === 5 ? 1.12 : 1, i % 6 === 5 ? 1.12 : 0.98, 1.17, i % 6 === 5 ? C.gold : R, {
        x: s * 9.6,
        y: -18 + i * 1.2,
        z: -1,
        seg: 28,
        gold: i % 6 === 5,
      }); // round bricks, with a gold one here and there
    k.box(3.2, 1.2, 3, C.black, { x: s * 9.6, y: -18.8, z: -1 }).box(2.6, 0.8, 2.6, C.black, { x: s * 9.6, y: 12.0, z: -1 });
    k.slab(
      [
        [0, 0],
        [2.6, 0],
        [2.6, 0.5],
        [0.9, 1.5],
        [0, 2.6],
      ],
      0.8,
      G,
      { x: s * 8.5, y: 9.4, z: -1, rz: 0, ry: s > 0 ? Math.PI : 0 },
    ); // brackets under the beam
    k.cyl(0.05, 0.05, 1.1, C.black, { x: s * 6.6, y: 10.9, z: 0.2 })
      .ball(0.95, 0xff4a22, { x: s * 6.6, y: 9.6, z: 0.2, sy: 0.85 })
      .cyl(0.5, 0.5, 0.22, C.gold, { x: s * 6.6, y: 10.42, z: 0.2, gold: true })
      .cyl(0.5, 0.5, 0.22, C.gold, { x: s * 6.6, y: 8.78, z: 0.2, gold: true })
      .cone(0.2, 0.9, C.gold, { x: s * 6.6, y: 8.25, z: 0.2, rx: Math.PI, gold: true });
    k.slab(
      [
        [0, 0],
        [1.6, 0.15],
        [2.6, 1.3],
        [1.5, 1.0],
        [0, 0.9],
      ],
      1.2,
      C.gold,
      { x: s * 11.2, y: 13.1, z: -1, ry: s < 0 ? Math.PI : 0, gold: true },
    ); // the turned-up corners
  }
  k.box(23, 1.1, 2.4, R, { y: 11.9, z: -1 }).box(23.4, 0.3, 2.6, G, { y: 12.6, z: -1 });
  for (let i = -4; i <= 4; i++) if (i) emblem(k, i * 2.1, 11.9, 0.3, 0.44);
  for (let r = 0; r < 4; r++) {
    k.box(24.4 - r * 2.6, 0.55, 3 - r * 0.4, r % 2 ? 0x2c2f36 : C.black, { y: 13.1 + r * 0.56, z: -1 });
    for (let i = 0; i < 24 - r * 2.6; i++)
      k.cyl(0.3, 0.3, 0.2, r % 2 ? 0x2c2f36 : C.black, {
        x: i + 0.5 - (24 - Math.round(r * 2.6)) / 2,
        y: 13.46 + r * 0.56,
        z: 0.2 - r * 0.2,
        seg: 12,
      });
  }
  return k.build();
}
// Outside the LEGO baseplate everything is painted: [ground colour, darker patches, small bright specks]
const GROUND = {
  jungle: ['#3f5a24', '#1f3312', '#7d9440'],
  palace: ['#5c5a2c', '#2c3f16', '#8fa04a'],
  yeti: ['#dde8f2', '#a9bfd4', '#ffffff'],
  everest: ['#b9c8e6', '#7f94c0', '#eef4ff'],
  fortress: ['#4a2c22', '#231009', '#8a4a2c'],
};
function groundMap([base, dark, light], seed) {
  const n = 512,
    c = canvas(n),
    g = c.getContext('2d'),
    r = rng(seed);
  g.fillStyle = base;
  g.fillRect(0, 0, n, n);
  const spot = (x, y, R, col, a) => {
    for (const [dx, dy] of [
      [0, 0],
      [n, 0],
      [-n, 0],
      [0, n],
      [0, -n],
    ]) {
      const G = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, R);
      G.addColorStop(0, col);
      G.addColorStop(1, col + '00');
      g.globalAlpha = a;
      g.fillStyle = G;
      g.fillRect(x + dx - R, y + dy - R, R * 2, R * 2);
    }
  };
  for (let i = 0; i < 90; i++) spot(r() * n, r() * n, 20 + r() * 70, r() < 0.6 ? dark : light, 0.12 + r() * 0.2);
  for (let i = 0; i < 5000; i++) {
    g.globalAlpha = 0.15 + r() * 0.35;
    g.fillStyle = r() < 0.55 ? dark : light;
    const x = r() * n,
      y = r() * n,
      s = 1 + r() * 2.4;
    g.fillRect(x, y, s, s * (1 + r()));
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(14, 6);
  t.anisotropy = 8;
  return t;
}
// hide: what to leave out, see HIDE in regions.js
export function buildScene(R, hide = []) {
  if (R.flight) return buildFlight(R);
  const g = new THREE.Group(),
    id = R.id,
    r = rng(97 + id.length * 31),
    all = new Kit(),
    to = (what) => (hide.includes(what) ? new Kit() : all), // a kit of its own is never shown
    k = to('props'),
    out = { group: g, lanterns: [], movers: [], hide };
  let avoid = () => {};
  // models have been put here, or moved. bare: there is no baseplate
  out.settle = (models, bare) => {
    out.nature?.settle(models, bare);
    avoid(models);
  };
  const lm = new Kit();
  if (!hide.includes('landmark')) LANDMARK[id](lm);
  const L = lm.build();
  L.position.set(0, 0, -8.6);
  L.scale.setScalar(id === 'fortress' ? 0.95 : 0.9);
  g.add(L);
  // props down each side; the middle is left clear for the characters
  const side = (f) => {
    for (const s of [-1, 1]) f(s);
  };
  if (id === 'jungle') {
    side((s) => {
      for (let i = 0; i < 4; i++) {
        const x = s * (7.6 + i * 1.7),
          z = -5 + (i % 2) * 3 + r() * 2,
          h = 5 + r() * 3;
        k.cyl(0.26, 0.36, h, 0x5f3a20, { x, y: h / 2, z });
        palm(k, x, h, z, 1.3);
      }
      palm(k, s * 6, 0.4, 1, 0.8);
      palm(k, s * 8.4, 0.3, 2.6, 0.9);
    });
  }
  if (id === 'palace') {
    const e = elephant();
    e.position.set(11, 0, -6);
    e.rotation.y = -0.45;
    e.scale.setScalar(0.62);
    e.traverse((m) => {
      m.castShadow = false;
    });
    g.add(e);
    out.movers.push({ o: e, f: (o, t) => o.userData.move(t) });
    for (const [x, z, h] of [
      [-10.4, -5.6, 6.4],
      [-13, -3, 5.2],
      [-15, -7, 7],
      [16.4, -7, 7.4],
    ]) {
      k.cyl(0.24, 0.36, h, 0x5f3a20, { x, y: h / 2, z });
      palm(k, x, h, z, 1.3);
    }
    for (const [x, z] of [
      [8.2, 0.6],
      [9.8, 2.2],
      [-6.4, 1.2],
      [-11.6, 1.6],
      [7, -4.6],
    ]) {
      for (let i = 0; i < 26; i++)
        k.cone(0.09, 1.7 + r() * 0.7, i % 2 ? 0x1f8f34 : 0x2fae48, {
          x: x + (r() - 0.5) * 0.7,
          y: 0.75,
          z: z + (r() - 0.5) * 0.7,
          rx: (r() - 0.5) * 1.1,
          rz: (r() - 0.5) * 1.1,
          seg: 6,
        });
    }
  }
  if (R.ice) {
    side((s) => {
      for (let i = 0; i < 5; i++) {
        const x = s * (6.4 + i * 1.6 + r()),
          z = -4 + r() * 5,
          h = 0.8 + r() * 1.6;
        k.box(1.8 + r(), h, 1.8, i % 3 ? 0xf2f6fa : ROCK, { x, y: h / 2, z }).ball(0.9, C.white, { x, y: h, z, sy: 0.35 });
      }
      for (let i = 0; i < 4; i++) k.cone(0.4, 1.4 + r() * 1.5, ICE, { x: s * (6 + i * 1.5), y: 0.8, z: 1.4 + r(), seg: 6 });
      for (let i = 0; i < 3; i++) {
        const x = s * (9 + i * 1.8),
          z = -6 + i;
        for (let j = 0; j < 4; j++)
          k.cone(1.25 - j * 0.25, 1.5, 0x2a5a48, { x, y: 1.6 + j * 0.95, z, seg: 9 }).cone(1.0 - j * 0.22, 0.6, C.white, {
            x,
            y: 2.1 + j * 0.95,
            z,
            seg: 9,
          });
      }
    });
  }
  if (id === 'yeti') {
    const b = balloonKit(new Kit()).build();
    b.scale.setScalar(0.62);
    g.add(b);
    out.movers.push({
      o: b,
      f: (o, t) => {
        o.position.set(-7.4 + 0.9 * Math.sin(t * 0.3), 7.6 + 0.5 * Math.sin(t * 0.7), -5);
        o.rotation.z = 0.12 * Math.sin(t * 0.9);
      },
    });
  }
  if (id === 'everest') {
    const p = biplane(runner('pilot')),
      eye = new THREE.Vector3(0, 5.2, 17.6), // the camera's place
      box = new THREE.Box3();
    let far = 1;
    p.traverse((m) => {
      m.castShadow = false;
      if (m.material && !m.material.transparent) m.renderOrder = 1; // after the sky: that hangs nearer than the plane may fly
    });
    g.add(p);
    out.movers.push({
      o: p,
      f: (o, t) => {
        const a = t * 0.33;
        o.position.set(11 * Math.cos(a), 9.4 + 0.6 * Math.sin(a * 2.3), -9 + 6.5 * Math.sin(a)); // clear of the roof of our own temple
        o.position.sub(eye).multiplyScalar(far).add(eye);
        o.scale.setScalar(0.15 * far);
        o.rotation.set(0.05 * Math.sin(t), -a, -0.35, 'YXZ');
        p.whirl(t * 22, 1);
      },
    });
    // It does not fly through a model that stands in its way, but behind it: farther off and as much bigger, so that it looks the same
    avoid = (models) => {
      far = 1;
      for (const m of models) {
        box.makeEmpty();
        for (const q of m.children) if (!q.userData.shade) box.expandByObject(q);
        if (box.max.y > 7 && box.min.x < 13 && box.max.x > -13 && box.max.z > -18 && box.min.z < 0)
          far = Math.max(far, (eye.z + 5 - box.min.z) / (eye.z + 2.5));
      }
    };
  }
  if (id === 'junchi') {
    lanterns(g, out, [
      [-4.2, 7.4, -4.4],
      [4.2, 7.4, -4.4],
      [-6.6, 6.6, -1],
      [6.8, 6.8, -1],
    ]);
  }
  if (id === 'fortress') {
    side((s) => {
      for (const z of [-3, 0.4])
        k.cyl(0.3, 0.3, 4, C.red, { x: s * 7.4, y: 2, z })
          .box(1, 0.3, 1, C.gold, { x: s * 7.4, y: 4.1, z, gold: true })
          .cone(0.9, 0.7, C.black, { x: s * 7.4, y: 4.6, z, seg: 4, ry: 0.785 });
    });
    lanterns(g, out, [
      [-6, 7.4, -2],
      [6.2, 7.6, -2.4],
      [-8, 6.2, 1],
      [8.2, 6.3, 0.6],
    ]);
  }
  // the guardian's pedestal
  const top = R.ice ? 0xdff0fa : C.gold,
    mid = { jungle: 0xf0eee6, palace: NAVY, yeti: 0x9fc4dc, everest: 0x5a6ab0, junchi: C.red, fortress: C.darkred }[id];
  to('pedestal')
    .brick(6, 4, 0x4d5257, { z: -0.6, h: 0.4, studs: false })
    .brick(5, 3, mid, { y: 0.4, z: -0.7, h: 0.4, studs: false })
    .box(4.2, 0.16, 2.6, top, { y: 0.86, z: -0.7, gold: !R.ice });
  const sceneMesh = all.build();
  sceneMesh.children.forEach((m) => {
    m.castShadow = false;
  });
  L.children.forEach((m) => {
    m.castShadow = false;
  });
  g.add(sceneMesh);
  // a LEGO baseplate standing on real-looking ground
  const land = { everest: buildHighland, junchi: buildNature }[id];
  if (land) {
    out.nature = land(hide.includes('nature'));
    g.add(out.nature.group);
    out.ground = out.nature.ground;
  } else {
    const far = (out.ground = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 60),
      new THREE.MeshStandardMaterial({ map: groundMap(GROUND[id], 7 + id.length), roughness: 1, envMapIntensity: 0.25 }),
    ));
    far.rotation.x = -Math.PI / 2;
    far.position.y = -0.34;
    far.receiveShadow = true;
    g.add(far);
  }
  for (const m of hide.includes('movers') ? out.movers.splice(0) : []) m.o.removeFromParent();
  if (hide.includes('plate')) return out;
  out.nature?.clear((x, z, room) => Math.abs(x) < 18 + room && z > -12 - room && z < 8 + room); // nothing grows through the baseplate
  const mat = new THREE.MeshStandardMaterial({ color: R.floor, roughness: 0.5, envMapIntensity: 0.5 }),
    f = new THREE.Mesh(new THREE.BoxGeometry(36, 0.32, 20), mat);
  f.position.set(0, -0.16, -2);
  f.receiveShadow = true;
  g.add(f);
  const st = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 0.3, 0.18, 9), mat, 36 * 20),
    m = new THREE.Matrix4();
  let i = 0;
  for (let x = 0; x < 36; x++)
    for (let z = 0; z < 20; z++) {
      const px = x - 17.5,
        pz = z - 11.5;
      st.setMatrixAt(i++, m.makeTranslation(px, Math.abs(px) < 5 && pz < 2 && pz > -3 ? -5 : 0.09, pz));
    }
  g.add(st);
  return out;
}
function lanterns(g, out, list) {
  if (out.hide.includes('lanterns')) return;
  for (const [x, y, z] of list) {
    const l = new Kit()
      .ball(0.62, 0xff3a1a, { sy: 0.82, y: -1.4 })
      .cyl(0.3, 0.3, 0.16, C.gold, { y: -0.86, gold: true })
      .cyl(0.3, 0.3, 0.16, C.gold, { y: -1.94, gold: true })
      .cyl(0.03, 0.03, 0.9, C.black, { y: -0.4 })
      .cone(0.14, 0.7, C.gold, { y: -2.35, rx: Math.PI, gold: true })
      .build();
    l.children[0].material = plastic.clone();
    l.children[0].material.emissive.set(0xff3a10);
    l.children[0].material.emissiveIntensity = 0.55;
    l.position.set(x, y, z);
    l.userData.p = x * 3;
    g.add(l);
    out.lanterns.push(l);
  }
}

// ---------- weather ----------
// One point cloud per region, moved entirely on the graphics chip.
const LOOK = {
  rain: [0xbfe0ea, 0.16, 0.5],
  dust: [0xf2cf90, 1.5, 0.2],
  snow: [0xffffff, 0.2, 0.95],
  leaf: [0x9fae3a, 0.3, 0.95],
  ember: [0xffa040, 0.15, 1],
};
export function buildWeather(w) {
  const N = Math.round({ rain: 1100, dust: 420, snow: 1500, leaf: 130, ember: 240 }[w.kind] * w.n),
    [col, size, op] = LOOK[w.kind],
    B = [30, 15, 16],
    r = rng(5),
    pos = new Float32Array(N * 3),
    rnd = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos.set([(r() - 0.5) * B[0], r() * B[1], r() * B[2] - 7], i * 3);
    rnd.set([r(), r(), r()], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('rnd', new THREE.BufferAttribute(rnd, 3));
  const kind = ['rain', 'dust', 'snow', 'leaf', 'ember'].indexOf(w.kind);
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: w.kind === 'ember' ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      move: { value: new THREE.Vector2() },
      t: { value: 0 },
      amt: { value: 1 },
      px: { value: 500 },
      col: { value: new THREE.Color(col) },
      slant: { value: 0 },
    },
    vertexShader: `attribute vec3 rnd; uniform vec2 move; uniform float t,px,amt; varying vec3 r; varying float a;
      void main(){ r=rnd; vec3 p=position; float s=.6+.8*rnd.x; p.x+=move.x*s; p.y+=move.y*s;
        ${kind === 2 || kind === 3 || kind === 4 ? `p.x+=${kind === 3 ? '1.4' : '.5'}*sin(t*(.7+rnd.y)+rnd.z*30.); p.z+=.5*cos(t*.8+rnd.x*30.);` : ''}
        p.x=mod(p.x+15.,30.)-15.; p.y=mod(p.y,15.); a=step(rnd.z,amt)*smoothstep(15.,13.,abs(p.x))*smoothstep(0.,1.,p.y);
        vec4 v=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=px*${size.toFixed(2)}*(.6+.8*rnd.y)/-v.z*${kind === 0 ? '4.' : '1.'}; }`,
    fragmentShader: `uniform vec3 col; uniform float t,slant; varying vec3 r; varying float a;
      void main(){ vec2 q=gl_PointCoord-.5; float o; vec3 c=col;
        ${
          kind === 0
            ? 'q.x-=q.y*slant; o=smoothstep(.035,.0,abs(q.x))*smoothstep(.5,.1,abs(q.y));'
            : kind === 1
              ? 'o=pow(max(0.,1.-length(q)*2.),2.);'
              : kind === 2
                ? 'o=smoothstep(.5,.22,length(q));'
                : kind === 3
                  ? 'float g=r.x*6.28+t*(2.+r.y*3.); q=mat2(cos(g),-sin(g),sin(g),cos(g))*q; q.y*=1.+1.5*abs(sin(t*2.+r.z*9.)); o=smoothstep(.02,.0,length(vec2(q.x*.95,q.y*2.6))-.44); c=mix(col,vec3(.72,.24,.05),step(.55,r.z)); c*=.75+.5*step(0.,q.y);'
                  : 'o=pow(max(0.,1.-length(q)*2.),1.5)*(.6+.4*sin(t*8.+r.x*40.));'
        }
        o*=a*${op.toFixed(2)}; if(o<.01) discard; gl_FragColor=vec4(c,o); 
        #include <colorspace_fragment>
      }`,
  });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  p.renderOrder = 5;
  return p;
}
