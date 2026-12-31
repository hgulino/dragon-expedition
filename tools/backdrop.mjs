// Paints backdrops in the "Soft Matte" style of the 2003 boxes: a few big rounded shapes, soft streaks that run downhill, a pale rim on every ridge,
// haze towards the bottom, no hard edges and no small detail, so that whatever stands in front stays easy to read.
//   node tools/backdrop.mjs <layer> <folder>     layers: sky far mid near crag cloud. Writes a PNG that tiles sideways.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const [, , name, dir = '.'] = process.argv;
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  st = (a, b, v) => {
    const t = cl((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  },
  mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
let seed = [...name].reduce((s, c) => s * 31 + c.charCodeAt(0), 17) | 0;
const R = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  },
  between = (a, b) => a + (b - a) * R();
// smooth noise, about -1 to 1. wrap: repeats after so many steps sideways
const TAB = Float32Array.from({ length: 65536 }, () => R() * 2 - 1),
  cell = (i, j, wrap) => TAB[(((wrap ? ((i % wrap) + wrap) % wrap : i) * 131 + j * 7919) >>> 0) & 65535],
  noise = (x, y, wrap = 0) => {
    const i = Math.floor(x),
      j = Math.floor(y),
      f = (t) => t * t * t * (t * (t * 6 - 15) + 10),
      a = f(x - i),
      b = f(y - j),
      l = (p, q, t) => p + (q - p) * t;
    return l(l(cell(i, j, wrap), cell(i + 1, j, wrap), a), l(cell(i, j + 1, wrap), cell(i + 1, j + 1, wrap), a), b);
  },
  fbm = (x, y, n, wrap = 0) => {
    let s = 0,
      a = 1,
      q = 0;
    for (let i = 0; i < n; i++) {
      s += a * noise(x + i * 37 * (wrap ? 0 : 1), y + i * 17.3, wrap);
      q += a;
      a *= 0.5;
      x *= 2;
      y *= 2;
      wrap *= 2;
    }
    return s / q;
  };
// shadow to light, taken from the box of set 7415
const SNOW = [
    [62, 114, 166],
    [104, 158, 205],
    [150, 192, 226],
    [206, 224, 241],
    [246, 246, 252],
  ],
  STONE = [
    [78, 87, 102],
    [94, 102, 117],
    [126, 133, 147],
    [168, 175, 188],
    [218, 225, 236],
  ],
  HAZE = [190, 218, 239];
const ramp = (P, v) => {
  const k = cl(v) * (P.length - 1),
    i = Math.min(P.length - 2, Math.floor(k));
  return mix(P[i], P[i + 1], k - i);
};
// n mountains from back to front. top: how high the summits are (0 = upper edge), wide: half the width of their feet for every unit of height
// foot: where the snow gives way to bare rock on the way down (0 = the summit, 1 = the lower edge); it is the same mountain, not another one in front
const LAY = {
  far: { W: 1536, H: 445, n: 7, top: [0.05, 0.42], step: 0.035, wide: [1.0, 1.5], haze: 0.5, streak: 0.75, foot: 9 },
  mid: { W: 1536, H: 624, n: 7, top: [0.05, 0.42], step: 0.06, wide: [0.8, 1.25], haze: 0.12, streak: 1, foot: 1.0 },
  near: { W: 1536, H: 424, n: 6, top: [0.06, 0.4], step: 0.06, wide: [1.1, 1.7], haze: 0.03, streak: 1, foot: 0.62 },
  crag: { W: 1536, H: 400, n: 5, top: [0.05, 0.3], step: 0.07, wide: [1.1, 1.8], haze: 0, streak: 1, foot: 0.36 },
};
let W, H, out;
if (LAY[name]) {
  const C = LAY[name];
  ({ W, H } = C);
  out = new Float32Array(W * H * 4); // colour already multiplied by how solid it is
  // the first few are the great peaks, spread evenly; smaller ones stand in front of them
  const list = Array.from({ length: C.n }, (_, i) => {
    const big = i < Math.ceil(C.n / 2.4),
      m = Math.ceil(C.n / 2.4);
    return {
      x: big ? ((i + between(0.25, 0.75)) / m) * W : R() * W,
      y: H * (big ? between(C.top[0], C.top[0] + 0.14) : between(C.top[0] + 0.14, C.top[1]) + (i - m) * C.step),
      l: between(...C.wide),
      r: between(...C.wide),
      id: i * 101 + 7,
      blunt: between(0.012, 0.038),
      lit: between(-0.22, 0.2),
      dark: 0,
    };
  });
  for (const m of list) {
    const tall = H - m.y;
    for (let x = 0; x < W; x++) {
      let dx = x - m.x;
      dx -= W * Math.round(dx / W);
      // the outline: steep under the summit, flatter towards the feet, with a shoulder or two
      const side = dx < 0 ? m.l : m.r,
        u = Math.abs(dx) / (side * tall),
        // blunt and lopsided, never a cone: the top is rounded off, and broad shoulders push it out of shape
        shoulder = (fbm(dx / (tall * 0.62) + m.id, m.id * 0.7, 5) - fbm(m.id, m.id * 0.7, 5)) * 0.24,
        drop = Math.max(-0.03, Math.sqrt(u * u + m.blunt * m.blunt) - m.blunt + shoulder * st(0.02, 0.4, u)),
        edge = m.y + tall * drop;
      if (edge > H + 4) continue;
      for (let y = Math.max(0, Math.floor(edge - 3)); y < H; y++) {
        const solid = st(-2, 2, y - edge);
        if (!solid) continue;
        const dy = Math.max(0, y - m.y),
          far = dy / tall,
          // every streak follows the way down from the summit, bending a little on the way
          bend = 0.17 * fbm(dx / (tall * 0.5) + m.id, dy / (tall * 0.45) + 3, 3),
          a = dx / (dy + tall * 0.16) + bend,
          big = noise(a * 1.7 + m.id, far * 0.7 + m.id),
          fold = noise(a * 5.2 + m.id * 3, far * 1.5 + 9),
          fine = noise(a * 13 + m.id * 5, far * 3 + 5),
          hair = noise(a * 31 + m.id * 2, far * 5 + 1),
          grit = fbm(dx / 40 + m.id, dy / 30, 4),
          // light from the upper right: the left side lies in shadow
          light =
            0.5 +
            m.lit +
            0.25 * Math.tanh(a * 1.3) +
            (0.3 * big + 0.34 * fold * st(0.02, 0.2, far) + 0.24 * fine * st(0.05, 0.3, far) + 0.13 * hair * st(0.1, 0.35, far)) * C.streak,
          rim = Math.exp(-(y - edge) / (tall * 0.022 + 2)) * (0.42 - m.dark * 0.7),
          v = st(-0.12, 1.12, light + rim + 0.2 * st(0.55, 1, far));
        let c = mix(ramp(SNOW, v), HAZE, cl(C.haze + st(0.45, 1.05, far) * (C.foot < 1 ? 0.2 : 0.5)));
        // the foot of the mountain: tongues of snow run out between ribs of grey rock, with frost on them
        const low = (y - edge) / (H - edge + 1),
          rock = st(-0.13, 0.2, Math.min(far, low * 1.15) - C.foot + 0.17 * fold + 0.13 * fine + 0.05 * hair + 0.16 * grit),
          rib = 0.4 + 0.22 * fold + 0.3 * fine + 0.2 * hair + 0.5 * grit + 0.12 * Math.tanh(a);
        c = mix(c, ramp(STONE, st(-0.1, 1.15, rib)), rock * 0.94);
        const o = (y * W + x) * 4;
        for (let i = 0; i < 3; i++) out[o + i] = out[o + i] * (1 - solid) + c[i] * solid;
        out[o + 3] = out[o + 3] * (1 - solid) + solid;
      }
    }
  }
  // a last pass with a soft brush
  for (const [ox, oy] of [
    [1, 0],
    [0, 1],
  ]) {
    const src = out.slice(),
      K = [0.36, 0.23, 0.09];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++)
        for (let i = 0; i < 4; i++) {
          let s = 0;
          for (let k = -2; k <= 2; k++) s += K[Math.abs(k)] * src[(cl(y + k * oy, 0, H - 1) * W + ((x + k * ox + W) % W)) * 4 + i];
          out[(y * W + x) * 4 + i] = s;
        }
  }
} else {
  const sky = name === 'sky';
  W = 1024;
  H = sky ? 450 : 180;
  out = new Float32Array(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const u = x / W,
        k = y / H,
        o = (y * W + x) * 4;
      if (sky) {
        const slant = k * 0.7,
          a = fbm((u + slant) * 3, k * 7 + 0.5 * fbm(u * 3, k * 2, 2, 3), 4, 3),
          b = fbm((u + slant * 0.6) * 5, k * 22, 3, 5),
          c = cl(st(-0.3, 0.8, a) * 0.6 + 0.2 * st(-0.4, 0.6, b)),
          base = mix([116, 176, 219], [186, 217, 239], st(0, 0.8, k));
        mix(base, [232, 242, 250], c).forEach((v, i) => (out[o + i] = v));
        out[o + 3] = 1;
      } else {
        const env = Math.sin(Math.PI * k) ** 1.5,
          a = fbm(u * 5, k * 1.7, 5, 5),
          s = cl(st(-0.35, 0.75, a + env * 0.5 - 0.3) * env),
          c = mix([206, 224, 242], [250, 252, 255], cl(0.6 + a * 0.5 - (k - 0.5)));
        c.forEach((v, i) => (out[o + i] = v * s));
        out[o + 3] = s;
      }
    }
}
// PNG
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
  rows = Buffer.alloc((W * 4 + 1) * H),
  head = Buffer.alloc(13);
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 4,
      a = out[o + 3],
      q = y * (W * 4 + 1) + 1 + x * 4;
    for (let i = 0; i < 3; i++) rows[q + i] = a > 0.002 ? cl(out[o + i] / a + (R() - 0.5), 0, 255) : 200; // a trace of grain, so soft gradients show no bands
    rows[q + 3] = Math.round(255 * cl(a));
  }
head.writeUInt32BE(W, 0);
head.writeUInt32BE(H, 4);
head.set([8, 6, 0, 0, 0], 8);
fs.writeFileSync(
  path.join(dir, name + '.png'),
  Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head),
    chunk('IDAT', zlib.deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ]),
);
console.log(name, `${W} x ${H}`);
