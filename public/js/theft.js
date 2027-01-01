// The comic in the instructions of set 7411, played as a film on the model of it that stands in the Jungle: Dr. Kilroy is on the bridge with his map
// and his magnifying glass, pushes a bush aside, lowers the map and finds himself in front of a monster. Only a statue! He takes the amber gem, it wakes up
// and comes after him. He thinks he has lost it, drops his glass, and as he bends down for that the claws go over his head and his hat knocks the torch
// stand away: with it goes the frame that holds the floor up, and one floorboard after the other falls from under the monster. He never notices a thing.
// moving.js takes the model apart for this.
// Between bonuses the torches burn, the bushes sway, and nobody knows about the statue: it is not there until Dr. Kilroy sees it.
// x runs along the bridge towards the arch, see play.js.
import { THREE, Kit, canvasTexture, print } from './models.js';
import { mapPrint } from './prints.js';
import { runner, stride, magnifier } from './cast.js';
import { hinge } from './moving.js';
import { fireMat, FRAME12 } from './flame.js';
import { starRing } from './stars.js';
import { Play, V, SOFT } from './play.js';
import { T } from './core.js';
import { mix, clamp, rand } from './util.js';

const START = 40, // how far the frame is out already in the picture from the box
  DECK = 112, // how high the floorboards are,
  LEDGE = [-162, 124], // and the stone at the front end, which stays where it is
  BOARD = 1.95, // half the length of a floorboard, in studs
  STATUE = [120, 121, 0],
  GEM = [70, 149, 0],
  READ = [-1.57, 0, -0.74], // his left arm while he reads the map,
  TWIST = Math.PI / 2, // how far the hand is turned,
  READER = 1; // and which side of the tile he sees
// The cameras. yaw 0 looks at the side of the bridge; plus = from the arch, in his face; minus = from behind him.
const SHOTS = {
  temple: { x: -85, up: 140, z: 0, high: 11, wide: 15, pitch: 5, yaw: 6 },
  sneak: { x: -38, up: 176, z: 0, high: 7, wide: 9, pitch: 5, yaw: 14 },
  map: { x: 0, up: 190, z: 6, high: 4.2, wide: 6, pitch: 28, yaw: -116 },
  brush: { x: 4, up: 160, z: -34, high: 4.8, wide: 6, pitch: 6, yaw: 44 },
  face: { x: -16, up: 186, z: 0, high: 4.6, wide: 7, pitch: 1, yaw: 78 },
  reveal: { x: 112, up: 206, z: 0, high: 10.4, wide: 13, pitch: -5, yaw: -90 }, // through his eyes
  phew: { x: -12, up: 200, z: 0, high: 4.5, wide: 6, pitch: 2, yaw: 46 },
  glitter: { x: 66, up: 158, z: 0, high: 4.4, wide: 6, pitch: 15, yaw: -34 },
  joy: { x: 14, up: 186, z: 0, high: 9.6, wide: 12, pitch: 3, yaw: -18 },
  hand: { x: 56, up: 174, z: 0, high: 5.6, wide: 8, pitch: 7, yaw: -24 },
  mine: { x: 42, up: 188, z: 0, high: 6.2, wide: 8, pitch: 2, yaw: 24 },
  eyes: { x: 104, up: 266, z: 0, high: 4.6, wide: 6, pitch: -3, yaw: -58 },
  roar: { x: 90, up: 216, z: 0, high: 12, wide: 14, pitch: -4, yaw: -40 },
  fright: { x: 34, up: 196, z: 0, high: 5, wide: 7, pitch: 3, yaw: 30 },
  ahead: { x: -75, up: 168, z: 0, high: 9, wide: 12, pitch: 3, yaw: -64 },
  box: { x: -4, up: 171, z: 0, high: 23.5, wide: 27, pitch: 18, yaw: -55, far: 29 }, // the picture on the box of the set
  land: { x: -62, up: 176, z: 0, high: 13, wide: 17, pitch: 7, yaw: -16 },
  safe: { x: -136, up: 212, z: 0, high: 9, wide: 11, pitch: 4, yaw: -89 },
  slip: { x: -146, up: 196, z: 4, high: 11, wide: 14, pitch: 8, yaw: -30 },
  miss: { x: -130, up: 200, z: 0, high: 10.8, wide: 14.5, pitch: 3, yaw: -8 },
  boards: { x: 14, up: 108, z: 0, high: 8.6, wide: 12, pitch: 50, yaw: -22 },
  teeter: { x: -84, up: 180, z: 0, high: 13, wide: 17, pitch: 22, yaw: -34 },
  pit: { x: -80, up: 112, z: 0, high: 14, wide: 18, pitch: 46, yaw: -16 },
  lucky: { x: -148, up: 196, z: 0, high: 6.2, wide: 9, pitch: 2, yaw: -62 },
  dazed: { x: -84, up: 140, z: 0, high: 9.6, wide: 13, pitch: 36, yaw: -10 },
};

