import { T, curveOf, tween, wait, short, LABEL, TITLE } from './core.js';
import { SPR } from './sprites.js';
import { sfx, spinLoop, lastPlace } from './audio.js';
import { REGIONS } from './regions.js';
import { drawParchment, mapBorder } from './parchment.js';

const FILL = [
  'A',
  'K',
  'Q',
  'J',
  'A',
  'K',
  'Q',
  'J',
  'helmet',
  'shield',
  'sword',
  'explorer',
  'emperor',
  'dragon',
  'helmet',
  'shield',
  'orb',
  'orb',
];
const LINE_COLORS = ['#ffd54a', '#ff5a3c', '#4fe3c1', '#6db7ff', '#ff8ad8', '#b6ff5a'];
const JCOL = { mini: '#43d17a', minor: '#4fa8ff', major: '#d36bff', grand: '#ffd54a' };

// One spinning strip. It may be a column of 3, a giant 3x3 symbol, or a single Hold & Spin cell.
class Strip {
  constructor(reels, col, row, size, rows, hold = false) {
    Object.assign(this, { reels, col, row, size, rows, hold, pos: 0, v: 0, vel: 0, mode: 'rest', items: new Map(), boost: 1, glow: 0 });
  }
  random() {
    if (this.hold) return Math.random() < 0.3 ? this.reels.randomOrb() : { s: 'blank' };
    if (Math.random() < 0.05 && this.col >= 1 && this.col <= 3) return { s: 'gate' };
    const s = FILL[Math.floor(Math.random() * FILL.length)];
    if (s === 'orb') return this.reels.randomOrb();
    return { s: s === 'dragon' && this.col === 0 ? 'K' : s };
  }
  at(i) {
    let it = this.items.get(i);
    if (!it) this.items.set(i, (it = this.random()));
    return it;
  }
  setRest(items) {
    this.mode = 'rest';
    this.vel = 0;
    this.pos = 0;
    this.items.clear();
    items.forEach((it, r) => this.items.set(-r, it));
  }
  visible(r) {
    return this.at(Math.round(this.pos) - r);
  }
  start() {
    this.mode = 'windup';
    this.boost = 1;
    const p0 = this.pos,
      d = T('reel.windup') / this.size;
    return tween(
      T('reel.windupMs'),
      (t) => {
        if (this.mode === 'windup') this.pos = p0 - d * t;
      },
      [0.2, 0.7, 0.5, 1],
      true,
    ).then(() => {
      if (this.mode === 'windup') {
        this.mode = 'run';
        this.v = 0;
      }
    });
  }
  update(dt) {
    const max = (T('reel.speed') * this.boost) / Math.sqrt(this.size),
      before = this.last ?? this.pos;
    if (this.mode === 'run') {
      this.v += (max - this.v) * Math.min(1, dt * 14);
      this.pos += this.v * dt;
    }
    this.vel = dt ? Math.abs(this.pos - before) / dt : 0;
    this.last = this.pos;
    if (this.items.size > 40) for (const k of this.items.keys()) if (k < this.pos - this.rows - 3) this.items.delete(k);
  }
  // Brakes from full speed onto the chosen symbols. The duration is derived from the
  // curve's starting slope, so there is no visible jump in speed when braking begins.
  stop(items) {
    const c = T('reel.stop'),
      slope = Math.min(8, Math.max(0.6, c[1] / Math.max(0.05, c[0]))),
      v = Math.max(this.v, ((T('reel.speed') * this.boost) / Math.sqrt(this.size)) * 0.85);
    const from = this.pos,
      target = Math.ceil(from + (this.rows === 1 ? 2 : T('reel.stopCells'))),
      D = target - from;
    this.mode = 'stop';
    items.forEach((it, r) => this.items.set(target - r, it));
    // no chest may roll in beside a Hold & Spin result and then vanish
    if (this.hold) for (const k of [target - 1, target + 1]) this.items.set(k, { s: 'blank' });
    else this.items.set(target + 1, this.near || this.random());
    this.near = null;
    return tween(
      ((D * slope) / v) * 1000,
      (t) => {
        this.pos = from + D * t;
      },
      'reel.stop',
    ).then(() => {
      this.pos = target;
      this.mode = 'rest';
    });
  }
  // Knocked on by exactly one symbol. `tick` fires each time a tooth of the ratchet goes by.
  async nudge(it, ms, tick) {
    const at = Math.round(this.pos);
    let n = 0;
    this.items.set(at + 1, it);
    this.items.set(at + 2, { s: 'A' });
    await tween(
      ms,
      (t) => {
        this.pos = at + t;
        if (t * 6 > n + 1 && n < 5) tick(++n);
      },
      'luck.nudge',
    );
    this.pos = at + 1;
  }
}

