// The bonus music: a pile of swing records coming out of an old radio. Every bonus takes the next one, and the pile is shuffled again once all
// have been heard. The beats of each were measured beforehand (public/audio/radio/radio.json). In the old records, wherever two moments of the
// song match, the needle can hop between them on the beat, so they never run out. The "straight" ones hardly repeat themselves: they play from
// one of their strong moments to their real ending, and then the next record goes on. When the bonus is over the music hops to the song's own ending; if no ending is
// close enough to join cleanly, the needle is dragged off the record instead.
import { T, load } from './core.js';
import { pick } from './util.js';

const SONGS = { sing: 1.14, mood: 1.04, countg: 1, etcetera: 1, mark: 1, smitten: 1 }; // the pile, and the extra speed of each; In the Mood was already sped up
const DRUMMER = 'sing', // the record whose drummer plays on alone at the last place (drums.js)
  BONUS = ['hold', 'free', 'grand'];
const RATE = 11025,
  NICE = 0.33,
  FADE = 0.03; // NICE: how rough a join to the ending may be. Lower = more scratches.
let info = null,
  pile = [],
  next = null; // the record that goes on next. It is fetched while the one before it plays
const wax = {}, // the records themselves as Int16
  coming = {};
// The samples of a record. The page that works without internet has them packed (tools/offline/flac.js), and the browser unpacks that.
async function samples(b) {
  if (new Uint8Array(b, 0, 1)[0] === 82) return new Int16Array(b, 44); // R: the WAV file as it is
  const x = (await new OfflineAudioContext(1, 1, RATE).decodeAudioData(b)).getChannelData(0),
    out = new Int16Array(x.length);
  for (let i = 0; i < x.length; i++) {
    if (i % 2e5 === 0) await new Promise((r) => setTimeout(r)); // a part at a time, or the picture stops
    out[i] = Math.round(x[i] * 32768);
  }
  return out;
}
const fetchSong = (s) =>
  (coming[s] ||= load(`/audio/radio/${s}.wav`)
    .then((r) => {
      if (!r.ok) throw Error('no ' + s);
      return r.arrayBuffer();
    })
    .then(samples)
    .then((x) => (wax[s] = x))
    .catch((e) => {
      delete coming[s];
      console.warn('Bonus song:', e.message);
    }));
function draw(last) {
  if (!pile.length) {
    pile = Object.keys(SONGS).filter((s) => info[s]);
    for (let i = pile.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pile[i], pile[j]] = [pile[j], pile[i]];
    }
    if (pile.at(-1) === last) pile.unshift(pile.pop());
  }
  next = pile.pop();
  return fetchSong(next);
}

export async function loadRadio() {
  if (!info)
    info = await load('/audio/radio/radio.json').then((r) => {
      if (!r.ok) throw Error('no radio songs');
      return r.json();
    });
  await (next ? fetchSong(next) : draw());
  await fetchSong(DRUMMER);
}

