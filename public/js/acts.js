// What the villain does while the reels turn. Heavy characters: a monster lives up close, holding on to the reel frame with both hands, and only
// drops out of sight to chase the explorer; then he climbs back up in the middle, hands first and then the rest of him. He never runs in or
// out at the sides, so nothing can leave him standing off the screen. The human villains stand close as well, but behind the jackpot signs;
// they sink behind the reels and rise again in front of the signs, on their feet, without hanging on to anything.
import { THREE } from './models.js';
import { T, tween, wait } from './core.js';
import { sfx, cry } from './audio.js';
import { clamp } from './util.js';
import { CRAFT } from './flight.js';
import { TALL } from './monsters.js';
// sx, sy: where his hips are on the screen (pixels). k: pixels per stud, so how close he is. pitch: leaning over the reels. lean: sideways.
const ARM = 4.6; // the longest an arm may get (studs): past that the hand lets go instead of stretching
const HUNG = { pitch: 0.24 }; // how a monster leans over the reels when nothing is going on
const STILL = { pitch: 0, lean: 0, turn: 0, hop: 0, cheer: 0 };

export class Acts {
  constructor(stage) {
    this.S = stage;
    this.bag = [];
    this.reset();
  }
  reset() {
    this.id = (this.id || 0) + 1;
    this.name = 'home';
    this.fit = '';
    this.perch = null;
    this.out = false;
    this.w = 4;
    this.reach = { l: 0, r: 0 };
    this.off = new THREE.Vector3();
    this.goal = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.p = { ...STILL };
    this.g = { ...STILL };
    this.v = { ...STILL };
    this.grip = 0;
    this.held = 0;
    this.since = 0;
    this.nodT = 9;
    this.nods = 0;
    this.eye = 0;
    this.front = this.hosting = false;
    this.toss = { l: 0, r: 0 };
    this.aim = 0;
    this.side = 'l';
    this.clapping = this.bow = false;
    this.clapK = this.clapT = 0;
    this.changing = null;
  } // front: he is close, so he is drawn before the jackpot signs
  get ready() {
    const S = this.S;
    return !!(S.villain?.at && S.frame && !S.finaleOn && !S.chasing && S.away === 0 && S.strike === 0 && !S.busy);
  }

  // The place in the scene that puts his hips at (sx, sy) with k pixels to the stud, as an offset from where he normally stands.
  spot(sx, sy, k) {
    const S = this.S,
      v = S.villain,
      c = S.camera,
      tan = Math.tan(c.fov / 114.592),
      d = S.h / 2 / tan / k,
      off = c.view?.enabled ? c.view.offsetY : 0,
      eye = new THREE.Vector3(0, 5.2, 17.6),
      m = new THREE.Matrix4().lookAt(eye, new THREE.Vector3(0, 3.55, 0), new THREE.Vector3(0, 1, 0));
    const p = new THREE.Vector3(((2 * sx) / S.w - 1) * tan * c.aspect * d, (1 - (2 * (sy + off)) / S.h) * tan * d, -d)
      .applyMatrix4(m)
      .add(eye);
    p.y -= v.hip * v.size;
    return p.sub(v.at);
  }
  fill() {
    const S = this.S,
      F = S.frame,
      v = S.villain;
    return (F.hip - F.top) / (v.reach * v.size);
  } // the scale at which he fills the gap between the reels and the header
  get deep() {
    const v = this.S.villain;
    if (this.S.region.flight) return 19 * v.size; // the whole balloon comes up with him
    return (v.reach + v.hip + 1.6) * v.size;
  }
  jump(o, front = false) {
    this.front = front;
    this.off.copy(o);
    this.goal.copy(o);
    this.vel.set(0, 0, 0);
  }
  pose(o) {
    this.g = { ...STILL, ...o };
  }

