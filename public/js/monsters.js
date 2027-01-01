// The three monsters of sets 7411, 7412 and 7413: a moulded suit over creature legs and arms, as the real figures are built.
// The suits are sculpted by tools/monster-build.mjs; their printing is drawn here and projected on from the front.
import { load } from './core.js';
import { THREE, Kit, plastic } from './models.js';
import { toCreasedNormals } from '../vendor/addons/utils/BufferGeometryUtils.js';
import { canvas } from './util.js';
const P = {},
  PX = 320,
  W = 1024,
  H = 1824,
  X = (x) => W / 2 + x * PX,
  Y = (y) => (6.45 - y) * PX;
export async function loadMonsters() {
  const [d, b] = await Promise.all([
    load('/art/monsters.json').then((r) => r.json()),
    load('/art/monsters.bin').then((r) => r.arrayBuffer()),
  ]);
  for (const [n, e] of Object.entries(d)) {
    const p = Float32Array.from(new Int16Array(b, e.po, e.n * 3), (v) => v / 4000),
      m = Float32Array.from(new Int8Array(b, e.no, e.n * 3), (v) => v / 127),
      ix = new Uint16Array(b, e.io, e.i),
      front = [],
      back = [],
      uv = new Float32Array(e.n * 2),
      tint = new Float32Array(e.n * 3).fill(1),
      inside = e.so === undefined ? null : new Uint8Array(b, e.so, e.n); // the lining of the mouth: no printing there
    if (inside)
      inside.forEach((v, i) => {
        const k = 1 - v / 255;
        tint.set([0.1 + 0.9 * k, 0.03 + 0.97 * k, 0.03 + 0.97 * k], i * 3);
      }); // the throat goes dark
    for (let i = 0; i < e.n; i++) {
      uv[i * 2] = X(p[i * 3]) / W;
      uv[i * 2 + 1] = 1 - Y(p[i * 3 + 1]) / H;
    }
    for (let i = 0; i < e.i; i += 3) {
      const [q, r, s] = ix.subarray(i, i + 3);
      const lining = inside && inside[q] && inside[r] && inside[s];
      (!lining && m[q * 3 + 2] + m[r * 3 + 2] + m[s * 3 + 2] > 0.15 && p[q * 3 + 2] > -0.05 ? front : back).push(q, r, s);
    }
    P[n] = [front, back].map((L) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(m, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setAttribute('color', new THREE.BufferAttribute(tint, 3));
      g.setIndex(L);
      return g;
    });
  }
}
const INK = '#17100c',
  path = (g, pts, close) => {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))));
    if (close) g.closePath();
  },
  both = (f) => {
    f(1);
    f(-1);
  };
