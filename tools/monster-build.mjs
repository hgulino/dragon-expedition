// Sculpts the three moulded monster suits (LEGO parts 44924 Tygurah, 43895 Yeti, 44987 Jun-Chi) and writes public/art/monsters.*
// They are not in the LDraw library, so they are modelled here from measurements of front photos of the real figures.
// Run:  runtime\node.exe tools\monster-build.mjs      Units: 1 = one stud, feet at y = 0, facing +z.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'art');
const { abs, min, max, sqrt, hypot, sin, cos, exp, atan2, PI } = Math,
  clamp = (v, a = 0, b = 1) => min(b, max(a, v)),
  mix = (a, b, t) => a + (b - a) * t,
  sm = (a, b, v) => {
    v = clamp((v - a) / (b - a));
    return v * v * (3 - 2 * v);
  };
// ---------- shapes ----------
const ell = (x, y, z, cx, cy, cz, a, b, c) => {
  x -= cx;
  y -= cy;
  z -= cz;
  const k = hypot(x / a, y / b, z / c),
    q = hypot(x / a / a, y / b / b, z / c / c);
  return q < 1e-9 ? -min(a, b, c) : (k * (k - 1)) / q;
};
const cap = (x, y, z, ax, ay, az, bx, by, bz, r, r2 = r) => {
  const dx = bx - ax,
    dy = by - ay,
    dz = bz - az,
    t = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz));
  return hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - mix(r, r2, t);
};
const box = (x, y, z, cx, cy, cz, a, b, c, r) => {
  const p = abs(x - cx) - a + r,
    q = abs(y - cy) - b + r,
    s = abs(z - cz) - c + r;
  return hypot(max(p, 0), max(q, 0), max(s, 0)) + min(max(p, q, s), 0) - r;
};
const U = (a, b, k = 0.1) => {
    const h = max(k - abs(a - b), 0) / k;
    return min(a, b) - (h * h * k) / 4;
  },
  S = (a, b, k = 0.05) => -U(-a, b, k),
  I = (a, b, k = 0.05) => -U(-a, -b, k);
const curve = (pts) => (v) => {
  if (v <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++)
    if (v <= pts[i][0]) {
      const [a, p] = pts[i - 1],
        [b, q] = pts[i];
      return mix(p, q, sm(a, b, v));
    }
  return pts.at(-1)[1];
};
// The suit's body: a front apron and a back flap joined at the shoulders, open at the sides where the arms go.
const suit =
  ({ w, d, bottom, back, round = 0.45, notch = 3.92, top = 4.45 }) =>
  (x, y, z) => {
    const W = w(y),
      D = d(y),
      p = abs(x) - W + round,
      q = abs(z) - D + round,
      yb = z > 0 ? bottom(abs(x)) : back(abs(x));
    let v = hypot(max(p, 0), max(q, 0)) + min(max(p, q), 0) - round;
    v = I(v, (yb - y) * 0.85, 0.16);
    v = I(v, y - top, 0.12);
    return S(v, max(abs(z) - 0.74, y - notch, 0.2 - abs(x)), 0.06);
  };