  // ---------- what happens on the reels ----------
  spin() {
    this.eye = -1;
    if (this.resting && T('acts.everySec') > 0 && this.since > T('acts.everySec')) this.next();
  }
  stop(n) {
    this.eye = n / 2 - 1;
  }
  approve(big) {
    this.eye = 0;
    this.nodT = 0;
    this.nods = big ? 3 : 2;
    if (big && !this.S.villain?.beast && this.ready && (this.name === 'home' || this.name === 'watch')) {
      const id = this.id;
      this.g.cheer = 1;
      wait(1900).then(() => {
        if (id === this.id) this.g.cheer = 0;
      });
    }
  }
  // A polite golf clap while the winnings are counted: small, dry and a little grudging.
  applaud(on = true) {
    const v = this.S.villain;
    if (this.S.heroUp) {
      // an adventurer is simply glad
      this.g.cheer = on ? 1 : 0;
      return;
    }
    // a human villain comes to the front for it, unless he is there already
    if (v && !v.beast && on && !this.hosting && this.ready && (this.name === 'home' || this.name === 'watch')) {
      this.host();
      const id = this.id;
      this.bow = true;
      this.up.then(() => {
        if (id === this.id && this.bow) this.applaud();
      });
      return;
    }
    if (!on && this.bow) {
      this.bow = false;
      this.clapping = false;
      this.unhost();
      return;
    }
    if (on && !this.clapping) this.clapT = 0;
    this.clapping = !!on && !!v;
    if (v?.beast && (this.name === 'host' || this.name === 'home') && this.front && this.perch) {
      this.pose(on ? {} : HUNG);
      this.goal.copy(this.perch);
      if (on) this.goal.y += T('acts.clapUp') * TALL * v.size;
    } // up close he stands taller for it, so his hands clear the reels
  }
  // how far apart the hands are, 0 = touching
  get part() {
    const c = (this.clapT * T('acts.clapHz')) % 1;
    return c < 0.3 ? 1 - Math.pow(1 - c / 0.3, 2) : c < 0.55 ? 1 : 1 - Math.pow((c - 0.55) / 0.45, 2);
  }
  get resting() {
    return this.name === 'home' && !this.out && this.ready;
  }
  // Something big is coming: out of the way at once.
  home() {
    if (this.name === 'home') return;
    this.id++;
    this.name = 'home';
    this.since = 0;
    if (this.S.villain?.beast) {
      this.pose(HUNG);
      return;
    }
    this.pose({});
    this.w = 8;
    if (this.front) this.goal.copy(this.low(this.goal));
    else this.goal.set(0, 0, 0);
    this.letGo(250);
  }
  letGo(ms) {
    const id = this.id,
      a = { ...this.reach };
    return tween(
      ms,
      (t) => {
        if (id === this.id) {
          this.reach.l = a.l * (1 - t);
          this.reach.r = a.r * (1 - t);
        }
      },
      [0.4, 0, 0.6, 1],
    );
  }

  // ---------- a monster's own place: up close, holding on to the reels ----------
  // Puts him there at once: when a place opens, and whenever the screen changes shape.
  settle() {
    const S = this.S,
      v = S.villain;
    if (!v?.beast || !v.at || !S.frame || S.finaleOn || (this.name !== 'home' && !(this.name === 'host' && this.perch))) return;
    const F = S.frame,
      fit = [S.w, S.h, F.hip, F.top, T('acts.closeSize'), T('acts.torso')].join();
    if (fit === this.fit) return;
    this.fit = fit;
    this.perch = this.perchSpot().at;
    this.jump(this.perch, true);
    this.hangOn();
    if (this.name === 'home') this.pose(HUNG);
    this.p = { ...this.g };
    this.reach = { l: 1, r: 1 };
    this.held = this.grip = 1;
  }
  hangOn() {
    const v = this.S.villain;
    this.grab = v.at
      .clone()
      .add(this.perch)
      .add(new THREE.Vector3(0, (v.hip + 1.4 * TALL) * v.size, 0));
  }
  // Off he goes after the explorer: he lets go and drops behind the reels.
  async dive() {
    const S = this.S,
      v = S.villain,
      id = ++this.id;
    if (!v.at || !S.frame) return;
    this.name = 'away';
    this.clapping = false;
    this.goal.copy(this.low(this.perch || this.off));
    this.pose({ pitch: -0.05 });
    this.w = 7;
    this.letGo(260);
    await wait(620);
    if (id !== this.id) return;
    this.held = this.grip = 0;
    S.away = 1;
  }
  async emerge() {
    const S = this.S,
      v = S.villain,
      id = ++this.id,
      on = () => id === this.id && S.villain === v && !S.finaleOn;
    S.away = 0;
    if (!v.at || !S.frame) return;
    this.name = 'away';
    this.perch = await this.rise(on, async (ms) => {
      await wait(ms);
      return on();
    });
    if (on()) this.stay();
  }
  stay() {
    this.name = 'home';
    this.since = 0;
    this.held = 1;
    this.w = 4;
    this.pose(HUNG);
  }