export class Reels {
  constructor() {
    this.bet = 50;
    this.cols = Array.from({ length: 5 }, (_, c) => new Strip(this, c, 0, 1, 3));
    this.giant = new Strip(this, 1, 0, 3, 1);
    this.useGiant = false;
    this.holdCells = null;
    this.pops = new Map();
    this.hl = null;
    this.kick = 0;
    this.time = 0;
    this.frame = 0;
    this.lamp = 0;
    this.theme = 'base';
    this.region = REGIONS[0];
    this.cols.forEach((s) =>
      s.setRest([s.random(), s.random(), s.random()].map((x) => (x.s === 'orb' || x.s === 'gate' ? { s: 'A' } : x))),
    );
  }
  randomOrb() {
    const m = [0.5, 1, 1, 1, 2, 2, 3, 5][Math.floor(Math.random() * 8)];
    return Math.random() < 0.06 ? { s: 'orb', v: 0, j: Math.random() < 0.7 ? 'mini' : 'minor' } : { s: 'orb', v: Math.round(this.bet * m) };
  }
  get strips() {
    return this.holdCells ? this.holdCells.flat() : this.useGiant ? [this.cols[0], this.giant, this.cols[4]] : this.cols;
  }
  center(c, r) {
    const { x, y, cw, ch } = this.L;
    return [x + (c + 0.5) * cw, y + (r + 0.5) * ch];
  }
  pop(c, r, scale, ms, curve) {
    const k = c + ',' + r,
      o = { s: scale };
    this.pops.set(k, o);
    return tween(
      ms,
      (t) => {
        o.s = scale + (1 - scale) * t;
      },
      curve,
    ).then(() => {
      if (this.pops.get(k) === o) this.pops.delete(k);
    });
  }