const oval = (g, x, y, a, b, col, r = 0) => {
  g.fillStyle = col;
  g.beginPath();
  g.ellipse(X(x), Y(y), a * PX, b * PX, r, 0, 7);
  g.fill();
};
const brush = (g, col, w, ...pts) => {
  g.strokeStyle = col;
  g.lineWidth = w * PX;
  g.lineCap = g.lineJoin = 'round';
  const [a, b, c, d] = pts;
  g.beginPath();
  g.moveTo(X(a[0]), Y(a[1]));
  if (d) g.bezierCurveTo(X(b[0]), Y(b[1]), X(c[0]), Y(c[1]), X(d[0]), Y(d[1]));
  else if (c) g.quadraticCurveTo(X(b[0]), Y(b[1]), X(c[0]), Y(c[1]));
  else g.lineTo(X(b[0]), Y(b[1]));
  g.stroke();
};
// a row of little fur points along a curve f(t) -> [x, y]
const zig = (g, col, w, f, n, h) => {
  const pts = [];
  for (let i = 0; i <= n * 2; i++) {
    const [x, y] = f(i / n / 2);
    pts.push([x, y + (i % 2 ? h : 0)]);
  }
  g.strokeStyle = col;
  g.lineWidth = w * PX;
  g.lineJoin = 'round';
  path(g, pts);
  g.stroke();
};
const PAINT = {
  // printing, placed from front photos of the real figures
  tygurah(g) {
    const WH = '#f3e9e2',
      BR = '#3a2413';
    // chest ruff: a wide white crescent with a ragged brown edge
    const top = (t) => [-1.02 + 2.04 * t, 3.52 + 0.26 * (2 * t - 1) ** 2],
      low = (t) => {
        const a = t * Math.PI;
        return [-1.02 * Math.cos(a), 3.76 - 0.93 * Math.sin(a) ** 0.85];
      };
    const edge = (o) => {
      const L = [];
      for (let i = 0; i <= 44; i++) {
        const [x, y] = top(i / 44);
        L.push([x, y + (i % 2 ? 0.05 : 0)]);
      }
      for (let i = 60; i >= 0; i--) {
        const [x, y] = low(i / 60),
          k = (i % 2 ? 0.055 : 0) + o;
        L.push([x * (1 + k * 0.55), y - k]);
      }
      return L;
    };
    g.fillStyle = BR;
    path(g, edge(0.045), true);
    g.fill();
    g.fillStyle = WH;
    path(g, edge(0), true);
    g.fill();
    for (const [w, y, n] of [
      [0.3, 3.44, 7],
      [0.66, 3.32, 9],
      [0.58, 3.16, 9],
      [0.42, 3.02, 6],
    ])
      both((s) => zig(g, BR, 0.012, (t) => [s * (0.05 + w * t), y + 0.24 * (w * t) ** 2], n, 0.045));
    g.fillStyle = BR;
    path(
      g,
      [
        [-0.012, 3.14],
        [0.012, 3.14],
        [0.03, 2.8],
        [-0.03, 2.8],
      ],
      true,
    );
    g.fill();
    // chin
    const chin = (k) => {
      const L = [
        [-0.43, 4.16],
        [0.43, 4.16],
      ];
      for (let i = 0; i <= 24; i++) {
        const a = (i / 24) * Math.PI;
        L.push([0.43 * Math.cos(a) ** 1 * (1 + k), 4.06 - 0.17 * Math.sin(a) - (i % 2 ? 0.03 : 0) - k * 0.6]);
      }
      return L;
    };
    g.fillStyle = BR;
    path(g, chin(0.05), true);
    g.fill();
    g.fillStyle = WH;
    path(g, chin(0), true);
    g.fill();
    zig(g, BR, 0.011, (t) => [-0.26 + 0.52 * t, 4.06], 8, 0.035);
    both((s) => {
      // muzzle with whisker spots and a ragged lower edge
      const pad = (k) => {
        const L = [
          [0, 5.0],
          [s * 0.2, 5.06],
          [s * 0.42, 5.12],
          [s * (0.5 + k), 4.98],
          [s * (0.5 + k), 4.8],
        ];
        for (let i = 0; i <= 12; i++)
          L.push([s * (0.49 + k) * (1 - i / 12), 4.79 - 0.04 * Math.sin((i / 12) * 1.6) - (i % 2 ? 0.035 : 0) - k]);
        return L;
      };
      g.fillStyle = BR;
      path(g, pad(0.03), true);
      g.fill();
      g.fillStyle = WH;
      path(g, pad(0), true);
      g.fill();
      for (const [x, y] of [
        [0.2, 4.92],
        [0.3, 4.97],
        [0.4, 4.99],
        [0.22, 4.83],
        [0.31, 4.87],
        [0.41, 4.89],
        [0.27, 4.77],
        [0.37, 4.79],
      ])
        oval(g, s * x, y, 0.021, 0.021, INK);
      g.fillStyle = WH;
      path(
        g,
        [
          [s * 0.47, 4.77],
          [s * 0.6, 4.82],
          [s * 0.565, 4.64],
        ],
        true,
      );
      g.fill(); // the pale tips printed at the corners of the lip
      // eye: heavy black brow, white flash down the outside, empty socket
      g.fillStyle = WH;
      path(
        g,
        [
          [s * 0.42, 5.68],
          [s * 0.76, 5.7],
          [s * 0.76, 5.5],
          [s * 0.62, 5.32],
          [s * 0.57, 5.46],
          [s * 0.4, 5.58],
        ],
        true,
      );
      g.fill();
      g.fillStyle = INK;
      path(
        g,
        [
          [s * 0.2, 5.64],
          [s * 0.26, 5.76],
          [s * 0.36, 5.72],
          [s * 0.44, 5.82],
          [s * 0.54, 5.77],
          [s * 0.68, 5.84],
          [s * 0.78, 5.72],
          [s * 0.62, 5.67],
          [s * 0.54, 5.61],
          [s * 0.38, 5.58],
        ],
        true,
      );
      g.fill();
      brush(g, INK, 0.035, [s * 0.77, 5.72], [s * 0.82, 5.5], [s * 0.64, 5.3]);
      brush(g, '#7a3510', 0.03, [s * 0.27, 5.5], [s * 0.42, 5.36], [s * 0.56, 5.44]);
      for (const [a, b, c, d] of [
        [0.02, 5.9, 0.26, 5.95],
        [0.04, 5.87, 0.22, 5.83],
        [0.0, 5.9, 0.1, 5.99],
        [0.0, 5.62, 0.1, 5.58],
        [0.0, 5.64, 0.12, 5.67],
      ])
        brush(g, INK, 0.032, [s * a, b], [s * c, d]);
    });
    brush(g, INK, 0.035, [0, 5.96], [0, 5.79]);
    brush(g, INK, 0.026, [0, 5.66], [0, 5.52]);
    g.fillStyle = '#21140e';
    path(
      g,
      [
        [-0.22, 5.33],
        [0.22, 5.33],
        [0.2, 5.14],
        [0.13, 4.93],
        [-0.13, 4.93],
        [-0.2, 5.14],
      ],
      true,
    );
    g.fill();
  },
  yeti() {}, // no printing on the real one
  junchi(g) {
    const B = '#27408f',
      GO = '#d9b45a',
      WH = '#f6ecea';
    // collar: a blue crescent printed on the front plate
    const mid = (x) => 3.47 + 0.27 * Math.abs(x / 1.05) ** 2.2,
      L = [];
    for (let i = 0; i <= 40; i++) {
      const x = -1.08 + (2.16 * i) / 40;
      L.push([x, mid(x) + 0.165]);
    }
    for (let i = 40; i >= 0; i--) {
      const x = -1.08 + (2.16 * i) / 40;
      L.push([x * 0.97, mid(x) - 0.165]);
    }
    g.fillStyle = B;
    path(g, L, true);
    g.fill();
    oval(g, 0, 3.47, 0.115, 0.135, GO);
    both((s) => {
      oval(g, s * 0.32, mid(0.32), 0.075, 0.09, GO);
      brush(g, GO, 0.05, [s * 0.47, mid(0.5) + 0.08], [s * 0.58, mid(0.58)], [s * 0.72, mid(0.7) - 0.09]);
      brush(g, GO, 0.05, [s * 0.48, mid(0.5) - 0.09], [s * 0.58, mid(0.58)], [s * 0.66, mid(0.66) + 0.09]);
      brush(g, GO, 0.045, [s * 0.74, mid(0.74) + 0.1], [s * 0.74, mid(0.74) - 0.04], [s * 0.84, mid(0.8) - 0.05]);
      oval(g, s * 0.87, mid(0.87) + 0.03, 0.035, 0.095, GO, s * 0.35);
      oval(g, s * 0.97, mid(0.97) + 0.02, 0.03, 0.08, GO, s * 0.4);
    });
    both((s) => {
      g.fillStyle = B;
      path(
        g,
        [
          [s * 0.1, 5.7],
          [s * 0.26, 5.72],
          [s * 0.5, 5.8],
          [s * 0.78, 5.93],
          [s * 0.66, 5.77],
          [s * 0.42, 5.66],
          [s * 0.26, 5.58],
          [s * 0.24, 5.52],
          [s * 0.12, 5.55],
        ],
        true,
      );
      g.fill();
      oval(g, s * 0.53, 5.44, 0.165, 0.16, WH);
      oval(g, s * 0.52, 5.44, 0.092, 0.09, '#a3150f');
      oval(g, s * 0.51, 5.445, 0.045, 0.045, '#3a0705'); // white ring, red centre
      for (const p of [
        [
          [0.08, 5.02],
          [0.26, 5.12],
          [0.46, 5.08],
          [0.66, 5.14],
        ],
        [
          [0.14, 4.95],
          [0.3, 5.03],
          [0.44, 4.92],
          [0.7, 5.0],
        ],
        [
          [0.08, 4.88],
          [0.22, 4.96],
          [0.4, 4.84],
          [0.66, 4.87],
        ],
        [
          [0.3, 5.1],
          [0.24, 5.0],
          [0.3, 4.92],
          [0.2, 4.82],
        ],
        [
          [0.5, 5.04],
          [0.42, 4.98],
          [0.52, 4.9],
          [0.6, 4.76],
        ],
      ])
        brush(g, B, 0.045, ...p.map(([x, y]) => [s * x, y]));
      // the pale row printed along the hanging lip
      for (let i = 0; i < 4; i++) {
        const x = 0.07 + i * 0.14,
          l = i === 3 ? 0.02 : 0;
        g.fillStyle = WH;
        path(
          g,
          [
            [s * (x - 0.07), 4.76 - i * 0.004],
            [s * (x + 0.07), 4.75],
            [s * (x + 0.062), 4.62 - l],
            [s * x, 4.53 - l],
            [s * (x - 0.062), 4.62 - l],
          ],
          true,
        );
        g.fill();
      }
      brush(g, '#b3423a', 0.012, [s * 0.14, 4.74], [s * 0.14, 4.6]);
      brush(g, '#b3423a', 0.012, [s * 0.28, 4.74], [s * 0.28, 4.6]);
      brush(g, '#b3423a', 0.012, [s * 0.42, 4.73], [s * 0.42, 4.59]);
    });
  },
};
const made = {};
function mats(id, col) {
  // shared by every copy of a monster and kept for the life of the page
  if (made[id]) return made[id];
  const c = canvas(W, H);
  const g = c.getContext('2d');
  g.fillStyle = '#' + new THREE.Color(col).getHexString();
  g.fillRect(0, 0, W, H);
  PAINT[id](g);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const o = { roughness: 0.24, envMapIntensity: 0.85, vertexColors: true };
  return (made[id] = [new THREE.MeshStandardMaterial({ map, ...o }), new THREE.MeshStandardMaterial({ color: col, ...o })]);
}
// Measured from the instructions of set 7413 (page 6) and a photo of the Yeti on a LEGO baseplate, in studs. The legs are three bricks high,
// two by two studs at the waist; each foot covers one stud by two and stands two studs from the other, so they fit on the jumper plates.
// On top go a plate and two bricks with a hole for the arms, and over all that the suit. The whole figure is nearly twice as tall as a minifigure.
// The suits are sculpted in units of their own: BIG studs each, with the soles LIFT above nothing.
const BIG = 1.42,
  LIFT = 0.42,
  HIP = 3.6,
  SHOULDER = [1.0, 4.7];