  // A person: straight down behind the reels, or up again at his own place.
  async step(down) {
    const id = this.id,
      on = () => id === this.id,
      own = this.low(new THREE.Vector3());
    this.pose({});
    if (!down) {
      this.jump(own);
      this.w = 5.5;
      this.goal.set(0, 0, 0);
      await wait(900);
      return on();
    }
    this.w = 7;
    this.goal.copy(own);
    await wait(650);
    return on();
  }
  next() {
    if (this.S.heroUp) {
      this.since = 0;
      this.S.heroAct ??= 0;
      return;
    }
    if (!this.bag.length) this.bag = this.S.villain.beast ? ['watch'] : ['climb', 'watch'];
    this.play(this.bag.shift());
  }

  async play(name) {
    if (!this.ready) return;
    const S = this.S,
      v = S.villain,
      id = ++this.id,
      on = () => id === this.id && S.villain === v && !S.finaleOn,
      pause = async (ms) => {
        await wait(ms);
        return on();
      },
      stay = T('acts.staySec') * 1000;
    this.name = name;
    this.since = 0;
    this.w = 4;
    this.g.cheer = 0;
    if (name === 'watch') {
      this.pose({ pitch: v.beast ? 0.36 : 0.16 }); // a closer look at whoever is playing
      if (v.beast) cry('idle', T('acts.growlSec'));
      if (!(await pause(stay * (v.beast ? 0.35 : 0.6)))) return;
      this.pose(v.beast ? HUNG : {});
      this.name = 'home';
      this.since = 0;
      return;
    }
    if (!(await this.step(true)) || !(await pause(150))) return;
    const at = await this.rise(on, pause);
    if (at && (await pause(stay)) && (await this.sink(at, on, pause))) await this.back();
  }
  async back() {
    if (await this.step(false)) {
      this.w = 4;
      this.goal.set(0, 0, 0);
      this.pose({});
      this.name = 'home';
      this.since = 0;
    }
  }

  low(o) {
    return o.clone().setY(o.y - this.deep);
  }
  perchSpot() {
    const S = this.S,
      F = S.frame;
    if (!S.villain.beast) {
      const v = S.villain;
      if (S.region.flight) {
        // The signs hang behind the basket, and it stays between the amounts on them; so most of the balloon fits in above it as well
        const free = this.gap * (S.w > S.h * 1.3 ? 1.45 : 1.75),
          k = (free / 5.1 / CRAFT / v.size) * T('flight.size');
        return { k, at: this.spot(S.w / 2, F.hip - k * v.size * T('flight.high'), k) };
      }
      const k = this.fill() * T('emperor.close'),
        z = T('acts.humanSize');
      return { k, at: this.spot(S.w / 2, F.hip + (z - 1) * k * v.reach * v.size, k * z) };
    }
    const k = this.fill() * T('acts.closeSize');
    return { k, at: this.spot(S.w / 2, F.hip - k * T('acts.torso') * TALL, k * 0.94) };
  }
  // Up over the reels: one hand, then the other, over the top; and then the whole weight of him.
  async rise(on, pause) {
    if (!this.S.villain.beast) {
      const { at } = this.perchSpot();
      this.jump(this.low(at), true);
      this.pose({});
      this.w = this.S.region.flight ? 3 : 5.5;
      this.goal.copy(at);
      if (!(await pause(this.S.region.flight ? 1900 : 1150))) return;
      this.pose({ pitch: 0.06 });
      return at;
    }
    const S = this.S,
      v = S.villain,
      { at } = this.perchSpot(),
      ms = T('acts.riseMs');
    this.jump(this.low(at), true);
    this.p = { ...STILL };
    this.pose({});
    this.reach = { l: 0, r: 0 };
    this.held = this.grip = 1;
    this.perch = at;
    this.hangOn();
    const grab = (h) =>
        tween(
          ms * 0.24,
          (t) => {
            if (on()) this.reach[h] = t;
          },
          [0.35, 0, 0.45, 1],
        ).then(() => {
          if (on()) {
            sfx('patter');
            S.impact(0.25);
          }
        }),
      first = Math.random() < 0.5 ? 'l' : 'r';
    grab(first);
    if (!(await pause(ms * 0.16))) return;
    await grab(first === 'l' ? 'r' : 'l');
    if (!on()) return;
    this.w = 6600 / ms;
    this.goal.copy(at);
    this.g.lean = first === 'l' ? 0.07 : -0.07;
    if (!(await pause(ms * 0.35))) return;
    this.g.lean = 0;
    this.g.pitch = HUNG.pitch;
    cry('idle', T('acts.growlSec'));
    return (await pause(ms * 0.25)) && at;
  }
  // And down again: the hands let go as he sinks.
  async sink(at, on, pause) {
    const v = this.S.villain;
    this.w = 3.6;
    this.goal.copy(this.low(at));
    this.pose({});
    if (!(await pause(180))) return false;
    this.letGo(420);
    for (let i = 0; i < 40 && this.off.y > at.y - v.reach * v.size * 1.5; i++) if (!(await pause(50))) return false;
    this.held = 0;
    return await pause(250);
  }

