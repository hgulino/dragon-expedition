// Paints the landscape of the Temple of Mount Everest, after the front page of the instructions of set 7417.
//   node tools/everest-backdrop.mjs backdrop.png         what stands behind the place: a cyan sky, icy mountains with deep blue shadows, and below them
//                                                        dark walls of rock that the snow runs down in long tongues, grey rubble and patches of snow
//   node tools/everest-backdrop.mjs rubble.png relief.png  grey rubble, a tile of 7 x 7 studs. Its relief is the same as that of the dirt of Jun-Chi
// The backdrop goes half way round the place and closes on itself, so two of them go all the way round. Everything in it is measured like on the
// stage: it hangs 47.6 studs away from an eye 5.4 studs above the ground. Saved as WebP they are public/art/bg/everest.webp and rubble.webp.
import { isMainThread } from 'node:worker_threads';
import { cl, st, lerp, mix, grain, crumbs, png, picture, help } from './paint.mjs';

const W = 4096,
  H = 1200,
  FAR = 47.6,
  EYE = 5.4,
  WIDE = Math.PI * FAR, // studs across
  TALL = (WIDE * H) / W,
  LOW = -6, // studs: the lower edge
  FOOT = 2; // studs: where the mountains stand
const { cell, noise, fbm } = grain(20030717);
// The mountains, from back to front: [studs to the right, how high, half the width of the foot for every stud of height, to the left and right, haze,
// where the ridge comes down that parts the lit side from the one in the shade: less than 0 is to the left, then its shoulder, which keeps it from
// being a cone: how far out (1 = at the foot, less than 0 is to the left), and how much it sticks out]
const PEAKS = [
  [-62, 21.5, 1.9, 1.6, 0.26, -0.5, 0.45, 0.15],
  [-33, 24.5, 1.5, 2.0, 0.26, 0.5, 0.46, 0.18],
  [-6, 19.5, 1.7, 1.5, 0.26, -0.45, -0.42, 0.13],
  [24, 25.5, 2.0, 1.5, 0.26, 0.55, -0.42, 0.19],
  [51, 20.5, 1.5, 2.1, 0.26, -0.5, 0.46, 0.16],
  [-49, 16.2, 2.3, 2.0, 0.05, 0.5, -0.44, 0.16],
  [-21, 14.2, 2.2, 1.8, 0.05, -0.45, 0.4, 0.13],
  [4, 17.6, 1.8, 2.4, 0.05, 0.5, 0.45, 0.18],
  [36, 15.4, 2.3, 2.0, 0.05, -0.5, -0.4, 0.15],
  [66, 17, 2.0, 2.4, 0.05, 0.5, 0.36, 0.1],
];
const DEEP = [0.07, 0.24, 0.6],
  BLUE = [0.3, 0.57, 0.86],
  PALE = [0.66, 0.855, 0.96],
  SNOW = [0.985, 0.995, 1];

