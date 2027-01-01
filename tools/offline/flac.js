// Packs a recording (16 bit, one channel) as FLAC, which every browser can play. Nothing is lost by that: the same samples come out again.
// Each sample is guessed from the ones before it, and only how far off the guess was is written down.
const LOOK = 12, // from how many samples back it guesses
  DIGITS = 14; // how exact the weights of the guess are, in bits

// The samples of a WAV file, and how many there are in a second. Nothing for any other kind of file.
export function readWav(b) {
  if (b.toString('latin1', 0, 4) !== 'RIFF') return null;
  let rate = 0;
  for (let o = 12; o + 8 <= b.length; ) {
    const kind = b.toString('latin1', o, o + 4),
      size = Math.min(b.readUInt32LE(o + 4), b.length - o - 8);
    o += 8;
    if (kind === 'fmt ') {
      if (b.readUInt16LE(o) !== 1 || b.readUInt16LE(o + 2) !== 1 || b.readUInt16LE(o + 14) !== 16) return null;
      rate = b.readUInt32LE(o + 4);
    }
    if (kind === 'data') {
      const x = new Int16Array(size >> 1);
      for (let i = 0; i < x.length; i++) x[i] = b.readInt16LE(o + i * 2);
      return { x, rate };
    }
    o += size + (size & 1);
  }
  return null;
}

// ---------- checksums ----------
const table = (poly, bits) =>
  Array.from({ length: 256 }, (_, i) => {
    let c = i << (bits - 8);
    for (let k = 0; k < 8; k++) c = ((c << 1) ^ (c >> (bits - 1) ? poly : 0)) & (2 ** bits - 1);
    return c;
  });
const CRC8 = table(0x07, 8),
  CRC16 = table(0x8005, 16);

class Writer {
  constructor(size) {
    this.b = new Uint8Array(size);
    this.at = 0; // in bits
  }
  put(v, n) {
    while (n > 0) {
      const room = 8 - (this.at & 7),
        k = Math.min(room, n);
      this.b[this.at >> 3] |= ((v >>> (n - k)) & ((1 << k) - 1)) << (room - k);
      this.at += k;
      n -= k;
    }
  }
  // v zeros and a one
  unary(v) {
    this.at += v;
    this.put(1, 1);
  }
  whole() {
    this.at = Math.ceil(this.at / 8) * 8;
    return this.at / 8;
  }
}

// ---------- the guess ----------
// The weights for the samples before, or none if guessing does not help.
function weights(x) {
  const n = x.length,
    w = new Float64Array(n),
    r = new Float64Array(LOOK + 1);
  for (let i = 0; i < n; i++) w[i] = x[i] * (1 - ((2 * i) / (n - 1) - 1) ** 2);
  for (let k = 0; k <= LOOK; k++) for (let i = k; i < n; i++) r[k] += w[i] * w[i - k];
  let a = [],
    left = r[0],
    best = { bits: 0.5 * n * Math.log2(Math.max(left / n, 0.1)), a };
  for (let i = 0; i < LOOK && left > 0; i++) {
    let s = r[i + 1];
    a.forEach((v, j) => (s -= v * r[i - j]));
    const k = s / left;
    a = [...a.map((v, j) => v - k * a[i - 1 - j]), k];
    left *= 1 - k * k;
    const bits = 0.5 * n * Math.log2(Math.max(left / n, 0.1)) + (i + 1) * (DIGITS + 16);
    if (bits < best.bits) best = { bits, a };
  }
  if (!best.a.length) return { c: [], shift: 0 };
  // whole numbers, and what is rounded off one goes to the next
  const shift = Math.min(15, Math.max(0, DIGITS - 2 - Math.floor(Math.log2(Math.max(...best.a.map(Math.abs)))))),
    most = 2 ** (DIGITS - 1) - 1;
  let over = 0;
  const c = best.a.map((v) => {
    over += v * 2 ** shift;
    const q = Math.max(-most, Math.min(most, Math.round(over)));
    over -= q;
    return q;
  });
  return { c, shift };
}

// How many of the bits of each number to write plainly, for groups of numbers of about the same size
function groups(z, skip) {
  const n = z.length + skip;
  let best = null;
  for (let p = 0; p <= 8 && n % 2 ** p === 0 && n / 2 ** p > skip; p++) {
    const size = n / 2 ** p,
      plain = [];
    let bits = 0;
    for (let g = 0; g < 2 ** p; g++) {
      const a = g ? g * size - skip : 0,
        b = (g + 1) * size - skip;
      let sum = 0;
      for (let i = a; i < b; i++) sum += z[i];
      const k = Math.max(0, Math.min(14, Math.round(Math.log2(Math.max((sum / (b - a)) * 0.72, 1e-9)))));
      plain.push(k);
      bits += 4 + (b - a) * (1 + k) + sum / 2 ** k;
    }
    if (!best || bits < best.bits) best = { p, plain, bits, size };
  }
  return best;
}