  // ---------- Hold & Spin: he comes to the front, stays there and throws chests onto the reels ----------
  // Human villains already stand close: they throw from where they are. `this.up` resolves when he is ready.
  // lurk: called while something covers the whole screen, so he is already waiting below the reels when it clears.
  lurk() {
    this.S.take('boss');
    const v = this.S.villain;
    if (!v?.at || !this.S.frame || this.S.finaleOn) return;
    this.id++;
    this.name = 'host';
    this.hosting = true;
    this.reach = { l: 0, r: 0 };
    this.held = this.grip = 0;
    this.pose({});
    if (v.beast) this.S.away = 0;
    this.jump(this.low(this.perchSpot().at), true);
  }
  host() {
    const S = this.S,
      v = S.villain;
    if (S.heroUp) {
      // the adventurer makes way first
      const me = (this.changing = {});
      this.hosting = true;
      this.id++;
      this.name = 'home';
      this.up = (async () => {
        await this.step(true);
        if (this.changing !== me || !S.heroUp) return false;
        S.take('boss');
        this.host();
        return this.up;
      })();
      return;
    }
    this.hosting = true;
    this.up = Promise.resolve(false);
    if (!v?.at || !S.frame || S.finaleOn) return;
    if (v.beast && this.front && this.perch && (this.name === 'home' || this.name === 'watch')) {
      this.id++;
      this.name = 'host';
      this.pose(HUNG);
      this.up = Promise.resolve(true);
      return;
    } // he is there already
    const below = this.front && this.name === 'host',
      id = ++this.id,
      on = () => id === this.id && S.villain === v && !S.finaleOn,
      pause = async (ms) => {
        await wait(ms);
        return on();
      };
    this.pose({});
    this.toss = { l: 0, r: 0 };
    this.name = 'host';
    this.up = (async () => {
      if (!below) {
        if (this.front || v.beast) {
          S.away = 0;
          this.held = 0;
          this.jump(this.low(this.perchSpot().at), true);
        } else if (!(await this.step(true))) return false;
      }
      const at = await this.rise(on, pause);
      if (at) {
        this.perch = at;
        this.held = 1;
      }
      return !!at;
    })();
  }
  async unhost() {
    if (!this.hosting) return;
    this.hosting = false;
    this.toss = { l: 0, r: 0 };
    if (this.S.hero) {
      // the villain goes, and the adventurer is back
      this.changing = null;
      if (!this.S.heroUp) {
        const id = ++this.id;
        this.name = 'away';
        this.clapping = false;
        this.pose({});
        this.w = 7;
        this.goal.copy(this.low(this.off));
        this.letGo(260);
        await wait(700);
        if (id !== this.id) return;
        this.S.take('hero');
      }
      return this.back();
    }
    if (this.name !== 'host') return;
    if (this.S.villain?.beast) {
      const up = this.held;
      this.id++;
      this.stay();
      if (!up) await this.emerge();
      return;
    }
    const S = this.S,
      v = S.villain,
      id = ++this.id,
      on = () => id === this.id && S.villain === v && !S.finaleOn,
      pause = async (ms) => {
        await wait(ms);
        return on();
      };
    this.since = 0;
    if (await this.sink(this.perch || this.off.clone(), on, pause)) await this.back();
  }
  // Emperor Chang Wu does nothing himself: he only lifts one hand, and lets it fall.
  get boss() {
    return this.S.region?.id === 'fortress' && !this.S.region.party;
  }
  // Where a hand is on the screen, or null when he is not there to throw.
  palm(h = this.side) {
    const S = this.S,
      v = S.villain;
    if (this.name !== 'host' || !v?.at) return null;
    const m = h === 'l' ? v.armL : v.armR,
      p = (m.hand || m.grip || m).localToWorld(new THREE.Vector3(0, m.hand ? -0.55 : 0, 0)).project(S.camera);
    return [((p.x + 1) / 2) * S.w, ((1 - p.y) / 2) * S.H];
  }
  // One throw: the arm goes up behind him, he leans back, and it comes down hard. Resolves when the chest leaves the hand;
  // the hand goes back to the reels by itself.
  async throwOne(more) {
    const v = this.S.villain;
    if (this.name !== 'host' || !v) return;
    const id = this.id,
      on = () => id === this.id,
      h = this.side,
      s = h === 'l' ? 1 : -1,
      g = this.boss ? {} : this.g;
    g.pitch = v.beast ? 0.05 : -0.1;
    g.lean = -0.1 * s;
    this.aim = -0.9;
    await tween(
      T('hold.windupMs'),
      (t) => {
        if (on()) {
          this.toss[h] = clamp(t * 1.6);
          this.aim = -0.9 - 1.9 * t;
        }
      },
      [0.4, 0, 0.3, 1],
    );
    if (!on()) return;
    g.pitch = v.beast ? 0.32 : 0.2;
    g.lean = (v.beast ? 0.04 : 0.1) * s;
    await tween(
      170,
      (t) => {
        if (on()) this.aim = -2.8 + 1.1 * t;
      },
      [0.5, 0, 1, 1],
    );
    if (!on()) return;
    tween(
      230,
      (t) => {
        if (on()) this.aim = -1.7 + 1.1 * t;
      },
      [0, 0.3, 0.4, 1],
    )
      .then(() => wait(120))
      .then(() =>
        tween(
          650,
          (t) => {
            if (on()) this.toss[h] = 1 - t;
          },
          [0.4, 0, 0.4, 1],
        ),
      )
      .then(() => {
        if (on() && !more) this.pose(v.beast ? { pitch: 0.24 } : {});
      });
  }