// ---------- the monsters ----------
// The inside of a mouth: the gap between the lips, and behind it a throat that opens out and runs down and back into the head.
const mouth = (lips, throat, roof) => (X, y, z) => {
  const x = abs(X);
  return max(U(box(x, y, z, ...lips), ell(x, y, z, ...throat), 0.12), y - roof - 0.2 * sm(0.85, 0.4, z) + 0.1 * x);
};
const MOUTH = {
  tygurah: mouth([0, 4.4, 0.85, 0.44, 0.22, 1.0, 0.12], [0, 4.2, 0.12, 0.42, 0.44, 0.62], 4.62),
  yeti: mouth([0, 4.3, 0.55, 0.57, 0.36, 0.6, 0.12], [0, 4.22, -0.05, 0.48, 0.46, 0.62], 4.54),
  junchi: mouth([0, 4.45, 0.8, 0.47, 0.16, 0.85, 0.08], [0, 4.22, 0.12, 0.42, 0.42, 0.6], 4.53),
};
const tiger = (() => {
  const body = suit({
    w: curve([
      [1.1, 0.96],
      [1.9, 1.1],
      [2.4, 1.14],
      [3.2, 1.1],
      [3.85, 1.25],
      [4.3, 1.22],
    ]),
    d: curve([
      [1.1, 1.08],
      [2.1, 1.3],
      [3.2, 1.24],
      [4, 1.12],
      [4.4, 1.0],
    ]),
    bottom: (x) => 1.17 + 0.62 * (x / 1.1) ** 3,
    back: (x) => 1.75 + 0.4 * x ** 4,
    top: 4.26,
  });
  return (X, y, z) => {
    const x = abs(X);
    let v = body(x, y, z);
    v = U(v, max(ell(x, y, z, -0.12, 2.05, 1.24, 0.6, 0.6, 0.14), ell(x, y, z, 0, 2.05, 1.24, 0.47, 0.58, 0.3)), 0.03); // belly
    // skull with a flat top, wide cheeks, round ears out at the sides
    let h = box(x, y, z, 0, 5.32, -0.02, 0.74, 0.65, 0.74, 0.34);
    h = U(h, ell(x, y, z, 0.5, 4.76, -0.08, 0.66, 0.74, 0.76), 0.22);
    h = U(h, box(x, y, z, 0, 4.4, -0.1, 0.98, 0.4, 0.7, 0.3), 0.2);
    let e = U(ell(x, y, z, 1.05, 5.55, -0.1, 0.3, 0.28, 0.17), cap(x, y, z, 0.6, 5.5, -0.1, 1.0, 5.55, -0.1, 0.17), 0.08);
    e = S(e, ell(x, y, z, 1.09, 5.56, 0.09, 0.17, 0.17, 0.12), 0.05);
    h = U(h, e, 0.08);
    h = U(h, cap(x, y, z, 0.18, 5.64, 0.7, 0.62, 5.76, 0.56, 0.12, 0.11), 0.1);
    h = S(h, ell(x, y, z, 0.42, 5.48, 0.86, 0.17, 0.1, 0.2), 0.05); // brow and eye sockets
    // snout: bridge, muzzle, nose
    let m = cap(x, y, z, 0, 5.5, 0.6, 0, 5.18, 1.18, 0.2, 0.24);
    m = U(m, ell(x, y, z, 0.22, 4.86, 1.0, 0.33, 0.27, 0.42), 0.1);
    m = U(m, ell(x, y, z, 0.42, 4.74, 0.66, 0.26, 0.24, 0.5), 0.12);
    h = U(h, m, 0.1);
    h = U(h, box(x, y, z, 0, 5.12, 1.34, 0.17 + 0.16 * (y - 5.1), 0.19, 0.12, 0.1), 0.05);
    // open mouth and the lower jaw
    h = U(h, ell(x, y, z, 0, 4.06, 0.72, 0.52, 0.22, 0.6), 0.08);
    return S(U(v, h, 0.06), MOUTH.tygurah(X, y, z), 0.04);
  };
})();

