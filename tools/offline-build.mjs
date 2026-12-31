// Packs the whole game into one page that works without a server or internet: public/offline.html. Open /save.html on a phone to keep it there.
// Run it again after changing anything:  runtime\node.exe tools\offline-build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULTS } from '../server/defaults.js';
import { study } from '../server/advice.js';
import { setRng } from '../server/math.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'),
  PUBLIC = path.join(ROOT, 'public'),
  THREE = path.join(process.env.THREE_DIR || path.join(ROOT, 'node_modules', 'three')),
  DATA = process.env.DRAGON_DATA || ROOT,
  OUT = path.join(PUBLIC, 'offline.html');
const MIME = {
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.json': 'application/json',
  '.bin': 'application/octet-stream',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
};
const read = (...p) => fs.readFileSync(path.join(...p), 'utf8');
const saved = (n) => (fs.existsSync(path.join(DATA, n)) ? JSON.parse(read(DATA, n).replace(/^\uFEFF/, '')) : {});
const files = new Map(); // address -> [type, contents]
const put = (address, body, type = MIME[path.extname(address).toLowerCase()]) => files.set(address, [type, Buffer.from(body)]);

// ---------- pictures, sounds and models ----------
for (const dir of ['art', 'audio'])
  for (const f of fs.readdirSync(path.join(PUBLIC, dir), { recursive: true })) {
    const full = path.join(PUBLIC, dir, f);
    if (fs.statSync(full).isFile() && MIME[path.extname(f).toLowerCase()])
      put('/' + dir + '/' + f.replaceAll('\\', '/'), fs.readFileSync(full));
  }

// your own LEGO models, from the scene editor
if (fs.existsSync(path.join(DATA, 'builds', 'list.json'))) {
  const list = saved('builds/list.json');
  put('/api/builds', JSON.stringify(list), MIME['.json']);
  for (const i of list.items) {
    const f = path.join(DATA, 'builds', i.id + '.bin');
    if (fs.existsSync(f)) put(`/builds/${i.id}.bin`, fs.readFileSync(f), MIME['.bin']);
  }
}

// ---------- code ----------
// Code inside a data: address cannot say "the file next to me", so every import gets a full name that the page's import map knows.
const modules = new Set();
const STAND_IN = {
  'node:crypto':
    'export const randomInt = (a, b) => { const [lo, hi] = b === undefined ? [0, a] : [a, b]; return lo + Math.floor((crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32) * (hi - lo)); };',
  'node:worker_threads': 'export const isMainThread = true, workerData = null, parentPort = null; export class Worker {}',
};
const source = (address) =>
  address === '/host.js'
    ? read(ROOT, 'tools/offline/host.js')
    : address.startsWith('/server/')
      ? read(ROOT, address)
      : address.startsWith('/vendor/addons/')
        ? read(THREE, 'examples/jsm', address.slice(15))
        : address.startsWith('/vendor/')
          ? read(THREE, 'build', address.slice(8))
          : read(PUBLIC, address);
const renamed = (code, from) =>
  code.replace(/(\bfrom\s*|\bimport\s*)(['"])((?:\.{0,2}\/|node:)[^'"\n]+|three)\2/g, (m, word, q, name) => {
    let to;
    if (STAND_IN[name]) {
      to = '/' + name.replace(':', '/') + '.js';
      if (!modules.has(to)) {
        modules.add(to);
        put(to, STAND_IN[name]);
      }
    } else {
      to = name === 'three' ? '/vendor/three.module.js' : path.posix.resolve(path.posix.dirname(from), name).replace(/^\/public/, '');
      add(to);
    }
    return `${word}'oe${to}'`;
  });
function add(address) {
  if (modules.has(address)) return;
  modules.add(address);
  put(address, renamed(source(address), address));
}
add('/host.js');

// ---------- pages ----------
for (const page of ['display', 'deck', 'menu', 'commission']) {
  let html = read(PUBLIC, page + '.html');
  html = html.replace(/<link rel="stylesheet" href="\/([\w-]+\.css)" ?\/?>/g, (m, f) => `<style>${read(PUBLIC, f)}</style>`);
  html = html.replace(
    /<script type="module" src="(\/js\/[\w-]+\.js)"><\/script>/g,
    (m, f) => `<script type="module">import '${f}';</script>`,
  );
  html = html.replace(/(<script type="module">)([\s\S]*?)(<\/script>)/g, (m, a, code, z) => a + renamed(code, '/' + page + '.html') + z);
  if (/(src|href)="\/(?!art\/|commission)/.test(html)) throw Error(page + '.html asks for something that is not packed');
  put('/' + page + '.html', html);
}

// ---------- settings ----------
// Only what changes how the game looks and plays. The PIN, the alert topic and the Wi-Fi password stay on this PC.
const mine = saved('config.json'),
  config = { odds: { ...DEFAULTS.odds, ...mine.odds } };
for (const k of ['machineName', 'wheel', 'startingCredits', 'luckAfter', 'powerSpins', 'grandPrizeName', 'majorSeed'])
  config[k] = mine[k] ?? DEFAULTS[k];
let prizeImage = mine.prizeImage === null ? null : '/art/prize.webp';
if (mine.prizeImage?.at && fs.existsSync(path.join(DATA, 'prize-image.bin'))) {
  prizeImage = '/art/own-prize';
  put(prizeImage, fs.readFileSync(path.join(DATA, 'prize-image.bin')), mine.prizeImage.type);
}
setRng(Math.random);
const about = {
  files: Object.fromEntries([...files].map(([a, [type]]) => [a, type])),
  modules: [...modules],
  config,
  tuning: saved('tuning.json'),
  table: study(config),
  prizeImage,
};

// ---------- the page ----------
const tag = (address, body) => `<script type="text/plain" id="f:${address}">${body.toString('base64')}</script>\n`;
const shell = read(ROOT, 'tools/offline/page.html').replace(
  /url\((\/art\/[^)]+)\)/g,
  (m, a) => `url(data:${files.get(a)[0]};base64,${files.get(a)[1].toString('base64')})`,
);
const [before, after] = shell.split('<!--FILES-->');
const out = fs.openSync(OUT, 'w');
fs.writeSync(out, before);
fs.writeSync(out, `<script type="application/json" id="about">${JSON.stringify(about).replaceAll('<', '\\u003c')}</script>\n`);
for (const [address, [, body]] of files) fs.writeSync(out, tag(address, body));
fs.writeSync(out, `<script>${read(ROOT, 'tools/offline/files.js').replaceAll('</script', '<\\/script')}\nsavedCopy.start();</script>\n`);
fs.writeSync(out, after);
fs.closeSync(out);
console.log(`${path.relative(ROOT, OUT)}: ${files.size} files, ${(fs.statSync(OUT).size / 1e6).toFixed(1)} MB`);