  // Both fists up and down on the reels. Resolves when they hit.
  async pound() {
    const v = this.S.villain;
    if (this.name !== 'host' || !v) return;
    const id = this.id,
      on = () => id === this.id,
      set = (n) => {
        this.toss.r = n;
        if (!this.boss) this.toss.l = n;
      },
      g = this.boss ? {} : this.g;
    g.lean = 0;
    g.pitch = v.beast ? -0.04 : -0.12;
    await tween(
      560,
      (t) => {
        if (on()) {
          set(clamp(t));
          this.aim = -0.9 - (v.beast ? 0.9 : 1.6) * t;
        }
      },
      [0.4, 0, 0.3, 1],
    );
    if (!on()) return;
    await wait(160);
    if (!on()) return;
    g.pitch = v.beast ? 0.36 : 0.24;
    await tween(
      v.beast ? 130 : 170,
      (t) => {
        if (on()) {
          if (v.beast) set(1 - t);
          else this.aim = -2.5 + 1.8 * t;
        }
      },
      [0.6, 0, 1, 1],
    );
    if (!on()) return;
    wait(420)
      .then(() =>
        tween(500, (t) => {
          if (on() && !v.beast) set(1 - t);
        }),
      )
      .then(() => {
        if (on()) this.pose(v.beast ? { pitch: 0.24 } : {});
      });
  }