// wavy grooves that start and stop as they run down
const groove = (u, y, a, p) => (1 - abs(sin(u))) ** 2.2 * sm(-0.75, 0.1, sin(y * 2.4 + p + 2.6 * sin(a * 5.3 + p)));
const fur = (x, y, z, f = 10.5) => {
  const a = atan2(x, z + 0.45) * 1.15 + 0.06,
    w = 0.55 * sin(y * 2.6 + a * 2.2) + 0.3 * sin(y * 5.7 - a * 4.4);
  return (
    groove(a * f + w, y, a, 0) + 0.8 * groove(a * f * 1.07 + w * 1.3 + 1.5, y, a, 3.1) - 0.25 * sin(a * f * 0.5 + w) * sin(y * 3.3 + a * 3)
  );
};
const yeti = (() => {
  const body = suit({
    w: curve([
      [1.0, 0.86],
      [1.8, 0.98],
      [3, 1.03],
      [3.5, 1.12],
      [3.88, 1.32],
      [4.1, 1.16],
      [4.3, 0.9],
    ]),
    d: curve([
      [1.0, 1.06],
      [2.2, 1.22],
      [3.3, 1.26],
      [3.9, 1.12],
      [4.35, 0.9],
    ]),
    bottom: (x) => 1.04 + 0.72 * (x / 0.95) ** 1.35 + 0.07 * abs(sin(x * 9)),
    back: (x) => 1.6 + 0.4 * x * x + 0.1 * abs(sin(x * 8)),
    round: 0.5,
    top: 4.3,
    notch: 3.86,
  });
  return (X, y, z) => {
    const x = abs(X);
    let v = body(x, y, z);
    const g = sm(4.3, 3.9, y);
    v += 0.075 * g * fur(X, y, z);
    v = S(v, ell(x, y, z, 0, 4.35, 1.0, 0.86, 0.62, 0.75), 0.08);
    for (let i = 0; i < 5; i++) {
      const q = -0.75 + i * 0.36;
      v = U(v, cap(x, y, z, 1.0, 4.06, q, 1.36 - 0.05 * abs(i - 2), 3.72 - 0.07 * (i % 2), q * 1.05, 0.17, 0.035), 0.06);
    } // ragged shoulder tufts
    for (let i = 2; i < 4; i++)
      v = U(
        v,
        cap(x, y, z, 0.2 + i * 0.25, 4.12, 0.72 - i * 0.08, 0.26 + i * 0.29, 3.72 + 0.04 * (i % 2), 1.14 - i * 0.12, 0.17, 0.04),
        0.08,
      );
    // head: widest at the cheeks, narrowing in a curve to a small peak, like a gorilla's
    const t = clamp((y - 4.55) / 1.5),
      W = 0.79 * (1 - 0.7 * t ** 2.5),
      D = 0.86 * (1 - 0.6 * t ** 3),
      p = x - W + 0.26,
      q = abs(z + 0.06) - D + 0.26;
    let h = hypot(max(p, 0), max(q, 0)) + min(max(p, q), 0) - 0.26;
    h = I(h, max(y - 5.94 + 0.22 * x, 4.3 - y), 0.24);
    h += 0.05 * sm(0.1, -0.3, z) * sm(5.9, 5.5, y) * fur(X, y, z, 9);
    h = U(h, cap(x, y, z, 0, 5.52, 0.74, 0.54, 5.48, 0.56, 0.175, 0.145), 0.075); // brow: one heavy bar over both eyes
    h = S(h, cap(x, y, z, 0.24, 5.2, 0.92, 0.5, 5.31, 0.84, 0.115, 0.085), 0.05); // deep sockets that dip towards the nose
    let m = ell(x, y, z, 0, 4.8, 0.66, 0.68, 0.38, 0.54),
      a = atan2(x, 5.45 - y);
    m += 0.06 * (1 - abs(sin(a * 11 + 0.5))) ** 1.6 * sm(0.16, 0.36, x);
    m = max(m, 4.5 + 0.3 * x * x - y); // moustache, combed out to the sides
    h = U(h, cap(x, y, z, 0.32, 5.08, 0.76, 0.66, 4.98, 0.5, 0.1, 0.08), 0.05);
    h = U(h, m, 0.05); // cheek folds
    h = U(h, cap(x, y, z, 0, 5.4, 0.78, 0, 5.22, 0.96, 0.15, 0.2), 0.08);
    h = U(h, ell(x, y, z, 0, 5.16, 0.94, 0.33, 0.17, 0.3), 0.1); // nose: a wedge, wide at the bottom
    let e = U(ell(x, y, z, 0.86, 4.96, -0.02, 0.15, 0.3, 0.2), cap(x, y, z, 0.86, 5.1, -0.02, 0.93, 5.25, 0.0, 0.1, 0.06), 0.06);
    e = S(e, ell(x, y, z, 0.95, 4.98, 0.12, 0.07, 0.17, 0.1), 0.03);
    h = U(h, e, 0.05);
    // a cup of a jaw whose sides run up to the ears
    const jr = 0.74 - 0.16 * sm(4.2, 3.75, y);
    let j = box(x, y, z, 0, 4.2, 0.3, jr, 0.48, 1.0, 0.26);
    j = max(j, y - 4.13 - 0.5 * sm(0.42, 0.72, x) - 0.5 * sm(0.75, 0.2, z));
    h = U(h, j, 0.04);
    return S(U(v, h, 0.06), MOUTH.yeti(X, y, z), 0.03);
  };
})();
// only the two square lower teeth; they are moulded into the jaw, so they stay the suit's colour
const yetiTeeth = (X, y, z) => box(abs(X), y, z, 0.34, 4.19, 1.15, 0.14, 0.18, 0.09, 0.035);