  // The worn-map board around the reels, redrawn only when the size or region changes.
  buildFrame(dpr = 1) {
    const { x, y, w, h, pad: p } = this.L,
      c = document.createElement('canvas'),
      W = w + p * 4,
      H = h + p * 4,
      k = Math.min(1.5, dpr);
    c.width = W * k;
    c.height = H * k;
    const g = c.getContext('2d');
    g.scale(k, k);
    drawParchment(g, p * 0.5, p * 0.5, W - p, H - p, {
      unit: p * 0.32,
      rough: p * 0.55,
      seed: 13 + REGIONS.indexOf(this.region),
      burn: 0.8,
    });
    this.board = { img: c, x: x - p * 2, y: y - p * 2, w: W, h: H };
    this.snow = null;
    if (this.region.ice) {
      // snow banked on the top edge, icicles hanging into the reels
      const q = (this.snow = document.createElement('canvas'));
      q.width = W * k;
      q.height = H * k;
      const s = q.getContext('2d');
      s.scale(k, k);
      let a = 9;
      const r = () => (a = (a * 16807) % 2147483647) / 2147483647;
      const G = s.createLinearGradient(0, p * 0.4, 0, p * 5);
      G.addColorStop(0, '#fff');
      G.addColorStop(0.4, '#dff4ff');
      G.addColorStop(1, 'rgba(120,200,245,.35)');
      s.fillStyle = G;
      s.shadowColor = 'rgba(10,60,110,.7)';
      s.shadowBlur = p * 0.3;
      s.beginPath();
      s.moveTo(p * 0.4, p * 1.6);
      for (let i = 0; i <= 40; i++) s.lineTo(p * 0.4 + (i / 40) * (W - p * 0.8), p * (0.55 + 0.28 * Math.sin(i * 0.9) + r() * 0.2));
      s.lineTo(W - p * 0.4, p * 1.6);
      for (let X = W - p * 1.0; X > p * 1.2; ) {
        const iw = p * (0.4 + r() * 0.55),
          L = r() < 0.3 ? p * (1.8 + r() * 2.6) : p * (0.4 + r() * 1.3);
        s.lineTo(X, p * 1.75);
        s.lineTo(X - iw / 2, p * 1.8 + L);
        X -= iw;
        s.lineTo(X, p * 1.75);
      }
      s.closePath();
      s.fill();
      s.fillStyle = '#f4fbff';
      for (const [cx, cy] of [
        [p * 1.2, H - p * 1.0],
        [W - p * 1.2, H - p * 1.0],
      ])
        for (let i = 0; i < 6; i++) {
          s.beginPath();
          s.arc(cx + (r() - 0.5) * p * 2.4, cy + r() * p * 0.5, p * (0.5 + r() * 0.5), 0, 7);
          s.fill();
        }
    }
  }
  // Spin and stop on `grid`. onLand(kind, c, r, count) fires for each chest or gate.
  // near: { col, next }, a symbol that must wait just above the window of one reel.
  async spin(grid, isGiant, onLand, near) {
    this.hl = null;
    this.useGiant = isGiant;
    for (const s of this.cols) s.near = near?.col === s.col ? near.next : null;
    const strips = this.strips,
      order = isGiant ? [0, 2, 1] : [0, 1, 2, 3, 4];
    const items = (s) => (s.size === 3 ? [grid[1][0]] : grid[s.col]);
    if (isGiant && this.giant.items.size === 0) this.giant.setRest([{ s: 'emperor' }]);
    sfx('spin');
    spinLoop(true);
    this.onStop?.(-1);
    const started = strips.map((s, i) => wait(i * T('reel.launchStagger'), true).then(() => s.start()));
    await Promise.all(started);
    await wait(T('reel.firstStopMs'), true);
    let gates = 0,
      orbs = 0,
      last = Promise.resolve();
    const landed = [];
    for (const [n, idx] of order.entries()) {
      const s = strips[idx],
        reelsLeft = order.length - n;
      const tease =
        !isGiant &&
        !near &&
        ((gates === 2 && idx <= 3) || (orbs >= 4 && orbs < 9 && orbs + reelsLeft * 3 >= 6) || (orbs >= 3 && idx === 4));
      if (n) await wait(T('reel.staggerMs'), true);
      if (tease || (isGiant && n === 2)) {
        await last;
        const ms = T('reel.teaseMs') * (isGiant ? 0.45 : 1);
        s.boost = T('reel.teaseSpeed');
        s.glow = 1;
        sfx('tease', ms);
        await wait(ms, true);
      }
      const col = items(s);
      for (const it of s.size === 3 ? [] : col) {
        if (it.s === 'gate') gates++;
        if (it.s === 'orb') orbs++;
      }
      const g0 = gates,
        o0 = orbs - col.filter((x) => x.s === 'orb').length;
      last = s.stop(col).then(() => {
        s.glow = 0;
        this.kick = T('reel.thump') * (s.size === 3 ? 2.5 : 1);
        sfx('stop', n, n === order.length - 1);
        this.onStop?.(idx);
        if (s.size === 3) {
          if (col[0].s === 'gate') onLand('gate', 2, 1, 3);
          if (col[0].s === 'orb') for (let c = 1; c < 4; c++) for (let r = 0; r < 3; r++) onLand('orb', c, r, c + r);
        } else {
          let o = o0;
          col.forEach((it, r) => {
            if (it.s === 'gate') onLand('gate', s.col, r, g0);
            if (it.s === 'orb') onLand('orb', s.col, r, ++o);
          });
        }
      });
      landed.push(last);
    }
    await Promise.all(landed);
    spinLoop(false);
  }

