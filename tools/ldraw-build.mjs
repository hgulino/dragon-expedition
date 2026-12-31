// Packs LDraw parts into public/art/ldraw.json + ldraw.bin for the game.
// Run:  runtime\node.exe tools\ldraw-build.mjs C:\path\to\ldraw
// The folder is an unzipped https://library.ldraw.org/library/updates/complete.zip (it holds "parts" and "p").
// Your own .dat or .ldr files can go in tools\my-parts; they are found first. List them in PARTS below.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  lib = process.argv[2];
if (!lib || !fs.existsSync(path.join(lib, 'parts'))) {
  console.error('Give the path of the unzipped ldraw folder.');
  process.exit(1);
}
const PARTS = [
  '75174p01',
  '6127',
  '6128',
  '45106p01',
  '43900',
  '30153',
  '6133',
  '6126a', // the dragon
  '973',
  '973pax',
  '973pa8',
  '973pa1',
  '973pay',
  '3818',
  '3819',
  '3820',
  '2531',
  '3815b',
  '3816b',
  '3817b', // bodies
  '3626b',
  '3626bpap',
  '3626bpa6',
  '3626bpa1',
  '3626bpa7', // heads
  '30167',
  '30171b',
  '30170b',
  '30172',
  '3878',
  '30105',
  '30174',
  '43887',
  '43899',
  '71015',
  '87994',
  '2586',
  '40359a',
  '43892',
  '43894',
  '40235',
  '43898pa2',
  '6093a', // hats and gear
  '40373',
  '40374',
  '43889',
  '43891',
  '40396',
  '3961',
  '44511',
  '30115',
  '30169',
  '30193',
  '30055',
  '30056',
  '2417',
  '4589', // the elephant and the Scorpion Palace
  '40397',
  '30089b', // the elephant's legs (the short version, lengthened in elephant.js) and Pippin's camera
  '4738a',
  '4739a', // the treasure chest
  '30132', // Lord Sinister's revolver
  '6141',
]; // the studs: plate 1 x 1 round
const cache = {},
  credits = new Set(),
  dirs = [path.join(here, 'my-parts'), path.join(lib, 'parts'), path.join(lib, 'p')];
const COL = {};
for (const l of fs.readFileSync(path.join(lib, 'LDConfig.ldr'), 'utf8').split(/\r?\n/)) {
  const m = /!COLOUR\s+\S+\s+CODE\s+(\d+)\s+VALUE\s+#(\w+)(.*)/.exec(l);
  if (m) COL[m[1]] = { c: parseInt(m[2], 16), m: /CHROME|METAL|PEARL/.test(m[3]) ? 1 : 0, a: +(/ALPHA\s+(\d+)/.exec(m[3])?.[1] ?? 255) };
}
function load(name) {
  const k = name.toLowerCase().replace(/\\/g, '/');
  if (cache[k]) return cache[k];
  for (const d of dirs)
    for (const e of ['', '.dat', '.ldr']) {
      const f = path.join(d, k + e);
      if (fs.existsSync(f) && fs.statSync(f).isFile()) {
        const t = fs.readFileSync(f, 'utf8').split(/\r?\n/);
        const a = t.find((l) => /^0 Author:/.test(l));
        if (a && !/[\\/]p[\\/]/.test(f)) credits.add(a.slice(9).replace(/\[.*/, '').trim());
        return (cache[k] = t);
      }
    }
  console.warn('missing', name);
  return (cache[k] = []);
}
// matrix: [x y z a b c d e f g h i], as LDraw writes it
const mul = (m, n) => {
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
// Parts that are seen large get LDraw's finer curves (48 sides instead of 16) wherever the library has them.
const FINE = ['6141'];
let fine = false;
function walk(name, M, col, flip, out) {
  let cw = false,
    inv = false;
  if (fine && fs.existsSync(path.join(lib, 'p', '48', name))) name = '48/' + name;
  for (const l of load(name)) {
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
      walk(t.slice(14).join(' '), mul(M, n), c, flip !== inv, out);
    }
    if (t[0] === '3' || t[0] === '4') {
      const c = t[1] === '16' || t[1] === '24' ? col : t[1],
        P = [];
      for (let i = 0; i < +t[0]; i++) P.push(pt(M, t.slice(2 + i * 3, 5 + i * 3).map(Number)));
      if ((cw !== flip) !== det(M) < 0) P.reverse();
      const g = (out[c] ||= []);
      g.push([P[0], P[1], P[2]]);
      if (P.length === 4) g.push([P[0], P[2], P[3]]);
    }
    inv = false;
  }
}
const blob = [],
  index = {};
let off = 0;
const put = (a) => {
  const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength),
    pad = (4 - (b.length % 4)) % 4,
    o = off;
  blob.push(b, Buffer.alloc(pad));
  off += b.length + pad;
  return o;
};
for (const name of PARTS) {
  const out = {};
  fine = FINE.includes(name);
  walk(name, [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1], 'main', false, out);
  let tris = 0;
  index[name] = [];
  for (const [c, T] of Object.entries(out)) {
    // to game axes (y up, facing +z), then smooth normals between faces that meet at a shallow angle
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
    if (vid.size > 65535) throw Error(name + ' is too detailed');
    tris += F.length;
    index[name].push({
      c: c === 'main' ? null : (COL[c]?.c ?? 0x888888),
      m: c === 'main' ? 0 : (COL[c]?.m ?? 0),
      n: vid.size,
      i: idx.length,
      po: put(Int16Array.from(pos)),
      no: put(Int8Array.from(nor)),
      io: put(Uint16Array.from(idx)),
    });
  }
  console.log(name.padEnd(10), String(tris).padStart(6), 'triangles ', load(name)[0]?.slice(2));
}
const art = path.join(here, '../public/art');
fs.writeFileSync(path.join(art, 'ldraw.bin'), Buffer.concat(blob));
fs.writeFileSync(
  path.join(art, 'ldraw.json'),
  JSON.stringify({ credits: [...credits].sort(), license: 'LDraw.org Parts Library, CC BY 4.0', parts: index }),
);
console.log('Saved', Math.round(off / 1024), 'KB. Authors:', [...credits].sort().join(', '));