// pointed tufts of the mane: [x, y, z] root, outward lean
const TUFTS = (() => {
  const L = [];
  for (let r = 0; r < 6; r++)
    for (let i = 0; i < 6; i++) {
      const t = (r < 3 ? 1.05 : 0.8) + i * 0.4 + (r % 2) * 0.2;
      if (t > PI + 0.05) continue;
      const y = 5.5 - r * 0.25,
        R = 0.76 + 0.045 * r;
      L.push([R * sin(t), y, R * cos(t) - 0.05, (R + 0.3) * sin(t), y - 0.2, (R + 0.3) * cos(t) - 0.05]);
    }
  return L;
})();
const junchi = (() => {
  const body = suit({
    w: curve([
      [1.1, 0.98],
      [1.86, 1.08],
      [2.9, 1.17],
      [3.9, 1.26],
      [4.2, 1.26],
    ]),
    d: curve([
      [1.1, 1.06],
      [2.2, 1.24],
      [3.2, 1.24],
      [3.9, 1.16],
      [4.3, 1.0],
    ]),
    bottom: (x) => 1.27 + 0.5 * (x / 1.08) ** 5,
    back: (x) => 1.7 + 0.4 * x ** 4,
    top: 4.08,
    round: 0.4,
  });
  return (X, y, z) => {
    const x = abs(X);
    let v = body(x, y, z);
    v = S(v, ell(x, y, z, 0, 4.2, 0.35, 0.98, 0.42, 0.72), 0.04); // the front plate dips below the mane
    v = U(v, ell(x, y, z, 0, 2.33, 1.14, 0.66, 0.68, 0.17), 0.025);
    // mane
    let h = ell(x, y, z, 0, 4.85, -0.12, 0.82, 1.0, 0.8);
    h = U(h, ell(x, y, z, 0, 4.2, 0, 0.94, 0.4, 0.86), 0.1);
    for (const [a, b, c, d, e, f] of TUFTS) if (abs(y - b) < 0.6) h = U(h, cap(x, y, z, a, b, c, d, e, f, 0.17, 0.02), 0.035);
    for (let r = 0; r < 2; r++)
      for (let i = 0; i < 5; i++) {
        const t = 0.14 + i * 0.26 + r * 0.13,
          R = 0.8 + 0.12 * r;
        h = U(
          h,
          cap(
            x,
            y,
            z,
            R * sin(t) * 1.02,
            4.22 - r * 0.17,
            R * cos(t),
            (R + 0.24) * sin(t) * 1.02,
            4.04 - r * 0.17,
            (R + 0.2) * cos(t),
            0.12,
            0.02,
          ),
          0.03,
        );
      }
    h = U(h, ell(x, y, z, 0, 3.86, 0.98, 0.2, 0.16, 0.16), 0.03); // curl under the chin
    // big flap ears
    let e = box(x, y, z, 0.93, 5.36, -0.02, 0.27 + 0.05 * (y - 5.3), 0.49, 0.18, 0.17);
    e = S(e, ell(x, y, z, 0.97, 5.34, 0.19, 0.17, 0.37, 0.11), 0.06);
    for (let i = 0; i < 3; i++) e = U(e, cap(x, y, z, 0.76, 5.56 - i * 0.2, 0.12, 0.98, 5.5 - i * 0.22, 0.2, 0.075, 0.02), 0.03);
    h = U(h, e, 0.04);
    // the face is a flat mask with square corners
    h = U(h, box(x, y, z, 0, 5.2, 0.16, 0.74 - 0.1 * (y - 5.2), 0.68, 0.66, 0.24), 0.05);
    for (let i = 0; i < 4; i++)
      for (let r = 0; r < 2; r++)
        h = U(
          h,
          cap(x, y, z, 0.02 + i * 0.13, 5.86, 0.5 - r * 0.42, 0.04 + i * 0.18, 6.2 - i * i * 0.028 - r * 0.02, 0.62 - r * 0.5, 0.15, 0.035),
          0.035,
        );
    h = U(h, ell(x, y, z, 0, 5.8, -0.1, 0.5, 0.26, 0.62), 0.1); // crest
    h = U(h, cap(x, y, z, 0.14, 5.62, 0.78, 0.64, 5.8, 0.64, 0.11, 0.1), 0.08); // brows
    h = S(h, ell(x, y, z, 0.53, 5.44, 0.9, 0.2, 0.18, 0.13), 0.04);
    h = U(h, ell(x, y, z, 0.53, 5.44, 0.74, 0.17, 0.165, 0.16), 0.015);
    h = S(h, ell(x, y, z, 0.51, 5.44, 0.92, 0.065, 0.06, 0.08), 0.02);
    // broad nose, wrinkled cheeks, and an upper lip that hangs down square
    let m = box(x, y, z, 0, 4.86, 0.7, 0.55 + 0.1 * (4.9 - y), 0.33, 0.42 - 0.3 * x * x, 0.14);
    m = U(m, ell(x, y, z, 0.42, 4.98, 0.86, 0.24, 0.13, 0.22), 0.05);
    m = U(m, ell(x, y, z, 0, 5.32, 1.0, 0.2, 0.17, 0.24), 0.06);
    m = U(m, ell(x, y, z, 0.21, 5.26, 0.98, 0.15, 0.12, 0.17), 0.04);
    m = S(m, ell(x, y, z, 0.15, 5.22, 1.19, 0.05, 0.04, 0.07), 0.02);
    h = U(h, m, 0.05);
    let j = box(x, y, z, 0, 4.16, 0.5, 0.6 - 0.25 * max(0, 4.2 - y), 0.18, 0.58, 0.13);
    h = U(h, j, 0.05);
    return S(U(v, h, 0.03), MOUTH.junchi(X, y, z), 0.025);
  };
})();