  // ----- Hold & Spin board: 15 independent cells -----
  enterHold(start) {
    this.hl = null;
    this.holdCells = Array.from({ length: 5 }, (_, c) =>
      Array.from({ length: 3 }, (_, r) => {
        const s = new Strip(this, c, r, 1, 1, true);
        s.setRest([{ s: 'blank' }]);
        return s;
      }),
    );
    for (const o of start) {
      const s = this.holdCells[o.c][o.r];
      s.setRest([o]);
      s.locked = true;
    }
  }
  exitHold() {
    this.holdCells = this.final = null;
    this.pops.clear();
  }
  // Only one place is empty: everything else goes dark around it.
  aimLast() {
    const s = this.holdCells.flat().find((q) => !q.locked);
    this.final = { c: s.col, r: s.row, t0: this.time, heat: 0, turn: 0 };
    return this.center(s.col, s.row);
  }
  // onHeat(0..1): the last place is spinning and the drum roll is building
  async holdSpin(land, onLand, onHeat) {
    const open = this.holdCells.flat().filter((s) => !s.locked),
      filled = 15 - open.length;
    sfx('spin');
    spinLoop(true);
    open.forEach((s) => s.start());
    await wait(T('hold.spinMs'), true);
    const jobs = [];
    let n = filled;
    for (const s of open) {
      const o = land.find((x) => x.c === s.col && x.r === s.row);
      if (this.final) {
        const ms = T('hold.finalMs');
        s.glow = 1;
        lastPlace.build(ms);
        await tween(
          ms,
          (t) => {
            this.final.heat = t;
            s.boost = 1 - 0.72 * Math.max(0, (t - 0.55) / 0.45); // towards the end it only crawls
            onHeat?.(t);
          },
          null,
          true,
        );
        lastPlace.cut();
        spinLoop(false);
      } else if (open.length <= 2) {
        s.glow = 1;
        sfx('tease', T('hold.lastTeaseMs'));
        await wait(T('hold.lastTeaseMs'), true);
      } else await wait(T('hold.staggerMs'), true);
      const job = s.stop([o || { s: 'blank' }]).then(() => {
        s.glow = 0;
        if (this.final) this.final.heat = 0;
        if (!o) return;
        s.locked = true;
        this.kick = T('reel.thump') * 1.6;
        onLand(o, ++n);
        return this.pop(o.c, o.r, T('pearl.landScale'), T('pearl.landMs'), 'pearl.land');
      });
      jobs.push(job);
      if (open.length <= 2) await job;
    }
    await Promise.all(jobs);
    spinLoop(false);
  }
  // A chest thrown onto an open place.
  drop(o) {
    const s = this.holdCells[o.c][o.r];
    s.setRest([o]);
    s.locked = true;
    this.kick = T('reel.thump') * 2.6;
    return this.pop(o.c, o.r, T('pearl.landScale'), T('pearl.landMs'), 'pearl.land');
  }
  remove(c, r) {
    const s = this.holdCells[c][r];
    s.setRest([{ s: 'blank' }]);
  }

  update(dt) {
    this.time += dt;
    this.kick *= Math.exp(-dt * 16);
    if (this.final) this.final.turn += dt * (4 + 16 * this.final.heat);
    this.strips.forEach((s) => s.update(dt));
    // while the reels rest, every now and then one of the characters does something
    const me = this.idler,
      still = !this.hl && !this.holdCells && this.strips.every((s) => s.mode === 'rest');
    if (!still || (me && this.time - me.t0 > 2)) this.idler = null;
    if (!still) this.nextIdle = this.time + 2.5;
    else if (!this.idler && this.time > (this.nextIdle || 0) && T('reel.idleSec') > 0) {
      this.nextIdle = this.time + 2 + T('reel.idleSec');
      const L = this.strips
        .flatMap((s) => Array.from({ length: s.rows }, (_, r) => [s.col + ',' + r, s.at(Math.round(s.pos) - r)?.s]))
        .filter(([k, n]) => SPR[n]?.act && k !== this.lastIdle);
      if (L.length) {
        const [k] = L[Math.floor(Math.random() * L.length)];
        this.lastIdle = k;
        this.idler = { key: k, t0: this.time };
      }
    }
  }
  // Pippin's flashbulb goes off when her camera is up.
  bulb(g, it, x, y, z, n) {
    const p = SPR[it.s];
    if (!p?.lens?.length) return;
    n %= p.anim.length;
    for (const f of p.flash)
      if (n >= f && n < f + 3) {
        const l = p.lens[n],
          k = z * 0.9 * [1, 0.8, 0.4][n - f];
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.drawImage(SPR.bulb, x + (l[0] - 0.5) * z - k / 2, y + (l[1] - 0.5) * z - k / 2, k, k);
        g.restore();
      }
  }

