import { T, curveOf, tween, wait, LABEL, TITLE } from './core.js';
import { SPR } from './sprites.js';
import { sfx } from './audio.js';
import { REGIONS } from './regions.js';
import { boxPaper, boxBorder, dashes, smooth, ground, DRAGON_BOX } from './boxmap.js';
import { FRAME12 } from './flame.js';
import { rand } from './util.js';
import { drawLift } from './liftoff.js';

export class FX {
  constructor() {
    this.p = [];
    this.fly = new Set();
    this.wall = null;
    this.lift = null; // the balloon or the cloud that hides the screen, see liftoff.js
    this.lens = null; // the picture is seen through binoculars: gives where it is, { top, h }
    this.flash = 0;
    this.flashCol = '255,240,200';
    this.fountain = 0;
    this.map = null;
    this.runner = null;
    this.coin = 'stud10';
    this.drift = null;
    this.quake = 0;
    this.dust = [];
  }
  resize(W, H) {
    this.W = W;
    this.H = H;
    this.u = Math.min(W, H) / 100;
    this.sheet = null;
  }
  add(o) {
    if (this.p.length < 420) this.p.push({ vx: 0, vy: 0, g: 0, life: 1, age: 0, size: 5, rot: 0, vr: 0, kind: 'spark', drag: 0, ...o });
  }
  burst(x, y, n = 18, kind = 'spark', pow = 1) {
    const u = this.u;
    if (kind === 'fire') {
      for (let i = 0; i < Math.ceil(n * 0.55); i++) {
        const a = rand(0, 6.283),
          v = rand(22, 60) * u * pow;
        this.add({
          x,
          y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          g: 60 * u,
          drag: 2,
          life: rand(0.35, 0.65),
          size: rand(5, 8) * u,
          kind,
          rot: Math.floor(rand(0, 99)),
        });
      }
      return;
    }
    for (let i = 0; i < n; i++) {
      const a = rand(0, 6.283),
        v = rand(15, 70) * u * pow;
      this.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 60 * u, drag: 2, life: rand(0.35, 0.9), size: rand(2, 6) * u, kind });
    }
  }
  coins(n, x = this.W / 2, y = this.H, spread = 1) {
    const u = this.u,
      up = Math.sqrt(2 * 200 * u * this.H * 0.85);
    for (let i = 0; i < n; i++)
      this.add({
        x: x + rand(-10, 10) * u,
        y,
        vx: rand(-55, 55) * u * spread,
        vy: -up * rand(0.6, 1),
        g: 200 * u,
        life: 4,
        size: rand(6, 10) * u,
        rot: rand(0, 12),
        vr: rand(8, 20),
        kind: 'coin',
        coin: this.coin,
      });
  }
  // LEGO flame pieces fly from the dragon's mouth to a point.
  fire(x0, y0, x1, y1, n = 6) {
    for (let i = 0; i < Math.ceil(n / 3); i++) {
      const life = rand(0.32, 0.46),
        u = this.u;
      this.add({
        x: x0 + rand(-1, 1) * u,
        y: y0 + rand(-1, 1) * u,
        vx: (x1 - x0) / life + rand(-14, 14) * u,
        vy: (y1 - y0) / life + rand(-14, 14) * u,
        life,
        size: rand(12, 17) * u,
        kind: 'fire',
        rot: Math.floor(rand(0, 99)),
      });
    }
  }
  bang(col = '255,240,200', a = 0.8) {
    this.flash = a;
    this.flashCol = col;
  }
  // Something flies along an arc. draw(ctx, x, y, t)
  async arc(x0, y0, x1, y1, ms, draw, curve = 'hold.collect', skip = false) {
    const h = T('hold.collectArc') * this.H,
      o = { x: x0, y: y0, t: 0, draw };
    this.fly.add(o);
    await tween(
      ms,
      (t) => {
        o.t = t;
        o.x = x0 + (x1 - x0) * t;
        o.y = y0 + (y1 - y0) * t - h * 4 * t * (1 - t);
        if (t > 0.1) this.add({ x: o.x, y: o.y, life: 0.35, size: 4 * this.u, kind: 'spark' });
      },
      curve,
      skip,
    );
    this.fly.delete(o);
  }
  // The villain flees across the screen with the treasure on his head and leaps on the way, coming down hard at x = at. The explorer
  // is right behind him; at Scorpion Palace the great boulder comes rolling and bouncing after the explorer.
  async run(ground, at, stomp) {
    const z = Math.min(this.W * 0.6, this.H * 0.5) * T('luck.size'),
      ball = SPR.boulder ? z * T('luck.ball') : 0,
      lead = z * T('luck.lead'),
      tail = ball ? lead + z * 0.3 + ball / 2 : lead,
      o = (this.runner = { x: -z, y: ground, z, a: 0, up: 0, lead, ball, bx: 0, bup: 0 });
    let n = 0,
      hops = 0;
    const half = z * 0.42,
      hit = () => {
        const f = stomp;
        stomp = null;
        f?.();
      },
      ms = (T('luck.runMs') * (this.W + z + tail)) / (this.W + z * 1.62);
    if (ball) sfx('boulder', ms);
    try {
      await tween(
        ms,
        (t) => {
          o.x = -z * 0.5 + (this.W + z + tail) * t;
          o.jump = Math.max(0, (o.jump || 0) - 0.06);
          o.a = (Math.max(0, o.x + z * 0.5) / (z * T('luck.stride'))) * Math.PI;
          const j = (o.x - at + half) / half,
            air = Math.abs(j) < 1;
          o.up = air ? (1 - j * j) * T('luck.leap') * z : Math.abs(Math.sin(o.a)) * T('luck.bounce') * z;
          if (j >= 1) {
            if (stomp) o.jump = 1;
            hit();
          }
          const k = Math.floor(o.a / Math.PI);
          if (k > n && !air) {
            n = k;
            sfx('step', k);
            this.burst(o.x, ground, 6, 'spark', 0.5);
            for (let i = 0; i < T('luck.spill'); i++)
              this.add({
                x: o.x + rand(-0.12, 0.05) * z,
                y: ground - z * 0.85,
                vx: rand(-45, 5) * this.u,
                vy: rand(-90, -35) * this.u,
                g: 200 * this.u,
                life: 3,
                size: rand(6, 10) * this.u,
                rot: rand(0, 12),
                vr: rand(8, 20),
                kind: 'spark',
              });
          }
          if (ball) {
            o.bx = o.x - tail;
            const w = Math.max(0, o.bx + ball) / (ball * 1.7),
              h = Math.floor(w);
            o.bup = Math.abs(Math.sin(w * Math.PI)) * T('luck.ballHop') * ball;
            if (h > hops) {
              hops = h;
              this.quake = Math.max(this.quake, 0.6);
              sfx('bounce');
              this.puff(o.bx, ground, 2, 0.8);
              this.onBoulder?.(o.bx, ground - ball * 1.1);
            }
          }
        },
        'luck.run',
        true,
      );
      hit();
    } finally {
      if (this.runner === o) this.runner = null;
    }
  }
  drawRunner(g) {
    const { x, y, z, a, up, lead, jump = 0, ball, bx, bup } = this.runner,
      F = SPR.runner,
      P = SPR.hero;
    if (!F?.length) return;
    // the boulder comes last, right behind the explorer
    if (ball) {
      const B = SPR.boulder,
        i = Math.floor((Math.max(0, bx + ball * 2) / (Math.PI * ball)) * B.length) % B.length;
      g.fillStyle = 'rgba(0,0,0,.45)';
      g.beginPath();
      g.ellipse(bx, y, ball * 0.42, ball * 0.07, 0, 0, 7);
      g.fill();
      g.drawImage(B[i], bx - ball / 2, y - ball * 0.98 - bup, ball, ball);
    }
    // the explorer after him, arms out to grab him, jumping out of his boots at the stomp
    if (P?.length) {
      const b = a * 1.35 + 1,
        h = (Math.abs(Math.sin(b)) * T('luck.bounce') + Math.sin(Math.PI * jump) * 0.22) * z,
        X = x - lead;
      g.fillStyle = 'rgba(0,0,0,.4)';
      g.beginPath();
      g.ellipse(X, y, z * 0.17 * (1 - h / z), z * 0.028, 0, 0, 7);
      g.fill();
      const im = P[Math.floor((b / (Math.PI * 2)) * P.length) % P.length];
      g.drawImage(im, X - z / 2, y - z * 0.97 - h, z, z);
      // Pippin photographs him as she runs
      if (im.lens && X > 0 && X < this.W) {
        const t = (performance.now() / 1000) % 0.95,
          n = Math.floor(performance.now() / 950);
        if (n !== this.pics) {
          this.pics = n;
          sfx('snap');
        }
        if (t < 0.24) {
          const k = z * 0.85 * Math.sin(Math.PI * Math.min(1, (t / 0.24) * 0.85 + 0.15));
          g.save();
          g.globalCompositeOperation = 'lighter';
          g.drawImage(SPR.bulb, X - z / 2 + im.lens[0] * z - k / 2, y - z * 0.97 - h + im.lens[1] * z - k / 2, k, k);
          g.restore();
        }
      }
    }
    g.fillStyle = 'rgba(0,0,0,.4)';
    g.beginPath();
    g.ellipse(x, y, z * 0.24 * (1 - up / z), z * 0.035, 0, 0, 7);
    g.fill();
    g.drawImage(F[Math.floor((a / (Math.PI * 2)) * F.length) % F.length], x - z / 2, y - z * 0.97 - up, z, z);
  }
  // A booby trap goes off: the ground rumbles, dust pours from the ceiling and grey stones bury the screen.
  // `mid` runs behind the rubble, then the floor gives way and it all falls through.
  async trap(mid) {
    const { W, H } = this,
      cols = Math.max(6, Math.round(8 * Math.sqrt(W / H))),
      bw = W / cols,
      bh = bw * 0.7,
      rows = Math.ceil(H / bh) + 2,
      B = [];
    for (let r = 0; r < rows; r++)
      for (let c = -1; c <= cols; c++)
        B.push({
          x: (c + (r % 2 ? 0.5 : 0) + 0.25 + rand(-0.14, 0.14)) * bw,
          y: H + bh * 0.4 - r * bh + rand(-0.12, 0.12) * bh,
          d: 0.24 + (r / rows) * 0.5 + rand(0, 0.13),
          z: bw * rand(1.35, 1.75),
          img: SPR.rocks[Math.floor(rand(0, SPR.rocks.length))],
          rot: rand(-0.5, 0.5),
          spin: rand(-2.4, 2.4),
          vx: 0,
          vy: 0,
          vr: 0,
          r,
          down: false,
        });
    const ms = T('wall.ms'),
      w = (this.wall = { B, bw, bh, t: 0, out: false, seams: Array.from({ length: 7 }, () => rand(0.03, 0.97)) });
    sfx('rumble', ms + T('wall.holdMs') * 0.5);
    this.shakeTo = 1;
    await tween(ms, (t) => {
      w.t = t;
      for (const b of B)
        if (!b.down && t > b.d + 0.17) {
          b.down = true;
          this.quake = Math.min(1.6, this.quake + 0.14);
          if (Math.random() < 0.3) this.puff(b.x, b.y + bh * 0.4, 2, 0.8);
          if (performance.now() - (w.said || 0) > 75) {
            w.said = performance.now();
            sfx('rock');
          }
        }
    });
    this.shakeTo = 0.1;
    await mid?.();
    await wait(T('wall.holdMs'));
    for (const b of B) {
      b.go = b.r * 0.022 + rand(0, 0.16);
      b.vx = (b.x - W / 2) * rand(-0.1, 0.35);
      b.vr = rand(-5, 5);
    }
    w.out = true;
    w.age = 0;
    this.shakeTo = 0;
    this.quake = 1.5;
    sfx('collapse');
    for (let i = 0; i < 26; i++) this.puff(rand(0, W), rand(0, H), 1, rand(2.2, 3.6));
    wait(1700).then(() => {
      if (this.wall === w) this.wall = null;
    });
    await wait(650);
  }
  // a soft cloud of stone dust
  // kind: 'dust', or 'powder' for snow
  puff(x, y, n = 1, k = 1, kind = 'dust') {
    const u = this.u;
    for (let i = 0; i < n && this.dust.length < 130; i++)
      this.dust.push({
        x,
        y,
        vx: rand(-9, 9) * u * k,
        vy: rand(-7, 3) * u,
        s: rand(9, 17) * u * k,
        a: 0,
        life: rand(0.9, 1.7) * (0.7 + 0.3 * k),
        img: SPR[kind][Math.floor(rand(0, 4))],
        rot: rand(0, 6),
      });
  }
  trapStep(dt) {
    this.shakeTo ||= 0;
    this.quake += (this.shakeTo - this.quake) * Math.min(1, dt * (this.quake > this.shakeTo ? 3.2 : 5));
    if (this.quake < 0.01) this.quake = 0;
    const w = this.wall,
      u = this.u;
    for (const d of this.dust) {
      d.a += dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= 1 - dt;
      d.s += 9 * u * dt;
    }
    this.dust = this.dust.filter((d) => d.a < d.life);
    this.grit = (this.grit || []).filter((p) => ((p.vy += 190 * u * dt), (p.y += p.vy * dt), p.y < this.H + 20));
    if (!w) return;
    if (!w.out)
      for (const s of w.seams) {
        const n = w.t < 1 ? 0.75 : 0.12;
        if (Math.random() < n && this.grit.length < 260)
          for (let i = 0; i < 3; i++)
            this.grit.push({
              x: s * this.W + rand(-2.2, 2.2) * u,
              y: rand(-6, 0) * u,
              vy: rand(10, 40) * u,
              s: rand(0.25, 0.9) * u,
              c: Math.random() < 0.25 ? 'rgba(120,122,124,.95)' : 'rgba(206,190,154,.6)',
            });
        if (w.t < 0.9 && Math.random() < 0.05) this.puff(s * this.W, rand(0, this.H * 0.25), 1, 0.9);
      }
    else {
      w.age += dt;
      for (const b of w.B)
        if (w.age > b.go) {
          b.vy += 330 * u * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.rot += b.vr * dt;
        }
    }
  }
  drawTrap(g) {
    const w = this.wall,
      { W, H, u } = this;
    if (w) {
      const c = curveOf('wall.drop'),
        at = [];
      for (const b of w.B) {
        let y = b.y,
          rot = b.rot;
        if (!w.out) {
          const t = Math.max(0, Math.min(1, (w.t - b.d) / 0.18));
          if (!t) continue;
          y -= (1 - c(t)) * (H * 1.05 + b.r * w.bh * 0.1);
          rot += b.spin * (1 - t);
        }
        if (y < H + b.z && y > -b.z) at.push([b, y, rot]);
      }
      g.fillStyle = '#1f2123';
      if (!w.out)
        for (const [b, y] of at)
          if (w.t > b.d + 0.34 || w.t >= 1) {
            g.beginPath();
            g.ellipse(b.x, y, w.bw * 0.86, w.bh * 0.92, 0, 0, 7);
            g.fill();
          } // dark gaps behind the stones
      for (const [b, y, rot] of at) {
        g.save();
        g.translate(b.x, y);
        g.rotate(rot);
        g.drawImage(b.img, -b.z / 2, -b.z / 2, b.z, b.z);
        g.restore();
      }
      if (!w.out && w.t < 0.3) {
        g.fillStyle = `rgba(30,18,8,${0.35 * Math.min(1, w.t / 0.15)})`;
        g.fillRect(0, 0, W, H);
      }
    }
    for (const p of this.grit || []) {
      g.fillStyle = p.c;
      g.fillRect(p.x, p.y, p.s, p.s * (1 + p.vy / (60 * u)));
    }
    for (const d of this.dust) {
      const f = d.a / d.life;
      g.globalAlpha = Math.min(1, f * 6) * (1 - f) * 0.95;
      g.save();
      g.translate(d.x, d.y);
      g.rotate(d.rot + f * 0.4);
      g.drawImage(d.img, -d.s / 2, -d.s / 2, d.s, d.s);
      g.restore();
    }
    g.globalAlpha = 1;
  }
  // A found treasure pops up spinning in front of turning light rays, then flies to its place on the trail.
  showLoot(i) {
    this.loot = { i, s: 0, t: 0 };
    return tween(
      T('loot.popMs'),
      (t) => {
        this.loot.s = t;
      },
      'loot.pop',
      true,
    );
  }
  drawLoot(g) {
    const L = this.loot,
      { W, H, u } = this,
      x = W / 2,
      y = H * 0.36,
      R = u * 46 * L.s;
    if (R <= 0) return;
    g.save();
    g.fillStyle = `rgba(20,6,2,${0.62 * Math.min(1, L.s)})`;
    g.fillRect(0, 0, W, H);
    g.translate(x, y);
    g.globalCompositeOperation = 'lighter';
    g.rotate(L.t * 0.35);
    const G = g.createRadialGradient(0, 0, 0, 0, 0, R * 1.3);
    G.addColorStop(0, 'rgba(255,214,110,.6)');
    G.addColorStop(1, 'rgba(255,150,30,0)');
    g.fillStyle = G;
    for (let k = 0; k < 14; k++) {
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, R * 1.3, k * 0.4488, k * 0.4488 + 0.2);
      g.fill();
    }
    g.restore();
    const S = SPR['loot' + L.i];
    g.drawImage(S.still, x - R / 2, y - R / 2, R, R);
    this.shine(g, S, x, y, R, L.t * 0.6);
  }

  shine(g, S, x, y, z, t) {
    if (!S?.glint) return;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.drawImage(S.glint[Math.floor((t % 1) * S.glint.length)], x - z / 2, y - z / 2, z, z);
    g.restore();
  }

  // ----- the expedition map -----
  // The map unfolds over the screen, the trail draws itself to the next stop, then the paper burns open on the new place.
  // A drawn treasure map, not an atlas: six big drawings on one winding trail, and the shadow of the dragon under them all.
  stopAt(i) {
    const { W, H } = this,
      [x, y] = (
        H > W
          ? [
              [0.335, 0.795],
              [0.665, 0.775],
              [0.665, 0.56],
              [0.335, 0.58],
              [0.335, 0.365],
              [0.665, 0.345],
            ]
          : [
              [0.225, 0.745],
              [0.5, 0.765],
              [0.765, 0.745],
              [0.79, 0.41],
              [0.575, 0.43],
              [0.36, 0.405],
            ]
      )[i];
    return [W * x, H * y];
  }
  // Onto the map from the edge of the paper, to the first stop.
  entry() {
    const { W, H } = this;
    return smooth(
      (H > W
        ? [
            [0.262, 0.968],
            [0.2, 0.93],
            [0.155, 0.88],
            [0.19, 0.815],
            [0.335, 0.795],
          ]
        : [
            [0.17, 0.955],
            [0.12, 0.92],
            [0.085, 0.84],
            [0.12, 0.765],
            [0.225, 0.745],
          ]
      ).map(([x, y]) => [x * W, y * H]),
    );
  }
  // The way from stop i to the next, beside the drawings, never through them.
  route(i) {
    const { W, H } = this,
      a = this.stopAt(i),
      b = this.stopAt(i + 1),
      via = (
        H > W
          ? [
              [
                [0.43, 0.806],
                [0.55, 0.788],
              ],
              [
                [0.785, 0.785],
                [0.862, 0.745],
                [0.868, 0.665],
                [0.85, 0.6],
                [0.775, 0.565],
              ],
              [
                [0.56, 0.572],
                [0.44, 0.566],
              ],
              [
                [0.215, 0.588],
                [0.14, 0.55],
                [0.13, 0.465],
                [0.15, 0.39],
                [0.225, 0.363],
              ],
              [
                [0.44, 0.374],
                [0.555, 0.344],
              ],
            ]
          : [
              [
                [0.32, 0.765],
                [0.41, 0.752],
              ],
              [
                [0.59, 0.775],
                [0.68, 0.74],
              ],
              [
                [0.86, 0.758],
                [0.913, 0.69],
                [0.917, 0.56],
                [0.905, 0.46],
                [0.86, 0.405],
              ],
              [
                [0.72, 0.432],
                [0.65, 0.418],
              ],
              [
                [0.5, 0.425],
                [0.43, 0.395],
              ],
            ]
      )[i];
    return smooth([a, ...via.map(([x, y]) => [x * W, y * H]), b]);
  }
  // Two layers, so the dragon's shadow can lie on the paper and under the ink.
  paper() {
    if (this.sheet) return this.sheet;
    const { W, H, u } = this,
      tall = H > W,
      k = Math.min(1.6, Math.sqrt(2.4e6 / (W * H))),
      layer = () => {
        const c = document.createElement('canvas');
        c.width = W * k;
        c.height = H * k;
        const g = c.getContext('2d');
        g.scale(k, k);
        g.imageSmoothingQuality = 'high';
        return [c, g];
      },
      [c, g] = layer(),
      [top, q] = layer();
    const P = boxPaper(g, W, H, u);
    q.drawImage(
      boxBorder(
        W * k,
        H * k,
        u * k,
        P.map(([x, y]) => [x * k, y * k]),
      ),
      0,
      0,
      W,
      H,
    );
    const [bw, bh] = tall ? [W * 0.325, H * 0.166] : [W * 0.235, H * 0.25];
    REGIONS.forEach((R, i) => {
      const [x, y] = this.stopAt(i),
        S = SPR.site[R.id],
        [l, t, w, h] = S.box,
        z = Math.min(bw / w, bh / h);
      ground(q, x, y - u * 1.9, w * z, u, i + 1);
      q.save();
      q.translate(x, y - u * 1.6);
      q.rotate([0.012, -0.014, 0.01, -0.012, 0.014, -0.01][i]);
      q.drawImage(S, -(l + w / 2) * z, -(t + h) * z, z, z);
      q.restore();
    });
    if (tall) this.compass(q, W - u * 15.5, u * 15.5, u * 4);
    else this.compass(q, W * 0.13, H * 0.36, u * 5);
    c.top = top;
    return (this.sheet = c);
  }
  // A compass in the red of the map border.
  compass(g, x, y, r) {
    g.save();
    g.translate(x, y);
    g.strokeStyle = '#6b1c10';
    g.lineJoin = 'round';
    g.lineWidth = r * 0.045;
    g.beginPath();
    g.arc(0, 0, r * 0.72, 0, 7);
    g.moveTo(r * 0.64, 0);
    g.arc(0, 0, r * 0.64, 0, 7);
    g.stroke();
    const ray = (a, L, w, A, B) => {
      g.save();
      g.rotate(a);
      for (const [s, c] of [
        [1, A],
        [-1, B],
      ]) {
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(s * w * r, -w * r);
        g.lineTo(0, -L * r);
        g.closePath();
        g.fillStyle = c;
        g.fill();
        g.lineWidth = r * 0.025;
        g.stroke();
      }
      g.restore();
    };
    for (let i = 0; i < 4; i++) ray(Math.PI / 4 + (i * Math.PI) / 2, 0.62, 0.11, '#c98a42', '#f0dcae');
    for (let i = 0; i < 4; i++) ray((i * Math.PI) / 2, 0.98, 0.15, '#b8231a', '#f0dcae');
    g.font = `900 ${r * 0.42}px ${LABEL}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#7a1c10';
    for (const [t, a, b] of [
      ['N', 0, -1.22],
      ['E', 1.2, 0.02],
      ['S', 0, 1.26],
      ['W', -1.24, 0.02],
    ])
      g.fillText(t, a * r, b * r);
    g.restore();
  }
  async travel(from, to, load) {
    const m = (this.map = {
      have: from === 5 && to === 0 ? 0 : from < to ? to : from,
      from: to - 1,
      to,
      up: 0,
      go: 0,
      x: 0,
      burn: 0,
      seed: Math.random() * 9,
      img: this.paper(),
      P: to ? this.route(to - 1) : this.entry(),
      old: Array.from({ length: to }, (_, i) => (i ? this.route(i - 1) : this.entry())),
    });
    sfx('paper');
    await tween(
      T('map.unfoldMs'),
      (t) => {
        m.up = t;
      },
      'map.unfold',
      true,
    );
    await load();
    await wait(250, true);
    sfx('trail', T('map.travelMs'));
    await tween(
      T('map.travelMs'),
      (t) => {
        m.go = t;
      },
      'map.travel',
      true,
    );
    sfx('stamp');
    await tween(
      260,
      (t) => {
        m.x = t;
      },
      [0.3, 0, 0.3, 1.6],
      true,
    );
    await wait(900, true);
    sfx('fire');
    await tween(
      T('map.burnMs'),
      (t) => {
        m.burn = t;
      },
      'map.burn',
      true,
    );
    this.map = null;
  }
  drawMap(g) {
    const m = this.map,
      { W, H, u } = this,
      off = (1 - m.up) * H * 1.15,
      tall = H > W;
    g.save();
    g.fillStyle = `rgba(20,8,2,${0.85 * Math.min(1, m.up) * (1 - m.burn)})`;
    if (!m.burn) g.fillRect(0, 0, W, H);
    let hole = null;
    if (m.burn > 0) {
      const R = Math.hypot(W, H) * 0.62 * m.burn;
      hole = [];
      for (let i = 0; i < 90; i++) {
        const a = (i / 90) * 6.283,
          r = R * (1 + 0.1 * Math.sin(a * 5 + m.seed) + 0.06 * Math.sin(a * 13 + m.seed * 3) + 0.035 * Math.sin(a * 31 + m.seed));
        hole.push([W / 2 + r * Math.cos(a), H * 0.45 + r * Math.sin(a) * (tall ? 1.15 : 0.85)]);
      }
      g.beginPath();
      g.rect(-9, -9, W + 18, H + 18);
      hole.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      g.clip('evenodd');
    }
    g.translate(W / 2, H + off);
    g.rotate((1 - m.up) * 0.12);
    g.translate(-W / 2, -H);
    g.drawImage(m.img, 0, 0, W, H);
    // the shape of the dragon, as on the boxes: huge, moving very slowly, and only on the paper
    m.age = (m.age || 0) + 1 / 60;
    {
      const h = tall ? H * 0.64 : H * 0.92,
        w = (h * DRAGON_BOX[0]) / DRAGON_BOX[1];
      g.save();
      g.beginPath();
      g.rect(u * 7.6, u * 7.6, W - u * 15.2, H - u * 15.2);
      g.clip();
      g.globalAlpha = 0.56;
      g.translate(W * (tall ? 0.53 : 0.63) - u * 0.8 * Math.sin(m.age * 0.5), H * (tall ? 0.415 : 0.51) + u * 0.5 * Math.sin(m.age * 0.8));
      g.drawImage(SPR.shadow, -w / 2, -h / 2, w, h);
      g.restore();
    }
    g.drawImage(m.img.top, 0, 0, W, H);
    if (this.logo?.complete) {
      const h = u * (tall ? 11 : 10.5),
        w = (h * 0.96) / 0.741,
        x = u * 11.5;
      if (this.lego?.complete) g.drawImage(this.lego, x, u * 11, h, h);
      g.drawImage(this.logo, x + h + u * 2, u * 11 + h * 0.02, w, h * 0.96);
    }
    for (const P of m.old) dashes(g, P, 60, u, 0.8);
    dashes(g, m.P, m.go * 60, u);
    const dot = (x, y, r, c) => {
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fillStyle = c;
      g.fill();
    };
    for (let i = 0; i < 6; i++) dot(...this.stopAt(i), u * (i <= m.from ? 1.25 : 0.95), i <= m.from ? '#c8261a' : '#5a2c10');
    REGIONS.forEach((q, i) => {
      const [x, y] = this.stopAt(i);
      g.font = `900 ${u * 2.3}px ${LABEL}`;
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      g.lineJoin = 'round';
      const w = g.measureText(q.name).width / 2,
        X = Math.max(u * 11 + w, Math.min(W - u * 11 - w, x));
      g.lineWidth = u * 0.7;
      g.strokeStyle = 'rgba(232,196,132,.85)';
      g.strokeText(q.name, X, y + u * 4.2);
      g.fillStyle = '#4a1606';
      g.fillText(q.name, X, y + u * 4.2);
    });
    const have = Math.max(m.have, 0);
    for (let i = 0; i < have; i++) {
      const [x, y] = this.stopAt(i),
        z = u * 7.4;
      g.drawImage(SPR['loot' + i].still, x + u * 2.2, y - z * 0.62, z, z);
    }
    const q = m.go * 60,
      i = Math.min(59, Math.floor(q)),
      f = Math.min(1, q - i),
      hx0 = m.P[i][0] + (m.P[i + 1][0] - m.P[i][0]) * f,
      hy0 = m.P[i][1] + (m.P[i + 1][1] - m.P[i][1]) * f;
    if (m.go > 0) dot(hx0, hy0, u * 1.75 * (1 + 0.6 * Math.sin(Math.PI * Math.min(1, m.x))), '#e0261a'); // one plain red dot, which jumps once when it is there
    // name plate
    const R = REGIONS[m.to],
      y = H * (tall ? 0.888 : 0.875);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    let fs = u * 8.2;
    g.font = `400 ${fs}px ${TITLE}`;
    fs = Math.min(fs, (fs * W * 0.62) / g.measureText(R.name).width);
    g.font = `400 ${fs}px ${TITLE}`;
    g.lineWidth = fs * 0.22;
    g.strokeStyle = '#4a0a08';
    g.strokeText(R.name, W / 2, y);
    g.fillStyle = '#ffd766';
    g.fillText(R.name, W / 2, y);
    const hz = u * (tall ? 72 : 76),
      hx = u * (tall ? 8 : 9.5);
    if (SPR.hands) SPR.hands.forEach((c, k) => g.drawImage(c, (k ? W - hx : hx) - hz / 2, H * (tall ? 0.83 : 0.78) - hz / 2, hz, hz));
    g.restore();
    if (hole) {
      const e = (w, c) => {
        g.beginPath();
        hole.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.closePath();
        g.lineJoin = 'round';
        g.lineWidth = u * w;
        g.strokeStyle = c;
        g.stroke();
      };
      e(6, 'rgba(50,18,4,.55)');
      e(3.2, 'rgba(30,10,2,.85)');
      e(1.7, '#ff7a1a');
      e(0.7, '#ffe48a');
      if (Math.random() < 0.9) {
        const [x, y] = hole[Math.floor(Math.random() * 90)];
        this.add({ x, y, vx: rand(-8, 8) * u, vy: rand(-30, -8) * u, life: 0.9, size: rand(2, 5) * u, kind: 'fire' });
      }
    }
  }
  // A light layer of the region's weather in front of the reels.
  setDrift(kind) {
    this.drift = { snow: 'snow', leaf: 'leaf', ember: 'ember' }[kind] || null;
    this.dp = this.drift
      ? Array.from({ length: this.drift === 'snow' ? 34 : 12 }, () => ({
          x: Math.random(),
          y: Math.random(),
          s: 0.5 + Math.random(),
          p: Math.random() * 9,
        }))
      : [];
  }
  update(dt) {
    if (this.loot) {
      this.loot.t += dt;
      if (Math.random() < 0.35)
        this.add({
          x: this.W / 2 + rand(-20, 20) * this.u,
          y: this.H * 0.36 + rand(-20, 20) * this.u,
          vy: -6 * this.u,
          life: 0.7,
          size: rand(2, 5) * this.u,
        });
    }
    if (this.drift) {
      const w = T('weather.wind') * (this.gust || 1),
        [vx, vy] = { snow: [-0.09, 0.13], leaf: [-0.12, 0.07], ember: [-0.02, -0.09] }[this.drift];
      for (const d of this.dp) {
        d.p += dt;
        d.x = (d.x + vx * w * d.s * dt + 0.02 * Math.sin(d.p * 2) * dt + 1) % 1;
        d.y = (d.y + vy * T('weather.fall') * d.s * dt + 1) % 1;
      }
    }
    this.flash = Math.max(0, this.flash - dt * 2.2);
    if (this.fountain > 0) {
      this.fc = (this.fc || 0) + dt * 34 * this.fountain * T('win.coins');
      while (this.fc >= 1) {
        this.fc--;
        this.coins(1);
      }
    }
    for (const p of this.p) {
      p.age += dt;
      p.vy += p.g * dt;
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vy *= k;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    for (const p of this.p)
      if (p.kind === 'coin' && !p.rang && p.vy > 0 && p.y > this.H) {
        p.rang = true;
        sfx('studfall', (p.x / this.W) * 2 - 1);
      }
    this.p = this.p.filter((p) => p.age < p.life && !(p.vy > 0 && p.y > this.H + 60));
    this.trapStep(dt);
    this.time = (this.time || 0) + dt;
  }
  drawDrift(g) {
    if (!this.drift) return;
    const { W, H, u } = this,
      n = this.dp.length * T('weather.amount');
    for (let i = 0; i < n; i++) {
      const d = this.dp[i],
        x = d.x * W,
        y = d.y * H;
      if (this.drift === 'leaf') {
        g.save();
        g.translate(x, y);
        g.rotate(d.p * 1.6);
        g.scale(1, Math.sin(d.p * 2.2));
        g.fillStyle = i % 3 ? '#8fa83a' : '#c4481c';
        g.beginPath();
        g.ellipse(0, 0, u * 1.5 * d.s, u * 0.5 * d.s, 0, 0, 7);
        g.fill();
        g.restore();
      } else if (this.drift === 'snow') {
        g.fillStyle = `rgba(255,255,255,${0.45 + 0.3 * d.s})`;
        g.beginPath();
        g.arc(x, y, u * 0.42 * d.s, 0, 7);
        g.fill();
      } else {
        const s = u * 2 * d.s;
        g.globalCompositeOperation = 'lighter';
        g.drawImage(SPR.fire, x - s / 2, y - s / 2, s, s);
        g.globalCompositeOperation = 'source-over';
      }
    }
  }
  // Two round holes in the dark
  drawLens(g, f) {
    if (!f) return;
    const { W } = this,
      r = Math.min(f.h * 0.49, W * 0.29),
      d = r * 0.68,
      a = Math.acos(d / r),
      y = f.top + f.h / 2;
    g.beginPath();
    g.arc(W / 2 - d, y, r, a, 2 * Math.PI - a);
    g.arc(W / 2 + d, y, r, Math.PI + a, 3 * Math.PI - a);
    g.closePath();
    g.strokeStyle = 'rgba(0,0,0,.35)';
    g.lineWidth = r * 0.07;
    g.stroke();
    g.rect(0, f.top - 2, W, f.h + 4);
    g.fillStyle = '#000';
    g.fill('evenodd');
  }
  draw(g) {
    for (const [i, x, y, z] of this.found || []) this.shine(g, SPR['loot' + i], x, y, z, (this.time || 0) * 0.32 + i * 0.17);
    this.drawDrift(g);
    if (this.loot) this.drawLoot(g);
    if (this.map) this.drawMap(g);
    this.wheel?.draw(g);
    if (this.runner) this.drawRunner(g);
    for (const p of this.p) {
      const f = 1 - p.age / p.life;
      if (p.kind === 'coin') {
        const im = (SPR[p.coin] || SPR.stud).anim[Math.floor(p.rot * 2) % 24];
        g.drawImage(im, p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        continue;
      }
      if (p.kind === 'fire') {
        const n = FRAME12(p.age) + p.rot,
          z = p.size;
        g.save();
        g.translate(p.x, p.y);
        g.rotate(Math.atan2(p.vy, p.vx) + Math.PI / 2 + [0, 0.42, -0.3, 0.2, -0.48, 0.1][n % 6]);
        g.drawImage(SPR.flame[(n * 3) % 8], -z / 2, -z / 2, z, z);
        g.restore();
        continue;
      } // a new pose every twelfth of a second
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = f;
      const s = p.size * (p.grow ? 1 + p.grow * (1 - f) : 0.4 + 0.6 * f);
      g.drawImage(SPR[p.kind], p.x - s / 2, p.y - s / 2, s, s);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }
    for (const o of this.fly) o.draw(g, o.x, o.y, o.t);
    this.drawTrap(g);
    if (this.lens) this.drawLens(g, this.lens());
    drawLift(g, this);
    if (this.flash > 0) {
      g.fillStyle = `rgba(${this.flashCol},${this.flash})`;
      g.fillRect(0, 0, this.W, this.H);
    }
  }
}
