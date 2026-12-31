// The drum roll for the last empty place in Hold & Spin. It is Sing Sing Sing's own drummer: eight bars of the long solo go round and
// round, and while the last place spins, single strokes out of the same solo are played closer and closer together into a roll.
import { T } from './core.js';

const RATE = 11025,
  JOIN = 0.03, // seconds over which the end of the loop melts into its beginning
  LOW = 1.35, // the quiet drumming between the spins
  TONE = [3200, 9000]; // how bright it is then, and at the top of a roll

export class Drums {
  constructor(radio) {
    this.radio = radio;
    this.on = null;
  }
  // D: this song's measurements (radio.json); loop: [first beat, last beat], hits: where the strongest single strokes are, in seconds
  loop(D, wax) {
    if (this.buf) return this.buf;
    const [a, z] = D.drums.loop.map((b) => Math.round((D.T[b] - 0.012) * RATE)),
      n = z - a,
      k = Math.round(JOIN * RATE),
      b = this.radio.ctx.createBuffer(1, n, RATE * 2),
      d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = wax[a + i] / 32768;
    for (let i = 0; i < k; i++) d[n - k + i] = (wax[z - k + i] * (1 - i / k) + wax[a - k + i] * (i / k)) / 32768;
    return (this.buf = b); // marked at double rate and played at half, like the records
  }
  // A phone or tablet has no low notes to give, so the crack of the sticks has to carry the drums.
  bus() {
    if (this.sticks) return this.sticks;
    const { ctx, out } = this.radio,
      f = (type, hz, db, to) => {
        const b = ctx.createBiquadFilter();
        b.type = type;
        b.frequency.value = hz;
        b.Q.value = 0.6;
        b.gain.value = db;
        b.connect(to);
        return b;
      },
      hot = ctx.createWaveShaper(); // drums hit so hard that the old microphone gives out a little
    hot.curve = Float32Array.from({ length: 513 }, (_, i) => Math.tanh(((i - 256) / 256) * 3.2) * 0.8);
    hot.oversample = '2x';
    hot.connect(f('lowshelf', 300, 5, f('peaking', 2400, 8, out)));
    return (this.sticks = f('lowshelf', 300, -4, f('peaking', 1800, 7, hot)));
  }
  start(D, wax, at) {
    this.stop();
    const { ctx } = this.radio,
      out = this.bus(),
      g = ctx.createGain(),
      lp = ctx.createBiquadFilter(),
      src = ctx.createBufferSource();
    lp.type = 'lowpass';
    lp.frequency.value = TONE[0];
    src.buffer = this.loop(D, wax);
    src.loop = true;
    src.playbackRate.value = 0.5;
    src.connect(lp);
    lp.connect(g);
    g.connect(out);
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.setValueAtTime(LOW * T('hold.drums'), at);
    src.start(at);
    this.on = { g, lp, src, roll: null, hits: D.drums.hits };
  }
  // The place is spinning: faster, brighter and louder, with a roll on top that closes up over s seconds.
  build(s) {
    const me = this.on;
    if (!me) return;
    const { ctx } = this.radio,
      out = this.bus(),
      t = ctx.currentTime + 0.02,
      v = T('hold.drums');
    this.hold(me.g.gain, t).linearRampToValueAtTime(2.5 * v, t + s);
    this.hold(me.lp.frequency, t).exponentialRampToValueAtTime(TONE[1], t + s * 0.8);
    this.hold(me.src.playbackRate, t).linearRampToValueAtTime(0.5 * 1.18, t + s);
    const g = ctx.createGain(),
      srcs = [];
    g.gain.setValueAtTime(0.45 * v, t);
    g.gain.exponentialRampToValueAtTime(3.4 * v, t + s);
    g.connect(out);
    for (let x = 0, i = 0; x < s; i++) {
      const p = x / s,
        q = ctx.createBufferSource(),
        e = ctx.createGain(),
        len = 0.17;
      q.buffer = this.radio.buffer('sing');
      q.playbackRate.value = 0.5 * (1 + 0.1 * p) * (1 + (Math.random() - 0.5) * 0.05);
      e.gain.setValueAtTime(i % 2 ? 0.8 : 1, t + x); // right hand, left hand
      e.gain.setTargetAtTime(0, t + x + 0.05, 0.035);
      q.connect(e);
      e.connect(g);
      q.start(t + x, (me.hits[i % me.hits.length] - 0.004) / 2, len / 2);
      srcs.push(q);
      x += 0.12 - 0.068 * Math.min(1, p * 1.5); // 8 strokes a second at first, 19 at the end
    }
    me.roll = { g, srcs };
  }
  hold(param, t) {
    const v = param.value;
    param.cancelScheduledValues(0);
    param.setValueAtTime(v, t);
    return param;
  }
  // Dead silence, just before it stops.
  cut() {
    const me = this.on,
      t = this.radio.ctx.currentTime;
    if (!me) return;
    this.hold(me.g.gain, t).linearRampToValueAtTime(0, t + 0.02);
    this.endRoll(me);
  }
  endRoll(me) {
    if (!me.roll) return;
    const { g, srcs } = me.roll,
      t = this.radio.ctx.currentTime;
    this.hold(g.gain, t).linearRampToValueAtTime(0, t + 0.02);
    for (const q of srcs)
      try {
        q.stop(t + 0.04);
      } catch {
        /* already over */
      }
    me.roll = null;
  }
  // Nothing landed: back to the quiet drumming.
  rest() {
    const me = this.on,
      t = this.radio.ctx.currentTime;
    if (!me) return;
    this.hold(me.lp.frequency, t).setValueAtTime(TONE[0], t);
    this.hold(me.src.playbackRate, t).setValueAtTime(0.5, t);
    this.hold(me.g.gain, t).linearRampToValueAtTime(LOW * T('hold.drums'), t + 0.35);
  }
  stop() {
    const me = this.on;
    if (!me) return;
    this.cut();
    me.src.stop(this.radio.ctx.currentTime + 0.1);
    this.on = null;
  }
}
