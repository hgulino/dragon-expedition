// Sound: effects from recordings (sounds.js), bonus music through the old radio (radio.js), and your own music files.
// Nothing is composed by the machine: while a bonus song is still loading, the background music simply plays on.
// To replace something, drop a file into public/audio with the matching name, e.g.
//   music-base.mp3  music-hold.mp3  music-free.mp3  music-grand.mp3  roar.mp3  gong.wav ...
import { T, load } from './core.js';
import { PLACES } from './places.js';
import { SOUND, LIFE, BED, WIND, REEL } from './sounds.js';
import { Radio, loadRadio } from './radio.js';
import { Drums } from './drums.js';
import { Tape } from './tape.js';
import { rand } from './util.js';
import { heard, mixOf } from './soundlog.js';
// What is being asked for just now, and the song that is on: for the list of sounds (soundlog.js).
let cue = '',
  songOver = null;
function song(file, why = '') {
  songOver?.();
  songOver = file ? heard({ cue: why || 'music', file, kind: 'music' }) : null;
}
let lifeBus, windBus, ctx, master, musicBus, fxBus, verb;
const files = {},
  fx = {}; // your own files, and the recorded effects

// Your own music files (tape.js).
let tape = null,
  songPlace = null; // the place whose music is on
function playTape(buf) {
  const p = tape,
    mine = (loopSrc = { g: p.g, s: { buffer: buf, stop: () => p.stop() } });
  p.play(buf.url).catch((e) => {
    if (loopSrc === mine) {
      console.warn('Could not play', buf.url, e.message);
      loopSrc = null;
      const n = track;
      setTimeout(() => {
        if (track === n && !loopSrc && ctx && !radio?.live) put(n, false);
      }, 5000);
    }
  }); // try again
}

export async function startAudio() {
  if (ctx) return ctx.resume();
  const mine = (ctx = new (window.AudioContext || window.webkitAudioContext)());
  ctx.addEventListener('error', () => revive(mine));
  ctx.addEventListener('statechange', () => {
    if (mine.state === 'closed') revive(mine);
  });
  ctx.resume();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 8;
  comp.attack.value = 0.002;
  comp.release.value = 0.18;
  const room = ctx.createGain();
  room.gain.value = 0.72;
  comp.connect(room);
  room.connect(ctx.destination);
  master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(comp);
  musicBus = ctx.createGain();
  musicBus.gain.value = 0.5;
  musicBus.connect(master);
  fxBus = ctx.createGain();
  fxBus.gain.value = 0.9;
  fxBus.connect(master);
  tape = new Tape(ctx, musicBus);
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
  } catch {
    /* older iPads */
  }
  windBus = ctx.createGain();
  windBus.gain.value = 0;
  windBus.connect(master);
  lifeBus = ctx.createGain();
  lifeBus.gain.value = 0;
  lifeBus.connect(master);
  const sr = ctx.sampleRate;
  const ir = ctx.createBuffer(2, sr * 1.8, sr);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  }
  verb = ctx.createConvolver();
  verb.buffer = ir;
  const vg = ctx.createGain();
  vg.gain.value = 0.35;
  verb.connect(vg);
  vg.connect(master);
  radio = new Radio(ctx, musicBus, play);
  drums = new Drums(radio);
  queued = null;
  if (place) ambience();
  clearInterval(ticker);
  ticker = setInterval(() => {
    onAir();
    surroundings();
  }, 60);
  const list = await load('/api/audio')
    .then((r) => r.json())
    .catch(() => []);
  await Promise.all(
    list.map(async (f) => {
      if (f.startsWith('music-')) {
        files[f.replace(/\.\w+$/, '')] = { url: '/audio/' + encodeURIComponent(f) };
        return;
      }
      try {
        files[f.replace(/\.\w+$/, '')] = await ctx.decodeAudioData(await (await load('/audio/' + encodeURIComponent(f))).arrayBuffer());
      } catch {
        console.warn('Could not play', f);
      }
    }),
  );
  if (track) {
    const t = track;
    track = null;
    music(t);
  }
  if (!Object.keys(fx).length) {
    const names = await load('/api/audio/fx')
        .then((r) => r.json())
        .catch(() => []),
      get = async (f) => {
        try {
          fx[f.replace(/\.\w+$/, '')] = await ctx.decodeAudioData(await (await load('/audio/fx/' + encodeURIComponent(f))).arrayBuffer());
        } catch {
          console.warn('Could not play', f);
        }
      };
    const lane = async () => {
      while (names.length) await get(names.shift());
    };
    await Promise.all([1, 2, 3, 4, 5, 6].map(lane)); // a few at a time
  }
  if (place) ambience();
  await loadRadio().catch((e) => console.warn('No bonus songs:', e.message));
}

