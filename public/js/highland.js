// The country around the Temple of Mount Everest, after the front page of the instructions of set 7417: grey rubble with patches of snow.
// What stands behind it, icy mountains over dark walls of rock, is painted: see tools/everest-backdrop.mjs.
// Measured in studs like the whole stage: x to the right, z towards the ordinary camera, which stands at z 17.6. The stories also look the other way.
import { THREE } from './models.js';
import { rng, clamp, mix } from './util.js';
import { buildGround, buildClods, settler, clearer, LOW } from './ground.js';

// Soft noise, about -1 to 1
const r0 = rng(7417),
  TAB = Float32Array.from({ length: 1024 }, () => r0() * 2 - 1),
  cell = (i, j) => TAB[(Math.imul(i, 131) + Math.imul(j, 57)) & 1023],
  soft = (x, z) => {
    const i = Math.floor(x),
      j = Math.floor(z),
      f = x - i,
      g = z - j,
      a = f * f * (3 - 2 * f),
      b = g * g * (3 - 2 * g);
    return mix(mix(cell(i, j), cell(i + 1, j), a), mix(cell(i, j + 1), cell(i + 1, j + 1), a), b);
  },
  // Fields of snow: [x, z, half as wide, half as deep]
  FIELDS = [
    [7, -15, 19, 12],
    [-11, -11, 12, 8],
    [1, -2, 11, 5],
    [31, -17, 11, 7],
    [-35, -19, 13, 7],
    [20, 4, 9, 5],
  ];
// 0 to 1: from about a half on the snow covers the stones
const snow = (x, z) => {
  let k = -0.06;
  for (const [fx, fz, w, d] of FIELDS) k = Math.max(k, 0.55 * (1.15 - Math.hypot((x - fx) / w, (z - fz) / d)));
  return 0.42 + k + 0.34 * soft(x * 0.12, z * 0.17) + 0.18 * soft(x * 0.3 + 7, z * 0.38) + 0.08 * soft(x * 0.8, z * 0.9 + 3);
};
// How much higher than LOW the ground is: a low bank of it far behind, lumps farther out, and the snow is some inches thick
const rise = (x, z) => {
  const k = clamp((Math.hypot(x - 4, (z + 10) * 1.1) - 15) / 9),
    lie = clamp((snow(x, z) - 0.45) / 0.3);
  return k * k * (3 - 2 * k) * (0.22 + 0.34 * soft(x * 0.2, z * 0.24) + 0.16 * soft(x * 0.55, z * 0.6)) + 0.13 * lie * k;
};

export function buildHighland(hide) {
  const group = new THREE.Group(),
    r = rng(8848),
    lots = [],
    out = { group, update() {}, clear: () => () => {}, height: (x, z) => group.position.y + rise(x, z) };
  group.position.y = LOW;
  out.ground = buildGround({
    crumbs: 'rubble',
    size: 7,
    color: 0xffffff,
    rise,
    shade: (x, z) => 1.5 + 0.3 * soft(x * 0.14 + 5, z * 0.2),
    snow,
    beyond: 30,
  });
  group.add(out.ground);
  settler(out);
  if (hide) return out;
  group.add(buildClods({ n: 520, r, rise, lots, tint: [0.42, 0.47, 0.48] }));
  clearer(out, lots);
  return out;
}
