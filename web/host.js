// Runs in index.html, the page for GitHub Pages, in place of the server: the same game, without tickets, high scores or a prize to win.
// settings.json comes from the real server, see server/web.js. The page that works without internet runs this as well. There "packed" has every
// file, see tools/offline/unpack.js.
import { makeGame } from '../server/game.js';
import { advise } from '../server/advice.js';
import { REGIONS } from '../public/js/regions.js';

const packed = globalThis.packed,
  get = (path) => (packed ? packed.load(path) : fetch(new URL('..' + path, import.meta.url)));
const { config, tuning, table, prizeImage, audio, fx } = await (await get('/web/settings.json')).json();
const KEEP = 'oe-saved-game';
const $ = (s) => document.querySelector(s);
const clients = new Set();
let next = null; // what was picked while a round was still on
const post = (c, m) => c.readyState === 1 && setTimeout(() => c.onmessage?.({ data: JSON.stringify(m) }), 0);

// A private window does not remember anything. Then every visit starts a new expedition.
const remember = () => {
  try {
    return JSON.parse(localStorage.getItem(KEEP)) || undefined;
  } catch {}
};
function keep() {
  try {
    localStorage.setItem(KEEP, JSON.stringify(game.state));
  } catch {}
}
const game = makeGame({
  big: false,
  config,
  saved: remember(),
  advice: (s) => advise(table, s),
  clients: (role) => [...clients].filter((c) => !role || c.role === role),
  send: post,
  persist: () => keep(),
  changed: () => tellAll(),
  sign: () => ({
    prize: config.grandPrizeName,
    prizeImage,
    prizeMode: 'jackpot',
    prizeHere: false,
    prizeGone: false,
    sign: { label: 'GRAND', name: config.grandPrizeName },
  }),
  // Nobody comes with a prize, so the hand pay screen goes away by itself.
  onGrand: () => setTimeout(paid, 12000),
  onFinish: (g) => {
    const studs = g.state.credits;
    g.fresh();
    g.touch();
    keep();
    tellAll();
    $('#end b').textContent = studs.toLocaleString('en-US');
    $('#end').hidden = false;
  },
});
function tellAll() {
  const s = game.publicState();
  for (const c of clients) if (c.role) post(c, s);
  if (next && !s.busy && !s.handpay) {
    const go = next;
    next = null;
    setTimeout(go, 300);
  }
}
function paid() {
  if (!game.state.handpay) return;
  game.state.handpay = null;
  game.touch();
  game.toAll({ t: 'handpayCleared' });
  tellAll();
  game.finish();
}

function hear(c, m) {
  if (m.t !== 'hello') return c.role && game.hear(c.role, m);
  c.role = m.role;
  post(c, { t: 'tuning', tuning });
  tellAll();
  if (c.role === 'display') {
    document.body.classList.add('on');
    if (game.state.pending) {
      post(c, { t: 'round', round: game.state.pending });
      game.armWatchdog(5 * 60000);
    }
  }
}

// ---------- what the pages ask for ----------
const answer = (facts) => Promise.resolve({ ok: true, json: async () => structuredClone(facts) });
globalThis.gameHost = {
  answer(path) {
    if (path === '/api/info') return answer(game.info());
    if (path === '/api/region') return answer({ region: game.state.region });
    if (path === '/api/audio') return answer(audio);
    if (path === '/api/audio/fx') return answer(fx);
    if (path === '/api/builds') return get('/builds/list.json');
    if (path.startsWith('/builds/')) return get(path);
    if (packed) return get('/public' + path);
  },
  asset: packed && ((path) => packed.asset('/public' + path)),
  open: packed && ((frame, path) => packed.open(frame, path && '/public' + path)),
  socket() {
    const c = { readyState: 1, send: (text) => hear(c, JSON.parse(text)), close() {} };
    clients.add(c);
    setTimeout(() => c.onopen?.(), 0);
    return c;
  },
};

// ---------- show me ----------
const box = $('#show');
const close = () => {
  box.hidden = true;
};
const button = (group, text, go) => {
  const b = document.createElement('button');
  b.textContent = text;
  b.onclick = () => {
    if (!document.body.classList.contains('on')) return;
    close();
    if (!game.state.pending && !game.state.handpay) return go();
    next = go;
    game.toAll({ t: 'slam' }, 'display');
    paid();
  };
  $(group).append(b);
};
const round = (kind) => () => game.play(kind);
const scene = (what) => () => game.toAll({ t: 'preview', what }, 'display');
for (const [text, kind] of [
  ['Hold & Spin', 'hold'],
  ['Free Games', 'free'],
  ['Luck has arrived', 'luck'],
  ['Big win', 'big'],
  ['Grand jackpot', 'grand'],
])
  button('#s-bonus', text, round(kind));
for (const [text, what] of [
  ['Treasure wheel', 'wheel'],
  ['Villain chase', 'chase'],
  ['Kilroy and the amber gem', 'theft'],
  ['Pippin and the green gem', 'hideout'],
  ['Johnny and the Golden Sword', 'summit'],
  ['Johnny and the red gem', 'passage'],
  ['The Aero Nomad', 'airlift'],
  ['Dragon strike', 'strike'],
  ['Last chest drums', 'last'],
  ['Giant symbol', 'giant'],
  ['Booby trap', 'wall'],
  ['Travel map', 'travel'],
  ['Comic strip', 'film'],
  ['Grand finale', 'finale'],
  ['Celebration', 'party'],
  ['Game over', 'gameover'],
])
  button('#s-scene', text, scene(what));
button('#s-scene', 'Show sounds', () => game.toAll({ t: 'sounds' }, 'display'));
REGIONS.forEach((R, i) =>
  button('#s-place', R.name, () => {
    if (game.state.pending) return;
    game.goTo(i, game.state.played > 0 || i > 0);
    keep();
    game.toAll({ t: 'warp', i }, 'display');
    tellAll();
  }),
);
$('#more').onclick = () => {
  box.hidden = !box.hidden;
};
$('#show .x').onclick = close;
$('#end button').onclick = () => {
  $('#end').hidden = true;
};
const full = $('#full');
if (!document.documentElement.requestFullscreen) full.hidden = true;
full.onclick = () =>
  (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' }))?.catch(
    () => {},
  );

// ---------- the menu, over both views ----------
const open = (frame, page) =>
  packed ? packed.open(frame, page && '/public/' + page) : (frame.src = page ? 'public/' + page : 'about:blank');
const rules = $('#rules');
rules.lastElementChild.onclick = () => {
  rules.hidden = true;
  open(rules.firstElementChild);
};
addEventListener('message', (e) => {
  if (e.data !== 'menu') return;
  open(rules.firstElementChild, 'menu.html?phone');
  rules.hidden = false;
});

open($('#top'), 'display.html?phone');
open($('#pad'), 'deck.html?phone');
$('#wait').remove();
