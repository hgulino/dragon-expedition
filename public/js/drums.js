// The last empty place in Hold & Spin: the band stops and only its drummer plays on, in the same tempo and through the same old radio, a little
// louder than the band was. It is Sing Sing Sing's own drummer: eight bars of the long solo go round and round.
import { T } from './core.js';

const RATE = 11025,
  JOIN = 0.03, // seconds over which the end of the loop melts into its beginning
  LOUD = [1.15, 1.25]; // compared with the band: between the spins, and at the end of one

export class Drums {
  constructor(radio) {
    this.radio = radio;
    this.on = null;
  }
  // D: this song's measurements (radio.json); loop: [first beat, last beat]
  loop(D, wax) {
    if (this.buf) return this.buf;
    const [a, z] = D.drums.loop.map((b) => Math.round((D.T[b] - 0.012) * RATE)),
      n = z - a,
      k = Math.round(JOIN * RATE),
      b = this.radio.ctx.createBuffer(1, n, RATE * 2),
      d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = wax[a + i] / 32768;
    for (let i = 0; i < k; i++) d[n - k + i] = (wax[z - k + i] * (1 - i / k) + wax[a - k + i] * (i / k)) / 32768;
    this.first = a;
    return (this.buf = b); // marked at double rate and played at half, like the records
  }
  // A phone or tablet has no low notes to give, so the sticks have to carry the drums there.
  sticks() {
    if (this.bus) return this.bus;
    // and every stroke is caught before it can crack a small loudspeaker
    const soft = this.radio.ctx.createDynamicsCompressor();
    soft.threshold.value = -30;
    soft.knee.value = 6;
    soft.ratio.value = 12;
    soft.attack.value = 0.001;
    soft.release.value = 0.09;
    soft.connect(this.radio.in);
    const f = (type, hz, db, to) => {
      const b = this.radio.ctx.createBiquadFilter();
      b.type = type;
      b.frequency.value = hz;
      b.Q.value = 0.6;
      b.gain.value = db;
      b.connect(to);
      return b;
    };
    return (this.bus = f('lowshelf', 350, -9, f('peaking', 1900, 7, soft)));
  }
  // wait: seconds from now
  start(D, wax, wait, speed) {
    this.stop();
    const { ctx } = this.radio,
      at = ctx.currentTime + wait,
      g = ctx.createGain(),
      src = ctx.createBufferSource();
    src.buffer = this.loop(D, wax);
    src.loop = true;
    src.playbackRate.value = speed / 2;
    src.connect(g);
    g.connect(this.sticks());
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(1, at + 0.02);
    src.start(at);
    this.on = { g, src, at, speed, wax };
    this.lift(LOUD[0], 0.05, wait);
  }
  // How much louder than the band, reached within s seconds, after wait seconds.
  lift(k, s, wait = 0) {
    const p = this.radio.lift.gain,
      t = this.radio.ctx.currentTime + wait,
      v = p.value;
    p.cancelScheduledValues(0);
    p.setValueAtTime(wait ? 1 : v, t);
    p.linearRampToValueAtTime(k === 1 ? 1 : k * T('hold.drums'), t + s);
  }
  // The place is spinning.
  build(s) {
    if (this.on) this.lift(LOUD[1], s);
  }
  // Nothing landed: the needle is dragged off the record. Returns how long that takes.
  scratch() {
    const me = this.on,
      { ctx } = this.radio;
    if (!me) return 0;
    const n = this.buf.length,
      x = this.first + ((Math.max(0, ctx.currentTime - me.at) * me.speed * RATE) % n);
    this.stop();
    return this.radio.rip(me.wax, x, me.speed);
  }
  stop() {
    const me = this.on;
    if (!me) return;
    const t = this.radio.ctx.currentTime,
      p = me.g.gain,
      v = p.value;
    p.cancelScheduledValues(0);
    p.setValueAtTime(v, t);
    p.linearRampToValueAtTime(0, t + 0.02);
    me.src.stop(Math.max(t, me.at) + 0.05);
    this.lift(1, 0.05);
    this.on = null;
  }
}