// ---------- surface nets: one vertex per cell the surface crosses, pulled onto the surface, with true normals ----------
function mesh(f, lo, hi, s) {
  const N = lo.map((a, i) => Math.ceil((hi[i] - a) / s) + 1),
    at = (i, j, k) => i + N[0] * (j + N[1] * k),
    F = new Float32Array(N[0] * N[1] * N[2]);
  for (let k = 0; k < N[2]; k++)
    for (let j = 0; j < N[1]; j++) for (let i = 0; i < N[0]; i++) F[at(i, j, k)] = f(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s);
  const V = [],
    M = [],
    id = new Int32Array(F.length).fill(-1),
    T = [],
    E = [
      [0, 1],
      [2, 3],
      [4, 5],
      [6, 7],
      [0, 2],
      [1, 3],
      [4, 6],
      [5, 7],
      [0, 4],
      [1, 5],
      [2, 6],
      [3, 7],
    ];
  const grad = (p) => {
    const e = 0.006,
      g = [0, 1, 2].map((a) => {
        const u = [...p],
          w = [...p];
        u[a] += e;
        w[a] -= e;
        return (f(...u) - f(...w)) / (2 * e);
      }),
      l = hypot(...g) || 1;
    return [g, l];
  };
  for (let k = 0; k < N[2] - 1; k++)
    for (let j = 0; j < N[1] - 1; j++)
      for (let i = 0; i < N[0] - 1; i++) {
        const c = [];
        for (let n = 0; n < 8; n++) c.push(F[at(i + (n & 1), j + ((n >> 1) & 1), k + (n >> 2))]);
        const neg = c.filter((v) => v < 0).length;
        if (!neg || neg === 8) continue;
        let p = [0, 0, 0],
          n = 0;
        for (const [a, b] of E)
          if (c[a] < 0 !== c[b] < 0) {
            const t = c[a] / (c[a] - c[b]);
            for (let q = 0; q < 3; q++) p[q] += mix((a >> q) & 1, (b >> q) & 1, t);
            n++;
          }
        p = p.map((v, q) => lo[q] + ([i, j, k][q] + v / n) * s);
        for (let r = 0; r < 2; r++) {
          const [g, l] = grad(p),
            d = clamp(f(...p) / l, -s * 0.4, s * 0.4);
          p = p.map((v, q) => v - (g[q] / l) * d);
        }
        const [g, l] = grad(p);
        id[at(i, j, k)] = V.length / 3;
        V.push(...p);
        M.push(...g.map((v) => v / l));
      }
  const quad = (a, b, c, d, flip) => {
    if (min(a, b, c, d) < 0) return;
    if (flip) T.push(a, c, b, a, d, c);
    else T.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < N[2] - 1; k++)
    for (let j = 1; j < N[1] - 1; j++)
      for (let i = 1; i < N[0] - 1; i++) {
        const o = F[at(i, j, k)] < 0;
        if (o !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !o);
        if (o !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !o);
        if (o !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !o);
      }
  return { V, M, T };
}
const parts = {},
  chunks = [];