// The sound hardware can drop out (a speaker unplugged, a tablet switching output). Build everything again on a fresh connection.
let ticker = 0,
  reviving = null;
async function revive(dead) {
  if (ctx !== dead || reviving === dead) return;
  reviving = dead;
  await new Promise((r) => setTimeout(r, 1000)); // one try a second while the hardware is away
  console.warn('Sound stopped, starting it again');
  clearInterval(ticker);
  dead.close().catch(() => {});
  tape.halt();
  bed = [];
  wind = loopSrc = spinNode = null;
  radio.live = queued = null;
  due = {};
  ducked = 0;
  cried = -99;
  const t = track;
  track = null;
  ctx = null;
  startAudio().catch(() => {});
  if (t) music(t);
}

// ---------- music ----------
let region = 'fortress',
  track = null,
  loopSrc = null;
// touring: only the idle show passes through, so the music that is on stays on
export function setRegion(R, touring) {
  region = R.id;
  if (!touring || !songPlace) songPlace = region;
  place = R;
  ambience();
  if (track === 'base') {
    track = null;
    music('base');
  }
}

// A game starts wherever the idle show had got to.
export function songHere() {
  if (songPlace === region) return;
  songPlace = region;
  if (track === 'base') {
    track = null;
    music('base');
  }
}

// ---------- background sounds of each place ----------
let place = null,
  bed = [],
  wind = null,
  gustNow = 1,
  due = {};
