// Plays a long song from memory a piece at a time. Not with a media player: Android would show that in its notifications with a progress bar,
// and not unpacked whole either: twenty minutes would fill a tablet's memory. An MP3 is cut into pieces of about 20 seconds; each is unpacked
// with a few extra frames on both sides, which are then skipped, so the pieces join without a gap.
import { load } from './core.js';

const PIECE = 20,
  PRE = 12,
  POST = 4,
  JOIN = 0.012,
  CROSS = 1.5, // seconds in which one song fades into another
  RATES = [[11025, 12000, 8000], 0, [22050, 24000, 16000], [44100, 48000, 32000]];
const KBPS = [
  [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
];
// Where every MP3 frame starts, or null when it is some other kind of file.
function frames(b) {
  let o = 0,
    sr = 0,
    per = 1152;
  const at = [];
  if (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33)
    o = 10 + (((b[6] & 127) << 21) | ((b[7] & 127) << 14) | ((b[8] & 127) << 7) | (b[9] & 127));
  while (o + 4 < b.length) {
    const v = (b[o + 1] >> 3) & 3,
      br = b[o + 2] >> 4,
      r = (b[o + 2] >> 2) & 3;
    if (b[o] !== 0xff || b[o + 1] >> 5 !== 7 || ((b[o + 1] >> 1) & 3) !== 1 || v === 1 || !br || br === 15 || r === 3) {
      if (at.length) break;
      if (++o > 4e5) return null;
      continue;
    }
    sr = RATES[v][r];
    per = v === 3 ? 1152 : 576;
    const n = Math.floor(((per / 8) * KBPS[v === 3 ? 0 : 1][br] * 1000) / sr) + ((b[o + 2] >> 1) & 1);
    if (!at.length) {
      const tag = String.fromCharCode(...b.subarray(o, o + 44));
      if (/Xing|Info/.test(tag)) {
        o += n;
        continue;
      }
    }
    at.push(o);
    o += n;
  }
  return at.length > 50 ? { at: [...at, Math.min(o, b.length)], len: per / sr } : null;
}
const kept = {}; // the songs already fetched, and where each one stopped
export class Tape {
  constructor(ctx, out) {
    this.ctx = ctx;
    this.g = ctx.createGain();
    this.g.gain.value = 0;
    this.g.connect(out);
    this.live = null;
  }
  async open(url) {
    return (kept[url] ||= (async () => {
      const raw = new Uint8Array(await (await load(url)).arrayBuffer()),
        f = frames(raw);
      return { raw, f, at: 0, whole: null };
    })().catch((e) => {
      delete kept[url];
      throw e;
    }));
  }
  // Starts the song, or carries on where it was. Resolves once it sounds.
  async play(url) {
    if (this.live?.url === url) {
      clearTimeout(this.live.off);
      this.live.off = 0;
      return;
    }
    const g = this.ctx.createGain(),
      now = this.ctx.currentTime;
    g.connect(this.g);
    if (this.live) {
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(1, now + CROSS);
    }
    this.halt(CROSS);
    const me = (this.live = { url, g, srcs: [], off: 0, next: 0 }),
      k = (me.k = await this.open(url));
    if (this.live !== me) return;
    if (!k.f) {
      k.whole ||= await this.ctx.decodeAudioData(k.raw.slice().buffer);
      if (this.live !== me) return;
      const s = this.ctx.createBufferSource(),
        from = k.at % k.whole.duration;
      s.buffer = k.whole;
      s.loop = true;
      s.connect(me.g);
      s.start(0, from);
      me.srcs.push({ s, t: this.ctx.currentTime, pos: from, d: Infinity });
      return;
    }
    me.pos = k.at;
    await this.more(me);
    this.tick();
  }
  async more(me) {
    if (me.busy) return;
    me.busy = true;
    try {
      const { raw, f } = me.k,
        n = f.at.length - 1,
        a = Math.min(n - 1, Math.floor(me.pos / f.len)),
        b = Math.min(n, a + Math.round(PIECE / f.len)),
        p = Math.max(0, a - PRE),
        q = Math.min(n, b + POST),
        buf = await this.ctx.decodeAudioData(raw.slice(f.at[p], f.at[q]).buffer);
      if (this.live !== me) return;
      const now = this.ctx.currentTime + 0.05,
        t = Math.max(now, me.next),
        s = this.ctx.createBufferSource(),
        g = this.ctx.createGain(),
        d = (b - a) * f.len;
      s.buffer = buf;
      s.connect(g);
      g.connect(me.g);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(1, t + JOIN);
      g.gain.setValueAtTime(1, t + d);
      g.gain.linearRampToValueAtTime(0, t + d + JOIN);
      s.start(t, (a - p) * f.len, d + JOIN);
      me.srcs = me.srcs.filter((x) => x.t + x.d > now - 1);
      me.srcs.push({ s, t, pos: a * f.len, d });
      me.next = t + d;
      me.pos = b >= n ? 0 : b * f.len;
    } finally {
      me.busy = false;
    }
  }
  tick() {
    const me = this.live;
    if (me?.k?.f && me.srcs.length && me.next < this.ctx.currentTime + 8) this.more(me).catch((e) => console.warn('Music:', e.message));
  }
  // Stops after the fade, and remembers the place.
  stop() {
    const me = this.live;
    if (me && !me.off)
      me.off = setTimeout(() => {
        if (this.live === me) this.halt();
      }, 1200);
  }
  halt(fade = 0.02) {
    const me = this.live;
    this.live = null;
    if (!me) return;
    clearTimeout(me.off);
    const now = this.ctx.currentTime,
      x = me.srcs.filter((s) => s.t <= now).at(-1);
    if (x && me.k) me.k.at = x.pos + now - x.t;
    me.g.gain.cancelScheduledValues(now);
    me.g.gain.setTargetAtTime(0, now, fade / 4);
    for (const { s } of me.srcs)
      try {
        s.stop(now + fade);
      } catch {
        /* over */
      }
  }
}
