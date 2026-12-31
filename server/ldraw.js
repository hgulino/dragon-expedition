// Reads LDraw files: single parts, and whole models as Studio, LDCad or LeoCAD save them.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

// Where a parts library may be on this PC. Studio brings one along.
const PLACES = [
  'C:/Program Files/Studio 2.0/ldraw',
  'C:/Program Files (x86)/Studio 2.0/ldraw',
  '/Applications/Studio 2.0/ldraw',
  'C:/LDraw',
  'C:/Users/Public/Documents/LDraw',
  'C:/Users/Public/Documents/LDraw/ldraw',
];
export const findLibrary = (root) => [path.join(root, 'ldraw'), ...PLACES].find((d) => fs.existsSync(path.join(d, 'parts', '3001.dat')));

// ---------- matrices: [x y z a b c d e f g h i], as LDraw writes them ----------
export const mul = (m, n) => {
  const [x, y, z, a, b, c, d, e, f, g, h, i] = m,
    r = pt(m, n.slice(0, 3));
  for (const [p, q, s] of [
    [a, b, c],
    [d, e, f],
    [g, h, i],
  ])
    for (let j = 0; j < 3; j++) r.push(p * n[3 + j] + q * n[6 + j] + s * n[9 + j]);
  return r;
};
const pt = ([x, y, z, a, b, c, d, e, f, g, h, i], [u, v, w]) => [
  a * u + b * v + c * w + x,
  d * u + e * v + f * w + y,
  g * u + h * v + i * w + z,
];
const det = (m) => m[3] * (m[7] * m[11] - m[8] * m[10]) - m[4] * (m[6] * m[11] - m[8] * m[9]) + m[5] * (m[6] * m[10] - m[7] * m[9]);
export const STILL = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1];
const plain = (name) => name.trim().toLowerCase().replace(/\\/g, '/');
const linesOf = (text) => text.replace(/^\uFEFF/, '').split(/\r?\n/);