// spare(i): how many of the lowest bits may be rounded off the samples of piece i. Without it nothing is lost.
export function toFlac(x, rate, { block = 4096, spare = () => 0 } = {}) {
  const out = new Writer(x.length * 4 + 8192);
  for (const v of Buffer.from('fLaC')) out.put(v, 8);
  out.put(0x80, 8); // one block about the whole recording, 34 bytes
  out.put(34, 24);
  out.put(block, 16);
  out.put(block, 16);
  out.put(0, 24);
  out.put(0, 24);
  out.put(rate, 20);
  out.put(0, 3);
  out.put(15, 5);
  out.put(0, 4);
  out.put(x.length, 32);
  for (let i = 0; i < 4; i++) out.put(0, 32);
  for (let f = 0; f * block < x.length; f++) {
    const begin = out.at / 8,
      part = Int32Array.from(x.subarray(f * block, (f + 1) * block)),
      n = part.length;
    // ---------- what this piece is ----------
    out.put(0xfff8, 16);
    out.put(0x7d, 8); // its length and rate follow
    out.put(0x08, 8); // one channel, 16 bits
    if (f < 0x80) out.put(f, 8);
    else if (f < 0x800) out.put(0xc080 | ((f >> 6) << 8) | (f & 63), 16);
    else out.put(0xe08080 | ((f >> 12) << 16) | (((f >> 6) & 63) << 8) | (f & 63), 24);
    out.put(n - 1, 16);
    out.put(rate, 16);
    let c = 0;
    for (let i = begin; i < out.at / 8; i++) c = CRC8[c ^ out.b[i]];
    out.put(c, 8);
    // ---------- its samples ----------
    const off = spare(f);
    if (off) {
      const most = 32767 >> off;
      for (let i = 0; i < n; i++) part[i] = Math.min(most, Math.round(part[i] / 2 ** off));
    }
    const deep = 16 - off,
      kind = (type) => {
        out.put(type, 7);
        out.put(off ? 1 : 0, 1);
        if (off) out.unary(off - 1);
      };
    if (part.every((v) => v === part[0])) {
      kind(0); // silence
      out.put(part[0], deep);
    } else {
      const { c, shift } = weights(part),
        order = c.length,
        z = new Int32Array(n - order);
      for (let i = order; i < n; i++) {
        let s = 0;
        for (let j = 0; j < order; j++) s += c[j] * part[i - 1 - j];
        const d = part[i] - Math.floor(s / 2 ** shift);
        z[i - order] = d < 0 ? -2 * d - 1 : 2 * d;
      }
      kind(order ? 31 + order : 8);
      for (let i = 0; i < order; i++) out.put(part[i], deep);
      if (order) {
        out.put(DIGITS - 1, 4);
        out.put(shift, 5);
        for (const v of c) out.put(v, DIGITS);
      }
      const { p, plain, size } = groups(z, order);
      out.put(p, 6);
      plain.forEach((k, g) => {
        out.put(k, 4);
        for (let i = g ? g * size - order : 0; i < (g + 1) * size - order; i++) {
          out.unary(z[i] >> k);
          out.put(z[i], k);
        }
      });
    }
    const end = out.whole();
    c = 0;
    for (let i = begin; i < end; i++) c = ((c << 8) & 0xffff) ^ CRC16[(c >> 8) ^ out.b[i]];
    out.put(c, 16);
  }
  if (out.at / 8 > out.b.length) throw Error('This recording does not get smaller');
  return Buffer.from(out.b.slice(0, out.at / 8));
}

// ---------- what an old record can do without ----------
// A record hisses by itself. This finds out how many bits can go so that what the rounding adds stays far below that hiss in every band, at every
// moment: margin is how far, in dB.
const LEN = 512,
  COS = Float64Array.from({ length: LEN / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / LEN)),
  SIN = Float64Array.from({ length: LEN / 2 }, (_, i) => Math.sin((2 * Math.PI * i) / LEN)),
  HANN = Float64Array.from({ length: LEN }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / LEN)),
  ENERGY = HANN.reduce((s, v) => s + v * v, 0);
function spectrum(x, from) {
  const re = new Float64Array(LEN),
    im = new Float64Array(LEN);
  for (let i = 0, j = 0; i < LEN; i++) {
    re[j] = (x[from + i] || 0) * HANN[i];
    for (let b = LEN >> 1; (j ^= b) < b; b >>= 1);
  }
  for (let s = 2; s <= LEN; s *= 2)
    for (let i = 0; i < LEN; i += s)
      for (let k = 0; k < s / 2; k++) {
        const c = COS[(k * LEN) / s],
          d = -SIN[(k * LEN) / s],
          a = i + k,
          b = a + s / 2,
          u = re[b] * c - im[b] * d,
          v = re[b] * d + im[b] * c;
        re[b] = re[a] - u;
        im[b] = im[a] - v;
        re[a] += u;
        im[a] += v;
      }
  return re.map((v, i) => (v * v + im[i] * im[i]) / ENERGY);
}
export function hiss(x, rate, block, margin = 12) {
  const edges = [];
  for (let hz = 100; hz < rate * 0.49; hz *= 1.26) edges.push(Math.round((hz / rate) * LEN));
  edges.push(Math.round(0.49 * LEN));
  const bands = [...new Set(edges)],
    quiet = []; // the quietest band of every moment, as the strength of a hiss
  for (let o = 0; o < x.length; o += LEN / 2) {
    const s = spectrum(x, o - LEN / 2);
    quiet.push(Math.min(...bands.slice(1).map((b, i) => s.subarray(bands[i], b).reduce((t, v) => t + v, 0) / (b - bands[i]))));
  }
  return (f) => {
    const a = (f * block) / (LEN / 2),
      low = Math.min(...quiet.slice(a, a + block / (LEN / 2) + 1));
    return Math.max(0, Math.min(10, Math.floor(Math.log2(Math.sqrt(12 * low * 10 ** (-margin / 10))) || 0)));
  };
}