  // ----- drawing -----
  // The last empty place: all the others in the dark, and a gold frame that beats faster and faster.
  spotlight(g, x, y, W, H) {
    const { cw, ch } = this.L,
      f = this.final,
      a = Math.min(1, (this.time - f.t0) * 2.5),
      beat = 0.5 + 0.5 * Math.sin(f.turn),
      l = x + f.c * cw,
      t = y + f.r * ch;
    g.fillStyle = `rgba(6,2,4,${a * (0.58 + 0.2 * f.heat)})`;
    g.beginPath();
    g.rect(x, y, W, H);
    g.rect(l, t, cw, ch);
    g.fill('evenodd');
    g.lineJoin = 'round';
    for (const [w, c, o] of [
      [0.2, '#ff8a1e', 0.18 + 0.3 * f.heat],
      [0.11, '#ffc23a', 0.45],
      [0.045, '#fff3c0', 1],
    ]) {
      g.globalAlpha = a * o * (0.45 + 0.55 * beat);
      g.strokeStyle = c;
      g.lineWidth = cw * w;
      g.strokeRect(l + cw * 0.02, t + cw * 0.02, cw * 0.96, ch - cw * 0.04);
    }
    g.globalAlpha = 1;
  }
  label(g, it, x, y, s) {
    const t = it.j ? it.j.toUpperCase() : short(it.v),
      size = s * (it.j ? 0.21 : t.length > 5 ? 0.2 : t.length > 3 ? 0.24 : 0.3);
    y += s * 0.2; // on the front of the chest, below the gold
    g.font = `900 ${size}px ${LABEL}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    if (it.j) {
      g.fillStyle = JCOL[it.j];
      g.strokeStyle = '#fff3c0';
      g.lineWidth = s * 0.02;
      const w = s * 0.84,
        h = s * 0.27;
      g.beginPath();
      g.rect(x - w / 2, y - h / 2, w, h);
      g.fill();
      g.stroke();
    }
    g.lineWidth = size * 0.26;
    g.strokeStyle = '#2a0600';
    g.strokeText(t, x, y + size * 0.05);
    g.fillStyle = it.j ? '#fff' : '#ffe27a';
    g.fillText(t, x, y + size * 0.05);
  }
  item(g, it, cx, cy, s, fast, frame = -1) {
    if (it.s === 'blank') {
      g.fillStyle = 'rgba(255,190,90,.07)';
      g.beginPath();
      g.arc(cx, cy, s * 0.28, 0, 7);
      g.fill();
      return;
    }
    const p = SPR[it.s],
      img = fast ? p.blur : frame >= 0 && (p.act || s < 420) ? p.anim[frame % p.anim.length] : s > 340 ? p.still : p.small;
    g.drawImage(img, cx - s / 2, cy - s / 2, s, s);
    if (p.glint && !fast) this.shine(g, p, cx, cy, s);
    if (it.b >= 0 && !fast) {
      const z = s * (0.4 + 0.02 * Math.sin(this.time * 6));
      g.drawImage(SPR.factor[it.b], cx + s * 0.46 - z, cy - s * 0.46, z, z);
    }
    if (it.s === 'orb') this.label(g, it, cx, cy, s);
    if (it.s === 'gate' && !fast) {
      g.font = `400 ${s * 0.27}px ${TITLE}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = s * 0.055;
      g.lineJoin = 'round';
      g.strokeStyle = '#4b0308';
      g.strokeText('BONUS', cx, cy + s * 0.36);
      g.fillStyle = '#ffd54a';
      g.fillText('BONUS', cx, cy + s * 0.36);
    }
    if (it.s === 'dragon' && !fast) {
      g.font = `400 ${s * 0.29}px ${TITLE}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = s * 0.055;
      g.lineJoin = 'round';
      g.strokeStyle = '#3a0508';
      g.strokeText('WILD', cx, cy + s * 0.36);
      g.fillStyle = '#ffe9a0';
      g.fillText('WILD', cx, cy + s * 0.36);
    }
  }
  // light sliding over gold and gems; neighbours are a little out of step
  shine(g, p, x, y, s) {
    const f = Math.floor(((this.time * 0.36 + x * 0.0011 + y * 0.0017) % 1) * p.glint.length);
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.drawImage(p.glint[f], x - s / 2, y - s / 2, s, s);
    g.restore();
  }
  draw(g) {
    const { x, y, cw, ch, pad } = this.L,
      W = cw * 5,
      H = ch * 3,
      mood = this.theme === 'hold' ? ['#5a0d05', '#140200'] : this.theme === 'free' ? ['#0b3a52', '#04101f'] : this.region.reel;
    g.save();
    g.translate(0, this.kick);
    if (!this.board) this.buildFrame();
    const B = this.board;
    g.drawImage(B.img, B.x, B.y, B.w, B.h);
    const fr = 'rgba(224,180,104,.5)';
    g.fillStyle = '#2a1006';
    g.fillRect(x - pad * 0.16, y - pad * 0.16, W + pad * 0.32, H + pad * 0.32);
    const bg = g.createLinearGradient(0, y, 0, y + H);
    bg.addColorStop(0, mood[1]);
    bg.addColorStop(0.5, mood[0]);
    bg.addColorStop(1, mood[1]);
    g.fillStyle = bg;
    g.fillRect(x, y, W, H);
    g.save();
    g.beginPath();
    g.rect(x, y, W, H);
    g.clip();
    const hl = this.hl;
    this.frame = Math.floor(this.time * 12);
    const pulse = hl
      ? 1 +
        (T('win.pulse') - 1) *
          curveOf('win.curve')(Math.min(1, ((((hl.t = this.time - hl.t0) * 1000) % T('win.periodMs')) / T('win.periodMs')) * 2)) *
          (1 - Math.max(0, (((hl.t * 1000) % T('win.periodMs')) / T('win.periodMs') - 0.5) * 2))
      : 1;
    const later = [];
    for (const s of this.strips) {
      const w = cw * s.size,
        h = ch * s.size,
        sx = x + s.col * cw,
        sy = y + s.row * ch,
        size = Math.min(w, h) * 0.97,
        fast = s.vel * s.size > 11;
      g.save();
      g.beginPath();
      g.rect(sx, sy, w, s.size === 3 ? H : h * s.rows);
      g.clip();
      if (s.glow) {
        g.fillStyle = `rgba(255,170,40,${0.25 + 0.15 * Math.sin(this.time * 18)})`;
        g.fillRect(sx, sy, w, H);
      }
      const top = Math.floor(s.pos) + 1;
      for (let i = top; i >= top - s.rows - 1; i--) {
        const cy = sy + (s.pos - i + 0.5) * h;
        if (cy < sy - h / 2 || cy > sy + h * (s.rows + 0.5)) continue;
        const r = Math.round(s.pos) - i,
          key = s.col + ',' + (s.hold ? s.row : r),
          on =
            s.mode === 'rest' &&
            r >= 0 &&
            r < s.rows &&
            (hl?.cells.has(key) || (s.size === 3 && hl && [...hl.cells].some((k) => k[0] > '0' && k[0] < '4')));
        const pop = r >= 0 && r < s.rows ? this.pops.get(key) : null; // only what is showing: the strip's hidden neighbours must not pop
        if (on || (pop && s.mode === 'rest')) {
          later.push([
            s.at(i),
            sx + w / 2,
            cy,
            size * (on ? pulse : pop.s),
            on ? (SPR[s.at(i).s]?.act ? Math.floor(hl.t * 12) : this.frame) : -1,
          ]);
          continue;
        }
        if (hl) {
          const p = SPR[s.at(i).s];
          if (p?.dim) {
            g.globalAlpha = this.dimIn = Math.min(1, (this.time - hl.t0) * 5);
            g.drawImage(p.dim, sx + w / 2 - size / 2, cy - size / 2, size, size);
            g.globalAlpha = 1 - this.dimIn;
          }
          if (g.globalAlpha > 0.01) this.item(g, s.at(i), sx + w / 2, cy, size, fast);
          g.globalAlpha = 1;
          continue;
        }
        const me = this.idler,
          n = me && me.key === key && s.mode === 'rest' ? Math.floor((this.time - me.t0) * 12) : -1;
        this.item(g, s.at(i), sx + w / 2, cy, size, fast, n);
        if (n >= 0) this.bulb(g, s.at(i), sx + w / 2, cy, size, n);
      }
      g.restore();
    }
    // separators
    g.fillStyle = fr;
    const seps = this.useGiant && !this.holdCells ? [1, 4] : [1, 2, 3, 4];
    for (const c of seps) g.fillRect(x + c * cw - 1.5, y, 3, H);
    if (this.holdCells) {
      for (const r of [1, 2]) g.fillRect(x, y + r * ch - 1.5, W, 3);
    }
    // soft shading at top and bottom, like a curved drum
    const sh = g.createLinearGradient(0, y, 0, y + H);
    sh.addColorStop(0, 'rgba(0,0,0,.55)');
    sh.addColorStop(0.1, 'rgba(0,0,0,0)');
    sh.addColorStop(0.9, 'rgba(0,0,0,0)');
    sh.addColorStop(1, 'rgba(0,0,0,.55)');
    g.fillStyle = sh;
    g.fillRect(x, y, W, H);
    if (this.final) this.spotlight(g, x, y, W, H);
    g.restore();
    if (hl) {
      g.fillStyle = `rgba(4,2,8,${0.42 * Math.min(1, (this.time - hl.t0) * 5)})`;
      g.fillRect(x, y, W, H);
    }
    if (hl)
      for (const w of hl.lines) {
        g.beginPath();
        w.path.forEach((r, c) => {
          const [px, py] = this.center(c, r);
          if (c) g.lineTo(px, py);
          else {
            g.moveTo(px - cw * 0.45, py);
            g.lineTo(px, py);
          }
        });
        const col = LINE_COLORS[w.line % LINE_COLORS.length];
        g.lineJoin = g.lineCap = 'round';
        g.globalAlpha = hl.lines.length > 6 ? 0.45 : 0.9;
        g.strokeStyle = 'rgba(0,0,0,.55)';
        g.lineWidth = cw * 0.05;
        g.stroke();
        g.strokeStyle = col;
        g.lineWidth = cw * 0.028;
        g.stroke();
        g.globalAlpha = 1;
      }
    if (hl) this.frames(g, hl);
    for (const a of later) this.item(g, a[0], a[1], a[2], a[3], false, a[4]);
    // Pippin's flash goes off when she is part of a win
    for (const [s, X, Y, z, f] of later) {
      if (f >= 0) this.bulb(g, s, X, Y, z, f);
    }
    if (hl?.plate) this.plate(g, hl);
    for (const s of this.strips)
      if (s.glow) {
        g.strokeStyle = `rgba(255,${190 + 60 * Math.sin(this.time * 20)},80,1)`;
        g.lineWidth = cw * 0.04;
        g.strokeRect(x + s.col * cw, y + s.row * ch, cw * s.size, s.hold ? ch : H);
      }
    if (this.snow) g.drawImage(this.snow, B.x, B.y, B.w, B.h);
    // the map's red dashes march around the reels, faster when something is happening
    mapBorder(
      g,
      x - pad * 0.62,
      y - pad * 0.62,
      W + pad * 1.24,
      H + pad * 1.24,
      pad * 0.44,
      this.time * pad * (hl || this.holdCells ? 7 : 1.6),
    );
    g.restore();
  }
  // Winning places light up: a dark window with turning rays and a glowing frame, sparks running round it.
  frames(g, hl) {
    const { x, y, cw, ch } = this.L,
      one = hl.lines.length === 1,
      col = one ? LINE_COLORS[hl.lines[0].line % LINE_COLORS.length] : this.region.glow,
      boxes = new Map();
    for (const key of hl.cells) {
      const [c, r] = key.split(',').map(Number);
      if (this.useGiant && !this.holdCells && c > 0 && c < 4) boxes.set('G', [x + cw, y, cw * 3, ch * 3]);
      else boxes.set(key, [x + c * cw, y + r * ch, cw, ch]);
    }
    const m = cw * 0.035,
      pop = curveOf('win.frame')(Math.min(1, (this.time - hl.t0) / 0.28));
    for (const [X, Y, w, h] of boxes.values()) {
      g.save();
      g.translate(X + w / 2, Y + h / 2);
      g.scale(pop, pop);
      const a = w / 2 - m,
        b = h / 2 - m;
      g.beginPath();
      g.roundRect(-a, -b, a * 2, b * 2, cw * 0.06);
      g.fillStyle = this.region.reel[1];
      g.fill();
      g.save();
      g.clip();
      g.globalAlpha = 0.34;
      g.fillStyle = col;
      for (let i = 0; i < 10; i++) {
        const t = i * 0.6283 + this.time * 0.5;
        g.beginPath();
        g.moveTo(0, 0);
        g.arc(0, 0, w, t, t + 0.3);
        g.fill();
      }
      g.restore();
      g.beginPath();
      g.roundRect(-a, -b, a * 2, b * 2, cw * 0.06);
      g.globalAlpha = 0.35 + 0.2 * Math.sin(this.time * 7);
      g.strokeStyle = col;
      g.lineWidth = cw * 0.1;
      g.stroke();
      g.globalAlpha = 1;
      g.lineWidth = cw * 0.045;
      g.stroke();
      g.strokeStyle = '#fffbe0';
      g.lineWidth = cw * 0.016;
      g.stroke();
      const L = 2 * (a + b) * 2,
        at = (d) => {
          d = ((d % L) + L) % L;
          return d < 2 * a
            ? [-a + d, -b]
            : d < 2 * (a + b)
              ? [a, -b + d - 2 * a]
              : d < 4 * a + 2 * b
                ? [a - (d - 2 * a - 2 * b), b]
                : [-a, b - (d - 4 * a - 2 * b)];
        };
      g.globalCompositeOperation = 'lighter';
      for (const o of [0, L / 2])
        for (let i = 0; i < 5; i++) {
          const [px, py] = at(this.time * cw * 2.4 + o - i * cw * 0.07),
            z = cw * (0.24 - i * 0.035);
          g.drawImage(SPR.spark, px - z / 2, py - z / 2, z, z);
        }
      g.restore();
    }
  }
  // The amount on a gold-edged sign: under the middle of the winning line, or at the foot of the reels for everything together.
  plate(g, hl) {
    const { x, y, cw, ch } = this.L,
      [small, amount] = hl.plate(),
      w0 = hl.lines[0],
      one = hl.lines.length === 1,
      mid = one ? Math.floor((w0.n - 1) / 2) : 2,
      giant = this.useGiant && !this.holdCells,
      fs = ch * T('win.plate') * (one ? 1 : 1.25);
    let X = x + cw * (one && !giant ? w0.n / 2 : 2.5),
      Y = one && !giant ? y + (w0.path[mid] + 0.86) * ch : y + ch * 2.7;
    Y = Math.min(Y, y + ch * 2.8);
    const k = curveOf('win.frame')(Math.max(0, Math.min(1, (this.time - hl.t0 - 0.08) / 0.3)));
    if (k <= 0) return;
    g.save();
    g.translate(X, Y);
    g.scale(k, k);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `400 ${fs}px ${TITLE}`;
    const tw = Math.max(g.measureText(amount).width, fs * 1.6),
      w = tw + fs * 0.9,
      h = fs * 1.32;
    g.shadowColor = 'rgba(0,0,0,.8)';
    g.shadowBlur = fs * 0.4;
    g.beginPath();
    g.roundRect(-w / 2, -h / 2, w, h, fs * 0.2);
    const G = g.createLinearGradient(0, -h / 2, 0, h / 2);
    G.addColorStop(0, '#fff2a8');
    G.addColorStop(0.5, '#e8a01e');
    G.addColorStop(1, '#8a4a08');
    g.fillStyle = G;
    g.fill();
    g.shadowColor = 'transparent';
    const e = fs * 0.1;
    g.beginPath();
    g.roundRect(-w / 2 + e, -h / 2 + e, w - e * 2, h - e * 2, fs * 0.13);
    g.fillStyle = this.region.reel[0];
    g.fill();
    g.lineWidth = fs * 0.04;
    g.strokeStyle = '#3a0a04';
    g.stroke();
    g.lineJoin = 'round';
    g.lineWidth = fs * 0.22;
    g.strokeStyle = '#8a0f0a';
    g.strokeText(amount, 0, fs * 0.06);
    const F = g.createLinearGradient(0, -fs * 0.45, 0, fs * 0.5);
    F.addColorStop(0.1, '#fff');
    F.addColorStop(0.55, '#fff3c0');
    F.addColorStop(0.95, '#ffc22e');
    g.fillStyle = F;
    g.fillText(amount, 0, fs * 0.06);
    if (small) {
      const q = fs * 0.36;
      g.font = `900 ${q}px ${LABEL}`;
      const z = g.measureText(small).width + q * 1.1;
      g.beginPath();
      g.roundRect(-z / 2, -h / 2 - q * 0.95, z, q * 1.4, q * 0.35);
      g.fillStyle = '#b8231a';
      g.fill();
      g.lineWidth = fs * 0.05;
      g.strokeStyle = '#ffd766';
      g.stroke();
      g.fillStyle = '#fff';
      g.fillText(small, 0, -h / 2 - q * 0.2);
    }
    g.restore();
  }
  highlight(wins, lines = wins, plate = null) {
    const cells = new Set();
    for (const w of wins) for (let c = 0; c < w.n; c++) cells.add(c + ',' + w.path[c]);
    this.hl = { cells, lines, plate, t0: this.time, t: 0 };
  }
}