  // Called every frame, after the villain has been given his ordinary sway.
  update(dt) {
    const S = this.S,
      v = S.villain;
    if (!v || S.finaleOn) return;
    this.since += dt;
    this.nodT += dt;
    if (T('acts.everySec') > 0 && this.since > T('acts.everySec') * 1.3 && this.resting && S.mayChase()) this.next();
    // Hidden by the dragon or off on a chase: from there he always comes back to his own place in the middle.
    const gone = !S.region.flight && (S.strike > 0.62 || S.away > 0.97);
    this.settle();
    if (gone && !this.out && !this.hosting && !v.beast) {
      // in a bonus he keeps his place in front and is back there as soon as the dragon has passed
      this.id++;
      this.held = this.grip = 0;
      this.reach = { l: 0, r: 0 };
      this.name = 'home';
      this.since = 0;
      this.pose({});
      this.p = { ...STILL };
      this.jump(new THREE.Vector3());
      this.clapping = this.bow = false;
      this.clapK = 0;
    }
    this.out = gone;
    const n = Math.max(1, Math.ceil(dt / 0.012)),
      h = dt / n,
      w = this.w,
      z = 0.85,
      W = Math.max(5, w);
    for (let i = 0; i < n; i++) {
      for (const a of 'xyz') {
        this.vel[a] += (w * w * (this.goal[a] - this.off[a]) - 2 * z * w * this.vel[a]) * h;
        this.off[a] += this.vel[a] * h;
      }
      for (const a in STILL) {
        this.v[a] += (W * W * (this.g[a] - this.p[a]) - 2 * z * W * this.v[a]) * h;
        this.p[a] += this.v[a] * h;
      }
    }
    const t = S.time,
      p = this.p,
      near = this.name === 'home' && !v.beast ? 0.35 : 1,
      arms = Math.max(0, S.arms.l, S.arms.r);
    this.look = (this.look || 0) + (this.eye * 0.2 * near - (this.look || 0)) * Math.min(1, dt * 7);
    const nod = this.nodT < this.nods * 0.62 ? Math.sin((this.nodT / 0.62) * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5 : 0,
      bounce = p.cheer * Math.abs(Math.sin(t * 5));
    v.root.rotation.y = p.turn;
    v.root.position.y += (p.hop * 0.42 + bounce * 0.3) * v.size * (v.beast ? TALL : 1);
    v.body.rotation.x = p.pitch + (v.beast ? (this.hosting ? 0.08 : 0.17) * nod - 0.06 * bounce : 0.03 * nod);
    if (!v.beast) v.head.rotation.x += 0.2 * nod;
    v.body.rotation.z += p.lean;
    (v.beast ? v.body : v.head).rotation.y += this.look * (1 - clamp(Math.abs(p.turn)));
    if (p.cheer > 0.02)
      for (const [m, s] of [
        [v.armL, 1],
        [v.armR, -1],
      ]) {
        if (m.held) continue;
        const up = -2.45 + 0.3 * Math.sin(t * 9 + s);
        m.rotation.x += (up - m.rotation.x) * clamp(p.cheer);
      }
    for (const [m, s, h] of [
      [v.armL, 1, 'l'],
      [v.armR, -1, 'r'],
    ])
      if (this.toss[h] > 0) {
        const aim = this.boss ? -0.6 + (this.aim + 0.6) * 0.42 : this.aim;
        m.rotation.x += (aim - m.rotation.x) * this.toss[h];
        m.rotation.z += (s * 0.3 - m.rotation.z) * this.toss[h];
      }
    this.clapK += ((this.clapping ? 1 : 0) - this.clapK) * Math.min(1, dt * 7);
    if (!this.clapping && this.clapK < 0.02) this.clapK = 0;
    if (this.clapping) {
      const a = Math.floor(this.clapT * T('acts.clapHz'));
      this.clapT += dt;
      if (Math.floor(this.clapT * T('acts.clapHz')) > a && this.clapK > 0.7) sfx('clap');
    }
    if (!v.beast) {
      const k = this.clapK,
        o = this.part;
      for (const [m, s] of [
        [v.armL, 1],
        [v.armR, -1],
      ]) {
        m.rotation.order = 'YXZ';
        m.rotation.x += ((v === S.emp ? -1 : -1.13) - s * 0.05 - m.rotation.x) * k;
        m.rotation.y = -s * k * (0.86 - o * (s > 0 ? 0.12 : 0.42));
        m.rotation.z *= 1 - k;
        if (m.held) m.held.scale.setScalar((m.held.userData.size ??= m.held.scale.x) * Math.max(0.001, 1 - k)); // hidden while he claps
      }
    }
    if (this.clapK) (v.beast ? v.body : v.head).rotation.x += this.clapK * (0.05 + 0.04 * Math.sin(this.clapT * 2.4));
    // hands on the reels: they let go for a roar or a cheer
    const hold = !this.clapping && v.beast && this.held && arms < 0.05 && this.g.cheer < 0.5 && S.away === 0 && S.strike === 0 ? 1 : 0;
    this.grip += (hold - this.grip) * Math.min(1, dt * 8);
    if (!hold && this.grip < 0.03) this.grip = 0;
  }

  px(m) {
    const c = this.S.camera,
      d = m.getWorldPosition(new THREE.Vector3()).applyMatrix4(c.matrixWorldInverse).z;
    return this.S.h / 2 / Math.tan(c.fov / 114.592) / Math.max(1, -d);
  } // pixels per stud where he stands

  // His real arms when he holds on to the reels. The hands come up from behind, knuckles first, fold over the top edge and stay
  // planted there; each arm is bent from the shoulder into the back of the hand (arm() in monsters.js), so they never come apart.
  // A throwing hand leaves the edge, goes up beside his head and swings forward. Returns null, or { over }: the hands over the frame.
  hands() {
    const S = this.S,
      v = S.villain;
    if (!v?.beast) return null;
    const c = S.camera,
      F = S.reelTop,
      sides = [
        [v.armL, 1, this.reach.l, this.toss.l],
        [v.armR, -1, this.reach.r, this.toss.r],
      ];
    for (const [m] of sides) {
      const o = (m.userData.at ||= { hp: m.hand.position.clone(), hq: m.hand.quaternion.clone() });
      if (o.bent) {
        o.bent = false;
        m.bend(m.rest);
        m.hand.position.copy(o.hp);
        m.hand.quaternion.copy(o.hq);
        m.hand.scale.setScalar(1);
        if (o.q) m.quaternion.copy(o.q);
      }
    }
    if (!this.grip || !F || !this.grab) {
      if (this.clapK) this.clapArms(sides);
      return null;
    }
    c.updateMatrixWorld();
    v.root.updateWorldMatrix(true, true);
    const { u } = F,
      edge = F.edge + (S.thump || 0),
      calm = this.gap || S.w * 0.18, // where a hand is swung for a throw
      gap = (this.wide || calm) * T('acts.handGap'),
      q = this.grip,
      out = { over: [] },
      V = (...a) => new THREE.Vector3(...a);
    const near = this.grab
        .clone()
        .add(
          c.position
            .clone()
            .sub(this.grab)
            .setLength(T('acts.reach') * TALL * v.size),
        )
        .project(c).z,
      mix = (a, b, t) => a + (b - a) * t,
      B = v.body.getWorldQuaternion(new THREE.Quaternion()),
      Bi = B.clone().invert();
    for (const [m, s, r, away] of sides) {
      const set = m.hand,
        o = m.userData.at,
        up = clamp(r / 0.55),
        curl = clamp((r - 0.5) / 0.5),
        free = away * away * (3 - 2 * away),
        wind = clamp((-this.aim - 0.6) / 2.2);
      const over = r > 0.55 && free < 0.3 && q > 0.6;
      if (over) out.over.push(set);
      // where the wrist is on the screen, and how the hand is turned: a = 0 fingers up, half a turn = fingers down
      const x = S.w / 2 + s * mix(gap, calm + u * mix(5, 9, wind), free),
        y = mix(
          edge + u * mix(mix(11, -6.5, up), T('acts.handY'), curl),
          edge - mix(u * 9, (S.frame.hip - S.frame.top) * 0.56, wind),
          free,
        ),
        a = mix(mix(0.15, T('acts.handCurl'), curl), mix(1.9, -0.25, wind), free),
        lean = s * mix(T('acts.handLean') * curl, 0.35, free);
      const spot = V((2 * x) / S.w - 1, 1 - (2 * y) / S.H, near).unproject(c),
        face = new THREE.Quaternion().setFromAxisAngle(
          V(0, 1, 0),
          Math.atan2(c.position.x - spot.x, c.position.z - spot.z) * curl * (1 - free),
        ), // out at the ends the hands turn, to show their backs and not the hole through them
        wrist = v.body.worldToLocal(spot).sub(m.position).divide(m.scale);
      {
        const most = ARM * (1 + 0.1 * curl);
        if (wrist.length() > most) wrist.setLength(most);
      }
      const f = V(-Math.sin(lean) * Math.cos(a), Math.cos(a), Math.sin(a)).normalize(),
        h = V(1, 0, 0).addScaledVector(f, -f.x).normalize().applyQuaternion(face);
      f.applyQuaternion(face);
      const turn = Bi.clone().multiply(
        new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(h.clone().cross(f), f.clone().negate(), h)),
      );
      const back = f.clone().applyQuaternion(Bi).negate(),
        far = wrist.length(),
        hang = 1 - free,
        P = [
          V(-s * 0.2, 0.05, 0),
          V(s * 0.7, 0.1, 0)
            .multiplyScalar(Math.max(1, far * 0.42))
            .lerp(V(wrist.x * 0.6 * T('acts.arch') + s * 0.15, 0.12 * T('acts.arch'), wrist.z * 0.4), hang),
          wrist
            .clone()
            .addScaledVector(back, Math.max(0.5, far * 0.34))
            .lerp(wrist.clone().add(V(0, Math.max(0.5, -wrist.y * 0.62), -0.1)), hang),
          wrist,
        ]; /* holding on, his arms leave the shoulders sideways, curve round in a wide bow and come down on the hands from above */
      if (q < 1) m.rest.forEach((p, i) => P[i].lerpVectors(p.clone().applyQuaternion(m.quaternion), P[i], q));
      const rest = m.quaternion.clone().multiply(o.hq);
      o.q = null;
      o.bent = true;
      m.quaternion.identity();
      m.bend(P);
      set.position.copy(P[3]);
      set.quaternion.copy(rest.slerp(turn, q));
      set.scale.setScalar(mix(1, T('acts.handSize') * mix(this.slim || 1, 1, free), q));
      o.P = P;
      if (over) {
        set.updateWorldMatrix(true, false);
        out.cut = new THREE.Plane().setFromNormalAndCoplanarPoint(V(0, Math.sin(a), -Math.cos(a)), set.getWorldPosition(V()));
      } // the C is cut down the middle: the jaw at the back goes behind the reels (cutout() in stage.js)
    }
    if (this.clapK) {
      this.clapArms(sides);
      if (this.clapK > 0.3) out.over = [];
    }
    return out;
  }

