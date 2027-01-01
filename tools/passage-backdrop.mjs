// Paints the landscape of the Passage of Jun-Chi, after the front page of the instructions of set 7413.
//   node tools/passage-backdrop.mjs backdrop.png         what stands behind the place: a cyan sky with streaky clouds, pale lilac mountains, and the
//                                                        Great Wall with its towers along the crest of dark hills, brown earth with moss on it
//   node tools/passage-backdrop.mjs dirt.png relief.png  crumbly dirt, a tile of 12 x 12 studs, and the relief (normal map) that goes with it
// The backdrop goes half way round the place and closes on itself, so two of them go all the way round. Everything in it is measured like on the
// stage: it hangs 47.6 studs away from an eye 5.4 studs above the ground. Saved as WebP they are public/art/bg/junchi.webp, dirt.webp and relief.webp.
import fs from 'node:fs';
import os from 'node:os';
import zlib from 'node:zlib';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const W = 4096,
  H = 1200,
  FAR = 47.6,
  EYE = 5.4,
  WIDE = Math.PI * FAR, // studs across
  TALL = (WIDE * H) / W,
  LOW = -6; // studs: the lower edge
// The crest that the wall runs along: [studs to the right, how high it is in the picture, how far away it is]
const CREST = [
  [-67, 5.2, 330],
  [-56, 6.4, 290],
  [-45, 7.6, 236],
  [-34, 6.2, 228],
  [-24, 6.8, 214],
  [-17, 6.3, 196],
  [-9.8, 7.4, 184],
  [-3, 6.5, 198],
  [5, 7.2, 226],
  [13, 8.7, 262],
  [20, 10.2, 290],
  [26, 10.6, 300],
  [33, 8.4, 290],
  [42, 4.6, 262],
  [50, 4.4, 236],
  [59, 3.6, 290],
];
// The towers: [studs to the right, how wide, how high, how far the front is turned to the right, how high a smaller storey on top is]
const TOWERS = [
  [-45, 15, 13.5, 0.36, 5],
  [-9.8, 17, 14.5, 0.42, 0],
  [25, 16, 13.5, 0.3, 5],
  [49.5, 17, 14, 0.45, 0],
];
// The mountains, from back to front: [studs to the right, how high, half the width of the foot for every stud of height, to the left and right, haze]
const PEAKS = [
  [-66, 16.2, 1.7, 1.5, 0.42],
  [-50, 17.4, 1.4, 1.9, 0.42],
  [-37, 15.4, 1.6, 1.5, 0.42],
  [-21, 18.2, 1.6, 1.3, 0.42],
  [-5, 16, 1.4, 1.8, 0.42],
  [9, 17.4, 1.8, 1.4, 0.42],
  [24, 17.6, 1.5, 1.7, 0.42],
  [37, 18.4, 1.5, 1.6, 0.42],
  [53, 17.6, 1.7, 1.5, 0.42],
  [67, 15.8, 1.5, 1.7, 0.42],
  [-59, 14, 1.8, 1.9, 0.2],
  [-42, 12.8, 1.9, 1.7, 0.2],
  [-28, 14.4, 1.7, 2, 0.2],
  [-13, 13.6, 1.8, 1.6, 0.2],
  [1, 12.2, 1.9, 1.8, 0.2],
  [16, 14.4, 1.7, 1.9, 0.2],
  [30, 14.6, 1.8, 1.7, 0.2],
  [45, 14.6, 1.9, 1.8, 0.2],
  [60, 12.8, 1.7, 1.9, 0.2],
  [73, 11.6, 1.8, 1.8, 0.2],
];
const BOXES = TOWERS.flatMap(([x, w, h, turn, more]) => [[x, w, h, turn, -12], ...(more ? [[x, w * 0.52, h + more, turn, h - 2]] : [])]);
const SUN = norm([0.66, 0.62, 0.5]); // to the right, up, towards us

