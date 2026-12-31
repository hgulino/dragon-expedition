// The card letters A K Q J, built like LEGO: every letter is a stack of bricks, slopes and curved slopes in the plain shapes of the LEGO
// typeface, five bricks tall, with studs on top. Each carries a keepsake from the expedition.
import { THREE, Kit, iceMat } from './models.js';
const B = 1.2,
  flip = (P, w) => P.map(([x, y]) => [w - x, y]).reverse(),
  down = (P) => P.map(([x, y]) => [x, 5 * B - y]).reverse(),
  bow = (cx, cy, rx, ry, a, b, n = 8) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const t = ((a + ((b - a) * i) / n) * Math.PI) / 180;
      return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)];
    });
const rect = (x, r, w, h = 1) => [
  [x, r * B],
  [x + w, r * B],
  [x + w, (r + h) * B],
  [x, (r + h) * B],
];
// [width, bricks as outlines in studs, studs on top as [x, row they stand on]]
const LETTERS = (() => {
  const a = [
    [
      [0, 0],
      [1.95, 0],
      [2.32, B],
      [0.4, B],
    ],
    [
      [0.4, B],
      [2.0, B],
      [2.0, 2 * B],
      [0.8, 2 * B],
    ],
    [
      [0.8, 2 * B],
      [2.42, 2 * B],
      [2.85, 3 * B],
      [1.2, 3 * B],
    ],
    [
      [1.2, 3 * B],
      [3, 3 * B],
      [3, 4 * B],
      [1.6, 4 * B],
    ],
  ];
  const up = [
    [
      [2.5, 3 * B],
      [4.5, 3 * B],
      [5.35, 4 * B],
      [3.35, 4 * B],
    ],
    [
      [3.35, 4 * B],
      [5.35, 4 * B],
      [6.2, 5 * B],
      [4.2, 5 * B],
    ],
  ];
  const w = 5.8,
    top = [[0, 4 * B], ...bow(1.7, 4 * B, 1.7, B, 180, 90), [2.9, 5 * B], [2.9, 4 * B]].slice(1),
    side = [
      [0, 3 * B],
      [1.9, 3 * B],
      [2.35, 4 * B],
      [0, 4 * B],
    ];
  return {
    A: [
      6,
      [
        ...a,
        ...a.map((p) => flip(p, 6)),
        rect(2.0, 1, 2.0),
        [
          [1.6, 4 * B],
          [4.4, 4 * B],
          [4, 5 * B],
          [2, 5 * B],
        ],
      ],
      [2.5, 3.5],
    ],
    K: [
      6.2,
      [0, 1, 2, 3, 4]
        .map((r) => rect(0, r, 2))
        .concat(up, up.map(down), [
          [
            [2, 2 * B],
            [4.5, 2 * B],
            [4.0, 2.5 * B],
            [4.5, 3 * B],
            [2, 3 * B],
          ],
        ]),
      [0.5, 1.5, 4.7, 5.7],
    ],
    J: [
      5.2,
      [
        [[2.6, 0], ...bow(3.4, B, 1.8, B, -90, 0), [2.6, B]],
        [[2.6, B], ...bow(1.8, B, 1.8, B, 180, 270), [2.6, 0]],
        [
          [2.35, B],
          [5.2, B],
          [5.2, 2 * B],
          [3, 2 * B],
        ],
        [
          [0, B],
          [1.95, B],
          [1.8, 2 * B],
          [0.1, 2 * B],
        ],
        rect(3, 2, 2.2),
        rect(3, 3, 2.2),
        rect(3, 4, 2.2),
      ],
      [3.6, 4.6],
    ],
    Q: [
      w,
      [
        top,
        flip(top, w),
        down(top),
        down(flip(top, w)),
        side,
        flip(side, w),
        down(side),
        down(flip(side, w)),
        rect(0, 2, 1.9),
        rect(w - 1.9, 2, 1.9),
      ],
      [2.4, 3.4],
    ],
  };
})();
const Z = 0.7,
  DEEP = 2; // size of a stud, and how deep the letters are (studs)