  // A monster's hands in front of his chest, from wherever they are now. The right one does the clapping, the left one waits for it.
  clapArms(sides) {
    const V = (...a) => new THREE.Vector3(...a),
      k = this.clapK,
      o0 = this.part;
    for (const [m, s] of sides) {
      const set = m.hand,
        o = m.userData.at,
        bent = o.bent,
        from = bent ? o.P : m.rest.map((p) => p.clone().applyQuaternion(m.quaternion)),
        q0 = bent ? set.quaternion.clone() : m.quaternion.clone().multiply(o.hq),
        open = o0 * (s > 0 ? 0.22 : 0.8);
      const f = V(-s * (0.42 - open * 0.3), 0.8, 0.5).normalize(),
        X = V(-s, 0, 0)
          .addScaledVector(f, s * f.x)
          .normalize(),
        h = f.clone().cross(X),
        turn = new THREE.Quaternion().setFromRotationMatrix(
          new THREE.Matrix4().makeBasis(X, f.clone().negate(), X.clone().cross(f.clone().negate())),
        );
      const wrist = V(s * (0.42 + open), T('acts.clapY') + (s < 0 ? open * 0.15 : 0), T('acts.clapZ'))
          .multiply(m.scale)
          .sub(m.position)
          .divide(m.scale),
        P = [
          V(-s * 0.2, 0.05, 0),
          V(s * 0.85, -0.35, 0.25),
          wrist
            .clone()
            .addScaledVector(f, -0.8)
            .add(V(s * 0.35, 0, 0)),
          wrist,
        ];
      P.forEach((p, i) => p.lerpVectors(from[i], p.clone(), k));
      o.q = null;
      o.bent = true;
      m.quaternion.identity();
      m.bend(P);
      set.position.copy(P[3]);
      set.quaternion.copy(q0.slerp(turn, k));
    }
  }
}
