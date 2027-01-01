// What the painters of the landscapes have in common: soft noise, crumbs for the ground, a brush, and a crew that shares the work.
import fs from 'node:fs';
import os from 'node:os';
import zlib from 'node:zlib';
import { Worker, parentPort, workerData } from 'node:worker_threads';

export const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v),
  st = (a, b, v) => {
    const t = cl((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  },
  lerp = (a, b, t) => a + (b - a) * t,
  mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export function norm(v) {
  const l = Math.hypot(...v);
  return v.map((x) => x / l);
}
// Noise that always comes out the same for the same number
export function grain(seed) {
  // Smooth noise, about -1 to 1. w: repeats after so many steps sideways (0: never)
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
  return { cell, noise, fbm };
}

// ---------- the dirt ----------
// Loose crumbs of every size, each with its own shape and colour, piled on each other; the gaps between them are dark. Repeats on all sides.
export function crumbs({ cell, noise }, n, colour, relief, tint) {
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
        c = tint(tone[o]);
      for (let i = 0; i < 3; i++) colour[o * 3 + i] = cl(c[i] * k * open ** 0.5, 0, 1) * 255;
      const q = norm([-(at(x + 1, y) - at(x - 1, y)) / (2 * px), (at(x, y + 1) - at(x, y - 1)) / (2 * px), 1.1]);
      for (let i = 0; i < 3; i++) relief[o * 3 + i] = (q[i] * 0.5 + 0.5) * 255;
    }
}

// ---------- the brush ----------
// A soft brush: every point takes the calmest of eight neighbourhoods, which flattens small detail and keeps the edges
function brush(W, H, cell, y0, y1, pic, done) {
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

export function png(file, w, h, rgb, upside) {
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

// ---------- the crew ----------
// Paints a picture of W x H with everybody the computer has. url: the module that paints; in its helpers it has to call help().
export async function picture(url, W, H, file, fast) {
  const share = (n) => new Float32Array(new SharedArrayBuffer(n * 4)),
    pic = share(W * H * 4),
    done = new Uint8Array(new SharedArrayBuffer(W * H * 3)),
    crew = Math.max(2, Math.min(12, os.cpus().length - 4)),
    parts = 48;
  const team = Array.from({ length: crew }, () => new Worker(new URL(url), { workerData: { pic, done, over: fast ? 1 : 2 } }));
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
}
// paint(x0, x1, over, out) adds red, green, blue and "how soft" (0 to 1) of every point between two columns; row 0 is the lowest
export function help(W, H, cell, paint) {
  const { pic, done, over } = workerData;
  parentPort.on('message', ([job, from, to]) => {
    if (job === 'paint') paint(Math.round(from * W), Math.round(to * W), over, pic);
    if (job === 'brush') brush(W, H, cell, Math.round(from * H), Math.round(to * H), pic, done);
    parentPort.postMessage(0);
  });
}