const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v),
  st = (a, b, v) => {
    const t = cl((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  },
  lerp = (a, b, t) => a + (b - a) * t,
  mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
function norm(v) {
  const l = Math.hypot(...v);
  return v.map((x) => x / l);
}
// Smooth noise, about -1 to 1. w: repeats after so many steps sideways (0: never)
let seed = 20030413;
const R = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  },
  TAB = Float32Array.from({ length: 65536 }, () => R() * 2 - 1),
  cell = (i, j) => TAB[(Math.imul(i, 131) + Math.imul(j, 7919) + Math.imul(i ^ (j << 3), 31)) & 65535];
const noise = (x, y, w = 0) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    f = x - i,
    g = y - j,
    a = f * f * f * (f * (f * 6 - 15) + 10),
    b = g * g * g * (g * (g * 6 - 15) + 10),
    p = w ? ((i % w) + w) % w : i,
    q = w ? (p + 1) % w : i + 1,
    u = cell(p, j),
    v = cell(p, j + 1);
  return lerp(lerp(u, cell(q, j), a), lerp(v, cell(q, j + 1), a), b);
};
const fbm = (x, y, n, w = 0) => {
  let s = 0,
    a = 1,
    q = 0;
  for (let i = 0; i < n; i++) {
    s += a * noise(x, y + i * 17.3, w);
    q += a;
    a *= 0.5;
    x *= 2;
    y *= 2;
    w *= 2;
  }
  return s / q;
};

// ---------- the crest ----------
// a smooth curve through its points that closes on itself
const along = (x, k) => {
  const n = CREST.length,
    at = (i) => [CREST[((i % n) + n) % n][0] + WIDE * Math.floor(i / n), CREST[((i % n) + n) % n][k]];
  let i = 0;
  while (at(i + 1)[0] <= x) i++;
  while (at(i)[0] > x) i--;
  const [o, p, q, r] = [-1, 0, 1, 2].map((j) => at(i + j)),
    h = q[0] - p[0],
    t = (x - p[0]) / h,
    a = ((q[1] - o[1]) / (q[0] - o[0])) * h,
    b = ((r[1] - p[1]) / (r[0] - p[0])) * h;
  return (2 * t ** 3 - 3 * t * t + 1) * p[1] + (t ** 3 - 2 * t * t + t) * a + (3 * t * t - 2 * t ** 3) * q[1] + (t ** 3 - t * t) * b;
};
// for every direction: how high the crest is, how far away, how long the wall is up to there, and how its distance changes
const N = 2048,
  LINE = new Float32Array((N + 1) * 4);
{
  let run = 0,
    last;
  for (let i = 0; i <= N; i++) {
    const X = (i / N - 0.5) * WIDE,
      a = X / FAR,
      r = along(X, 2),
      y = EYE + ((along(X, 1) - EYE) / FAR) * r,
      p = [r * Math.sin(a), y, -r * Math.cos(a)];
    if (last) run += Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]);
    last = p;
    LINE.set([y, r, run, ((along(X + 0.2, 2) - along(X - 0.2, 2)) / 0.4) * FAR], i * 4);
  }
  const even = (Math.round(run / 5) * 5) / run; // a whole number of stones
  for (let i = 0; i <= N; i++) LINE[i * 4 + 2] *= even;
}
const line = (a, k) => {
  const x = (a - Math.floor(a)) * N,
    i = Math.floor(x);
  return lerp(LINE[i * 4 + k], LINE[i * 4 + 4 + k], x - i);
};

// ---------- the hills ----------
// Three rows of them, from back to front. The wall runs along the crest of the first. a: 0 to 1 is the whole picture
const ROWS = [
  (a) => along((a - 0.5) * WIDE, 1) + 0.16 * fbm(a * 190, 3, 3, 190),
  (a) =>
    Math.min(
      4.1 + 4.4 * fbm(a * 7, 21.5, 2, 7) + 1.3 * noise(a * 22, 5.5, 22) + 2.6 * Math.exp(-((((a - 0.5) * WIDE + 7.5) / 4.2) ** 2)),
      along((a - 0.5) * WIDE, 1) - 1.3,
    ) +
    0.12 * fbm(a * 190, 8, 3, 190),
  (a) => 1.1 + 2.1 * fbm(a * 10, 33.5, 2, 10) + 0.5 * noise(a * 31, 2.5, 31) + 0.08 * fbm(a * 190, 5, 3, 190),
];
// How far a slope comes towards us, t studs below the crest: broad folds that run down and bend on the way, with smaller ones on them
const slope = (a, t, i) => {
  const n = [17, 14, 17][i],
    warp = fbm(a * 9, t * 0.075 + i * 7, 3, 9),
    p = a * n + t * (0.035 + 0.05 * noise(a * 5, i + 0.5, 5)) + 0.8 * warp,
    v = noise(p, t * 0.05 + i * 5.3, n),
    m = noise(3 * p + 1.2 * warp, t * 0.1 + 9 + i, 3 * n),
    k = noise(8 * p + 2 * m, t * 0.26 + 4 + i, 8 * n);
  return [0.72 - 1.35 * Math.sqrt(v * v + 0.03) + 0.34 * m + 0.11 * k, p, n];
};