function paint(x0, x1, over, out) {
  const sky = (a, y) => {
    const m = Math.max(0, y - EYE),
      c = mix(mix([0.8, 0.935, 0.965], [0.5, 0.855, 0.95], st(4, 15, m)), [0.29, 0.765, 0.92], st(13, 30, m)),
      w = 0.35 * noise(a * 6, y * 0.05, 6),
      s = fbm(a * 9 + 0.02 * y, y * 0.16 + w, 4, 9) + 0.5 * fbm(a * 22 + 0.05 * y, y * 0.5 + 9 + 2 * w, 3, 22);
    return mix(c, [0.99, 1, 1], st(0.0, 0.75, s) * (0.8 - 0.3 * st(8, 24, m)));
  };
  // One mountain. Everything on it runs downhill from the summit: a is the way down, like the spokes of a wheel, far is how far down (0 to 1)
  const peak = (c, x, y, [mx, my, ml, mr, haze, ridge, arm, more], id) => {
    let dx = x - mx;
    dx -= WIDE * Math.round(dx / WIDE);
    const tall = my - FOOT,
      down = my - y,
      u = Math.abs(dx) / ((dx < 0 ? ml : mr) * tall);
    if (down < -0.1 || u > 1.6) return c;
    // the outline: blunt and lopsided, with broad shoulders
    const sh = (fbm(dx / (tall * 0.5) + id, id * 0.7, 4) - fbm(id, id * 0.7, 4)) * 0.44,
      slope = Math.sqrt(u * u + 0.0009) - 0.03,
      most = 0.42 * slope + 1e-6,
      lump = sh * st(0.0, 0.35, u),
      edge =
        tall * (slope + (lump < 0 ? most * Math.tanh(lump / most) : lump) - more * Math.exp(-(((Math.sign(dx) * u - arm) / 0.19) ** 2))),
      solid = st(-0.06, 0.06, down - edge);
    if (!solid) return c;
    const dy = Math.max(0, down),
      far = dy / tall,
      bend = 0.24 * fbm(dx / (tall * 0.55) + id, dy / (tall * 0.5) + 3, 3),
      a = dx / (dy + tall * 0.2) + bend,
      big = noise(a * 1.6 + id, far * 0.8 + id),
      fo = noise(a * 4.6 + id * 3, far * 1.3 + 9),
      fine = noise(a * 12 + id * 5, far * 2.4 + 5),
      hair = noise(a * 29 + id * 2, far * 4 + 1),
      // the ridge that comes down from the summit in a few bends; left of it the mountain lies in the shade
      zig = ridge + 0.5 * noise(far * 2.6 + id * 1.7, id) + 0.24 * noise(far * 7 + id, 4.4) + 0.1 * noise(far * 17 + id, 7.4),
      side = a - zig,
      shade = st(0.035, -0.045, side) * st(-1.15, -0.7, side + 0.5 * fo + 0.3 * fine) * st(0.66, 0.36, far + 0.2 * fo + 0.16 * fine),
      // smaller ones further down, each behind a ridge of its own
      z2 = zig + 0.85 + 0.5 * noise(far * 3.3 + id * 0.3, id + 5) + 0.14 * noise(far * 13 + id, 2.4),
      two = st(0.03, -0.03, a - z2) * st(-0.52, -0.2, a - z2 + 0.25 * fine) * st(0.14, 0.26, far) * st(0.74, 0.5, far + 0.2 * fo),
      z3 = zig - 1.05 + 0.5 * noise(far * 2.9 + id * 0.9, id + 8) + 0.14 * noise(far * 12 + id, 3.4),
      three = st(0.03, -0.03, a - z3) * st(-0.5, -0.2, a - z3 + 0.25 * fine) * st(0.2, 0.32, far) * st(0.7, 0.45, far + 0.2 * fo),
      dark = Math.max(shade, 0.85 * two, 0.8 * three),
      rim = Math.exp(-(down - edge) / (tall * 0.014 + 0.04)),
      light =
        0.62 +
        0.16 * Math.tanh(side * 1.4) +
        0.2 * big +
        0.42 * fo * st(0, 0.16, far) +
        0.34 * fine * st(0.03, 0.2, far) +
        0.2 * hair * st(0.05, 0.25, far);
    let s = mix(mix(BLUE, PALE, st(0.02, 0.44, light)), SNOW, st(0.4, 0.86, light));
    s = mix(
      s,
      mix(haze > 0.1 ? [0.16, 0.46, 0.8] : DEEP, BLUE, cl(0.16 + 0.3 * big + 0.34 * fo + 0.2 * fine + 0.7 * st(0.15, 0.6, far))),
      0.95 * dark,
    );
    s = mix(s, [0.93, 0.975, 1], 0.7 * rim);
    s = mix(s, [0.62, 0.87, 0.97], cl(haze + 0.15 * st(0.3, 1, far)));
    // its foot: dark rock, and the snow comes down over it in long pointed tongues
    const thin = noise(a * 21 + id * 7, far * 1.8 + 2),
      teeth = 4.2 * Math.abs(fo) + 4.4 * Math.abs(fine) + 3.4 * Math.abs(thin) + 1.6 * Math.abs(hair),
      line = 3.7 + 1.4 * noise((x / WIDE) * 14, 3.3, 14) + 8 * (1 - Math.exp(-teeth / 8)) + 1.1 * big,
      rock = st(-0.9, 0.9, line - y);
    if (rock) {
      const low = cl((7.4 - y) / 4),
        frost = cl(0.36 + 0.55 * thin + 0.5 * hair + 0.35 * fine),
        r = mix([0.02, 0.035, 0.06], [0.46, 0.58, 0.68], frost * (0.8 - 0.7 * low));
      s = mix(s, r, rock * 0.97);
    }
    return mix(c, s, solid);
  };
  // What lies in front of the mountains: rubble and patches of snow, as far as the eye sees, and the same seen the other way, which closes the picture
  const patch = (x, z) => fbm(x * 0.055 + 3.7, z * 0.08 + 8.1, 3) + 0.2 * noise(x * 0.3, z * 0.3);
  const crest = (a) => 3.0 + 0.8 * fbm(a * 9, 4.5, 2, 9) + 0.12 * fbm(a * 160, 3, 3, 160),
    heap = (a) => 1.5 + 0.9 * fbm(a * 12, 21.5, 2, 12) + 0.1 * fbm(a * 190, 8, 3, 190);
  for (let px = x0; px < x1; px++)
    for (let sx = 0; sx < over; sx++) {
      const x = ((px + (sx + 0.5) / over) / W - 0.5) * WIDE,
        a = x / WIDE + 0.5,
        th = x / FAR,
        w = 0.5 + 0.5 * st(0, 0.5, Math.PI / 2 - Math.abs(th)),
        top = crest(a),
        mid = heap(a);
      for (let py = 0; py < H; py++)
        for (let sy = 0; sy < over; sy++) {
          const y = LOW + ((py + (sy + 0.5) / over) / H) * TALL;
          let c,
            soft = 1;
          if (y > top) {
            c = sky(a, y);
            if (y < 28) PEAKS.forEach((p, j) => (c = peak(c, x, y, p, j * 10.1 + 7)));
          } else {
            const back = y > mid,
              r = (FAR * (EYE - LOW)) / Math.max(1.6, EYE - y + (back ? 0.7 : 0)) / 2,
              gx = r * Math.sin(th),
              gz = r * Math.cos(th),
              v = (w * patch(gx, gz) + (1 - w) * patch(-gx, -gz)) / Math.hypot(w, 1 - w) + (back ? 0.02 : 0.05),
              n = back ? 1 : 0.7,
              lump = fbm(a * Math.round(90 / n), y * (1.9 / n) + 7, 3, Math.round(90 / n)),
              bits = noise(a * Math.round(360 / n), y * (5.5 / n) + 3, Math.round(360 / n)),
              grit = noise(a * Math.round(950 / n), y * (12 / n) + 5, Math.round(950 / n)),
              snow = st(-0.02, 0.15, v + 0.05 * bits),
              k = back
                ? lerp(1.15, 0.72, st(0, 1.2, top - y)) * lerp(0.6, 1, st(-0.1, 0.8, y - mid))
                : lerp(1.2, 0.85, st(0, 1.4, mid - y)),
              stone = mix([0.14, 0.18, 0.19], [0.52, 0.59, 0.6], cl(0.42 + 0.5 * lump + 0.36 * bits + 0.3 * grit)).map((q) => q * k),
              white = mix([0.6, 0.81, 0.93], SNOW, st(-0.15, 0.4, v + 0.35 * lump));
            c = mix(mix(stone, white, snow), [0.62, 0.78, 0.87], back ? 0.16 : 0.05);
            soft = 0.35 + 0.65 * snow;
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

if (!isMainThread) help(W, H, cell, paint);
else if (/png$/.test(process.argv[3])) {
  const n = 1024,
    [colour, relief] = [0, 1].map(() => new Uint8Array(n * n * 3)),
    stone = (t) => mix(mix([0.13, 0.165, 0.175], [0.33, 0.385, 0.39], st(0.05, 0.5, t)), [0.66, 0.72, 0.72], st(0.5, 1, t));
  crumbs(grain(20030413), n, colour, relief, stone);
  png(process.argv[2], n, n, colour);
  png(process.argv[3], n, n, relief);
} else await picture(import.meta.url, W, H, process.argv[2] || 'everest.png', process.argv[3]);