export const setWind = (g) => {
  gustNow = g;
};
// A spot somewhere left or right of the listener, with some echo for distance.
function spot(v, far = 0.6, pan = rand(-0.8, 0.8)) {
  const g = ctx.createGain(),
    p = ctx.createStereoPanner?.() || ctx.createGain();
  g.gain.value = v;
  if (p.pan) p.pan.value = pan;
  g.connect(p);
  p.connect(lifeBus);
  if (!lifeBus.verb) {
    lifeBus.verb = ctx.createGain();
    lifeBus.verb.connect(verb);
  }
  const w = ctx.createGain();
  w.gain.value = far * lifeBus.gain.value;
  p.connect(w);
  w.connect(lifeBus.verb);
  return g;
}
const loop = (buf, out) => {
  const s = ctx.createBufferSource();
  s.buffer = buf;
  s.loop = true;
  s.connect(out);
  s.start(0, Math.random() * buf.duration);
  return s;
};
const filt = (type, hz, q, out) => {
  const b = ctx.createBiquadFilter();
  b.type = type;
  b.frequency.value = hz;
  b.Q.value = q;
  b.connect(out);
  return b;
};
const at = (out, v) => {
  const g = ctx.createGain();
  g.gain.value = v;
  g.connect(out);
  return g;
};
function ambience() {
  if (!ctx) return;
  const now = ctx.currentTime,
    own = files['ambience-' + region] || files['ambience-' + place.sound],
    P = PLACES[region];
  for (const b of [...bed, ...(wind ? [wind] : [])]) {
    b.over?.forEach((f) => f());
    b.g.gain.cancelScheduledValues(now);
    b.g.gain.setTargetAtTime(0, now, 0.5);
    b.stop.forEach((n) => n.stop(now + 2.5));
  }
  bed = [];
  wind = null;
  due = {};
  const g = at(own ? windBus : lifeBus, 0);
  g.gain.setTargetAtTime(own ? 0.4 : 1, now, 0.8);
  bed.push({
    g,
    over: own
      ? [heard({ cue: 'place', file: 'ambience-' + region, kind: 'place', v: 0.4 })]
      : P.bed.filter((b) => fx[BED[b]?.[0]]).map((b) => heard({ cue: 'place: ' + b, file: BED[b][0], v: BED[b][1], kind: 'place' })),
    stop: own
      ? [loop(own, g)]
      : P.bed
          .filter((b) => fx[BED[b]?.[0]])
          .map((b) => {
            const [f, v, o] = BED[b],
              s = loop(fx[f], at(g, v * level(fx[f]) * mixOf(f)));
            s.playbackRate.value = o.rate ?? 1;
            return s;
          }),
  });
  if (own) return;
  // Two layers of wind: broad air, and a thin whistle that only sings in the strong gusts.
  if (fx[WIND]) {
    const [hz, , vol, wh] = P.wind,
      w = at(windBus, 0),
      w2 = at(w, 0),
      wg = at(w, 0),
      s = [loop(fx[WIND], filt('lowpass', hz * 2.4, 0.4, w2)), loop(fx[WIND], filt('bandpass', hz * 2.1, 3, wg))];
    s[0].playbackRate.value = hz / 450;
    s[1].playbackRate.value = 1.7;
    w.gain.setTargetAtTime(1, now, 0.8);
    wind = {
      over: [heard({ cue: 'place: wind', file: WIND, v: vol, kind: 'place' })],
      g: w,
      w2,
      wg,
      src: s,
      hz,
      vol: vol * 3,
      wh,
      stop: s,
    };
  }
  // the wildlife waits until the map and the card are gone
  P.life.forEach(([n, a, b], i) => {
    due[n] = now + 9 + i * 3 + rand(0, 2);
  });
}
// Runs a few times a second: wind follows the gusts on screen, wildlife calls when its time comes.
function surroundings() {
  if (!place || ctx.state !== 'running') return;
  if (ctx.currentTime > ducked) musicBus.gain.setTargetAtTime(0.5 * T('sound.music'), ctx.currentTime, 0.2);
  const t = ctx.currentTime,
    calm = still ? 0 : track === 'base' || !track ? 1 : 0.35;
  windBus.gain.setTargetAtTime(T('sound.wind') * calm, t, 0.4);
  if (loopSrc)
    loopSrc.g.gain.setTargetAtTime(T('sound.own') * (loopSrc.s.buffer === files['music-base-jungle'] ? T('sound.jungle') : 1), t, 0.2);
  lifeBus.gain.setTargetAtTime(T('sound.life') * calm, t, 0.4);
  if (wind) {
    const s = Math.max(0, Math.min(1, (gustNow - 0.4) / 0.95)),
      k = s * s;
    wind.w2.gain.setTargetAtTime(wind.vol * (0.3 + 1.5 * k), t, 0.35);
    wind.wg.gain.setTargetAtTime(wind.vol * wind.wh * 2 * k * s, t, 0.35);
    wind.src[0].playbackRate.setTargetAtTime((wind.hz / 450) * (0.85 + 0.4 * s), t, 0.5);
    wind.src[1].playbackRate.setTargetAtTime(1.4 + 0.7 * s, t, 0.4);
  }
  for (const [n, a, b, v] of PLACES[region].life)
    if (due[n] && t > due[n]) {
      due[n] = t + rand(a, b);
      if (!still) hear(n, v);
    }
}
function hear(n, v = 0.5) {
  const t = ctx.currentTime + 0.02;
  cue = 'place: ' + n;
  if (files[n]) {
    const s = ctx.createBufferSource();
    s.buffer = files[n];
    s.connect(spot(v * mixOf(n), 0));
    s.start(t);
    heard({ cue, file: n, v, secs: s.buffer.duration });
    return;
  }
  if (!(n === CREATURE[region]?.life && cry('idle', 5, () => spot(v, 0.3))))
    LIFE[n]?.((f, g = 1, o = {}) => play(f, g, { ...o, out: spot(v * 1.6, 0.5) }));
  cue = '';
}
// Dev tools: play this place's sounds one after another.
export async function roll(tell) {
  if (!ctx) return;
  const r = region;
  for (const [n, , , v] of PLACES[r].life) {
    if (region !== r) return;
    tell(n);
    hear(n, v);
    await new Promise((d) => setTimeout(d, n === 'march' || n === 'wardrums' || n === 'longhorn' ? 4500 : 2600));
  }
}
export function music(name) {
  if (name === track) return;
  track = name;
  if (!ctx) return;
  drums?.stop();
  // A bonus song is still on: let it play its own ending if it can, otherwise scratch it off.
  const wired = radio.has(name) && !files[`music-${name}-${songPlace}`] && !files['music-' + name];
  if (radio.live) {
    if (radio.live.ending || (!wired && radio.finish())) {
      queued = name;
      return;
    }
    if (wired) {
      queued = null;
      silence();
      radio.start(name);
      return;
    }
    const ms = radio.scratch();
    hold = ctx.currentTime + ms + 0.25;
    queued = name;
    return;
  }
  put(name, wired);
}
// Change the music at once: a bonus song still on is scratched off, even in the middle of its ending.
export function cut(name) {
  if (ctx && radio?.live) {
    hold = ctx.currentTime + radio.scratch() + 0.25;
    track = queued = name;
  } else music(name);
}
// The map is about to unfold: the bonus song, which has played through the whole count, fades out and the background music takes over.
export function settle() {
  if (!ctx || track === 'base') return;
  drums?.stop();
  if (radio?.live) radio.drop(radio.live, 0.9);
  queued = null;
  track = 'base';
  song(null);
  put('base', false);
}
// One place left in Hold & Spin: on the next beat the band stops and only its drummer plays on. A spin without luck scratches him off the record.
export const lastPlace = {
  on() {
    if (!ctx || !radio?.record()) return;
    const me = radio.live,
      wait = me ? Math.max(0.02, Math.min(0.6, radio.when(me, radio.beat(me, ctx.currentTime) + 1) - ctx.currentTime)) : 0.05;
    drums.start(...radio.record(), wait, radio.speed());
    if (me) radio.drop(me, wait);
    silence();
    queued = null;
    song('Sing Sing Sing, drummer only', 'last place');
  },
  build(ms) {
    drums?.build(ms / 1000);
  },
  hit: () => drums?.stop(),
  // again: there is another spin, so he starts once more
  miss(again) {
    if (!drums?.on) return;
    const s = drums.scratch();
    quiet = ctx.currentTime + s + 0.2;
    heard({ cue: 'last place: nothing landed', file: 'record scratch', secs: s });
    if (again) drums.start(...radio.record(), s + 0.2, radio.speed());
  },
  // band: the rest of the band comes back in, right where it does after that solo
  off(band) {
    if (!drums) return;
    drums.stop();
    if (!band || track !== 'hold') return;
    if (files['music-hold-' + songPlace] || files['music-hold']) put('hold', false);
    else {
      radio.start('hold', radio.record()[0].drums.band, Math.max(0, quiet - ctx.currentTime));
    }
  },
};
let drums = null,
  quiet = 0, // until when the needle is still being dragged off
  radio = null,
  playing = null, // the record announced last in the list of sounds
  queued = null,
  hold = 0,
  late = null; // late: a song that was asked for before its record had loaded