function paint(x0, x1, over, out) {
  // Stones, p along the wall and q up it, in studs
  const stones = (p, q, id) => {
    const row = Math.floor(q / 1.2),
      x = p / 2.5 + 0.5 * (row & 1),
      i = Math.floor(x),
      f = x - i,
      g = q / 1.2 - row,
      tone = cell(i + id * 97, row + id),
      gap = st(0, 0.1, f) * st(1, 0.9, f) * st(0, 0.17, g) * st(1, 0.83, g),
      k = (0.9 + 0.17 * fbm(p * 1.4 + id, q * 1.4, 3)) * lerp(0.58, 1, gap);
    return mix([0.6, 0.49, 0.28], [0.82, 0.7, 0.44], 0.5 + 0.5 * tone).map((v) => v * k);
  };
  // Long streaks of cloud, all side by side high up, so they seem to fan out from one point behind the hills. Seen the other way
  // they run together in the same way, and that closes the picture
  const sky = (x, y) => {
    let th = (x + 6) / FAR;
    th -= Math.PI * Math.round(th / Math.PI);
    const m = Math.max(0, y - EYE) / FAR,
      far = 1 / (m + 0.16),
      u = Math.sin(th) * far,
      v = Math.cos(th) * far,
      w = 0.5 + 0.5 * st(0, 0.5, Math.PI / 2 - Math.abs(th)),
      streaks = (u, v) => {
        const b = fbm(u * 1.5 + 93.9 + 0.4 * noise(u * 0.8, v * 0.2), v * 0.16 + 8, 3),
          c = fbm(u * 3.1 + 1.6 * b, v * 0.2 + 4, 3),
          d = noise(u * 11 + 3 * b, v * 0.3 + 9);
        return 0.8 * b + 0.75 * c + 0.12 * d;
      },
      s = w * streaks(u, v) + (1 - w) * streaks(-u, -v),
      c = mix(mix([0.84, 0.96, 0.985], [0.5, 0.85, 0.955], st(0.02, 0.3, m)), [0.2, 0.7, 0.915], st(0.2, 0.75, m));
    return mix(c, [0.985, 0.995, 1], st(-0.2, 0.5, s + 0.26 * (1 - st(0, 0.2, m))) * (0.95 - 0.2 * st(0.3, 0.8, m)));
  };
  // One mountain in the soft style of the boxes: streaks that run downhill, and a pale rim on the ridge
  const peak = (c, x, y, [mx, my, ml, mr, haze], id) => {
    let dx = x - mx;
    dx -= WIDE * Math.round(dx / WIDE);
    const tall = my + 1,
      down = my - y,
      u = Math.abs(dx) / ((dx < 0 ? ml : mr) * tall);
    if (down < -0.1 || u > 1.5) return c;
    const sh = (fbm(dx / (tall * 0.34) + id, id * 0.7, 3) - fbm(id, id * 0.7, 3)) * 0.42,
      edge = tall * Math.max(-0.03, Math.sqrt(u * u + 0.0004) - 0.02 + sh * st(0.0, 0.3, u)),
      solid = st(-0.05, 0.05, down - edge);
    if (!solid) return c;
    const dy = Math.max(0, down),
      far = dy / tall,
      bend = 0.75 * fbm(dx / (tall * 0.42) + id, dy / (tall * 0.3) + 3, 4),
      a = dx / (dy + tall * 0.13) + bend,
      big = noise(a * 1.6 + id, far * 1.6 + id),
      fo = noise(a * 4.2 + id * 3, far * 3 + 9),
      fine = noise(a * 10 + id * 5, far * 6 + 5),
      hair = noise(a * 24 + id * 2, far * 9 + 1),
      light =
        0.5 +
        0.34 * Math.tanh(a * 1.9) +
        0.34 * big +
        0.4 * fo * st(0.0, 0.12, far) +
        0.28 * fine * st(0.02, 0.2, far) +
        0.14 * hair * st(0.05, 0.25, far),
      rim = Math.exp(-(down - edge) / (tall * 0.03 + 0.05)) * 0.34,
      v = st(-0.12, 1.12, light + rim + 0.15 * st(0.5, 1, far));
    let s = mix([0.4, 0.47, 0.7], [0.62, 0.68, 0.87], st(0, 0.45, v));
    s = mix(s, [0.96, 0.965, 0.995], st(0.45, 0.95, v));
    return mix(c, mix(s, [0.8, 0.9, 0.96], cl(haze + 0.45 * st(0.35, 1.05, far))), solid);
  };
  for (let px = x0; px < x1; px++)
    for (let sx = 0; sx < over; sx++) {
      const x = ((px + (sx + 0.5) / over) / W - 0.5) * WIDE,
        a = x / WIDE + 0.5,
        th = x / FAR,
        [top, rw, len, turn] = [0, 1, 2, 3].map((k) => line(a, k)),
        sin = Math.sin(th),
        cos = Math.cos(th);
      // the wall: its direction here, and where its face is
      const l = Math.hypot(turn, rw),
        nr = -rw / l, // its face looks this much away from us (less than 0: towards us),
        nt = turn / l, // and this much to the right
        face = rw - 2.6 / Math.max(0.35, -nr),
        merlon = (len / 5) % 1 > 0.42 ? 1.5 : 0,
        rows = ROWS.map((f) => f(a));
      for (let py = 0; py < H; py++)
        for (let sy = 0; sy < over; sy++) {
          const y = LOW + ((py + (sy + 0.5) / over) / H) * TALL,
            m = (y - EYE) / FAR;
          let c = null,
            soft = 1,
            dist = Infinity,
            n = null,
            lit = null;
          // the row of hills in front at this height
          const i = y < rows[2] ? 2 : y < rows[1] ? 1 : y < rows[0] ? 0 : -1;
          const up = EYE + m * face - top;
          if (i < 0 && up < 9.4 + merlon && up > -14) {
            dist = face;
            n = [nt, 0, -nr]; // to the right, up, towards us
            c = stones(len, up + 30, 3);
            const k = (up > 8.5 ? 1.14 : 1) * (Math.abs(up - 8.6) < 0.3 ? 0.7 : 1) * lerp(0.6, 1, st(-0.5, 2.8, up));
            c = c.map((v) => v * k);
          }
          BOXES.forEach(([tx, tw, tt, tu, low], j) => {
            const ta = tx / FAR;
            if (i >= 0 || Math.abs(th - ta) > 0.3) return;
            // seen from above, in the tower's own directions: along its front, up, and out of its front
            const tr = line(tx / WIDE + 0.5, 1) - 2,
              ty = line(tx / WIDE + 0.5, 0),
              f = [-Math.sin(ta) * Math.cos(tu) + Math.cos(ta) * Math.sin(tu), Math.cos(ta) * Math.cos(tu) + Math.sin(ta) * Math.sin(tu)], // x, z
              s = [f[1], -f[0]],
              o = [-Math.sin(ta) * tr, Math.cos(ta) * tr],
              L = [o[0] * s[0] + o[1] * s[1], EYE - ty, o[0] * f[0] + o[1] * f[1]],
              D = [sin * s[0] - cos * s[1], m, sin * f[0] - cos * f[1]],
              h = [tw / 2, 0, tw * 0.4],
              t = [0, 2].map((k) => [(-Math.sign(D[k]) * h[k] - L[k]) / D[k], (Math.sign(D[k]) * h[k] - L[k]) / D[k]]),
              go = Math.max(t[0][0], t[1][0]);
            if (go > Math.min(t[0][1], t[1][1]) || go >= dist) return;
            const front = t[1][0] > t[0][0],
              hy = L[1] + D[1] * go,
              half = front ? h[0] : h[2],
              e = (front ? L[0] + D[0] * go : L[2] + D[2] * go) + half;
            if (hy < low || hy > tt || (hy > tt - 1.6 && (e / 2.9) % 1 > 0.6)) return;
            dist = go;
            c = stones(e + 40 * j + (front ? 0 : 20), hy + 40, 11 + j);
            const k = (Math.abs(hy - (tt - 2.2)) < 0.36 ? 1.2 : 1) * (hy < tt - 2.56 && hy > tt - 3.1 ? 0.58 : 1);
            c = c.map((v) => v * k);
            const w3 = front ? f : s.map((v) => -Math.sign(D[0]) * v); // out of the side we see
            n = [w3[0] * cos + w3[1] * sin, 0, -w3[0] * sin + w3[1] * cos];
            // windows with a round top
            const many = Math.round((half * 2) / 2.8),
              wide = (half * 2) / many,
              wx = (e % wide) - wide / 2,
              wi = Math.floor(e / wide),
              wy = hy - (tt - 7.4);
            if (low < 0 && wi > 0 && wi < many - 1 && ((Math.abs(wx) < 0.74 && wy > 0 && wy < 1.8) || Math.hypot(wx, wy - 1.8) < 0.74)) {
              c = [0.04, 0.028, 0.02];
              lit = [1, 1, 1];
            }
          });
          if (n) {
            soft = 0.35;
            const d = Math.max(0, n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2]);
            lit ||= [1.3 * d + 0.27, 1.235 * d + 0.3, 1.09 * d + 0.37];
            c = mix(
              c.map((v, i) => v * lit[i]),
              [0.72, 0.83, 0.88],
              cl(0.0011 * (dist - 110)),
            );
          } else if (i >= 0) {
            // the hills: brown earth with moss on it, in soft strokes that run downhill, and deep shadow between the folds
            const t = rows[i] - y,
              e = 0.14,
              [h, p, q] = slope(a, t, i),
              deep = [4.2, 4.6, 3.4][i],
              hx = (deep * (slope(a + e / WIDE, t, i)[0] - slope(a - e / WIDE, t, i)[0])) / (2 * e),
              ht = (deep * (slope(a, t + e, i)[0] - slope(a, t - e, i)[0])) / (2 * e),
              nn = norm([-hx, 0.75 + ht, 1]),
              d = Math.max(0, nn[0] * SUN[0] + nn[1] * SUN[1] + nn[2] * SUN[2]),
              s1 = fbm(7 * p, t * 0.45 + i * 3, 3, 7 * q),
              s2 = fbm(a * 46 + 0.5 * s1, t * 0.16 + 7 + i * 11, 3, 46),
              foot = i < 2 ? st(-0.2, 4.2, y - rows[i + 1]) : st(-3.5, 2, y), // dark where the next row stands in front
              k = lerp(0.2, 1, st(-0.42, 0.4, h)) * lerp(0.42, 1, foot),
              b = 1.5 * d + 0.5 * Math.exp(-t / 0.35) * st(-0.2, 0.5, h),
              w = 0.34 + 0.16 * nn[1],
              earth = mix([0.2, 0.115, 0.07], [0.44, 0.29, 0.175], 0.5 + 0.9 * s1),
              moss = mix([0.13, 0.165, 0.065], [0.32, 0.375, 0.16], 0.5 + 0.9 * s1);
            c = mix(earth, moss, st(-0.12, 0.5, 0.8 * s2 + 0.5 * h - 0.06 + 0.12 * s1) * 0.92);
            c = [c[0] * k * (b + 0.9 * w), c[1] * k * (0.94 * b + w), c[2] * k * (0.82 * b + 1.15 * w)];
            c = mix(c, [0.55, 0.66, 0.74], [0.11, 0.045, 0.02][i]);
          } else {
            // the sky, closed at the seam, and the mountains
            c = sky(x, y);
            if (y < 24) PEAKS.forEach((p, i) => (c = peak(c, x, y, p, i * 10.1 + 7)));
          }
          const o = (py * W + px) * 4,
            k = 1 / (over * over);
          out[o] += c[0] * k;
          out[o + 1] += c[1] * k;
          out[o + 2] += c[2] * k;
          out[o + 3] += soft * k;
        }
    }
}