// A library of parts. mine: folders that are searched first. fine: these parts get LDraw's finer curves (48 sides instead of 16) where it has them.
export class Library {
  constructor(lib, { mine = [], fine = [] } = {}) {
    this.lib = lib;
    this.dirs = [...mine, ...['parts', 'p', 'UnOfficial/parts', 'UnOfficial/p'].map((d) => path.join(lib, d))];
    this.fine = fine;
    this.files = {};
    this.extra = {}; // files that came inside a model
    this.credits = new Set();
    this.colours = {};
    for (const l of linesOf(fs.readFileSync(path.join(lib, 'LDConfig.ldr'), 'utf8'))) {
      const m = /!COLOUR\s+\S+\s+CODE\s+(\d+)\s+VALUE\s+#(\w+)(.*)/.exec(l);
      if (m)
        this.colours[m[1]] = {
          c: parseInt(m[2], 16),
          m: /CHROME|METAL|PEARL/.test(m[3]) ? 1 : 0,
          a: +(/ALPHA\s+(\d+)/.exec(m[3])?.[1] ?? 255),
        };
    }
  }
  // a colour by its LDraw number, or written out as 0x2RRGGBB
  colour(code) {
    if (/^0x[23][0-9a-f]{6}$/i.test(code)) return { c: parseInt(code.slice(3), 16), m: 0, a: code[2] === '3' ? 128 : 255 };
    return this.colours[code] || { c: 0x888888, m: 0, a: 255 };
  }
  lines(name) {
    const k = plain(name);
    if (this.extra[k]) return this.extra[k];
    if (this.files[k]) return this.files[k];
    if (/^[\w\-+ .#()&/]+$/.test(k) && !k.includes('..'))
      for (const d of this.dirs)
        for (const e of ['', '.dat', '.ldr']) {
          const f = path.join(d, k + e);
          if (fs.existsSync(f) && fs.statSync(f).isFile()) {
            const t = linesOf(fs.readFileSync(f, 'utf8')),
              a = t.find((l) => /^0 Author:/.test(l));
            if (a && !/[\\/]p[\\/]/i.test(f)) this.credits.add(a.slice(9).replace(/\[.*/, '').trim());
            return (this.files[k] = t);
          }
        }
    return null;
  }
  // every triangle of a part, by colour
  walk(name, M, col, flip, out, fine, depth = 0) {
    let cw = false,
      inv = false;
    if (fine && fs.existsSync(path.join(this.lib, 'p', '48', name))) name = '48/' + name;
    const list = this.lines(name);
    if (!list || depth > 40) return out.missing.add(name);
    for (const l of list) {
      const t = l.trim().split(/\s+/);
      if (t[0] === '0') {
        if (t[1] === 'BFC') {
          if (t.includes('CW')) cw = true;
          if (t.includes('CCW')) cw = false;
          if (t.includes('INVERTNEXT')) inv = true;
        }
        continue;
      }
      if (t[0] === '1') {
        const n = t.slice(2, 14).map(Number),
          c = t[1] === '16' ? col : t[1];
        this.walk(t.slice(14).join(' '), mul(M, n), c, flip !== inv, out, fine, depth + 1);
      }
      if (t[0] === '3' || t[0] === '4') {
        const c = t[1] === '16' || t[1] === '24' ? col : t[1],
          P = [];
        for (let i = 0; i < +t[0]; i++) P.push(pt(M, t.slice(2 + i * 3, 5 + i * 3).map(Number)));
        if ((cw !== flip) !== det(M) < 0) P.reverse();
        const g = (out.by[c] ||= []);
        g.push([P[0], P[1], P[2]]);
        if (P.length === 4) g.push([P[0], P[2], P[3]]);
      }
      inv = false;
    }
  }
  // One part, ready to draw: a piece for every colour, { c, pos, nor, idx, tris }. c is 'main' for the colour the part is moulded in.
  part(name) {
    const out = { by: {}, missing: new Set() };
    this.walk(name, STILL, 'main', false, out, this.fine.includes(name));
    return { missing: [...out.missing], pieces: Object.entries(out.by).map(([c, T]) => ({ c, ...smooth(T) })) };
  }
}
// to game axes (y up, facing +z), then smooth normals between faces that meet at a shallow angle
function smooth(T) {
  const F = T.map((t) => t.map(([x, y, z]) => [x, -y, -z]))
    .map((p) => {
      const [a, b, d] = p,
        u = b.map((v, i) => v - a[i]),
        w = d.map((v, i) => v - a[i]),
        n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
        L = Math.hypot(...n);
      return { p, n, u: n.map((v) => v / (L || 1)), L };
    })
    .filter((f) => f.L > 1e-5);
  const key = (p) => p.map((v) => Math.round(v * 25)).join(),
    at = {};
  for (const f of F) for (const p of f.p) (at[key(p)] ||= []).push(f);
  const vid = new Map(),
    pos = [],
    nor = [],
    idx = [];
  for (const f of F)
    for (const p of f.p) {
      const s = [0, 0, 0];
      for (const g of at[key(p)])
        if (g.u[0] * f.u[0] + g.u[1] * f.u[1] + g.u[2] * f.u[2] > 0.72) for (let i = 0; i < 3; i++) s[i] += g.n[i];
      const L = Math.hypot(...s) || 1,
        q = p.map((v) => Math.round(v * 100)),
        n = s.map((v) => Math.round((v / L) * 127)),
        k = q + '|' + n;
      if (!vid.has(k)) {
        vid.set(k, vid.size);
        pos.push(...q);
        nor.push(...n);
      }
      idx.push(vid.get(k));
    }
  return { pos, nor, idx, n: vid.size, tris: F.length };
}
// Joins numbers of different kinds into one file, each block on a 4-byte edge.
export class Pack {
  blob = [];
  size = 0;
  put(a) {
    const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength),
      pad = (4 - (b.length % 4)) % 4,
      o = this.size;
    this.blob.push(b, Buffer.alloc(pad));
    this.size += b.length + pad;
    return o;
  }
  end() {
    return Buffer.concat(this.blob);
  }
}

// ---------- whole models ----------
// The files inside a zip archive. Studio's own .io files are zips.
function unzip(b) {
  const files = {};
  let e = b.length - 22;
  while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('This file is damaged.');
  let at = b.readUInt32LE(e + 16),
    room = 300e6;
  for (let n = b.readUInt16LE(e + 10); n > 0 && b.readUInt32LE(at) === 0x02014b50; n--) {
    const locked = b.readUInt16LE(at + 8) & 1,
      how = b.readUInt16LE(at + 10),
      size = b.readUInt32LE(at + 20),
      len = b.readUInt16LE(at + 28),
      name = b.toString('utf8', at + 46, at + 46 + len),
      o = b.readUInt32LE(at + 42);
    if (/\.(ldr|dat|mpd)$/i.test(name)) {
      if (locked) throw new Error('Studio locked this .io file. In Studio choose File, Export As, Export as LDraw, and use that file.');
      const from = o + 30 + b.readUInt16LE(o + 26) + b.readUInt16LE(o + 28),
        raw = b.subarray(from, from + size),
        out = how === 0 ? raw : how === 8 ? zlib.inflateRawSync(raw, { maxOutputLength: room }) : null;
      if (out) {
        room -= out.length;
        files[name.replace(/\\/g, '/')] = out.toString('utf8');
      }
    }
    at += 46 + len + b.readUInt16LE(at + 30) + b.readUInt16LE(at + 32);
  }
  return files;
}
// A part this library does not know: the same part without its print, or its older or newer mould.
function likely(name) {
  const m = /^(\d+)([a-z]?)(p\w+)?\.dat$/.exec(name);
  return m ? [m[1] + m[2], m[1], m[1] + 'a', m[1] + 'b', m[1] + 'c'].map((n) => n + '.dat') : [];
}
// Takes a model apart into the parts it uses and where each one stands. Gives one file: its length, a list, then the shapes.
export function readModel(bytes, lib) {
  let text;
  if (bytes.length > 4 && bytes.readUInt32LE(0) === 0x04034b50) {
    const files = unzip(bytes),
      main = Object.keys(files).find((f) => /(^|\/)model\.ldr$/i.test(f)) || Object.keys(files).find((f) => /\.(ldr|mpd)$/i.test(f));
    if (!main) throw new Error('There is no model inside this file.');
    text = files[main];
    for (const f in files)
      if (/\.dat$/i.test(f)) {
        const p = plain(f).split('/'); // parts drawn by the builder, kept as they are called inside a parts library
        lib.extra[p.slice(['s', '48', '8'].includes(p.at(-2)) ? -2 : -1).join('/')] = linesOf(files[f]);
      }
  } else text = bytes.toString('utf8');
  // a file can hold several models, one after the other
  const docs = {};
  let now = null,
    first = null;
  for (const l of linesOf(text)) {
    const m = /^\s*0\s+FILE\s+(.+?)\s*$/i.exec(l);
    if (m) {
      now = docs[plain(m[1])] = [];
      first ??= now;
    } else if (/^\s*0\s+NOFILE/i.test(l)) now = null;
    else (now || (first ? [] : (now = first = docs[''] = []))).push(l);
  }
  // one that holds faces of its own is a part, not a model
  for (const [k, list] of Object.entries(docs))
    if (list !== first && (list.some((l) => /^\s*[34]\s/.test(l)) || /\.dat$/.test(k))) {
      lib.extra[k] = list;
      delete docs[k];
    }
  const put = [],
    walk = (list, M, col, depth) => {
      if (depth > 60) throw new Error('This model contains itself.');
      for (const l of list) {
        const t = l.trim().split(/\s+/);
        if (t[0] !== '1' || t.length < 15) continue;
        const n = mul(M, t.slice(2, 14).map(Number)),
          c = t[1] === '16' || t[1] === '-1' ? col : t[1],
          k = plain(t.slice(14).join(' '));
        if (n.some((v) => !Number.isFinite(v))) continue;
        if (docs[k]) walk(docs[k], n, c, depth + 1);
        else put.push([k, c, n]);
        if (put.length > 30000) throw new Error('This model has more than 30,000 parts.');
      }
    };
  if (first?.some((l) => /^\s*[34]\s/.test(l))) {
    lib.extra['the model'] = first;
    put.push(['the model', '7', STILL]);
  } else walk(first || [], STILL, '7', 0);
  if (!put.length) throw new Error('No LEGO parts found in this file. Use an LDraw file (.ldr or .mpd) or a Studio file (.io).');
  const pack = new Pack(),
    parts = {},
    missing = {},
    swapped = {},
    list = [];
  let tris = 0;
  for (const [name, code, M] of put) {
    if (!parts[name]) {
      const use = [name, ...likely(name)].find((n) => lib.lines(n)),
        p = use ? lib.part(use) : { missing: [name], pieces: [] };
      if (p.missing.length) missing[name] = true;
      else if (use !== name) swapped[name] = use;
      parts[name] = {
        tris: p.pieces.reduce((n, e) => n + e.tris, 0),
        pieces: p.pieces.map((e) => ({
          c: e.c === 'main' ? null : lib.colour(e.c),
          n: e.n,
          i: e.idx.length,
          po: pack.put(Int32Array.from(e.pos)),
          no: pack.put(Int8Array.from(e.nor)),
          io: pack.put(Uint32Array.from(e.idx)),
        })),
      };
    }
    tris += parts[name].tris;
    if (parts[name].pieces.length) list.push({ p: name, c: lib.colour(code), m: M.map((v) => +v.toFixed(5)) });
  }
  if (!list.length) throw new Error('None of the parts in this file are in the parts library.');
  if (tris > 5e6) throw new Error('This model is too detailed. Split it into smaller pieces.');
  const head = Buffer.from(JSON.stringify({ parts, list })),
    room = Buffer.alloc((4 - (head.length % 4)) % 4, 32),
    size = Buffer.alloc(4);
  size.writeUInt32LE(head.length + room.length);
  return {
    data: Buffer.concat([size, head, room, pack.end()]),
    info: {
      parts: put.length,
      tris,
      missing: Object.keys(missing).sort(),
      swapped,
      credits: [...lib.credits].filter(Boolean).sort(),
    },
  };
}