function onAir() {
  if (!radio || ctx.state !== 'running') return;
  radio.tick();
  if (radio.live !== playing) {
    playing = radio.live;
    if (playing) song('the old radio: ' + playing.D.name, 'bonus song');
  }
  tape.tick();
  if (late && late === track && !radio.live && radio.has(late)) put(late, true);
  if (queued && !radio.live && ctx.currentTime > hold) {
    const n = queued;
    queued = null;
    put(n, radio.has(n) && !files[`music-${n}-${songPlace}`] && !files['music-' + n]);
  }
}
function silence() {
  if (loopSrc) {
    const { s, g } = loopSrc;
    g.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
    s.stop(ctx.currentTime + 1.2);
    loopSrc = null;
  }
}
function put(name, wired) {
  queued = late = null;
  if (wired) {
    silence();
    radio.start(name);
    return;
  }
  const buf = files[`music-${name}-${songPlace}`] || files['music-' + name];
  if (buf && loopSrc?.s.buffer === buf) return; // the same recording plays on when the place changes
  if (!buf && name !== 'base') {
    late = name;
    if (!loopSrc) {
      const b = files['music-base-' + songPlace] || files['music-base'];
      if (b) {
        playTape(b);
        song(b.url.split('/').pop(), 'music');
      }
    }
    return;
  }
  silence();
  if (buf) playTape(buf);
  song(buf ? decodeURIComponent(buf.url.split('/').pop()) : null);
}
let ducked = 0,
  still = false;