const block = (P, w, deep, z, grow, bevel) => {
  const area = P.reduce((t, [x, y], i) => {
      const [u, v] = P[(i + 1) % P.length];
      return t + x * v - u * y;
    }, 0),
    s = new THREE.Shape((area < 0 ? [...P].reverse() : P).map(([x, y]) => new THREE.Vector2((x - w / 2) * Z, (y - 2.5 * B) * Z)));
  const g = new THREE.ExtrudeGeometry(s, {
    depth: deep * Z - bevel * 2,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelOffset: grow - bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
    curveSegments: 1,
  });
  g.translate(0, 0, z + bevel);
  return g;
};
const keepsake = {
  A(k) {
    k.ld(
      '43887',
      0xb4b9bd,
      new THREE.Matrix4()
        .makeRotationZ(-1.08)
        .multiply(new THREE.Matrix4().makeRotationY(-Math.PI / 2))
        .multiply(new THREE.Matrix4().makeScale(0.05, 0.05, 0.05))
        .setPosition(-0.75, -1.0, 0.98),
    );
  }, // the light grey scimitar, slipped in front of the bar
  K(k) {
    // the golden crown of the LEGO kings, part 71015, worn on the stem with its open side towards the arm, cocked like Johnny's hat
    k.ld(
      '71015',
      0xf2b32c,
      new THREE.Matrix4()
        .makeRotationZ(-0.17)
        .multiply(new THREE.Matrix4().makeRotationX(0.06))
        .multiply(new THREE.Matrix4().makeRotationY(1.4))
        .multiply(new THREE.Matrix4().makeScale(0.075, 0.075, 0.075))
        .setPosition(-1.42, 2.5, -0.06),
      { gold: true },
    );
  },
  J(k) {
    // Johnny's fedora, the real one, cocked over the corner
    k.ld(
      '30167',
      0x6b3a1c,
      new THREE.Matrix4()
        .makeRotationZ(-0.17)
        .multiply(new THREE.Matrix4().makeRotationX(0.12))
        .multiply(new THREE.Matrix4().makeScale(0.068, 0.068, 0.068))
        .setPosition(1.02, 2.3, 0),
    );
  },
  Q(k) {
    k.ld(
      '30115',
      0xd8201c,
      new THREE.Matrix4()
        .makeRotationZ(0.72)
        .multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))
        .multiply(new THREE.Matrix4().makeScale(0.05, 0.05, 0.05))
        .setPosition(0.75, -0.95, 0.95),
    );
  }, // the snake is the tail of the Q
};
export function buildLetter(ch, color, ice) {
  const [w, bricks, studs] = LETTERS[ch],
    root = new THREE.Group(),
    k = new Kit(),
    top = new Kit(),
    base = new THREE.Color(ice ? new THREE.Color(color).lerp(new THREE.Color(0x4aa8e8), 0.35).getHex() : color),
    shade = (i) =>
      base
        .clone()
        .multiplyScalar([1, 0.86, 1.1, 0.93][i % 4])
        .getHex();
  for (const [i, P] of bricks.entries()) {
    k.add(block(P, w, DEEP, (-DEEP * Z) / 2, -0.012, 0.03), shade(i + Math.round(P[0][1] / B)), {});
    k.add(block(P, w, DEEP - 0.5, (-DEEP * Z) / 2 - 0.12, 0.1, 0.02), 0x1c0a04, {});
  }
  for (const x of studs)
    for (const z of [-0.5, 0.5])
      k.cyl(0.3 * Z, 0.3 * Z, 0.2 * Z, base.getHex(), { x: (x - w / 2) * Z, y: (2.5 * B + 0.1) * Z, z: z * Z, seg: 20 });
  root.add(k.build());
  keepsake[ch](top);
  root.add(top.build());
  if (ice) {
    const q = new Kit(),
      low = {
        A: [-1.9, -1.4, -0.9, 0.9, 1.4, 1.95],
        K: [-1.9, -1.3, -0.9, 0.9, 1.3, 1.9],
        J: [-0.8, -0.3, 0.2, 0.7],
        Q: [-0.9, -0.4, 0.1],
      }[ch];
    low.forEach((x, i) =>
      q.cone(0.15, 0.5 + ((i * 7) % 4) * 0.18, 0xd8f6ff, { x, y: -2.4 - ((i * 7) % 4) * 0.08, z: 0.4, rx: Math.PI, seg: 6 }),
    );
    const o = q.build();
    o.children[0].material = iceMat;
    root.add(o);
  }
  return root;
}