// creature legs 43897, one piece. Each row: height, then inner and outer side, back and front of one leg
const LEG = [
  [3.6, 0, 1, -1, 1],
  [3.12, 0, 1.04, -1, 1],
  [2.95, 0.14, 1.1, -0.99, 1],
  [2.0, 0.44, 1.42, -0.9, 0.94],
  [1.3, 0.49, 1.5, -0.66, 0.5],
  [0.92, 0.5, 1.5, -0.98, 0.34],
  [0.4, 0.5, 1.5, -1, 0.94],
  [0.08, 0.5, 1.5, -1, 1],
  [0, 0.53, 1.47, -0.97, 0.97],
];
function legs(col) {
  const k = new Kit(),
    c = 0.055; // the corners are taken off a little
  for (const s of [-1, 1]) {
    const pos = [],
      ix = [],
      n = 8;
    for (const [y, i, o, b, f] of LEG)
      for (const [x, z] of [
        [i + c, f],
        [o - c, f],
        [o, f - c],
        [o, b + c],
        [o - c, b],
        [i + c, b],
        [i, b + c],
        [i, f - c],
      ])
        pos.push(s * x, y, z);
    for (let r = 0; r < LEG.length - 1; r++)
      for (let j = 0; j < n; j++) {
        const p = r * n + j,
          q = r * n + ((j + 1) % n);
        if (s > 0) ix.push(p, p + n, q, q, p + n, q + n);
        else ix.push(p, q, p + n, q, q + n, p + n);
      }
    for (let j = 1; j < n - 1; j++) {
      const e = (LEG.length - 1) * n;
      if (s > 0) ix.push(0, j, j + 1, e, e + j + 1, e + j);
      else ix.push(0, j + 1, j, e, e + j, e + j + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(ix);
    k.add(toCreasedNormals(g, 0.35), col);
  }
  return k.build();
}
// creature arm 43896: a smooth bent tube with a clip hand. The tube is one skin over a curve of four points, shoulder to wrist, so it can bend
// to wherever the hand is and always runs straight into the wrist. o.bend(points) sets the curve; o.rest are the points of the real part.
// Like the suit it is made in units of BIG studs.
const RINGS = 24,
  SIDES = 16,
  V = (...a) => new THREE.Vector3(...a);
function arm(s, col) {
  const o = new THREE.Group(),
    n = (RINGS + 1) * (SIDES + 1),
    geo = new THREE.BufferGeometry(),
    P = new Float32Array(n * 3),
    M = new Float32Array(n * 3),
    K = new Float32Array(n * 3),
    ix = [],
    c = new THREE.Color(col);
  for (let i = 0; i < n; i++) K.set([c.r, c.g, c.b], i * 3);
  for (let i = 0; i < RINGS; i++)
    for (let j = 0; j < SIDES; j++) {
      const a = i * (SIDES + 1) + j,
        b = a + SIDES + 1;
      ix.push(a, a + 1, b, b, a + 1, b + 1);
    }
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(M, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(K, 3));
  geo.setIndex(ix);
  const t = V(),
    u = V(),
    w = V(),
    p = V(),
    q = V();
  o.bend = (B) => {
    u.set(0, 0, 1);
    for (let i = 0; i <= RINGS; i++) {
      const k = i / RINGS,
        l = 1 - k,
        r = 0.285 - 0.085 * k ** 1.3;
      p.set(0, 0, 0);
      [l * l * l, 3 * l * l * k, 3 * l * k * k, k * k * k].forEach((f, j) => p.addScaledVector(B[j], f));
      t.set(0, 0, 0)
        .addScaledVector(q.subVectors(B[1], B[0]), l * l)
        .addScaledVector(q.subVectors(B[2], B[1]), 2 * l * k)
        .addScaledVector(q.subVectors(B[3], B[2]), k * k)
        .normalize();
      u.addScaledVector(t, -u.dot(t));
      if (u.lengthSq() < 1e-4) u.set(t.y, -t.x, 0.01);
      u.normalize();
      w.crossVectors(t, u);
      for (let j = 0; j <= SIDES; j++) {
        const a = (j / SIDES) * Math.PI * 2,
          x = Math.cos(a),
          y = Math.sin(a),
          e = (i * (SIDES + 1) + j) * 3;
        for (const [g, d] of [
          [0, 'x'],
          [1, 'y'],
          [2, 'z'],
        ]) {
          const m = u[d] * x + w[d] * y;
          M[e + g] = m;
          P[e + g] = p[d] + m * r;
        }
      }
    }
    geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
  };
  const tube = new THREE.Mesh(geo, plastic);
  tube.frustumCulled = false;
  o.rest = [V(-s * 0.2, 0.0, 0), V(s * 0.78, 0.14, 0.0), V(s * 1.02, -0.2, 0.08), V(s * 1.16, -0.82, 0.24)];
  o.bend(o.rest);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  // the clip: a round C, seen from the side; from the back it is a smooth knuckle. The palm is thick enough for the whole wrist to end inside it:
  // nothing may come through into the hole, where a bar would go
  const S = new THREE.Shape(),
    gap = 0.62,
    R = 0.31,
    r = 0.165,
    cy = -0.37;
  S.absarc(0, cy, R, -Math.PI / 2 + gap, 1.5 * Math.PI - gap, false);
  S.absarc(0, cy, r, 1.5 * Math.PI - gap * 1.15, -Math.PI / 2 + gap * 1.15, true);
  S.closePath();
  const clip = new THREE.ExtrudeGeometry(S, {
    depth: 0.34,
    bevelEnabled: true,
    bevelSize: 0.03,
    bevelThickness: 0.035,
    bevelSegments: 3,
    curveSegments: 30,
  }).translate(0, 0, -0.17);
  const hand = toCreasedNormals(clip, 0.7); // round, not faceted
  // the hand turns on a joint of its own (o.hand): fingers along -y, the hole through it along z
  const fist = new THREE.Group();
  fist.position.copy(o.rest[3]);
  fist.quaternion.setFromUnitVectors(V(0, -1, 0), V().subVectors(o.rest[3], o.rest[2]).normalize());
  fist.add(
    new Kit()
      .add(hand, col)
      .add(new THREE.CylinderGeometry(0.205, 0.19, 0.17, 24), col, { y: -0.03 }) // the wrist, down to the knuckle: the hole begins at -0.175
      .ball(0.2, col, { y: 0.07 })
      .build(),
  );
  o.add(tube, new Kit().ball(0.272, col, {}).build(), fist);
  o.hand = fist;
  o.position.set(s * SHOULDER[0], SHOULDER[1] - HIP, 0);
  o.scale.setScalar(BIG);
  return o;
}
function monster(id, col, limb = col, extra) {
  const root = new THREE.Group(),
    body = new THREE.Group(),
    head = new THREE.Group(),
    M = mats(id, col);
  body.position.y = HIP;
  root.add(legs(limb), body);
  const suit = new THREE.Group();
  suit.position.y = LIFT - HIP;
  suit.scale.setScalar(BIG);
  P[id].forEach((g, i) => suit.add(new THREE.Mesh(g, M[i])));
  for (const g of P[id + 'Teeth'] || []) suit.add(new THREE.Mesh(g, M[1]));
  suit.children.forEach((m) => {
    m.castShadow = m.receiveShadow = m.userData.keep = true;
  });
  const k = new Kit().box(1.98, 1.6, 1.98, limb, { y: 0.8 }); // the plate and the two bricks
  extra?.(k);
  const armR = arm(-1, limb),
    armL = arm(1, limb);
  body.add(suit, k.build(), head, armR, armL);
  head.position.y = 4.8 * BIG + LIFT - HIP;
  return { root, body, head, armR, armL, hip: HIP, beast: true };
}
const ORANGE = 0xd9691c;
export const tygurah = () =>
  monster('tygurah', ORANGE, ORANGE, (k) =>
    k.ld(
      '43892',
      ORANGE,
      new THREE.Matrix4()
        .makeTranslation(0, 0.06, -1.72)
        .multiply(new THREE.Matrix4().makeRotationZ(Math.PI))
        .multiply(new THREE.Matrix4().makeScale(0.05, 0.05, 0.05)),
    ),
  );
export const TALL = BIG; // how much bigger everything about them is than a unit of their sculpts
export const yeti = () => monster('yeti', 0xeef1f3);
export const junchi = () => monster('junchi', 0xc91a12, 0x222b2d);
