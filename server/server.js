import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { makeAdvisor } from './advice.js';
import { makeGame } from './game.js';
import { makeScores, isPhoneId } from './scores.js';
import { ROOT, file, load, save, config, validWheel } from './settings.js';
import { imageType, collect, fetchPicture } from './pictures.js';
import { serveBuilds } from './builds.js';
import { addresses, findIp, mainAddress } from './network.js';

import { REGIONS } from '../public/js/regions.js';
import { validValue } from '../public/js/tuning-schema.js';

// ---------- animation settings from the tuning page ----------
let overrides = Object.fromEntries(Object.entries(load('tuning.json') || {}).filter(([k, v]) => validValue(k, v)));
const tuning = () => ({ ...overrides }); // only what was changed: the pages know the defaults

// ---------- static files ----------
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
};
const PUBLIC = path.join(ROOT, 'public'),
  THREE = path.join(ROOT, 'node_modules', 'three');
const inside = (dir, p) => {
  const f = path.normalize(path.join(dir, p));
  return f.startsWith(dir + path.sep) ? f : null;
};

// ---------- picture of the grand prize ----------
// Uploaded or fetched from a link on the Attendant page. We keep our own copy, so it shows without internet too.
const PRIZE = 'prize-image.bin',
  uploadKey = randomBytes(18).toString('hex'); // the key only goes to signed-in attendants
async function setPrizeImage(req, res) {
  const say = (code, o) => res.writeHead(code, { 'Content-Type': 'application/json', Connection: 'close' }).end(JSON.stringify(o));
  if (req.headers['x-key'] !== uploadKey) return say(403, { error: 'Sign in again, then retry.' });
  try {
    let b = await collect(req);
    if (req.headers['content-type'] === 'application/json') {
      const m = JSON.parse(b.toString('utf8'));
      if (m.remove) {
        config.prizeImage = null;
        save('config.json', config);
        sync();
        return say(200, { ok: true });
      }
      b = await fetchPicture(String(m.link || '').trim());
    }
    const type = imageType(b);
    if (!type) throw new Error('That file is not a picture this can show. Use PNG, JPG or WEBP.');
    fs.writeFileSync(file(PRIZE + '.tmp'), b);
    fs.renameSync(file(PRIZE + '.tmp'), file(PRIZE));
    config.prizeImage = { type, at: Date.now() };
    save('config.json', config);
    sync();
    say(200, { ok: true });
  } catch (e) {
    say(400, { error: e.message });
  }
}
const prizeUrl = () => {
  const p = config.prizeImage;
  return !p ? null : p.at && fs.existsSync(file(PRIZE)) ? `/prize-image?v=${p.at}` : '/art/prize.webp';
};