// ---------- the dirt ----------
// Loose crumbs of every size, each with its own shape and colour, piled on each other; the gaps between them are dark. Repeats on all sides.
function dirt(n, colour, relief) {
  const S = 12, // studs
    h = new Float32Array(n * n),
    tone = new Float32Array(n * n),
    // noise that repeats in both directions
    both = (x, y, w) => {
      const v = ((y % w) + w) % w,
        k = st(w - 1, w, v);
      return noise(x, v, w) * (1 - k) + noise(x, v - w, w) * k;
    },
    // how many across, how high, how much of them is there
    SIZES = [
      [17, 0.15, 0.2],
      [36, 0.12, 0.55],
      [74, 0.08, 0.85],
      [140, 0.05, 0.95],
      [240, 0.03, 1],
    ];
  for (let py = 0; py < n; py++)
    for (let px = 0; px < n; px++) {
      const x = px / n,
        y = py / n,
        wx = 0.012 * both(x * 24, y * 24, 24) + 0.005 * both(x * 70, y * 70 + 3, 70),
        wy = 0.012 * both(x * 24 + 9, y * 24 + 5, 24) + 0.005 * both(x * 70 + 5, y * 70 + 8, 70);
      let top = 0.05 * both(x * 6, y * 6, 6),
        c = 0.1;
      SIZES.forEach(([m, high, much], k) => {
        const u = (x + wx) * m,
          v = (y + wy) * m,
          i = Math.floor(u),
          j = Math.floor(v);
        for (let b = -1; b < 2; b++)
          for (let a = -1; a < 2; a++) {
            const p = (((i + a) % m) + m) % m,
              q = (((j + b) % m) + m) % m,
              r = (s) => 0.5 + 0.5 * cell(p * 3 + k * 1013 + s * 57, q * 5 + s * 311 + k);
            if (r(1) > much) continue;
            const dx = u - i - a - 0.2 - 0.6 * r(2),
              dy = v - j - b - 0.2 - 0.6 * r(3),
              w = r(4) * 2 * Math.PI;
            let d = 0; // a flake with five corners
            for (let s = 0; s < 5; s++) {
              const z = w + s * 1.257 + 0.5 * (r(10 + s) - 0.5);
              d = Math.max(d, (dx * Math.cos(z) + dy * Math.sin(z)) / (0.2 + 0.36 * r(20 + s)));
            }
            if (d > 1) continue;
            const lean = (dx * (r(8) - 0.5) + dy * (r(5) - 0.5)) * 1.1,
              e = high * ((0.35 + 0.7 * r(7)) * Math.min(1, 2.6 * (1 - d)) ** 0.8 + lean) + 0.05 * high * both(x * 420, y * 420, 420);
            if (e > top) {
              top = e;
              c = 0.1 + 0.8 * r(9) ** 1.7 + 0.1 * (k > 2) + 0.1 * both(x * 300 + k, y * 300, 300);
            }
          }
      });
      h[py * n + px] = top;
      tone[py * n + px] = c;
    }
  const at = (x, y) => h[((y + n) % n) * n + ((x + n) % n)],
    px = S / n;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const o = y * n + x,
        a = at(x, y);
      let gap = 0; // how deep this point lies among its neighbours
      for (let i = 0; i < 16; i++) {
        const w = i * 2.4,
          r = 1.5 + i * 0.9;
        gap += Math.max(0, at(x + Math.round(r * Math.cos(w)), y + Math.round(r * Math.sin(w))) - a) / 16;
      }
      const open = 1 / (1 + 30 * gap),
        k = (0.42 + 0.58 * open) * (0.86 + 0.28 * st(0, 0.16, a)),
        c = mix(mix([0.14, 0.075, 0.052], [0.37, 0.235, 0.17], st(0.05, 0.5, tone[o])), [0.6, 0.43, 0.33], st(0.5, 1, tone[o]));
      for (let i = 0; i < 3; i++) colour[o * 3 + i] = cl(c[i] * k * open ** 0.5, 0, 1) * 255;
      const q = norm([-(at(x + 1, y) - at(x - 1, y)) / (2 * px), (at(x, y + 1) - at(x, y - 1)) / (2 * px), 1.1]);
      for (let i = 0; i < 3; i++) relief[o * 3 + i] = (q[i] * 0.5 + 0.5) * 255;
    }
}