// The game over plays in a cave: no wind and no wildlife of the place outside.
export function hush(on) {
  still = on;
}
export function duck(level = 0.35, ms = 900) {
  if (!ctx) return;
  ducked = ctx.currentTime + ms / 1000 + 1.5;
  const g = musicBus.gain,
    t = ctx.currentTime;
  g.cancelScheduledValues(t);
  g.setTargetAtTime(0.5 * T('sound.music') * level, t, 0.04);
  g.setTargetAtTime(0.5 * T('sound.music'), t + ms / 1000, 0.35);
}

// ---------- effects ----------
let spinNode = null;
// Recordings differ in loudness: scale each by its loudest moment, so the volumes in sounds.js can be compared with each other.
const levels = new WeakMap();
function level(b) {
  if (!levels.has(b)) {
    const d = b.getChannelData(0),
      w = Math.round(b.sampleRate * 0.05);
    let peak = 1e-4,
      top = 1e-6,
      s = 0;
    for (let i = 0, k = 0; i < d.length; i++) {
      const v = Math.abs(d[i]);
      if (v > peak) peak = v;
      s += v * v;
      if (++k === w || i === d.length - 1) {
        top = Math.max(top, s / w);
        s = k = 0;
      }
    }
    levels.set(b, Math.min(0.95 / peak, 0.32 / Math.sqrt(top)));
  }
  return levels.get(b);
}
// Plays one recording (see sounds.js for the options). Returns a handle that can stop it early.
const lastOf = {},
  warned = new Set();
export function play(file, v = 1, { at: wait = 0, rate = 1, vary = 0, to, ms, fade = 0.05, wet = 0, out = fxBus, pan } = {}) {
  if (Array.isArray(file)) {
    const key = file.join(),
      pool = file.filter((f) => f !== lastOf[key]);
    file = lastOf[key] = pool.length ? pool[Math.floor(Math.random() * pool.length)] : file[0];
  }
  const b = fx[file];
  if (!b) {
    if (loadedAll() && !warned.has(file)) {
      warned.add(file);
      console.warn('No recording called', file);
    }
    return null;
  }
  const t = ctx.currentTime + 0.004 + wait,
    s = ctx.createBufferSource(),
    g = ctx.createGain(),
    k = v * level(b) * mixOf(file),
    r = rate * (1 + (Math.random() * 2 - 1) * vary);
  s.buffer = b;
  s.playbackRate.setValueAtTime(r, t);
  s.connect(g);
  let end = g;
  if (pan && ctx.createStereoPanner) {
    end = ctx.createStereoPanner();
    end.pan.value = Math.max(-1, Math.min(1, pan));
    g.connect(end);
  }
  end.connect(out);
  if (wet) {
    const w = ctx.createGain();
    w.gain.value = wet;
    end.connect(w);
    w.connect(verb);
  }
  if (ms) {
    const d = ms / 1000,
      f = Math.min(fade, d / 2);
    s.loop = true;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(k, t + f);
    g.gain.setValueAtTime(k, t + d - f);
    g.gain.linearRampToValueAtTime(0, t + d);
    if (to) s.playbackRate.linearRampToValueAtTime(to, t + d);
    s.start(t, Math.random() * b.duration);
    s.stop(t + d + 0.02);
  } else {
    g.gain.value = k;
    if (to) s.playbackRate.linearRampToValueAtTime(to, t + b.duration);
    s.start(t);
  }
  const over = heard({ cue, file, v: v * mixOf(file), pan: pan || 0, wait, secs: ms ? (ms > 5e5 ? 0 : ms / 1000) : b.duration / r });
  return {
    s,
    g,
    stop(f = 0.05) {
      over();
      const n = ctx.currentTime;
      g.gain.cancelScheduledValues(n);
      g.gain.setTargetAtTime(0, n, f / 3);
      try {
        s.stop(n + f * 2);
      } catch {
        /* over */
      }
    },
  };
}
// One recording by itself, for the Dev tools page.
export function audition(file) {
  if (!ctx) return;
  cue = 'dev tools';
  if (fx[file]) play(file, 0.8);
  else if (files[file] instanceof AudioBuffer) playTake([files[file]], fxBus);
}
const nameOf = (b) => Object.keys(files).find((k) => files[k] === b) || '?';
const loadedAll = () => Object.keys(fx).length > 100;
// Your own files for sounds that climb as they repeat are pitched up the same way.
const CLIMB = { collect: (n = 0) => 2 ** ((n % 13) / 12), pearl: (n = 0) => 2 ** (Math.min(n, 14) / 18) };
// brick.wav, or several takes picked at random: brick-1.wav, brick-2.wav ... (brick_01.wav works too)
const takes = (name) =>
  Object.keys(files)
    .filter((f) => f === name || ((f.startsWith(name + '-') || f.startsWith(name + '_')) && /^\d+$/.test(f.slice(name.length + 1))))
    .map((f) => files[f]);