export class Theft extends Play {
  constructor(stage, A) {
    super(stage, A, SHOTS, runner('tygurah'), runner('kilroy'));
    const { piece, box } = A,
      p = (...a) => A.at(...a);
    // the torches slide out with the frame
    this.fires = ['fireNear', 'fireFar'].map((n) => {
      const o = hinge(piece[n], A.where[n]);
      for (const m of o.children) {
        m.material = fireMat();
        m.castShadow = m.receiveShadow = false;
      }
      piece.drawer.add(o);
      return o;
    });
    this.bushes = [
      [hinge(piece.bushNear, p(20, 120, -70)), 1],
      [hinge(piece.bushFar, p(20, 120, 70)), -1],
    ].map(([o, side]) => ({ o, side, a: 0, v: 0, goal: 0 }));
    this.planks = Array.from({ length: A.planks }, (_, i) => hinge(piece['plank' + i], p(10 - 20 * i, DECK - 4, 0)));
    this.gem = hinge(piece.gem, p(...GEM));
    this.shine = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: canvasTexture(128, 128, (g) => {
          const q = g.createRadialGradient(64, 64, 2, 64, 64, 62);
          q.addColorStop(0, 'rgba(255,236,170,1)');
          q.addColorStop(0.25, 'rgba(255,196,70,.55)');
          q.addColorStop(1, 'rgba(255,160,20,0)');
          g.fillStyle = q;
          g.fillRect(0, 0, 128, 128);
        }),
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        fog: false,
      }),
    );
    this.shine.position.copy(p(GEM[0], GEM[1] + 10, 0));
    box.add(this.shine);
    // his magnifying glass, by its handle
    this.glass = magnifier();
    this.man.armR.grip.add(this.glass);
    // his map, a printed tile, held by its edge in the other hand: it lies along the hole of the C and sticks out of the opening
    const map = new Kit().ld('3068b', 0xf4f4f0, new THREE.Matrix4().makeScale(0.05, 0.05, 0.05)).build(),
      face = new THREE.Mesh(
        new THREE.PlaneGeometry(1.95, 1.95).rotateX(-Math.PI / 2).translate(0, 0.006, 0),
        print(canvasTexture(1024, 1024, (g) => mapPrint(g, 1024))),
      );
    map.add(face);
    map.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, READER, 0), V(READER, 0, 0), V(0, 0, -1)));
    this.map = new THREE.Group().add(map);
    this.stars = starRing(2.35, 0.54);
    this.stars.position.y = 4.9;
    this.cat.body.add(this.stars);
    // what his arms leave behind when they swing
    const pale = new Map(),
      faint = (m, k) => {
        const id = m.uuid + k;
        if (!pale.has(id)) pale.set(id, Object.assign(m.clone(), { transparent: true, opacity: k, depthWrite: false }));
        return pale.get(id);
      };
    this.trail = [0.45, 0.9, 1.35].flatMap((back, i) =>
      [1, -1].map((side) => {
        const arm = side > 0 ? this.cat.armL : this.cat.armR,
          o = arm.clone(true);
        o.traverse((m) => {
          if (!m.isMesh) return;
          m.material = faint(m.material, 0.5 - 0.12 * i);
          m.castShadow = false;
        });
        arm.parent.add(o);
        return { o, side, back };
      }),
    );
    this.reset();
  }
  // Everything back in its place
  reset() {
    const { piece } = this.A;
    this.half = this.done = this.running = false;
    this.k = this.dizzy = this.shaky = this.creak = 0;
    this.loose = [];
    for (const o of [...this.planks, this.gem, ...this.fires]) {
      o.position.copy(o.userData.home);
      o.rotation.set(0, 0, 0);
      o.visible = true;
    }
    if (this.gem.parent !== this.A.box) this.A.box.add(this.gem);
    this.gem.scale.setScalar(1);
    piece.drawer.position.set(0, 0, 0);
    for (const b of this.bushes) b.goal = b.a = b.v = 0;
    this.dress();
    this.man.armR.grip.add(this.glass);
    this.man.armL.grip.add(this.map);
    this.man.root.rotation.x = 0;
    for (const g of this.trail) g.o.visible = false;
    this.map.position.set(0.2 * READER, 0, 0.86);
    this.map.rotation.set(0, 0, 0);
    this.map.visible = true;
    this.man.armL.wrist.rotation.z = 0;
    this.man.root.visible = this.cat.root.visible = false;
    this.put(this.cat, ...STATUE, -Math.PI / 2);
    this.stone();
  }
  // The statue's pose, from the box: arms out to grab
  stone() {
    const q = this.cat;
    q.body.rotation.set(0, 0, 0);
    q.root.rotation.x = 0;
    q.armL.rotation.set(-1.2, 0, 0.3);
    q.armR.rotation.set(-1.2, 0, -0.3);
  }
  // Every frame, whether the scene is on or not
  update(t, dt) {
    this.time = t;
    const f = FRAME12(t);
    if (f !== this.f12) {
      // like all the fire here: stop motion, sitting in one of its two seatings and tipping about
      this.f12 = f;
      this.fires.forEach((o, i) => {
        const n = f + i * 5;
        o.rotation.set([0.06, -0.09, 0.03, 0.1, -0.05][n % 5], (Math.floor(n / 3) * 7) % 3 ? 0 : Math.PI, [-0.05, 0.08, -0.1, 0.02][n % 4]);
      });
    }
    const wind = this.S.gust * T('weather.wind');
    this.bushes.forEach((b, i) => {
      const goal = b.goal + (0.05 * wind + 0.03) * Math.sin(t * 2.1 + i * 2) + 0.025 * wind * Math.sin(t * 5.3 + i),
        n = Math.max(1, Math.ceil(dt / 0.012)),
        h = dt / n,
        w = b.hand ? 11 : 8;
      for (let j = 0; j < n; j++) {
        b.v += (w * w * (goal - b.a) - 2 * (b.hand ? 0.8 : 0.16) * w * b.v) * h; // let go, it whips back and forth
        b.a += b.v * h;
      }
      b.o.rotation.x = b.side * b.a;
    });
    this.shine.visible = !!this.glow && this.gem.parent === this.A.box;
    this.shine.scale.setScalar((this.glow || 0) * (3.4 + 0.5 * Math.sin(t * 7)) + 0.01);
    for (const b of this.loose) this.drop(b, dt);
    if (this.shaky > 0.01) this.rattle(t, dt);
    if (this.dizzy) this.stars.next(t, Math.min(1, (this.dizzy += dt * 3) - 1));
    this.stars.visible = this.dizzy > 1;
  }
  // Floorboard i goes: one end first, seesawing down, and it clatters about on the ground until it lies still. Nobody is going to lie on the
  // ones at both ends of the pit, so those come to rest with one end on something.
  plank(i, clatter) {
    const o = this.planks[i],
      side = i % 2 ? 1 : -1,
      lean = [0, 1, 7].includes(i) ? side * (0.3 + 0.06 * (i % 3)) : 0,
      ground = this.A.at(0, 9, 0).y,
      floor = [-1, 1].map((e) => ground + Math.max(0, -e * lean) * 2 * BOARD); // what lies under each end
    this.loose.push({
      o,
      age: 0,
      y: o.position.y,
      vy: 0,
      a: o.rotation.x, // how far it is tipped up,
      w: 0, // and how fast that changes
      roll: rand(0.25, 0.5) * (i % 3 ? 1 : -1),
      hang: rand(0.12, 0.26), // one end still holds on for a moment
      pop: this.under(i) ? 0 : rand(2.4, 3.6), // the others jump first
      step(dt) {
        const n = Math.max(1, Math.ceil(dt / 0.004)),
          h = dt / n;
        for (let k = 0; k < n && !this.still; k++) this.tick(h);
        o.position.y = this.y;
        o.rotation.set(this.a, 0, this.roll * this.turn);
      },
      turn: 0,
      tick(h) {
        this.age += h;
        if (this.pop) {
          // thrown up by the frame that is pulled away, one end higher than the other
          this.vy = this.pop;
          this.w = side * rand(2, 3.4);
          this.pop = this.hang = 0;
        }
        if (this.age < this.hang) {
          // the free end drops
          this.w -= side * 46 * h;
          this.a += this.w * h;
          this.y = o.userData.home.y - Math.abs(Math.sin(this.a)) * BOARD;
          this.vy = -Math.abs(this.w) * BOARD * 0.5;
          return;
        }
        this.vy -= 12 * h;
        this.y += this.vy * h;
        this.a += this.w * h;
        this.turn = this.hit ? this.turn * (1 - 7 * h) : Math.sin((this.age - this.hang) * 7);
        if (Math.abs(this.a) > 0.95) {
          // it knocks against the side of the pit
          this.a = 0.95 * Math.sign(this.a);
          this.w *= -0.45;
        }
        for (const [j, e] of [-1, 1].entries()) {
          const arm = -e * Math.cos(this.a) * BOARD, // the end of a board goes down as it tips towards it
            deep = floor[j] - (this.y - e * Math.sin(this.a) * BOARD),
            v = this.vy + arm * this.w;
          if (deep <= 0) continue;
          this.y += deep * 0.55;
          this.a += (Math.sign(arm) * deep * 0.5) / BOARD;
          if (v >= 0) continue;
          if (!this.hit) clatter?.();
          this.hit = true;
          const p = (-(v < -1.2 ? 1.42 : 1) * v) / (1 + (3 * arm * arm) / (BOARD * BOARD));
          this.vy += p;
          this.w += (3 * p * arm) / (BOARD * BOARD);
        }
        if (this.age > 2.6 || (this.hit && this.age > 0.9 && Math.abs(this.vy) + Math.abs(this.w) < 0.25)) this.lie();
      },
      lie() {
        this.still = true;
        this.y = (floor[0] + floor[1]) / 2;
        this.a = lean;
        this.turn = 0;
        o.position.y = this.y;
        o.rotation.set(lean, 0, 0);
      },
    });
  }
  // whether the monster stands on board i
  under(i) {
    return Math.abs(10 - 20 * i - this.cat.x) < 32;
  }
  // Until they go, the boards jump about under heavy feet
  rattle(t, dt) {
    this.shaky = Math.max(this.creak || 0, this.shaky * (1 - 2.4 * dt));
    const gone = new Set(this.loose.map((b) => b.o));
    this.planks.forEach((o, i) => {
      if (gone.has(o)) return;
      const k = this.shaky * (0.6 + 0.4 * Math.sin(i * 2.3));
      const under = this.under(i); // his feet hold those down
      o.position.y = o.userData.home.y + (under ? -0.06 : 0.24) * k * Math.abs(Math.sin(t * 19 + i * 1.9));
      o.rotation.set(
        (under ? 0.015 : 0.11) * k * Math.sin(t * 19 + i * 1.9) * (i % 2 ? 1 : -1),
        0,
        (under ? 0 : 0.07) * k * Math.sin(t * 27 + i * 2.7),
      );
    });
  }

  // He walks from where he is to x. how: 'sneak' = on tiptoe, the glass before his eye; 'run' = for his life
  async walk(x, ms, how, on) {
    const q = this.man,
      from = q.x,
      steps = Math.max(1, Math.round(Math.abs(x - from) / (how === 'run' ? 34 : 20)));
    let n = 0;
    await this.go(ms, (t) => {
      const a = t * steps * Math.PI,
        up = Math.abs(Math.sin(a));
      const at = mix(from, x, t);
      this.put(q, at, mix(DECK, LEDGE[1], clamp((-128 - at) / 14)) + up * (how === 'run' ? 7 : 3), q.z);
      stride(q, a, how === 'run');
      if (how === 'sneak') this.peer(q, 0.15 * Math.sin(a * 0.5));
      if (Math.floor(t * steps) > n) {
        n = Math.floor(t * steps);
        on.step(how === 'run');
      }
    });
    if (how === 'sneak') this.stand(q);
  }
  // the map up in front of him, and the glass over it
  peer(q, look = 0) {
    q.armR.rotation.set(-1.25, 0, -0.1);
    q.armL.rotation.set(...READ);
    q.armL.wrist.rotation.z = TWIST;
    q.body.rotation.x = 0.06;
    q.head.rotation.set(0.3, look, 0);
  }

  // on: { step(), rustle(), reveal(), meet(), pocket(), word(text, where, size, tilt, ms), say(text, where, ms), find(x, y), grab(where), wake(),
  // roar(x, y), scream(), slide(), crash(n, x, y), drop(), bump(x, y), clatter(), stars() }.
  // The first half ends with Tygurah awake,
  async begin(on) {
    const S = this.S,
      { man, cat } = this,
      ok = () => S.play === this && this.running,
      over =
        (q, up = 130) =>
        () =>
          this.screen(q.x, q.up + up, q.z);
    man.root.visible = true;
    man.root.rotation.x = 0;
    this.stand(man);
    this.peer(man);
    this.put(man, -50, DECK, 0, Math.PI / 2);
    this.put(cat, ...STATUE, -Math.PI / 2);
    this.glow = 0;

    // he has found the temple already, and sees nothing but his map
    this.cut('temple', 3000);
    await this.rest(900);
    await this.walk(-22, 1300, 'sneak', on);
    await this.rest(300);
    if (!ok()) return;
    this.cut('map', 3200);
    on.say('The map says it is right behind these bushes...', over(man), 2700);
    await this.go(
      2300,
      (t) => {
        man.armR.rotation.set(-1.25 - 0.3 * Math.sin(Math.PI * t), 0, mix(-0.1, 0.12, Math.sin(Math.PI * t))); // the glass over it
        man.head.rotation.y = 0.12 * Math.sin(t * 6);
      },
      SOFT,
    );
    await this.rest(300);
    if (!ok()) return;

    // without looking up he pushes the bush aside
    const [near] = this.bushes,
      push = (far, ms) => {
        const from = near.goal;
        near.hand = true;
        on.rustle();
        return this.go(
          ms,
          (t) => {
            near.goal = mix(from, far, t);
            man.armR.rotation.set(-1.45 - 0.1 * t, 0, -0.1 - 0.95 * t);
          },
          SOFT,
        );
      };
    this.cut('brush', 2200);
    man.armR.rotation.set(-1.45, 0, -0.1);
    await this.rest(300);
    await push(1.3, 800);
    await this.rest(800);
    if (!ok()) return;

    // the map comes down ...
    this.cut('face', 3200);
    this.peer(man);
    await this.rest(800);
    await this.go(
      900,
      (t) => {
        man.armL.rotation.set(mix(READ[0], -0.75, t), 0, mix(READ[2], -0.05, t));
        man.armR.rotation.set(mix(-1.25, -0.8, t), 0, mix(-0.1, -0.3, t));
        man.head.rotation.x = mix(0.3, -0.06, t);
        man.body.rotation.x = 0.06 * (1 - t);
      },
      SOFT,
    );
    await this.rest(420);
    on.word('?!', over(man, 142), 7, 8, 800);
    await this.go(320, (t) => {
      this.hat.position.y = 0.5 * Math.sin(Math.PI * t);
      man.body.rotation.x = -0.1 * t;
    });
    this.hat.position.y = 0;
    await this.rest(320);
    if (!ok()) return;
    // ... and only now we see what he sees
    man.root.visible = false;
    cat.root.visible = true;
    this.glow = 1;
    this.cut('reveal', 1500, { up: 252, high: 5.4, wide: 7, roll: T('theft.roll') });
    on.reveal();
    await this.rest(1600);
    if (!ok()) return;
    await on.meet(); // the film stops: and this is Tygurah
    if (!ok()) return;
    await this.rest(420);
    man.root.visible = true;
    if (!ok()) return;
    // the map goes into his pocket: his hand moves down out of the picture, and comes back empty
    this.cut('phew', 3200);
    on.say('Phew, only a statue! And what is that by its feet?', over(man), 2600);
    man.armR.rotation.set(-0.45, 0, -0.45);
    await this.go(500, (t) => (man.body.rotation.x = mix(-0.1, 0, t)), SOFT);
    await this.rest(300);
    await this.go(
      620,
      (t) => {
        man.armL.rotation.set(mix(-0.75, 0.25, t), 0, mix(-0.05, 0.1, t));
        man.head.rotation.set(mix(-0.06, 0.2, t), 0, 0);
      },
      SOFT,
    );
    this.map.visible = false;
    man.armL.wrist.rotation.z = 0;
    on.pocket();
    await this.rest(360);
    await this.go(
      520,
      (t) => {
        man.armL.rotation.set(mix(0.25, -1.1, t), 0, mix(0.1, 0.3, t));
        man.head.rotation.set(mix(0.2, 0.12, t), -0.25 * t, 0);
      },
      SOFT,
    );
    await this.rest(700);
    if (!ok()) return;
    this.cut('glitter', 2400);
    await push(1.95, 560); // the bush right down, out of our way as well
    on.find(...this.screen(GEM[0], GEM[1] + 8, 0));
    await this.rest(1150);
    if (!ok()) return;

    // he jumps for joy, his hat a little higher and lands beside it
    this.cut('joy', 1700);
    this.bushes[1].hand = true;
    this.bushes[1].goal = 0.45; // out of the way of his arms
    {
      const x0 = man.x;
      on.word('!!', over(man, 145), 7, 8, 800);
      man.armR.rotation.set(-2.5, 0, -1.15);
      man.armL.rotation.set(-2.5, 0, 0.75);
      man.head.rotation.set(-0.1, 0, 0);
      man.body.rotation.x = -0.05;
      await this.go(760, (t) => {
        const h = Math.sin(Math.PI * t);
        this.put(man, mix(x0, 34, t), DECK + 1 + 34 * h, 0);
        this.hat.position.y = 0.75 * Math.sin(Math.PI * clamp(t * 1.25 - 0.2));
        man.step.L.rotation.x = -0.7 * h;
        man.step.R.rotation.x = 0.7 * h;
      });
      this.hat.position.y = 0;
      on.step();
      this.stand(man);
      await this.rest(380);
    }
    // hand on the gem
    this.cut('hand', 1700);
    await this.go(
      720,
      (t) => {
        man.armL.rotation.set(mix(-2.5, -1.15, t), 0, mix(0.75, -0.12, t));
        man.armR.rotation.set(mix(-2.5, -0.5, t), 0, mix(-1.15, -0.45, t ** 4));
        man.body.rotation.x = 0.2 * t;
      },
      SOFT,
    );
    await this.rest(300);
    if (!ok()) return;
    {
      const p = this.screen(...GEM);
      man.armL.grip.add(this.gem);
      this.gem.position.set(0, 0, 0);
      this.gem.rotation.set(0, 0, 0);
      on.grab(...p);
    }
    await this.rest(300);
    this.cut('mine', 2800);
    on.say('Got it! The amber gem, and nobody has noticed.', over(man), 2400);
    await this.go(
      620,
      (t) => {
        man.armL.rotation.x = mix(-1.15, -2.1, t);
        man.body.rotation.x = mix(0.2, -0.05, t);
        man.head.rotation.set(-0.18 * t, 0, 0);
      },
      SOFT,
    );
    await this.rest(1450);
    if (!ok()) return;

    // behind him, stone cracks
    on.wake();
    this.cut('eyes', 1700);
    man.armR.rotation.set(0.2, 0, -0.2); // out of the picture
    S.impact(0.5);
    await this.rest(450);
    await this.go(950, (t) => {
      cat.body.rotation.z = 0.035 * Math.sin(t * 70) * (1 - t);
      cat.root.position.y = this.A.at(...STATUE).y + 0.05 * Math.abs(Math.sin(t * 46));
    });
    if (!ok()) return;
    this.cut('roar', 1700, { high: 10.6 });
    on.roar(...this.screen(105, 330, 0));
    S.impact(1.3);
    await this.go(
      460,
      (t) => {
        cat.armL.rotation.set(mix(-1.2, -2.6, t), 0, 0.3 - 0.12 * t);
        cat.armR.rotation.set(mix(-1.2, -2.6, t), 0, 0.12 * t - 0.3); // no wider than the arch
        cat.body.rotation.x = -0.18 * t;
      },
      [0.3, 0, 0.3, 1.5],
    );
    await this.rest(1100);
  }
  // and the second one, when the bonus is over, with Tygurah in the pit.
  async finish(on) {
    const S = this.S,
      { man, cat } = this,
      ok = () => S.play === this && this.running,
      over =
        (q, up = 130) =>
        () =>
          this.screen(q.x, q.up + up, q.z);
    // they are still standing there
    man.root.visible = cat.root.visible = true;
    man.root.rotation.x = 0;
    this.stand(man);
    this.put(man, 34, DECK, 0, Math.PI / 2);
    this.put(cat, ...STATUE, -Math.PI / 2);
    this.hold(this.gem, man.armL);
    man.armL.rotation.set(-2.1, 0, -0.12);
    man.armR.rotation.set(0.2, 0, -0.2);
    man.head.rotation.set(-0.18, 0, 0);
    man.body.rotation.x = -0.05;
    for (const [i, b] of this.bushes.entries()) {
      b.hand = true;
      b.goal = i ? 0.45 : 1;
    }
    this.cut('roar', 1500, { high: 10.6 });
    await this.go(
      420,
      (t) => {
        cat.armL.rotation.set(mix(-1.7, -2.6, t), 0, 0.18);
        cat.armR.rotation.set(mix(-1.7, -2.6, t), 0, -0.18);
        cat.body.rotation.x = -0.18 * t;
      },
      [0.3, 0, 0.3, 1.5],
    );
    if (!ok()) return;
    on.roar(...this.screen(105, 330, 0));
    S.impact(1.3);
    await this.rest(820);
    if (!ok()) return;
    // His hat jumps. From here on he has the gem in his right hand and the glass in the left, as on the box.
    this.cut('fright', 1600);
    man.armR.grip.add(this.gem);
    man.armL.grip.add(this.glass);
    man.step.L.rotation.x = man.step.R.rotation.x = 0;
    await this.go(560, (t) => {
      man.armR.rotation.set(mix(-0.5, -2.3, t), 0, mix(-0.2, -1, t));
      man.armL.rotation.set(mix(-0.9, -1.5, t), 0, mix(0.3, 1, t));
      this.hat.position.y = 0.7 * Math.sin(Math.PI * t);
      man.head.rotation.set(-0.35 * t, 0, 0);
      man.root.rotation.x = -0.12 * t;
    });
    await this.rest(620);
    if (!ok()) return;
    man.root.rotation.x = 0;
    man.head.rotation.set(0, 0, 0);
    man.body.rotation.x = 0;

    // back along the bridge, straight at us, as fast as his legs go
    this.cut('ahead', 2400);
    on.scream();
    man.armL.rotation.set(-2.4, 0, 0.8);
    man.armR.rotation.set(-2.4, 0, -0.8); // glass and gem well away from his face
    this.go(180, (t) => (man.root.rotation.y = mix(Math.PI / 2, -Math.PI / 2, t)));
    await this.walk(-34, 800, 'run', on);
    if (!ok()) return;
    await this.boxArt(on);
    if (!ok()) return;
    const flee = this.walk(LEDGE[0], 800, 'run', on);
    // and the statue comes down where he was
    this.rest(160).then(() => ok() && this.cut('land', 2200));
    await this.go(
      420,
      (t) => {
        this.put(cat, mix(36, -26, t), mix(STATUE[1] + 28, DECK, t) + 14 * Math.sin(Math.PI * t), 0);
        cat.root.rotation.x = 0.2 * (1 - t);
        cat.armL.rotation.set(-2.3 + 0.7 * t, 0, 0.3);
        cat.armR.rotation.set(-2.3 + 0.7 * t, 0, -0.3);
      },
      [0.3, 0.2, 0.75, 1],
    );
    if (!ok()) return;
    S.impact(1.5);
    this.shaky = 1.6;
    on.crash(0, ...this.screen(-26, DECK, -30));
    await flee;
    this.stand(man);
    await this.rest(620);
    if (!ok()) return;

    // He does not look round. The gem is safe, and that is all he wanted to know
    this.cut('safe', 3800);
    man.root.rotation.set(0, -Math.PI / 2, 0);
    man.head.rotation.set(0.05, 0, 0);
    man.armR.rotation.set(-1.15, 0, 0.1);
    man.armL.rotation.set(-0.5, 0, 0.25);
    on.say('Phew! I think I lost him.', over(man), 2300);
    const creep = async () => {
      // heavy steps, and the boards complain about every one of them
      for (const x of [-46, -66, -84]) {
        const a = cat.x;
        await this.go(
          620,
          (t) => {
            this.put(cat, mix(a, x, t), DECK + 9 * Math.sin(Math.PI * t), 0);
            cat.body.rotation.z = 0.07 * Math.sin(Math.PI * t) * (x % 4 ? 1 : -1);
            cat.armL.rotation.set(mix(-1.6, -2.5, (a - mix(a, x, t) + (-26 - a)) / 58), 0, 0.35);
            cat.armR.rotation.set(mix(-1.6, -2.5, (a - mix(a, x, t) + (-26 - a)) / 58), 0, -0.35);
          },
          SOFT,
        );
        if (!ok()) return;
        S.impact(0.45);
        this.shaky = 0.9;
        on.clatter();
        await this.rest(240);
      }
    };
    const come = creep();
    await this.rest(500);
    await this.go(520, (t) => (man.body.rotation.x = 0.07 * Math.sin(Math.PI * t)), SOFT); // a deep breath
    await come;
    if (!ok()) return;

    // butterfingers
    this.cut('slip', 2000);
    const glass = this.glass;
    {
      this.A.box.attach(glass);
      const a = glass.position.clone(),
        r = glass.quaternion.clone(),
        b = this.A.at(LEDGE[0] - 17, LEDGE[1] + 2.5, 14),
        lie = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0.9));
      on.say('Whoops! My glass.', over(man), 1700);
      await this.go(460, (t) => {
        glass.position.set(mix(a.x, b.x, t), mix(a.y, b.y, t * t) + 0.9 * Math.sin(Math.PI * t) * (1 - t), mix(a.z, b.z, t));
        glass.quaternion.slerpQuaternions(r, lie, t);
        man.armL.rotation.x = mix(-0.5, -0.9, t);
        man.head.rotation.x = mix(0.05, 0.3, t);
      });
      if (!ok()) return;
      on.drop();
    }
    await this.rest(620);
    if (!ok()) return;

    // down he goes, and the claws meet where his hat has just been
    this.cut('miss', 2600);
    for (const m of [cat.armL, cat.armR]) m.rotation.x = -2.5;
    await this.rest(160);
    const bow = this.go(
      420,
      (t) => {
        man.body.rotation.x = 0.92 * t;
        man.armL.rotation.set(mix(-0.9, -1.0, t), 0, mix(0.25, 0.05, t));
        man.armR.rotation.set(mix(-1.15, -0.2, t), 0, mix(0.1, -0.25, t));
      },
      SOFT,
    );
    await this.rest(150);
    await this.go(
      360,
      (t) => {
        cat.body.rotation.x = 0.2 * t;
        cat.armL.rotation.set(mix(-2.5, -1.25, t), 0, mix(0.35, -0.5, t));
        cat.armR.rotation.set(mix(-2.5, -1.25, t), 0, mix(-0.35, 0.5, t));
      },
      [0.6, 0, 0.9, 0.6],
    );
    await bow;
    if (!ok()) return;
    // ... which knocks the torch stand on its way
    on.bump(...this.screen(-214, 196, 0));
    S.impact(0.8);
    this.creak = 0.4;
    await this.rest(460);
    if (!ok()) return;
    const out = this.slide(on, 3200);
    await this.rest(440);
    if (!ok()) return;

    // one board after the other. He has never had to think about floors before
    this.creak = 1.1;
    this.cut('boards', 1700, { x: -14 });
    await this.rest(1180);
    if (!ok()) return;
    this.cut('teeter', 2400, { high: 11.8 });
    await this.go(620, (t) => {
      cat.body.rotation.x = mix(0.2, 0.34, Math.min(1, t * 2));
      cat.armL.rotation.set(mix(-1.25, -0.9, t), 0, mix(-0.5, 0.7, t));
      cat.armR.rotation.set(mix(-1.25, -0.9, t), 0, mix(0.5, -0.7, t));
      cat.body.rotation.z = 0.07 * Math.sin(t * 26);
    });
    await out.under; // nothing left to stand on
    if (!ok()) return;
    await this.go(480, (t) => {
      cat.body.rotation.x = mix(0.34, -0.12, Math.min(1, t * 2));
      cat.armL.rotation.x = -2.5 + 0.35 * Math.sin(t * 30);
      cat.armR.rotation.x = -2.5 - 0.35 * Math.sin(t * 30);
    });
    if (!ok()) return;
    this.cut('pit', 1900);
    this.creak = 0;
    cat.armL.rotation.z = -0.16; // straight up: the pit is no wider than he is
    cat.armR.rotation.z = 0.16;
    this.fall(cat, 14, () => on.crash(1, ...this.screen(cat.x, 50, -20)), 1);
    await out;
    await this.rest(1000);
    if (!ok()) return;

    // Dr. Kilroy has found what he was looking for
    man.armL.grip.add(glass);
    glass.position.set(0, 0, 0);
    glass.quaternion.identity();
    this.dizzy = 1;
    this.cut('lucky', 3400);
    await this.go(
      620,
      (t) => {
        man.body.rotation.x = 0.92 * (1 - t);
        man.head.rotation.x = mix(0.3, 0.14, t);
        man.armR.rotation.set(mix(-0.2, -1.5, t), 0, mix(-0.25, 0.42, t));
        man.armL.rotation.set(mix(-1, -1.12, t), 0, mix(0.05, -0.12, t));
      },
      SOFT,
    );
    on.say('There it is! Now, where was I?', over(man), 2300);
    await this.go(1500, (t) => (man.head.rotation.y = 0.16 * Math.sin(t * 9)));
    await this.rest(700);
    if (!ok()) return;
    this.cut('dazed', 2400);
    on.stars();
    await this.rest(1900);
  }
  hold(o, arm) {
    arm.grip.add(o);
    o.position.set(0, 0, 0);
    o.rotation.set(0, 0, 0);
    o.visible = true;
  }
  // The picture on the box of set 7411, in slow motion: the frame shoots out, the boards dance, Dr. Kilroy skids backwards with the gem in the air, and
  // the statue is right behind him with swinging arms. They leave a trail, as they do on the box.
  async boxArt(on) {
    const { man, cat } = this,
      swing = (a) => [-2.15 + 0.8 * Math.sin(a), 0, 0.8 + 0.25 * Math.sin(a + 0.6)];
    this.cut('box', 2400, { high: 22, wide: 25 });
    on.slide();
    cat.body.rotation.x = 0.12;
    this.stand(man);
    for (const g of this.trail) g.o.visible = true;
    for (const b of this.bushes) {
      b.hand = true;
      b.goal = 0.75; // he brushes them aside
    }
    await this.go(
      1900,
      (t) => {
        const a = t * 13,
          k = Math.min(1, t * 5);
        this.put(cat, mix(112, 36, t), STATUE[1] + 30 * Math.sin(Math.PI * (0.12 + 0.5 * t)), 0);
        cat.root.rotation.x = 0.2 * t;
        cat.armL.rotation.set(...swing(a));
        {
          const [x, , z] = swing(a + 0.9);
          cat.armR.rotation.set(x, 0, -z);
        }
        for (const { o, side, back } of this.trail) {
          const [x, , z] = swing(a - back + (side < 0 ? 0.9 : 0));
          o.rotation.set(x, 0, z * side);
        }
        this.A.piece.drawer.position.x = (-START * t) / 20;
        this.planks.forEach((p, i) => {
          const b = Math.abs(Math.sin(t * 21 + i * 1.9)) * Math.sin(Math.PI * t);
          p.position.y = p.userData.home.y + 0.26 * b;
          p.rotation.x = 0.1 * b * (i % 2 ? 1 : -1);
        });
        this.put(man, -34 - 42 * t, DECK + 3 + 2 * Math.sin(t * 9), 0, -Math.PI / 2 + 0.2 * k);
        man.root.rotation.x = -0.42 * k;
        man.step.L.rotation.x = -0.95 * k;
        man.step.R.rotation.x = (-0.45 + 0.12 * Math.sin(t * 16)) * k;
        man.armR.rotation.set(mix(-2.4, -2.75 + 0.15 * Math.sin(t * 15), k), 0, mix(-0.8, -0.5, k));
        man.armL.rotation.set(mix(-2.4, -0.15, k), 0, mix(0.8, 1, k));
        man.armL.wrist.rotation.z = -0.9 * k;
        man.head.rotation.set(-0.1 * k, 0, 0);
      },
      [0, 0, 1, 1],
    );
    for (const g of this.trail) g.o.visible = false;
    for (const b of this.bushes) {
      b.hand = false;
      b.goal = 0.3;
    }
    this.planks.forEach((p) => {
      p.position.copy(p.userData.home);
      p.rotation.set(0, 0, 0);
    });
    man.root.rotation.set(0, -Math.PI / 2, 0);
    man.armL.wrist.rotation.z = 0;
    this.put(man, man.x, DECK, 0);
  }
  // The frame shoots out from under the floor. The promise it gives has another one inside, under: when the last board under the monster is gone.
  slide(on, ms) {
    const o = this.A.piece.drawer,
      gone = new Set();
    let free;
    const under = new Promise((d) => (free = d)),
      all = this.go(
        ms,
        (t) => {
          const s = mix(START, 212, t);
          o.position.x = -s / 20;
          this.planks.forEach((p, i) => {
            if (gone.has(i) || s <= 50 + 20 * i) return;
            gone.add(i);
            if (this.running) this.plank(i, () => i % 2 && on.clatter());
            if (i === 5) free();
          });
        },
        [0.3, 0.1, 0.7, 0.9],
      ).then(() => {
        free();
        if (this.running)
          this.loose.push({
            o,
            y: 0,
            from: 0,
            vy: 0,
            low: -4.1, // the frame drops on the grass in front of the temple, torches and all
            onHit: () => this.S.impact(0.5),
          });
      });
    return Object.assign(all, { under });
  }
  // How it is left while the reels turn: nothing on the pedestal, and nobody under the arch
  middle() {
    this.glow = this.shaky = this.creak = 0;
    this.map.visible = false;
    this.man.armL.wrist.rotation.z = 0;
    this.hold(this.gem, this.man.armL);
    for (const b of this.bushes) {
      b.hand = false;
      b.goal = 0;
    }
    super.middle();
  }
  // And for good: the floor in the pit with the monster on it, the frame outside
  wreck() {
    const { cat } = this;
    this.glow = this.shaky = this.creak = 0;
    for (const o of this.planks) if (!this.loose.some((b) => b.o === o)) o.position.copy(o.userData.home);
    for (const g of this.trail) g.o.visible = false;
    for (const b of this.bushes) b.hand = false;
    const drawer = this.A.piece.drawer;
    if (!this.loose.some((b) => b.o === drawer)) {
      drawer.position.x = -10.6;
      this.loose.push({ o: drawer, y: 0, from: 0, vy: 0, low: -4.1 });
    }
    this.planks.forEach((o, i) => this.loose.some((b) => b.o === o) || this.plank(i));
    this.put(cat, -84, 14, 0, -Math.PI / 2);
    cat.root.rotation.x = 0;
    cat.body.rotation.set(0, 0, 0);
    cat.armL.rotation.set(-2.6, 0, -0.16);
    cat.armR.rotation.set(-2.6, 0, 0.16);
    this.dizzy ||= 1;
    super.wreck();
  }
}