// A soft brush: every point takes the calmest of eight neighbourhoods, which flattens small detail and keeps the edges
function brush(y0, y1, pic, done) {
  const kernel = (size) => {
    const list = [];
    for (let y = -6; y <= 6; y++)
      for (let x = -6; x <= 6; x++) {
        const l = Math.hypot(x, y);
        for (let k = 0; l < size + 0.01 && k < 8; k++) {
          const t = (k * Math.PI) / 4,
            e = Math.exp((-l * l) / (size * size)) * Math.max(0, (l < 0.5 ? 1 : (x * Math.cos(t) + y * Math.sin(t)) / l) - 0.7);
          if (e > 0.001) list.push([x, y, k * 7, e]);
        }
      }
    return [Int8Array.from(list.flatMap((q) => q.slice(0, 3))), Float32Array.from(list.map((q) => q[3]))];
  };
  const broad = kernel(5.2),
    fine = kernel(1.5),
    M = new Float64Array(56);
  for (let y = y0; y < y1; y++)
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 4,
        [at, e] = pic[o + 3] > 0.7 ? broad : fine;
      M.fill(0);
      for (let i = 0; i < e.length; i++) {
        const s = (cl(y + at[i * 3 + 1], 0, H - 1) * W + ((x + at[i * 3] + W) % W)) * 4,
          k = at[i * 3 + 2],
          w = e[i];
        M[k] += w;
        for (let j = 0; j < 3; j++) {
          const v = pic[s + j];
          M[k + 1 + j] += w * v;
          M[k + 4 + j] += w * v * v;
        }
      }
      let t = 0;
      const c = [0, 0, 0];
      for (let k = 0; k < 56; k += 7) {
        let d = 0;
        for (let j = 0; j < 3; j++) d += Math.abs(M[k + 4 + j] / M[k] - (M[k + 1 + j] / M[k]) ** 2);
        const q = 1 / (1 + (600 * d) ** 3);
        for (let j = 0; j < 3; j++) c[j] += (M[k + 1 + j] / M[k]) * q;
        t += q;
      }
      const grain = (cell(x, y) * 0.5 + 0.5 * cell(x + 991, y)) * 0.8; // a trace of it, so soft gradients show no bands
      for (let j = 0; j < 3; j++) done[(y * W + x) * 3 + j] = cl((c[j] / t) * 255 + grain, 0, 255);
    }
}

