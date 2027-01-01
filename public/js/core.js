import { SCHEMA, bezier } from './tuning-schema.js';
const defaults = Object.fromEntries(Object.entries(SCHEMA).map(([k, s]) => [k, s.value]));
let vals = { ...defaults };
let cache = {};
// canvas lettering: labels and numbers, and the comic capitals for titles
export const LABEL = 'Label, "Helvetica Neue", Arial, sans-serif',
  TITLE = 'Title, Label, sans-serif';
export const T = (k) => vals[k];
export const curveOf = (k) => (cache[k] ||= bezier(vals[k]));
export function setTuning(v) {
  vals = { ...defaults, ...v };
  cache = {};
}

// All motion runs off one clock, so everything stays in step with the frame.
const live = new Set();
let skipping = false;
export function tick(dt) {
  for (const a of [...live]) {
    a.t += dt * 1000;
    a.step();
  }
}
function run(ms, fn, skip) {
  return new Promise((done) => {
    const a = {
      t: 0,
      skip,
      step() {
        const x = ms <= 0 || (skip && skipping) ? 1 : Math.min(1, a.t / ms);
        fn?.(x);
        if (x >= 1) {
          live.delete(a);
          done();
        }
      },
    };
    live.add(a);
  });
}
// curve: a tuning key, bezier numbers, or omitted for linear. skip: a button tap finishes it early.
export function tween(ms, fn, curve, skip = false) {
  const c = typeof curve === 'string' ? curveOf(curve) : curve ? bezier(curve) : (x) => x;
  return run(ms, (x) => fn(x >= 1 ? 1 : c(x)), skip);
}
export const wait = (ms, skip = false) => run(ms, null, skip);
export const skip = {
  on() {
    skipping = true;
  },
  off() {
    skipping = false;
  },
  get active() {
    return skipping;
  },
};

export const comma = (n) => Math.round(n).toLocaleString('en-US');
export const short = (n) => (n >= 1e6 ? +(n / 1e6).toFixed(2) + 'M' : n >= 10000 ? +(n / 1e3).toFixed(1) + 'K' : comma(n));
export const $ = (s) => document.querySelector(s);

// Everything the pages ask of the server goes through here. The game on GitHub Pages has no server: there web/host.js plays it, in the page around
// this one, and answers instead. All addresses start at the folder "public", wherever that is. In the page that works without internet they are
// not places at all: everything is inside that page (tools/offline/unpack.js), and it fills in the pictures and the pages itself.
const own = (() => {
  try {
    for (let w = window; ; w = w.parent) if (w.gameHost || w === w.parent) return w.gameHost;
  } catch {} // in a frame on somebody else's page
})();
export const asset = (path) => own?.asset?.(path) || new URL('..' + path, import.meta.url).href; // the address of a picture, a sound or a page
export const load = (path, options) => own?.answer(path) || fetch(asset(path), options);
export const openPage = (frame, path) => (own?.open ? own.open(frame, path) : (frame.src = path ? asset(path) : 'about:blank'));
export const tell = (page, word) => page.postMessage(word, own ? '*' : location.origin); // a page from a phone's own memory has no origin
export const heard = (e, word) => (own || e.origin === location.origin) && e.data === word;

// Each browser keeps one random id. It is how a phone owns its tickets, and how the attendant can lock the main screen and deck.
export const PHONE = !!own || new URLSearchParams(location.search).has('phone');
const deviceId = (() => {
  const make = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  try {
    let k = localStorage.getItem('oe-id');
    if (!/^[0-9a-f]{32}$/.test(k || '')) localStorage.setItem('oe-id', (k = make()));
    return k;
  } catch {
    return (window.top.oeId ||= make());
  }
})();
export const mine = PHONE ? { headers: { 'X-Phone': deviceId } } : {}; // for fetching this phone's own game

export function connect(role, on) {
  let ws,
    backoff = 300;
  const api = { send: (m) => ws?.readyState === 1 && ws.send(JSON.stringify(m)), open: false };
  const go = () => {
    ws = own ? own.socket() : new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
    ws.onopen = () => {
      backoff = 300;
      api.open = true;
      api.send({ t: 'hello', role, key: deviceId, phone: PHONE || undefined });
      on.open?.();
    };
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.t === 'locked') setTimeout(() => ws.close(), 5000);
      on[m.t]?.(m);
    };
    ws.onclose = () => {
      api.open = false;
      on.close?.();
      setTimeout(go, backoff);
      backoff = Math.min(3000, backoff * 1.6);
    };
  };
  go();
  return api;
}
