// Which sounds are playing right now. A list over the game shows them while they last, and the Dev tools page gets the same list as a log.
// Switch it on with "Show sounds" on the Dev tools page, with the S key on the main screen, or by opening /display.html?sounds.
import { T } from './core.js';

const KEEP = 14;
let box = null,
  n = 0,
  send = null,
  fresh = [];
const rows = new Map(), // what is on the screen: id -> [element, sound]
  lasting = new Set(); // music and the like, that go on until they are ended: they are kept in mind while nobody is looking, too
let watching = false;

// How loud this recording was set on the Dev tools page (1 = as it is).
export const mixOf = (file) => T('mix.' + file) ?? 1;
export const watched = () => watching;
// tell: passes a batch of new sounds on to the Dev tools page
export function watch(on, tell) {
  watching = on;
  if (tell) send = tell;
  if (on && !box) {
    box = document.createElement('div');
    box.id = 'heard';
    document.body.append(box);
    setInterval(paint, 90);
  }
  if (box) {
    box.hidden = !on;
    if (!on) {
      rows.clear();
      box.replaceChildren();
    } else if (!rows.size) lasting.forEach(show);
  }
}
// One sound starts. cue: what the game asked for, file: the recording, v: loudness, wait: seconds until it is heard, secs: how long it lasts
// (0 = until it is ended), kind: 'fx', 'music' or 'place'. Returns a function that says it is over.
export function heard({ cue = '', file, v = 1, pan = 0, wait = 0, secs = 0, kind = 'fx' }) {
  if (!watching && secs) return () => {};
  const now = performance.now(),
    s = { id: ++n, cue, file, v: Math.round(v * 100) / 100, pan: Math.round(pan * 10) / 10, secs, kind, from: now + wait * 1000 };
  s.to = secs ? s.from + secs * 1000 : Infinity;
  s.at = Date.now() + wait * 1000;
  if (!secs) lasting.add(s);
  if (watching) show(s);
  return () => {
    s.to = Math.min(s.to, performance.now());
    lasting.delete(s);
  };
}
function show(s) {
  const { cue, file, kind, secs, pan } = s;
  fresh.push({ cue, file, v: s.v, pan, secs: Math.round(secs * 100) / 100, kind, at: s.at });
  console.log(`[sound] ${kind} ${cue || '-'}: ${file}  loudness ${s.v}${secs ? '  ' + secs.toFixed(2) + ' s' : ''}`);
  const e = document.createElement('p');
  e.className = kind;
  e.innerHTML = '<u></u><b></b><i></i><s></s>';
  e.children[1].textContent = cue || kind;
  e.children[2].textContent = file;
  e.children[3].textContent = Math.round(s.v * 100) + '%';
  if (kind === 'fx') box.append(e);
  else box.prepend(e);
  rows.set(s.id, [e, s]);
}
function paint() {
  const now = performance.now();
  for (const [id, [e, s]] of rows) {
    const over = now > s.to;
    e.classList.toggle('over', over);
    e.firstElementChild.style.width = (s.to === Infinity ? 100 : 100 * Math.max(0, Math.min(1, (s.to - now) / (s.to - s.from)))) + '%';
    if (now > s.to + 2500 || (over && rows.size > KEEP)) {
      e.remove();
      rows.delete(id);
    }
  }
  if (fresh.length) {
    send?.(fresh.splice(0, 60));
    fresh = [];
  }
}