let off = 0;
const add = (b) => {
  const o = off;
  chunks.push(b);
  off += b.length;
  const pad = (4 - (off % 4)) % 4;
  if (pad) {
    chunks.push(Buffer.alloc(pad));
    off += pad;
  }
  return o;
};
const STEP = Number(process.argv[2]) || 0.05,
  LO = [-1.75, 0.85, -1.75],
  HI = [1.75, 6.45, 1.95];
for (const [name, f, q, teeth] of [
  ['tygurah', tiger, 1.0],
  ['yeti', yeti, 0.9, yetiTeeth],
  ['junchi', junchi, 0.92],
]) {
  for (const [n, g, s, lo, hi] of [
    [name, f, STEP * q, LO, HI],
    ...(teeth ? [[name + 'Teeth', teeth, 0.028, [-0.8, 3.9, 0.5], [0.8, 4.8, 1.45]]] : []),
  ]) {
    const { V, M, T } = mesh(g, lo, hi, s);
    if (V.length / 3 > 65535) throw Error('too fine');
    parts[n] = {
      n: V.length / 3,
      i: T.length,
      po: add(Buffer.from(Int16Array.from(V, (v) => Math.round(v * 4000)).buffer)),
      no: add(Buffer.from(Int8Array.from(M, (v) => Math.round(v * 127)).buffer)),
      io: add(Buffer.from(Uint16Array.from(T).buffer)),
    };
    if (MOUTH[n])
      parts[n].so = add(
        Buffer.from(
          Uint8Array.from({ length: V.length / 3 }, (_, i) => {
            const [x, y, z] = V.slice(i * 3, i * 3 + 3);
            return abs(MOUTH[n](x, y, z)) < 0.045 ? 255 * sm(1.0, 0.25, z) : 0;
          }).buffer,
        ),
      ); // how deep inside the mouth: gets dark
    console.log(n, V.length / 3, 'points', T.length / 3, 'triangles');
  }
}
fs.writeFileSync(path.join(out, 'monsters.bin'), Buffer.concat(chunks));
fs.writeFileSync(path.join(out, 'monsters.json'), JSON.stringify(parts));
console.log((off / 1024).toFixed(0), 'KB');
