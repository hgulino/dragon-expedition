// LEGO models that you add to the places yourself on the scene editor (/scenes.html).
// builds/list.json says what stands where. Each model has two files next to it: <id>.raw, every part of it, for the editor,
// and <id>.bin, only what the game can see of it, with the shading worked out beforehand.
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { Worker } from 'node:worker_threads';
import { file, load } from './settings.js';
import { REGIONS, HIDE } from '../public/js/regions.js';

const DIR = 'builds',
  isId = (s) => typeof s === 'string' && /^[a-z0-9]{8}$/.test(s),
  at = (n) => file(path.join(DIR, n)),
  places = REGIONS.map((R) => R.id);
const num = (v, a, b, d) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
const clean = (l) => ({
  hide: Object.fromEntries(places.map((p) => [p, Object.keys(HIDE).filter((h) => l?.hide?.[p]?.includes?.(h))])),
  items: (Array.isArray(l?.items) ? l.items : [])
    .filter((i) => isId(i?.id) && places.includes(i.place))
    .slice(0, 100)
    .map((i) => ({
      id: i.id,
      name: String(i.name || 'Model').slice(0, 80),
      place: i.place,
      x: num(i.x, -60, 60, 0),
      y: num(i.y, -30, 40, 0),
      z: num(i.z, -80, 14, -8),
      turn: num(i.turn, -360, 360, 0),
      size: num(i.size, 0.01, 10, 1),
      parts: num(i.parts, 0, 1e6, 0),
      faces: num(i.faces, 0, 1e8, 0),
      v: num(i.v, 0, 1e15, 0),
    })),
});
let list = clean(load(path.join(DIR, 'list.json')));

const write = (n, b) => {
  fs.mkdirSync(file(DIR), { recursive: true });
  fs.writeFileSync(at(n + '.tmp'), b);
  fs.renameSync(at(n + '.tmp'), at(n));
};
async function collect(req, max) {
  const parts = [];
  let n = 0;
  for await (const c of req) {
    n += c.length;
    if (n > max) throw new Error(`That file is over ${Math.round(max / 1e6)} MB.`);
    parts.push(c);
  }
  return Buffer.concat(parts);
}
// Taking a big model apart takes seconds, so it runs beside the game.
const convert = (bytes) =>
  new Promise((ok, no) => {
    const w = new Worker(new URL('./convert.js', import.meta.url), { workerData: { model: bytes } });
    w.once('message', (m) => (m.error ? no(new Error(m.error)) : ok({ data: Buffer.from(m.data), info: m.info })));
    w.once('error', no);
  });

// Answers everything under /api/builds and /builds/. allowed: signed in. changed: the list was saved.
export async function serveBuilds(req, res, url, allowed, changed) {
  const say = (code, o) => res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(o));
  if (req.method === 'GET') {
    if (url === '/api/builds') return say(200, list);
    const m = /^\/builds\/([a-z0-9]{8}\.(?:bin|raw))$/.exec(url);
    if (!m || !fs.existsSync(at(m[1]))) return res.writeHead(404).end('Not found');
    res.writeHead(200, {
      'Content-Type': 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'Content-Length': fs.statSync(at(m[1])).size,
    });
    return fs.createReadStream(at(m[1])).pipe(res);
  }
  if (req.method !== 'POST') return res.writeHead(405).end();
  if (!allowed) return (res.setHeader('Connection', 'close'), say(403, { error: 'Sign in again, then retry.' }));
  try {
    if (url === '/api/builds/new') {
      const { data, info } = await convert(await collect(req, 80e6)),
        id = randomBytes(8).toString('hex').slice(0, 8);
      write(id + '.raw', data);
      return say(200, { id, ...info });
    }
    const m = /^\/api\/builds\/([a-z0-9]{8})$/.exec(url);
    if (m) {
      if (!fs.existsSync(at(m[1] + '.raw'))) throw new Error('That model is gone. Add its file again.');
      write(m[1] + '.bin', await collect(req, 200e6));
      return say(200, { ok: true });
    }
    if (url === '/api/builds') {
      const before = new Set(list.items.map((i) => i.id));
      list = clean(JSON.parse((await collect(req, 1e6)).toString('utf8')));
      write('list.json', JSON.stringify(list, null, 2));
      // models that were taken out: their files are no longer needed
      for (const i of list.items) before.delete(i.id);
      for (const id of before) for (const e of ['.raw', '.bin']) fs.rmSync(at(id + e), { force: true });
      changed(list);
      return say(200, list);
    }
    say(404, { error: 'Not found' });
  } catch (e) {
    res.setHeader('Connection', 'close');
    say(400, { error: e.message });
  }
}