// Villains with a voice of their own, from recordings in public/audio. `life` is the wildlife call that the idle takes stand in for.
const CREATURE = {
  jungle: { roar: 'lion_roar', idle: 'lion_idle', life: 'tiger' },
  yeti: { roar: 'rhino_roar', idle: 'rhino_roar', life: 'moan' },
  junchi: { roar: 'camel_vocal', idle: 'camel_vocal', life: 'camel' },
};
let cried = -99,
  lastTake = null;
const evened = new WeakMap();
// Recordings differ in loudness; bring each to the same average level.
function even(b) {
  if (!evened.has(b)) {
    const d = b.getChannelData(0);
    let s = 0;
    for (let i = 0; i < d.length; i++) s += d[i] * d[i];
    evened.set(b, Math.min(1.8, 0.24 / Math.sqrt(s / d.length + 1e-9)));
  }
  return evened.get(b);
}
// Plays one take, never the same one twice running.
function playTake(all, out) {
  const fresh = all.filter((b) => b !== lastTake),
    from = fresh.length ? fresh : all,
    b = from[Math.floor(Math.random() * from.length)];
  lastTake = b;
  const s = ctx.createBufferSource(),
    g = ctx.createGain();
  s.buffer = b;
  g.gain.value = even(b) * mixOf(nameOf(b));
  heard({ cue, file: nameOf(b), v: mixOf(nameOf(b)), secs: b.duration });
  s.connect(g);
  g.connect(out);
  if (out === fxBus) g.connect(verb);
  s.start();
}
// This place's villain calls out. `quiet` = stay silent if he called within that many seconds. Returns false if he has no recordings.
export function cry(kind = 'roar', quiet = 0, out = () => fxBus) {
  if (!ctx || ctx.state !== 'running') return false;
  const all = CREATURE[region] ? takes(CREATURE[region][kind]) : [];
  if (!all.length) return false;
  if (ctx.currentTime - cried < quiet) return true;
  cried = ctx.currentTime;
  if (!cue.startsWith('place')) cue = 'villain: ' + kind;
  playTake(all, out());
  cue = '';
  return true;
}
export function sfx(name, ...a) {
  if (!ctx || ctx.state !== 'running') return;
  const own = takes(name);
  cue = name;
  if (own.length) {
    const s = ctx.createBufferSource();
    s.buffer = own[Math.floor(Math.random() * own.length)];
    s.playbackRate.value = CLIMB[name]?.(...a) ?? 1;
    const g = at(fxBus, mixOf(nameOf(s.buffer)));
    s.connect(g);
    s.start();
    heard({ cue, file: nameOf(s.buffer), secs: s.buffer.duration });
    cue = '';
    return;
  }
  SOUND[name]?.(play, ...a);
  cue = '';
}
export function spinLoop(on) {
  if (!ctx) return;
  if (on && !spinNode) {
    const [f, v, o] = REEL;
    cue = 'reels turning';
    spinNode = play(f, v, { ...o, ms: 6e5, fade: 0.08 });
  }
  if (!on && spinNode) {
    spinNode.stop(0.12);
    spinNode = null;
  }
}
