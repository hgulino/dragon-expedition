// Packs the whole game into one page that works without a server and without internet: public/offline.html. It is the page for GitHub Pages
// (index.html, where web/host.js plays the server) together with everything that page would ask for. public/save.html is where a phone gets it.
// The file does not change by itself. After changing anything:  runtime\node.exe tools\offline-build.mjs
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { readWav, toFlac, hiss } from './offline/flac.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'),
  DATA = process.env.DRAGON_DATA || ROOT, // tests have a folder of their own
  OUT = path.join(ROOT, 'public', 'offline.html'),
  GITHUB = 100 * 2 ** 20; // it takes no bigger file
const TYPE = {
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
};
const read = (address) => fs.readFileSync(path.join(address.startsWith('/builds/') ? DATA : ROOT, address)),
  has = (address) => fs.existsSync(path.join(address.startsWith('/builds/') ? DATA : ROOT, address));
const files = new Map(); // address, the same as on GitHub Pages -> [type, contents, deflated or not]
const put = (address, body, type = TYPE[path.extname(address).toLowerCase()] || 'application/octet-stream') =>
  files.set(address, [type, Buffer.from(body)]);
const deflate = (address, body) => files.set(address, ['', zlib.deflateRawSync(body, { level: 9 }), true]);

// ---------- pictures, lettering, sounds and models ----------
const inside = (dir) =>
  fs
    .readdirSync(path.join(dir === '/builds' ? DATA : ROOT, dir), { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => path.join(e.parentPath, e.name))
    .map((f) => '/' + path.relative(dir === '/builds' ? DATA : ROOT, f).replaceAll('\\', '/'))
    .sort();
// Recordings become FLAC. The records of the old radio are long, so those also lose the bits that are far below their own hiss.
function sound(b, record) {
  const w = readWav(b);
  if (!w) return b;
  const f = record ? toFlac(w.x, w.rate, { block: 2048, spare: hiss(w.x, w.rate, 2048) }) : toFlac(w.x, w.rate);
  return f.length < b.length ? f : b;
}
for (const f of [...inside('/public/art'), ...inside('/public/audio'), ...(has('/builds/list.json') ? inside('/builds') : [])]) {
  const b = read(f);
  if (/\.(bin|raw|json)$/.test(f)) deflate(f, b);
  else if (/\.wav$/i.test(f)) put(f, sound(b, f.startsWith('/public/audio/radio/')), 'audio/flac');
  else if (TYPE[path.extname(f).toLowerCase()]) put(f, b);
}
// The odds, the prize and the tuning, without the PIN, the alert topic and the Wi-Fi password: see server/web.js
deflate('/web/settings.json', read('/web/settings.json'));
if (has('/web/prize-image')) put('/web/prize-image', read('/web/prize-image'));

// ---------- code ----------
// Code inside a page cannot say "the file next to me", so every import gets a full name, and the page has a list of what those names mean.
let shell = read('/index.html').toString().replaceAll('\r', '');
const STAND_IN = JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/.exec(shell)[1]).imports, // for what only Node has
  code = [];
const named = (text, from) =>
  text.replace(/(\bfrom\s*|\bimport\s*)(['"])((?:\.{1,2}\/|node:)[^'"\n]+)\2/g, (m, word, q, name) => {
    const to = path.posix.resolve(STAND_IN[name] ? '/' : path.posix.dirname(from), STAND_IN[name] || name);
    add(to);
    return `${word}'oe${to}'`;
  });
function add(address) {
  if (code.includes(address)) return;
  code.push(address);
  const text = read(address).toString();
  if (/\bimport\(/.test(text)) throw Error(address + ' fetches code while it runs, which a single page cannot');
  put(address, named(text, address));
}
add('/web/host.js');

// ---------- pages ----------
for (const page of ['display', 'deck', 'menu', 'commission']) {
  const at = `/public/${page}.html`,
    html = read(at)
      .toString()
      .replace(/<link rel="stylesheet" href="([\w-]+\.css)" \/>/g, (m, f) => `<style>${read('/public/' + f)}</style>`)
      .replace(/<script type="module" src="([^"]+)"><\/script>/g, (m, f) => `<script type="module">import '${f}';</script>`)
      .replace(/(<script type="module">)([\s\S]*?)(?=<\/script>)/g, (m, tag, text) => tag + named(text, at));
  for (const [, f] of html.matchAll(/(?:url\(|\bsrc="|\bhref=")([^)"$]+)/g))
    if (!files.has('/public/' + f) && !/^(data:|https:|commission\.html$)/.test(f))
      throw Error(`${page}.html asks for ${f}, which is not packed`);
  put(at, html);
}

// ---------- the page around it ----------
const swap = (what, by) => {
  if (!what.test(shell)) throw Error('index.html has changed: ' + what);
  shell = shell.replace(what, by);
};
swap(/<!-- .*? -->\n/, () => '<!-- Made by tools/offline-build.mjs. The whole game is inside, so it also works without internet. -->\n');
swap(/ *<section id="keep">[\s\S]*?<\/section>\n/, () => ''); // where to get this page
swap(/url\((public\/art\/[^)]+)\)/g, (m, f) => `url(data:${files.get('/' + f)[0]};base64,${files.get('/' + f)[1].toString('base64')})`);
swap(/ *<script type="importmap">[\s\S]*?<\/script>\n *<script type="module" src="web\/host\.js"><\/script>\n/, () => '<!--FILES-->');
const [before, after] = shell.split('<!--FILES-->'),
  about = { files: Object.fromEntries([...files].map(([a, [type, , z]]) => [a, z ? [type, 1] : [type]])), code },
  size = [...files.values()].reduce((s, [, b]) => s + b.length, 0);
const out = [
  before,
  `<script type="application/json" id="about">${JSON.stringify(about)}</script>\n`,
  "<script>const unpacked = (n) => (document.querySelector('#wait').textContent = `Unpacking the expedition... ${n}%`);</script>\n",
];
let done = 0,
  told = 0;
for (const [address, [, b]] of files) {
  out.push(`<script type="text/plain" id="f:${address}">${b.toString('base64')}</script>\n`);
  const n = Math.floor(((done += b.length) / size) * 100);
  if (n >= told + 4) out.push(`<script>unpacked(${(told = n)});</script>\n`);
}
out.push(`<script>\n${read('/tools/offline/unpack.js').toString().replaceAll('</script', '<\\/script')}</script>\n`, after);
const made = Buffer.from(out.join(''));
if (made.length > GITHUB) console.warn(`This is ${(made.length / 1e6).toFixed(0)} MB, and GitHub takes no file of more than 100.`);
fs.writeFileSync(OUT, made);
console.log(`${path.relative(ROOT, OUT)}: ${files.size} files, ${(made.length / 1e6).toFixed(1)} MB`);