export class Radio {
  constructor(ctx, out, play) {
    // play(name, volume, options) plays one of the recorded effects
    this.ctx = ctx;
    this.play = play;
    this.live = null;
    this.at = new Map();
    this.last = {};
    this.bufs = {};
    const g = (v, to) => {
        const n = ctx.createGain();
        n.gain.value = v;
        n.connect(to);
        return n;
      },
      f = (type, hz, q, db, to) => {
        const n = ctx.createBiquadFilter();
        n.type = type;
        n.frequency.value = hz;
        n.Q.value = q;
        n.gain.value = db;
        n.connect(to);
        return n;
      };
    // small loudspeaker: no deep bass, no sparkle, a nasal middle, a valve amplifier pushed a little too hard, and an uneven motor
    this.out = g(1, out);
    this.lift = g(1, this.out); // the drummer on his own is a little louder (drums.js)
    this.lp2 = f('lowpass', 3600, 0.7, 0, this.lift);
    this.lp = f('lowpass', 3600, 0.9, 0, this.lp2);
    this.mid = f('peaking', 1500, 0.9, 6, this.lp);
    const amp = ctx.createWaveShaper(),
      curve = new Float32Array(1025);
    for (let i = 0; i < 1025; i++) {
      const x = i / 512 - 1;
      curve[i] = Math.tanh(1.9 * x + 0.12) - Math.tanh(0.12);
    }
    amp.curve = curve;
    amp.connect(this.mid);
    // the station keeps quiet passages up and loud ones down, so the drum openings are heard too
    const agc = ctx.createDynamicsCompressor();
    agc.threshold.value = -38;
    agc.knee.value = 12;
    agc.ratio.value = 7;
    agc.attack.value = 0.008;
    agc.release.value = 0.3;
    this.trim = g(0.8, amp);
    agc.connect(this.trim);
    this.hp2 = f('highpass', 190, 0.6, 0, agc);
    this.hp = f('highpass', 190, 0.6, 0, this.hp2);
    const motor = ctx.createDelay(0.05);
    motor.delayTime.value = 0.012;
    motor.connect(this.hp);
    this.in = g(0.9, motor);
    this.wow = [];
    for (const [hz, s] of [
      [0.7, 0.0011],
      [6.3, 0.00009],
    ]) {
      const o = ctx.createOscillator(),
        d = g(s, motor.delayTime);
      o.frequency.value = hz;
      o.connect(d);
      o.start();
      this.wow.push([d.gain, s]);
    }
  }
  // For the drummer on his own: the measurements and the sound of his record, or null while it is still on its way.
  record() {
    return info && wax[DRUMMER] ? [info[DRUMMER], wax[DRUMMER]] : null;
  }
  speed(s = DRUMMER) {
    return SONGS[s] * T('radio.speed');
  }
  has(track) {
    return BONUS.includes(track) && Object.keys(wax).length > 0;
  }
  // Takes a record from the pile. If that one has not arrived yet, one that has.
  take(s = wax[next] ? next : pick(Object.keys(wax).filter((w, _, all) => w !== this.played || all.length === 1))) {
    this.played = s;
    pile = pile.filter((p) => p !== s);
    if (next === s) draw(s);
    else fetchSong(next);
    for (const b in this.bufs) if (b !== s && b !== DRUMMER) delete this.bufs[b]; // unpacked records are big
    return s;
  }
  buffer(s) {
    if (!this.bufs[s]) {
      const w = wax[s],
        b = this.ctx.createBuffer(1, w.length, RATE * 2),
        d = b.getChannelData(0);
      for (let i = 0; i < w.length; i++) d[i] = w[i] / 32768;
      this.bufs[s] = b;
    } // marked at double rate, played at half: some tablets refuse 11 kHz
    return this.bufs[s];
  }
  tone() {
    // follows the sliders
    const t = this.ctx.currentTime,
      old = T('radio.old'),
      set = (p, v) => {
        if (this.at.get(p) !== v) {
          this.at.set(p, v);
          p.setTargetAtTime(v, t, 0.1);
        }
      }; // only when a slider moved: some browsers choke on thousands of queued changes
    set(this.out.gain, T('radio.level'));
    for (const n of [this.lp, this.lp2]) set(n.frequency, 5400 - 1900 * old);
    for (const n of [this.hp, this.hp2]) set(n.frequency, 50 + 140 * old);
    set(this.mid.gain, 6 * old);
    for (const [p, s] of this.wow) set(p, s * old);
  }
  // Puts a record on, after `wait` seconds. A record already playing is scratched off first. from: the band joins its drummer again at this beat
  start(track, from, wait = 0) {
    let t = this.ctx.currentTime + 0.05 + wait;
    if (this.live) t += this.scratch() - 0.1;
    this.tone();
    const s = this.take(from === undefined ? undefined : DRUMMER),
      D = info[s],
      speed = this.speed(s),
      old = T('radio.old');
    // the first time a song is heard it starts at the first of its good moments (for Sing Sing Sing that is two bars before the band comes in, not the long drum opening), later at any other
    const fresh = D.starts.filter((b) => b !== this.last[s]),
      b = from ?? (this.last[s] === undefined ? D.starts[0] : pick(fresh));
    this.last[s] = b;
    const me = (this.live = { track, s, D, speed, srcs: [], hop: null, plan: null, ending: false, over: Infinity, extras: [] });
    if (old > 0) {
      me.extras.push(
        this.play(['radio_tune_01', 'radio_tune_02', 'radio_tune_03', 'radio_tune_04', 'radio_tune_05'], 0.5 * old, {
          at: t - this.ctx.currentTime,
          out: this.out,
        }),
        this.play('radio_tune_lp', 0.05 * T('radio.hiss'), { ms: 3.6e6, out: this.out }),
      );
      t += 0.45;
    }
    this.needle(me, b, t, 0.2);
    this.aim(me, b);
    this.tick();
  }
  // Starts reading the record at beat b at time t.
  needle(me, b, t, fade = FADE) {
    const { ctx } = this,
      src = ctx.createBufferSource(),
      g = ctx.createGain(),
      at = me.D.T[b];
    src.buffer = this.buffer(me.s);
    src.playbackRate.value = me.speed / 2;
    const old = me.srcs.at(-1);
    if (old) {
      old.g.gain.setValueAtTime(1, t - fade / 2);
      old.g.gain.linearRampToValueAtTime(0, t + fade / 2);
      old.src.stop(t + fade);
    }
    const t0 = Math.max(ctx.currentTime, t - fade / 2);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(1, t0 + fade);
    src.connect(g);
    g.connect(this.in);
    src.start(t0, (Math.max(0, at - (t - t0) * me.speed) * RATE) / (RATE * 2));
    me.srcs = [...me.srcs.slice(-2), { src, g, t, at, b }];
  }
  when(me, b) {
    const n = me.srcs.at(-1);
    return n.t + (me.D.T[b] - n.at) / me.speed;
  }
  beat(me, t) {
    const n = me.srcs.at(-1),
      x = n.at + (t - n.t) * me.speed,
      { T: B } = me.D;
    let a = n.b;
    while (a < B.length - 1 && B[a + 1] <= x) a++;
    return a;
  }
  // Chooses the next hop: somewhere in the next half minute for variety, and always before the song would run out. Long drum breaks (cuts: [first bar, last bar])
  // are folded down to a fill, and nothing hops into the middle of one.
  aim(me, b) {
    this.wander(me, b);
    const cut = me.D.cuts?.find(([i]) => i >= b);
    if (cut && (!me.hop || me.hop[0] >= cut[0])) me.hop = cut;
  }
  wander(me, b) {
    me.hop = null;
    if (me.D.straight) return;
    const { J, far, T: B, cuts = [] } = me.D,
      ways = (i) => J[i].filter(([j]) => j < far - 8 && Math.abs(j - i) > 15 && !cuts.some(([a, z]) => j > a - 5 && j < z)),
      near = [],
      back = [];
    for (let i = b + 24; i < B.length - 6; i++)
      for (const [j, d] of ways(i)) {
        if (d < 0.34 && i < b + 110) near.push([i, j]);
        if (j < i - 60) back.push([i, j]);
      }
    if (near.length && Math.random() < 0.7) {
      me.hop = pick(near);
      if (back.some(([i]) => i >= me.hop[1] + 24)) return;
    }
    me.hop = back.length ? back[Math.floor(back.length * (0.5 + 0.5 * Math.random()))] : null;
    if (!me.hop)
      for (let i = b + 1; i < B.length - 6 && !me.hop; i++) {
        const w = ways(i).filter(([j]) => j < i - 30);
        if (w.length) me.hop = [i, w[0][0]];
      }
  }
  // The smoothest way from beat b into the ending within n beats, hopping at most twice. Null if every way is rough.
  route(me, b, n) {
    const { J, far, near, T: B } = me.D;
    let at = new Map([[b, { c: 0, hops: [] }]]),
      best = null;
    for (let k = 0; k < n; k++) {
      const next = new Map(),
        put = (m, v) => {
          if (m < B.length && v.c < (next.get(m)?.c ?? 9)) next.set(m, v);
        };
      for (const [q, v] of at) {
        put(q + 1, v);
        if (v.hops.length < 2)
          for (const [m, d] of J[q]) {
            const w = { c: v.c + Math.max(0, d - 0.2), hops: [...v.hops, [q, m]] };
            if (m >= far && m <= near) {
              if (!best || w.c < best.c) best = w;
            } else if (v.hops.length < 1) put(m + 1, w);
          }
      }
      at = next;
    }
    return best && best.c < NICE ? best.hops : null;
  }
  // Bring the song to its own ending. Returns false if that cannot be done nicely.
  finish(beats = 14) {
    const me = this.live;
    if (!me) return false;
    if (me.ending) return true;
    const b = this.beat(me, this.ctx.currentTime) + 2,
      hops = b >= me.D.far ? [] : this.route(me, b, beats);
    if (!hops) return false;
    me.ending = true;
    me.plan = hops;
    me.hop = null;
    this.tick();
    return true;
  }
  // Drags the needle back and forth across the record right where it was, then off. Returns how long that takes.
  scratch() {
    const me = this.live,
      { ctx } = this;
    if (!me) return 0;
    const now = ctx.currentTime + 0.01,
      n = me.srcs.filter((s) => s.t <= now).at(-1) || me.srcs[0],
      len = this.rip(wax[me.s], (n.at + Math.max(0, now - n.t) * me.speed) * RATE, me.speed);
    this.drop(me, 0.012);
    return len;
  }
  // The sound of that. w: the record, x: where the needle is on it, speed: how fast it was turning
  rip(w, x, speed) {
    const { ctx } = this,
      now = ctx.currentTime + 0.01,
      sr = ctx.sampleRate,
      len = 0.78,
      b = ctx.createBuffer(1, Math.ceil(len * sr), sr),
      d = b.getChannelData(0);
    let h = 0;
    const MOVES = [
      [0, speed],
      [0.05, 0],
      [0.09, -4.2],
      [0.2, -3.2],
      [0.23, 0],
      [0.27, 4.6],
      [0.36, 3],
      [0.39, 0],
      [0.43, -5],
      [0.52, 0],
      [0.56, 5.5],
      [0.68, 7],
      [0.78, 0],
    ];
    for (let i = 0, k = 0; i < d.length; i++) {
      const t = i / sr;
      while (k < MOVES.length - 2 && t > MOVES[k + 1][0]) k++;
      const [a, p] = MOVES[k],
        [c, q] = MOVES[k + 1],
        r = p + (q - p) * Math.min(1, (t - a) / (c - a));
      x += (r * RATE) / sr;
      const j = Math.max(0, Math.min(w.length - 2, Math.floor(x))),
        u = Math.max(0, Math.min(1, x - j));
      h += 0.35 * (Math.random() * 2 - 1 - h);
      d[i] = ((w[j] * (1 - u) + w[j + 1] * u) / 32768) * Math.min(1, Math.abs(r) * 1.4) + h * 0.05 * Math.abs(r);
    }
    const s = ctx.createBufferSource(),
      g = ctx.createGain();
    s.buffer = b;
    g.gain.setValueAtTime(1.5, now);
    g.gain.setValueAtTime(1.5, now + len - 0.06);
    g.gain.linearRampToValueAtTime(0, now + len);
    s.connect(g);
    g.connect(this.in);
    s.start(now);
    return len;
  }
  drop(me = this.live, fade = 0.3) {
    if (!me) return;
    const t = this.ctx.currentTime;
    for (const n of me.srcs) {
      n.g.gain.cancelScheduledValues(t);
      n.g.gain.setTargetAtTime(0, t, fade / 3);
      try {
        n.src.stop(t + fade * 2 + 0.02);
      } catch {
        /* already over */
      }
    }
    for (const e of me.extras) e?.stop(fade);
    if (this.live === me) this.live = null;
  }
  // A few times a second: carry out the next hop when it is close, and notice when the song has ended.
  tick() {
    const me = this.live,
      now = this.ctx.currentTime;
    if (!me) return;
    this.tone();
    if (me.plan) {
      while (me.plan.length && this.when(me, me.plan[0][0]) < now + 0.5) {
        const [i, j] = me.plan.shift();
        this.needle(me, j, Math.max(now + 0.02, this.when(me, i)));
      }
      if (!me.plan.length) me.over = this.when(me, me.D.T.length - 1) + (me.D.end - me.D.T.at(-1)) / me.speed;
      if (now > me.over) this.drop(me, 0.4);
      return;
    }
    if (me.hop && this.when(me, me.hop[0]) < now + 0.5) {
      const [i, j] = me.hop;
      this.needle(me, j, Math.max(now + 0.02, this.when(me, i)));
      this.aim(me, j);
    } else if (!me.hop && now > this.when(me, me.D.T.length - 1) + (me.D.end - me.D.T.at(-1)) / me.speed) {
      this.drop(me);
      this.start(me.track);
    }
  }
}