const server = http.createServer((req, res) => {
  let url;
  try {
    url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  } catch {
    res.writeHead(400).end();
    return;
  }
  if (url === '/api/prize-image' && req.method === 'POST') {
    setPrizeImage(req, res);
    return;
  }
  if (url.startsWith('/api/builds') || url.startsWith('/builds/')) {
    serveBuilds(req, res, url, req.headers['x-key'] === uploadKey, () => everyone({ t: 'builds' }));
    return;
  }
  if (url === '/prize-image') {
    if (!config.prizeImage?.at || !fs.existsSync(file(PRIZE))) {
      res.writeHead(404).end('Not found');
      return;
    }
    res
      .writeHead(200, { 'Content-Type': config.prizeImage.type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'max-age=31536000' })
      .end(fs.readFileSync(file(PRIZE)));
    return;
  }
  // A phone sends its id along, so its own menu and scenery match its own game.
  const game =
    (url === '/api/region' || url === '/api/info') && req.headers['x-phone']
      ? phoneGame(req.headers['x-phone'], req.headers['user-agent']) || big
      : big;
  if (url === '/api/region') {
    res
      .writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      .end(JSON.stringify({ region: game.state.region }));
    return;
  }
  if (url === '/api/info') {
    // everything the menu page shows
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(game.info()));
    return;
  }
  if (url === '/api/audio' || url === '/api/audio/fx') {
    const dir = path.join(PUBLIC, 'audio', url.endsWith('fx') ? 'fx' : ''),
      list = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.(mp3|ogg|wav|m4a)$/i.test(f)) : [];
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(list));
    return;
  }
  const f =
    url === '/'
      ? path.join(PUBLIC, 'index.html')
      : url === '/play' || /^\/t\/\w{1,20}$/.test(url)
        ? path.join(PUBLIC, 'play.html') // "scan to play", and the QR code on a ticket
        : url.startsWith('/vendor/addons/')
          ? inside(path.join(THREE, 'examples', 'jsm'), url.slice(15))
          : url.startsWith('/vendor/')
            ? inside(path.join(THREE, 'build'), url.slice(8))
            : inside(PUBLIC, url);
  if (!f || !fs.existsSync(f) || !fs.statSync(f).isFile()) {
    res.writeHead(404).end('Not found');
    return;
  }
  const type = MIME[path.extname(f).toLowerCase()] || 'application/octet-stream';
  const st = fs.statSync(f),
    tag = `"${st.size}-${Math.round(st.mtimeMs)}"`,
    head = { 'Content-Type': type, 'Cache-Control': 'no-cache', ETag: tag };
  if (req.headers['if-none-match'] === tag) {
    res.writeHead(304, head).end();
    return;
  } // the browser's copy is still good
  if (url.startsWith('/vendor/addons/')) {
    // Browsers on older tablets lack import maps, so point "three" at the real file.
    res.writeHead(200, head).end(fs.readFileSync(f, 'utf8').replace(/from\s+(['"])three\1/g, "from '/vendor/three.module.js'"));
    return;
  }
  const size = fs.statSync(f).size,
    m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
  if (m) {
    // Safari insists on ranges for audio
    const a = Number(m[1]),
      b = Math.min(size - 1, m[2] ? Number(m[2]) : size - 1);
    if (a > b) {
      res.writeHead(416, { 'Content-Range': `bytes */${size}` }).end();
      return;
    }
    res.writeHead(206, { ...head, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${a}-${b}/${size}`, 'Content-Length': b - a + 1 });
    fs.createReadStream(f, { start: a, end: b }).pipe(res);
    return;
  }
  res.writeHead(200, { ...head, 'Content-Length': size, 'Accept-Ranges': 'bytes' });
  fs.createReadStream(f).pipe(res);
});

// ---------- the network ----------
const baseUrl = () => config.publicUrl || `http://${mainAddress()}:${config.port}`;
const wifiCode = () => {
  const e = (t) => t.replace(/([\\;,:"])/g, '\\$1'),
    { name, pass } = config.wifi;
  return name ? { name, code: `WIFI:T:${pass ? 'WPA' : 'nopass'};S:${e(name)};${pass ? `P:${e(pass)};` : ''};` } : null;
};

// ---------- messaging ----------
const wss = new WebSocketServer({
  server,
  maxPayload: 32 * 1024,
  verifyClient: ({ origin, req }) => {
    try {
      return !origin || new URL(origin).host === req.headers.host;
    } catch {
      return false;
    }
  },
});
const online = (f) => [...wss.clients].filter((c) => c.readyState === 1 && f(c));
const send = (c, m) => c.readyState === 1 && c.send(JSON.stringify(m));
const everyone = (m) => online(() => true).forEach((c) => send(c, m));

const scores = makeScores({ load, save, config });
// What the prize sign says, and the ticket on show
const sign = (g) => {
  const ticketMode = config.prizeMode === 'ticket',
    here = g.big || (config.prizeMode !== 'jackpot' && config.phoneScores),
    gone = (config.prizeMode !== 'jackpot' && scores.given()) || (!ticketMode && big.state.grandLeft <= 0);
  return {
    prize: config.grandPrizeName,
    prizeImage: prizeUrl(),
    prizeMode: config.prizeMode,
    prizeHere: here,
    prizeGone: gone,
    sign: {
      label: !here ? 'ON THE BIG SCREEN' : ticketMode || !g.big ? 'TOP TICKET WINS' : 'GRAND',
      name: gone ? 'AWARDED!' : config.grandPrizeName,
    },
    ...(g.big
      ? {
          boards: scores.boards(),
          playUrl: baseUrl() + '/play',
          wifi: wifiCode(),
          player: g.state.phone ? scores.data.phones[g.state.phone]?.name || `Phone ${scores.data.phones[g.state.phone]?.no}` : null,
          ticket: g.ticket && {
            n: g.ticket.n,
            value: g.ticket.value,
            url: `${baseUrl()}/t/${g.ticket.code}`,
            check: g.ticket.code.slice(-4),
            practice: g.ticket.practice,
            done: !!g.ticket.done,
            saved: g.ticket.phone ? scores.label(g.ticket) : null,
          },
        }
      : {}),
  };
};
const of = (g) => (role) => online((c) => c.game === g && (!role || c.role === role));

const loadedState = load('state.json');
// The best bet for the studs in the purse, shown on the buttons
const advisor = makeAdvisor(config, () => {
    sync();
    tellPhones();
  }),
  advice = (s) => advisor.of(s);
const big = makeGame({
  big: true,
  config,
  advice,
  saved: loadedState,
  clients: (role) => of(big)(role),
  send,
  persist: () => save('state.json', big.state),
  changed: () => sync(),
  sign,
  given: () => config.prizeMode === 'both' && scores.given(),
  onGrand: (h) => {
    if (!h.demo) {
      alertGrand();
      startNag();
    }
  },
  onFinish: (g) => finish(g),
  woke: () => tellPhones(),
});

// ---------- games on phones ----------
const phoneGames = new Map();
function phoneGame(id, ua) {
  if (phoneGames.has(id)) return phoneGames.get(id);
  const p = scores.phone(id, ua);
  if (!p) return null;
  const g = makeGame({
    big: false,
    config,
    advice,
    saved: p.game,
    clients: (role) => of(g)(role),
    send,
    persist: () => {
      p.game = g.state;
      scores.touch();
    },
    changed: () => {
      of(g)().forEach((c) => c.role !== 'phone' && send(c, g.publicState()));
      me(id);
    },
    sign,
    onFinish: (q) => finish(q),
  });
  g.id = id;
  phoneGames.set(id, g);
  return g;
}
setInterval(() => {
  for (const [id, g] of phoneGames) if (!g.state.pending && !of(g)().length && Date.now() - g.last > 600000) phoneGames.delete(id);
}, 60000);
const bigFree = () => !big.active && !big.state.pending && !big.state.handpay && !big.ticket && of(big)('display').length > 0;
// The phone's own page: who I am, my tickets, the boards.
function me(id) {
  const p = scores.data.phones[id],
    g = phoneGames.get(id);
  if (!p || !g) return;
  const m = {
    t: 'me',
    no: p.no,
    name: p.name,
    tickets: scores.mine(id),
    boards: scores.boards(),
    credits: g.state.credits,
    played: g.state.played,
    wheel: config.wheel,
    spun: !!g.state.spun,
    start: config.startingCredits,
    busy: !!g.state.pending,
    place: g.state.region,
    bigFree: bigFree(),
    seated: big.state.phone === id,
    ...sign(g),
  };
  of(g)('phone').forEach((c) => send(c, m));
}

const adminState = () => ({
  t: 'admin',
  grandLeft: big.state.grandLeft,
  wheel: config.wheel,
  luckAfter: config.luckAfter,
  powerSpins: config.powerSpins,
  odds: config.odds,
  stats: big.state.stats,
  wins: big.state.wins.slice(-20).reverse(),
  handpay: big.state.handpay,
  prize: config.grandPrizeName,
  prizeImage: prizeUrl(),
  uploadKey,
  ntfy: config.ntfy,
  lastPush,
  screens: { display: of(big)('display').length, deck: of(big)('deck').length },
  prizeMode: config.prizeMode,
  phoneScores: config.phoneScores,
  scores: scores.adminView(),
  publicUrl: config.publicUrl,
  baseUrl: baseUrl(),
  addresses: addresses(),
  wifi: config.wifi,
  locked: !!config.screens,
  playing: online((c) => c.role === 'phone').length,
  ticket: big.ticket?.n ?? null,
});
const tellAdmins = () => {
  const a = online((c) => c.admin);
  if (a.length) {
    const m = adminState();
    a.forEach((c) => send(c, m));
  }
};
function sync() {
  const m = big.publicState();
  of(big)().forEach((c) => send(c, m));
  tellAdmins();
}
const tellPhones = () => {
  for (const id of phoneGames.keys()) me(id);
};

let lastPush = null;
async function push(title, message, tags, priority = 5) {
  if (!config.ntfy.enabled) return;
  try {
    const r = await fetch(config.ntfy.server, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify({ topic: config.ntfy.topic, title, message, tags, priority }),
    });
    lastPush = { ok: r.ok, at: Date.now(), detail: r.ok ? 'sent' : `HTTP ${r.status}` };
  } catch (e) {
    lastPush = { ok: false, at: Date.now(), detail: e.cause?.code || e.message };
  }
  if (!lastPush.ok) console.log('Phone alert failed:', lastPush.detail);
  tellAdmins();
}
const alertGrand = () =>
  push('GRAND JACKPOT - HAND PAY', `Someone won the ${big.state.handpay.prize}! Claim code ${big.state.handpay.code}`, [
    'dragon',
    'rotating_light',
  ]);
let nag = null;
function startNag() {
  // repeat the alert each minute until cleared
  clearInterval(nag);
  let n = 0;
  nag = setInterval(() => {
    if (!big.state.handpay || big.state.handpay.demo || ++n > 10) return clearInterval(nag);
    alertGrand();
  }, 60000);
}

// ---------- the end of an expedition ----------
let ticketTimer = null;
// The story on the big screen starts over here, and not before: once the ticket has been scanned, or when the attendant takes it down.
function hideTicket() {
  if (!big.ticket) return;
  clearTimeout(ticketTimer);
  big.ticket = null;
  big.active = false;
  if (big.state.finished) {
    big.fresh();
    save('state.json', big.state);
  }
  sync();
  tellPhones();
  big.toAll({ t: 'attract' });
}
function showTicket(ms) {
  clearTimeout(ticketTimer);
  ticketTimer = setTimeout(hideTicket, ms);
}
function finish(g) {
  const st = g.state,
    t =
      (g.big && st.ticketNo && scores.find(st.ticketNo)) ||
      scores.issue({
        value: st.credits,
        spins: st.played,
        from: g.big ? 'big' : 'phone',
        phone: g.big ? st.phone : g.id,
        practice: !!st.warped,
      });
  if (g.big) {
    st.ticketNo = t.n;
    big.ticket = t;
    save('state.json', st);
    if (t.phone || t.void) showTicket(12000);
    sync();
  } // no phone yet: it stays up until somebody scans it
  else {
    g.fresh();
    g.toAll({ t: 'cashed', n: t.n, value: t.value });
    scores.data.phones[g.id].game = st;
    scores.touch();
    of(g)().forEach((c) => c.role !== 'phone' && send(c, g.publicState()));
    sync();
  }
  tellPhones();
}
const phoneMessages = {
  claim(c, m) {
    const r = scores.claim(m.code, c.id);
    if (r.error) return send(c, { t: 'claimed', error: r.error });
    if (big.ticket === r.ticket) showTicket(8000); // saved: give the crowd a moment to see it, then on with the show
    send(c, { t: 'claimed', n: r.ticket.n, value: r.ticket.value });
    sync();
    tellPhones();
  },
  name(c, m) {
    scores.rename(c.id, m.name);
    sync();
    tellPhones();
  },
  // Sit down at the big screen: the next cash-out there goes straight to this phone.
  sit(c) {
    if (!bigFree()) return send(c, { t: 'sat', ok: false });
    if (!big.state.played) big.fresh();
    big.state.phone = c.id;
    big.active = true;
    big.touch();
    save('state.json', big.state);
    send(c, { t: 'sat', ok: true });
    big.toAll({ t: 'welcome', name: scores.data.phones[c.id].name || `Phone ${scores.data.phones[c.id].no}` });
    sync();
    tellPhones();
  },
};

const pinFails = new Map(); // per device address, so nobody can lock the attendant out
const saveConfig = () => save('config.json', config);
const admin = {
  force: (m) => ['hold', 'free', 'grand', 'big', 'luck'].includes(m.kind) && big.play(m.kind),
  clearHandpay: () => {
    const st = big.state;
    if (!st.handpay) return;
    const w = st.wins.find((x) => x.code === st.handpay.code && !x.paid);
    if (w && !st.handpay.demo) {
      w.paid = true;
      w.paidAt = Date.now();
    }
    st.handpay = null;
    clearInterval(nag);
    big.touch();
    save('state.json', st);
    big.toAll({ t: 'handpayCleared' });
    big.finish();
  },
  region: (m) => {
    if (big.state.pending || big.ticket || !Number.isInteger(m.i) || !REGIONS[m.i]) return;
    big.goTo(m.i, big.state.played > 0 || m.i > 0);
    save('state.json', big.state);
    if (m.warp) big.toAll({ t: 'warp', i: m.i }, 'display');
  },
  newGame: () => (big.state.finished ? hideTicket() : big.restart()),
  settings: (m) => {
    const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b,
      str = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : null);
    if (int(m.grandLeft, 0, 99)) big.state.grandLeft = m.grandLeft;
    for (const [k, a] of [
      ['holdOneIn', 5],
      ['freeOneIn', 5],
      ['grandOneIn', 20],
    ])
      if (int(m.odds?.[k], a, 1000000)) config.odds[k] = m.odds[k];
    if (m.luckAfter === 0 || int(m.luckAfter, 5, 200)) config.luckAfter = m.luckAfter;
    if (int(m.powerSpins, 0, 100) && m.powerSpins !== config.powerSpins) {
      config.powerSpins = m.powerSpins;
      big.recharge();
      for (const g of phoneGames.values()) g.recharge();
    }
    if (validWheel(m.wheel)) config.wheel = m.wheel;
    if (str(m.prize, 40)) config.grandPrizeName = str(m.prize, 40);
    if (['both', 'ticket', 'jackpot'].includes(m.prizeMode)) config.prizeMode = m.prizeMode;
    if (typeof m.phoneScores === 'boolean') config.phoneScores = m.phoneScores;
    if (m.publicUrl !== undefined) {
      let u = str(m.publicUrl, 200) || '';
      try {
        if (u) {
          u = new URL(/^https?:\/\//.test(u) ? u : 'http://' + u);
          u = /^https?:$/.test(u.protocol) ? u.origin : config.publicUrl;
        }
        config.publicUrl = u;
      } catch {}
    }
    if (m.wifi && typeof m.wifi === 'object') config.wifi = { name: str(m.wifi.name, 32) || '', pass: str(m.wifi.pass, 63) || '' };
    save('state.json', big.state);
    saveConfig();
    advisor.refresh();
    tellPhones();
  },
  // Only the screens connected right now may drive the big game. Everybody else on the Wi-Fi can still play on their phone.
  lockScreens: (m) => {
    config.screens = m.on
      ? [...new Set(online((c) => c.game === big && ['display', 'deck'].includes(c.role) && c.key).map((c) => c.key))]
      : null;
    saveConfig();
  },
  resetDay: () => {
    scores.resetDay();
    tellPhones();
  },
  resetShow: () => {
    scores.resetShow();
    tellPhones();
  },
  voidTicket: (m) => {
    scores.toggleVoid(m.n);
    if (big.ticket?.void) hideTicket();
    tellPhones();
  },
  clearName: (m) => {
    scores.clearName(m.n);
    tellPhones();
  },
  givePrize: (m) => {
    scores.giveTo(m.n);
    tellPhones();
  },
  hideTicket,
  // Put an unclaimed ticket's QR code back on the main screen, for somebody who missed it
  showTicket: (m) => {
    const t = scores.find(m.n);
    if (!t || t.phone || t.void || big.state.finished || big.state.pending || big.state.handpay || (big.active && big.state.played)) return;
    big.ticket = t;
    showTicket(120000);
  },
  testPush: () => push('Test from your slot machine', 'Phone alerts are working.', ['white_check_mark'], 4),
  tune: (m) => {
    if (validValue(m.key, m.value)) {
      overrides[m.key] = m.value;
      everyone({ t: 'tuning', tuning: tuning() });
    }
  },
  tuneSave: () => save('tuning.json', overrides),
  tuneReset: (m) => {
    if (m.key) delete overrides[m.key];
    else overrides = {};
    everyone({ t: 'tuning', tuning: tuning() });
  },
  // The list of sounds that are playing: shown over the game, and sent back here for the log. play: one recording by itself
  sounds: (m) => big.toAll({ t: 'sounds', on: !!m.on, ...(m.play ? { play: String(m.play).slice(0, 60) } : {}) }, 'display'),
  preview: (m) => big.toAll({ t: 'preview', what: String(m.what).slice(0, 20) }, 'display'),
};

const isLocal = (ip) => /^(::1|127\.|::ffff:127\.)/.test(ip || '');
wss.on('connection', (c, req) => {
  c.ip = req.socket.remoteAddress;
  c.ua = req.headers['user-agent'];
  c.alive = true;
  c.on('pong', () => {
    c.alive = true;
  });
  c.on('error', () => {});
  c.on('close', () => {
    const g = c.game;
    if (!g) return;
    if (c.role === 'display' && !of(g)('display').length && g.state.pending) g.armWatchdog(60000);
    if (g.big) {
      sync();
      tellPhones();
    } else g.toAll(g.publicState());
  });
  c.on('message', (raw) => {
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hello') {
      if (c.game) return;
      c.key = isPhoneId(m.key) ? m.key : null;
      const role = ['display', 'deck', 'admin', 'phone'].includes(m.role) ? m.role : 'other';
      if (m.phone || role === 'phone') {
        const g = phoneGame(c.key, c.ua);
        if (!g || role === 'admin') return;
        c.role = role;
        c.id = c.key;
        c.game = g;
        g.touch();
      } else {
        if (config.screens && ['display', 'deck'].includes(role) && !isLocal(c.ip) && !config.screens.includes(c.key)) {
          send(c, { t: 'locked' });
          return;
        }
        c.role = role;
        c.game = big;
      }
      send(c, { t: 'tuning', tuning: tuning() });
      if (c.game === big) {
        sync();
        if (role === 'display') tellPhones();
      } else {
        of(c.game)().forEach((q) => q.role !== 'phone' && send(q, c.game.publicState()));
        me(c.id);
      }
      if (role === 'display' && c.game.state.pending) {
        send(c, { t: 'round', round: c.game.state.pending });
        c.game.armWatchdog(5 * 60000);
      }
      return;
    }
    const g = c.game;
    if (!g) return;
    if (m.t === 'auth') {
      if (c.role !== 'admin') return;
      const f = pinFails.get(c.ip) || { n: 0, until: 0 };
      if (Date.now() < f.until) return send(c, { t: 'auth', ok: false, wait: true });
      c.admin = String(m.pin) === config.attendantPin;
      if (c.admin) f.n = 0;
      else if (++f.n >= 5) {
        f.n = 0;
        f.until = Date.now() + 30000;
      }
      pinFails.set(c.ip, f);
      send(c, { t: 'auth', ok: c.admin });
      if (c.admin) send(c, adminState());
      return;
    }
    if (c.role === 'phone') {
      if (Object.hasOwn(phoneMessages, m.t)) phoneMessages[m.t](c, m);
      return;
    }
    if (c.admin && Object.hasOwn(admin, m.t)) {
      admin[m.t](m);
      sync();
      return;
    }
    if (c.role !== 'display' && c.role !== 'deck') return;
    if (g.hear(c.role, m)) return;
    if (m.t === 'nextPlayer' && g.big) {
      if (!g.state.finished || g.ticket?.phone) hideTicket();
      return;
    }
    if (c.role !== 'display') return;
    if (m.t === 'heard') {
      if (g.big && Array.isArray(m.list)) for (const a of wss.clients) if (a.admin) send(a, { t: 'heard', list: m.list.slice(0, 60) });
      return;
    }
    if (m.t === 'tour') {
      if (g.big && !g.active && !g.state.played && !g.state.pending && !g.state.handpay && !g.ticket) {
        g.goTo((g.state.region + 1) % REGIONS.length);
        sync();
      }
      return;
    }
  });
});
setInterval(
  () =>
    wss.clients.forEach((c) => {
      if (!c.alive) return c.terminate();
      c.alive = false;
      c.ping();
    }),
  10000,
);

if (big.state.handpay && !big.state.handpay.demo) startNag();
big.finish();
big.active = big.state.played > 0; // somebody was playing when the server stopped
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP'])
  process.on(sig, () => {
    scores.flush();
    process.exit(0);
  });

server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `\nPort ${config.port} is already in use. Is the game already running?\n` : e);
  process.exit(1);
});
server.listen(config.port, () => {
  findIp(sync);
  setInterval(() => findIp(sync), 30000).unref();
  console.log(`\n  ${config.machineName} is running.\n\n  On this PC:  http://localhost:${config.port}`);
  for (const ip of addresses()) console.log(`  On tablets:  http://${ip}:${config.port}\n  On phones:   http://${ip}:${config.port}/play`);
  console.log(
    `\n  Attendant PIN:     ${config.attendantPin}\n  Phone alert topic: ${config.ntfy.topic}   (subscribe to it in the free "ntfy" app)\n\n  Tablets and phones must be on the same Wi-Fi or network as this PC.\n  Keep this window open. Press Ctrl+C to stop.\n`,
  );
});