function png(file, w, h, rgb, upside) {
  const crc = Int32Array.from({ length: 256 }, (_, n) => {
      for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
      return n;
    }),
    chunk = (type, data) => {
      const b = Buffer.concat([Buffer.alloc(4), Buffer.from(type), data, Buffer.alloc(4)]);
      b.writeUInt32BE(data.length);
      let c = -1;
      for (let i = 4; i < b.length - 4; i++) c = crc[(c ^ b[i]) & 255] ^ (c >>> 8);
      b.writeInt32BE(~c, b.length - 4);
      return b;
    },
    rows = Buffer.alloc((w * 3 + 1) * h),
    head = Buffer.alloc(13);
  for (let y = 0; y < h; y++) {
    const from = upside ? h - 1 - y : y;
    rows.set(rgb.subarray(from * w * 3, (from + 1) * w * 3), y * (w * 3 + 1) + 1);
  }
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 2, 0, 0, 0], 8);
  fs.writeFileSync(
    file,
    Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', head),
      chunk('IDAT', zlib.deflateSync(rows, { level: 4 })),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  );
}

if (isMainThread && /png$/.test(process.argv[3])) {
  const n = 1024,
    [colour, relief] = [0, 1].map(() => new Uint8Array(n * n * 3));
  dirt(n, colour, relief);
  png(process.argv[2], n, n, colour);
  png(process.argv[3], n, n, relief);
} else if (isMainThread) {
  const [, , file = 'junchi.png', fast] = process.argv,
    share = (n) => new Float32Array(new SharedArrayBuffer(n * 4)),
    pic = share(W * H * 4),
    done = new Uint8Array(new SharedArrayBuffer(W * H * 3)),
    crew = Math.max(2, Math.min(12, os.cpus().length - 4)),
    parts = 48;
  const team = Array.from({ length: crew }, () => new Worker(new URL(import.meta.url), { workerData: { pic, done, over: fast ? 1 : 2 } }));
  // one kind of work after the other, in slices of the picture
  for (const job of ['paint', 'brush']) {
    let next = 0;
    await Promise.all(
      team.map(
        (w) =>
          new Promise((ok, no) => {
            w.removeAllListeners();
            const go = () => (next < parts ? w.postMessage([job, next++ / parts, next / parts]) : ok());
            w.on('message', go);
            w.on('error', no);
            go();
          }),
      ),
    );
  }
  for (const w of team) w.terminate();
  png(file, W, H, done, true);
} else {
  const { pic, done, over } = workerData;
  parentPort.on('message', ([job, from, to]) => {
    if (job === 'paint') paint(Math.round(from * W), Math.round(to * W), over, pic);
    if (job === 'brush') brush(Math.round(from * H), Math.round(to * H), pic, done);
    parentPort.postMessage(0);
  });
}
