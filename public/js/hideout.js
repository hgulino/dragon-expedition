// The comic in the instructions of set 7412, played as a film on the model of it that stands at the Yeti's Hideout: Pippin Reed takes
// pictures of the Golden Dingus (that is its name in the instructions of set 10273), sees that there is a knob underneath and pulls. In the
// drawer lies the green gem, but its string pulls the ice wall open, which is a door on a hinge, and behind that somebody has been waiting. She runs, trips, and gets rid of him with her flash.
// Between bonuses the flag waves, and nothing shows that the Yeti is there. See play.js for the places.
import { THREE, Kit, canvasTexture } from './models.js';
import { runner, stride, SNAP } from './cast.js';
import { hinge } from './moving.js';
import { starRing } from './stars.js';
import { Play, V, SOFT } from './play.js';
import { T } from './core.js';
import { mix, clamp } from './util.js';

const SNOW = -5, // how high the ground is
  LAIR = [-60, 10, 62], // where he waits,
  LOOKOUT = [-68, 10, 14], // and where he looks out from behind the door
  PICTURE = [52, SNOW, -146], // where she takes her pictures,
  KNOB = [82, 5, -58], // and pulls the drawer
  AWAY = [128, SNOW, -134], // where she has got to when the door flies open
  HINGE = [20, 8, 20], // the pin of the hinge brick under the right end of the door,
  AJAR = 0.56, // how far he opens it to look out,
  WIDE = 1.35, // and how far it goes when the string pulls
  OPEN = 1.85, // how far the drawer comes out, in studs
  SEAT = [318, SNOW - 26, -128], // where she ends up on the seat of her trousers
  GEM = [286, SNOW + 6, -172],
  BUMP = [194, SNOW, -47];
// The cameras. yaw 0 looks straight at the front of the model, plus = from the right.
const SHOTS = {
  ruins: { x: 0, up: 92, z: -40, high: 14.5, wide: 19, pitch: 4, yaw: -24 },
  press: { x: 62, up: 84, z: -140, high: 5.6, wide: 8, pitch: 3, yaw: 112 },
  gap: { x: -92, up: 124, z: -20, high: 9, wide: 12, pitch: 3, yaw: -40 },
  knob: { x: 90, up: 72, z: -60, high: 7.6, wide: 10, pitch: 9, yaw: 34 },
  drawer: { x: 112, up: 62, z: -30, high: 4.6, wide: 7, pitch: 50, yaw: 24 },
  mine: { x: 84, up: 92, z: -58, high: 5.8, wide: 8, pitch: 3, yaw: -8 },
  crack: { x: -50, up: 104, z: -30, high: 10.6, wide: 14, pitch: 3, yaw: -30 },
  wall: { x: -24, up: 94, z: -50, high: 13.6, wide: 18.5, pitch: 6, yaw: -20 },
  roar: { x: -60, up: 128, z: 40, high: 10, wide: 13, pitch: -4, yaw: -14 },
  fright: { x: 128, up: 82, z: -134, high: 5.2, wide: 8, pitch: 3, yaw: -40 },
  ahead: { x: 36, up: 96, z: -120, high: 13.6, wide: 18, pitch: 5, yaw: -8 },
  chase: { x: 162, up: 90, z: -130, high: 13.2, wide: 20, pitch: 4, yaw: 14 },
  trip: { x: 300, up: 56, z: -130, high: 7.6, wide: 10, pitch: 8, yaw: 18 },
  loom: { x: 250, up: 108, z: -134, high: 11, wide: 14, pitch: -3, yaw: 52 },
  flash: { x: 312, up: 44, z: -130, high: 4.8, wide: 7, pitch: 4, yaw: -34 },
  dizzy: { x: 232, up: 128, z: -134, high: 9.8, wide: 13, pitch: 1, yaw: 34 },
  bump: { x: 210, up: 86, z: -80, high: 13, wide: 18, pitch: 5, yaw: 20 },
  end: { x: 298, up: 84, z: -168, high: 6, wide: 9, pitch: 1, yaw: 6 },
};
// which way somebody has to look to see one place from another
const towards = (a, b) => Math.atan2(b[0] - a[0], a[2] - b[2]);

export class Hideout extends Play {
  constructor(stage, A) {
    super(stage, A, SHOTS, runner('yeti'), runner('pippinWinter'));
    const { piece, box, where } = A,
      p = (...a) => A.at(...a);
    hinge(piece.wall, p(...HINGE));
    if (piece.flag) hinge(piece.flag, where.flag);
    if (piece.icicle) hinge(piece.icicle, where.icicle);
    this.gem = hinge(piece.gem, where.gem);
    // the string, from the wall round the back of the tower to the drawer; drawn anew while it moves
    this.string = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.8 }));
    box.add(this.string);
    this.knot = p(18, 33, -30).sub(piece.wall.position); // on the wall
    this.shine = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: canvasTexture(128, 128, (g) => {
          const q = g.createRadialGradient(64, 64, 2, 64, 64, 62);
          q.addColorStop(0, 'rgba(210,255,215,1)');
          q.addColorStop(0.25, 'rgba(70,230,120,.55)');
          q.addColorStop(1, 'rgba(10,160,60,0)');
          g.fillStyle = q;
          g.fillRect(0, 0, 128, 128);
        }),
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        fog: false,
      }),
    );
    box.add(this.shine);
    // her ice axe, part 30193, held by its handle
    this.axe = new Kit().ld('30193', 0x9ea4a8, new THREE.Matrix4().makeScale(0.05, 0.05, 0.05).setPosition(0, -0.75, 0)).build();
    this.axe.traverse((m) => {
      m.castShadow = true;
    });
    this.stars = starRing(2.25, 0.52);
    this.cat.body.add(this.stars);
    this.stars.position.y = 4.9;
    this.reset();
  }
  reset() {
    const { piece, box } = this.A;
    this.half = this.done = this.running = false;
    this.k = this.dizzy = this.glow = this.peek = this.wish = 0;
    this.loose = [];
    this.awake = false;
    piece.wall.rotation.y = 0;
    piece.drawer.position.z = 0;
    this.pulled = false;
    this.string.visible = false;
    if (piece.string) piece.string.visible = true;
    if (piece.icicle) {
      piece.icicle.position.copy(piece.icicle.userData.home);
      piece.icicle.rotation.set(0, 0, 0);
    }
    box.add(this.gem);
    this.gem.visible = true;
    this.gem.position.copy(this.gem.userData.home);
    this.gem.quaternion.identity();
    piece.drawer.add(this.gem);
    this.dress();
    this.man.armL.grip.add(this.axe);
    this.axe.position.set(0, 0, 0);
    this.axe.rotation.set(0, 0, 0);
    this.man.root.visible = false;
    this.cat.root.visible = false;
    this.cat.root.rotation.set(0, 0, 0);
    this.lurk(0);
  }
  // He waits out of sight, breathing; with this.wish = 1 he pushes the door open a little and looks out.
  lurk(t) {
    const q = this.cat,
      k = this.peek,
      s = Math.sin(t * 1.7);
    const a = LAIR,
      b = LOOKOUT;
    this.put(q, mix(a[0], b[0], k), mix(a[1], b[1], k * k), mix(a[2], b[2], k), 0);
    q.body.rotation.set(0.02 * s + 0.12 * k, 0, 0.05 * k);
    q.head.rotation.set(0, 0, 0);
    q.root.rotation.y = -0.3 * k + 0.16 * k * Math.sin(t * 0.8);
    q.armL.rotation.set(-0.3 - 0.38 * k, 0, 0.12); // this hand holds the door
    q.armR.rotation.set(-0.3 - 0.5 * k, 0, -0.12 + 0.2 * k);
    this.A.piece.wall.rotation.y = AJAR * k + 0.012 * k * s;
  }
  thread() {
    const { piece } = this.A,
      p = (...a) => this.A.at(...a),
      s = piece.drawer.position.z,
      a = this.knot.clone().applyEuler(piece.wall.rotation).add(piece.wall.position),
      open = clamp(piece.wall.rotation.y / WIDE),
      loose = 1 - s / OPEN,
      z = p(88, 24, 46).z + s,
      line = new THREE.CatmullRomCurve3([
        a,
        p(mix(46, 74, open), 22 + 8 * (1 - loose), mix(mix(-8, 14, loose), 26, open)),
        p(74, 24, mix(-14, 52, loose)),
        V(p(112, 24, 0).x, p(0, 24, 0).y, z - 0.35),
      ]);
    this.string.geometry.dispose();
    this.string.geometry = new THREE.TubeGeometry(line, 36, 0.07, 6);
  }

  update(t, dt) {
    this.time = t;
    // While they play the snow lets up and lies in the shade: a white monster in front of a white wall on white snow has to stand out
    this.calm = 1 - 0.7 * this.k;
    this.shade = 1 - 0.45 * this.k;
    this.S.set.ground?.material.color.setRGB(1 - 0.5 * this.k, 1 - 0.36 * this.k, 1 - 0.2 * this.k);
    const { piece } = this.A,
      wind = this.S.gust * T('weather.wind');
    if (piece.flag)
      piece.flag.rotation.set(
        0.03 * Math.sin(t * 5.1),
        0.16 * Math.sin(t * 1.3) + (0.1 + 0.12 * wind) * Math.sin(t * 4.3 + Math.sin(t)),
        0,
      );
    if (!this.awake && !this.done) {
      this.peek += clamp(this.wish - this.peek, -dt * 3.6, dt * 1.1); // heavily open, and quickly shut
      this.lurk(t);
    }
    if (this.pulled) this.thread();
    this.shine.visible = this.glow > 0.01;
    if (this.shine.visible) {
      this.gem.getWorldPosition(this.shine.position);
      this.A.box.worldToLocal(this.shine.position);
      this.shine.position.y += 0.15;
      this.shine.scale.setScalar(this.glow * (2.6 + 0.4 * Math.sin(t * 7)));
    }
    for (const b of this.loose) this.drop(b, dt);
    if (this.dizzy) {
      this.stars.next(t, Math.min(1, (this.dizzy += dt * 3) - 1));
      const k = T('theft.dizzy');
      this.cat.body.rotation.z = 0.12 * k * Math.sin(t * 2.6);
      this.cat.body.rotation.y = 0.16 * k * Math.sin(t * 1.9);
    }
    this.stars.visible = this.dizzy > 1;
  }

  turn(q, ry, ms) {
    const from = q.root.rotation.y,
      by = Math.atan2(Math.sin(ry - from), Math.cos(ry - from));
    return this.go(ms, (t) => (q.root.rotation.y = from + by * t), SOFT);
  }
  // From where he is to another place on foot. how: 'walk', 'run', or 'stomp' (the Yeti's heavy hops)
  async trek(q, to, ms, how, on, keep = false) {
    const a = [q.x, q.up, q.z],
      far = Math.hypot(to[0] - a[0], to[2] - a[2]),
      steps = Math.max(1, Math.round(far / { walk: 26, run: 34, stomp: 62 }[how])),
      arms = [q.armL, q.armR].map((m) => m.rotation.clone());
    let n = 0;
    await this.go(ms, (t) => {
      const w = t * steps * Math.PI,
        up = Math.abs(Math.sin(w));
      this.put(q, mix(a[0], to[0], t), mix(a[1], to[1], t) + up * { walk: 2.5, run: 7, stomp: 17 }[how], mix(a[2], to[2], t));
      stride(q, w, how === 'run');
      if (keep) [q.armL, q.armR].forEach((m, i) => m.rotation.copy(arms[i]));
      if (Math.floor(t * steps) > n) {
        n = Math.floor(t * steps);
        if (how === 'stomp') {
          this.S.impact(0.7);
          on.stomp(...this.screen(q.x, 0, q.z));
        } else on.step(how === 'run');
      }
    });
    if (q.step) this.stand(q);
  }
  leap(q, to, high, ms, ry) {
    const a = [q.x, q.up, q.z],
      r = q.root.rotation.y;
    return this.go(
      ms,
      (t) => {
        this.put(q, mix(a[0], to[0], t), mix(a[1], to[1], t) + high * 4 * t * (1 - t), mix(a[2], to[2], t), mix(r, ry ?? r, t));
        q.root.rotation.x = 0.14 * Math.sin(Math.PI * t);
      },
      [0.35, 0.1, 0.7, 0.95],
    );
  }

  // on: { step(run), say(text, where, ms), word(text, where, size, tilt, ms), snap(n, x, y), pull(x, y), find(x, y), grab(x, y), wake(), creak(), shut(), swing(x, y), open(x, y),
  // roar(x, y), scream(where), stomp(x, y), trip(x, y), blind(x, y), grumf(where), bump(x, y) }.
  // The first half ends with the Yeti in the open door,
  async begin(on) {
    const S = this.S,
      { man, cat } = this,
      { piece } = this.A,
      ok = () => S.play === this && this.running,
      over =
        (q, up = 130) =>
        () =>
          this.screen(q.x, q.up + up, q.z);
    this.awake = false;
    this.wish = 0;
    this.peek = 0;
    man.root.visible = cat.root.visible = true;
    man.root.rotation.x = 0;
    man.head.rotation.set(0, 0, 0);
    man.body.rotation.set(0, 0, 0);
    man.armR.rotation.set(-0.7, 0, -0.1);
    man.armL.rotation.set(-0.75, 0, 0.15);
    this.pulled = true; // from now on the string follows the door
    this.string.visible = true;
    if (piece.string) piece.string.visible = false;
    this.stand(man);
    this.put(man, ...PICTURE, towards(PICTURE, [120, 0, 40]));
    this.plantAxe();

    // she has found the hideout already; her ice axe stands in the snow. Somebody wants to know who that is
    this.cut('ruins', 4200);
    await this.rest(900);
    if (!ok()) return;
    this.wish = 1;
    on.creak();
    await this.rest(1900);
    if (!ok()) return;

    // the picture
    this.cut('press', 3400);
    on.say('The Golden Dingus! It belongs on the front page!', over(man), 2300);
    await this.rest(700);
    await this.go(
      560,
      (t) => {
        man.armR.rotation.set(mix(-0.7, SNAP - 0.08, t), 0, 0);
        man.armL.rotation.set(mix(-0.75, -1.25, t), 0, mix(0.15, -0.3, t));
        man.head.rotation.x = -0.12 * t;
      },
      SOFT,
    );
    await this.rest(620);
    for (const i of [0, 1]) {
      if (!ok()) return;
      if (i) {
        this.cut('gap', 1700); // the second flash catches somebody
        await this.rest(520);
      }
      S.flash(man);
      on.snap(i, ...(i ? this.screen(36, 150, 30) : this.screen(man.x + 20, 118, man.z)));
      man.body.rotation.x = -0.07;
      if (i) {
        await this.rest(260);
        this.wish = 0;
        this.rest(300).then(() => ok() && on.shut());
      }
      await this.rest(i ? 1000 : 760);
      man.body.rotation.x = 0;
    }
    if (!ok()) return;

    // what is that knob for?
    this.cut('knob', 3200);
    man.head.rotation.set(0.2, 0, 0.12);
    this.put(man, KNOB[0] - 6, SNOW, KNOB[2] - 34, towards(PICTURE, KNOB));
    on.word('??', over(man, 142), 6, -8, 1000);
    await this.go(
      520,
      (t) => {
        man.armR.rotation.set(mix(SNAP - 0.08, -0.45, t), 0, -0.15 * t);
        man.armL.rotation.set(mix(-1.25, -0.4, t), 0, mix(-0.3, 0.1, t));
      },
      SOFT,
    );
    await this.rest(420);
    await this.trek(man, KNOB, 520, 'walk', on, true);
    this.turn(man, towards(KNOB, [122, 0, -36]), 300);
    await this.go(
      460,
      (t) => {
        man.armL.rotation.set(mix(-0.4, -0.95, t), 0, mix(0.1, -0.1, t));
        man.body.rotation.x = 0.16 * t;
      },
      SOFT,
    );
    await this.rest(260);
    if (!ok()) return;
    this.cut('drawer', 3200);
    await this.rest(280);
    on.pull(...this.screen(120, 60, -50));
    {
      const r = man.root.rotation.y;
      await this.go(
        900,
        (t) => {
          piece.drawer.position.z = OPEN * t;
          man.root.rotation.y = r - 0.5 * t;
          man.body.rotation.x = 0.16 * (1 - t);
        },
        [0.5, 0, 0.2, 1],
      );
    }
    if (!ok()) return;
    // there it is
    this.glow = 1;
    on.find(...this.screen(120, 62, -2));
    man.armR.rotation.set(-0.7, 0, -0.8);
    await this.rest(950);
    await this.go(
      460,
      (t) => {
        man.root.rotation.y = mix(man.root.rotation.y, 1.75, t);
        man.armL.rotation.set(mix(-0.95, -1.05, t), 0, -0.1);
        man.body.rotation.x = 0.22 * t;
      },
      SOFT,
    );
    if (!ok()) return;
    man.armL.grip.add(this.gem);
    this.gem.position.set(0, 0, 0);
    this.gem.quaternion.copy(this.A.turned.gem).invert();
    this.glow = 0.6;
    on.grab(...this.screen(120, 62, -2));
    await this.rest(260);
    this.cut('mine', 2800);
    on.say('A green gem! Finders keepers!', over(man), 2100);
    this.go(300, (t) => man.armR.rotation.set(mix(-0.7, -0.5, t), 0, mix(-0.8, -0.15, t)));
    this.turn(man, 0.5, 420);
    await this.go(
      560,
      (t) => {
        man.armL.rotation.set(mix(-1.05, -2.15, t), 0, mix(-0.1, 0.25, t));
        man.body.rotation.x = mix(0.22, -0.04, t);
        man.head.rotation.set(-0.12 * t, 0.2 * t, 0);
      },
      SOFT,
    );
    await this.rest(1350);
    if (!ok()) return;

    // the string is tight, and the door comes with it
    on.wake();
    this.cut('crack', 1900);
    this.glow = 0;
    this.put(man, ...AWAY, -Math.PI / 2 + 0.2);
    man.armL.rotation.set(-0.8, 0, 0.5);
    this.awake = true;
    this.put(cat, ...LAIR, 0);
    cat.body.rotation.set(0, 0, 0);
    await this.go(1200, (t) => (piece.wall.rotation.y = 0.07 * t + 0.012 * Math.sin(t * 70)));
    if (!ok()) return;
    this.cut('wall', 2200);
    cat.armL.rotation.set(-2.7, 0, 0.6);
    cat.armR.rotation.set(-2.7, 0, -0.6);
    on.swing(...this.screen(-10, 130, -120));
    await this.go(980, (t) => (piece.wall.rotation.y = mix(0.07, WIDE, t ** 2.2)), [0, 0, 1, 1]);
    if (!ok()) return;
    S.impact(1.6);
    on.open(...this.screen(-30, 0, -110));
    this.icicle(120);
    this.go(620, (t) => (piece.wall.rotation.y = WIDE - 0.13 * Math.abs(Math.sin(2 * Math.PI * t)) * (1 - t)), [0, 0, 1, 1]); // it bounces at the stop
    await this.rest(620);
    if (!ok()) return;
    this.cut('roar', 1900, { high: 8.8, up: 134 });
    on.roar(...this.screen(-60, 250, 0));
    await this.go(520, (t) => {
      cat.body.rotation.x = -0.2 * t;
      this.wide(0.35 * t);
    });
    if (!ok()) return;
    this.go(4000, (t) => this.running && !this.half && this.wide(0.35 + 4 * t), [0, 0, 1, 1]);
    await on.meet(); // and this is the Yeti
    if (!ok()) return;
    await this.rest(700);
  }
  // arms in the air, and shaking with rage
  wide(t, k = 1) {
    const { cat } = this;
    cat.armL.rotation.set(-2.7 + 0.12 * Math.sin(t * 40), 0, 0.6 * k);
    cat.armR.rotation.set(-2.7 - 0.12 * Math.sin(t * 40), 0, -0.6 * k);
  }
  // and the second one, when the bonus is over, with the Yeti seeing stars.
  async finish(on) {
    const S = this.S,
      { man, cat } = this,
      ok = () => S.play === this && this.running,
      over =
        (q, up = 130) =>
        () =>
          this.screen(q.x, q.up + up, q.z);
    // there he is, still, and there she is, with the gem in her hand
    man.root.visible = cat.root.visible = true;
    man.root.rotation.x = 0;
    this.stand(man);
    this.put(man, ...AWAY, -Math.PI / 2 + 0.2);
    man.armL.rotation.set(-0.8, 0, 0.5);
    man.armR.rotation.set(-0.5, 0, -0.15);
    man.head.rotation.set(-0.12, 0.2, 0);
    man.body.rotation.set(-0.04, 0, 0);
    this.put(cat, ...LAIR, 0);
    cat.body.rotation.set(0, 0, 0);
    cat.head.rotation.set(0, 0, 0);
    this.pulled = true;
    this.cut('wall', 1700);
    this.wide(0);
    await this.rest(300);
    if (!ok()) return;
    on.roar(...this.screen(-60, 250, 0));
    await this.go(1150, (t) => {
      cat.body.rotation.x = -0.2 * Math.sin(Math.PI * Math.min(1, t * 1.6));
      this.wide(t);
    });
    if (!ok()) return;
    // the roar blows her hat off
    this.cut('fright', 1700);
    this.throwHat(V(4.6, 9.5, 1.5), SNOW);
    await this.go(560, (t) => {
      man.armR.rotation.set(mix(-0.5, -1.1, t), 0, mix(-0.15, -1.1, t));
      man.armL.rotation.set(mix(-0.8, -1.1, t), 0, mix(0.5, 1.1, t));
      man.head.rotation.set(-0.3 * t, 0, 0);
    });
    on.scream(over(man, 140));
    await this.rest(720);
    if (!ok()) return;

    // off she goes, and he comes out after her, round the end of the door
    this.cut('ahead', 2000);
    man.head.rotation.set(0, 0, 0);
    const flee = (async () => {
      this.turn(man, 0.6, 140);
      await this.leap(man, [150, SNOW, -140], 14, 300);
      this.turn(man, Math.PI / 2, 140);
      man.armL.rotation.set(-2.5, 0, 0.7);
      man.armR.rotation.set(-0.85, 0, -0.55); // the camera at her side, not in front of her face
      await this.trek(man, [SEAT[0] - 14, SNOW, SEAT[2]], 1800, 'run', on, true);
    })();
    cat.body.rotation.x = 0.24; // he has to duck to get out
    await this.leap(cat, [-90, SNOW, -124], 3, 560);
    cat.body.rotation.x = 0.1;
    if (!ok()) return;
    S.impact(1);
    on.stomp(...this.screen(-90, 0, -124));
    await this.rest(160);
    await this.leap(cat, [-6, SNOW, -236], 30, 560, 1.2);
    if (!ok()) return;
    S.impact(1.1);
    on.stomp(...this.screen(-6, 0, -236));
    this.cut('chase', 2400, { x: 215 });
    this.turn(cat, 1.15, 200);
    const come = this.trek(cat, [236, SNOW, -134], 1700, 'stomp', on);

    // she trips, and sits in the snow with nowhere left to go
    await flee;
    if (!ok()) return;
    this.cut('trip', 1800);
    {
      this.gemFlies();
      this.glow = 0.5;
      on.trip(...this.screen(SEAT[0], 0, SEAT[2]));
      man.step.L.rotation.x = man.step.R.rotation.x = 0;
      await this.go(
        480,
        (t) => {
          this.put(
            man,
            mix(SEAT[0] - 14, SEAT[0], t),
            mix(SNOW, SEAT[1], t * t) + 20 * Math.sin(Math.PI * t),
            SEAT[2],
            mix(Math.PI / 2, -0.85, t),
          );
          man.step.L.rotation.x = -1.45 * t;
          man.step.R.rotation.x = -1.3 * t;
          man.step.L.rotation.z = 0.12 * t;
          man.step.R.rotation.z = -0.12 * t;
          man.armL.rotation.set(mix(-2.5, 0.5, t), 0, 0.5);
          man.armR.rotation.set(mix(-0.85, -0.5, t), 0, -0.2);
        },
        [0.3, 0, 0.6, 1],
      );
      S.impact(0.5);
    }
    await come;
    await this.rest(260);
    if (!ok()) return;
    this.cut('loom', 2000, { high: 9.8 });
    on.word('Grooarr!', over(cat, 190), 7, -7, 1200);
    await this.go(
      560,
      (t) => {
        cat.body.rotation.x = mix(0.1, 0.26, t);
        this.wide(t, 1.1);
        man.head.rotation.set(-0.3 * t, 0, 0);
        man.body.rotation.x = -0.16 * t;
      },
      SOFT,
    );
    await this.rest(820);
    if (!ok()) return;

    // but she still has her camera
    this.cut('flash', 1300);
    await this.rest(260);
    await this.go(
      380,
      (t) => {
        man.armR.rotation.set(mix(-0.5, SNAP - 0.35, t), 0, 0);
        man.armL.rotation.set(mix(0.5, -1.5, t), 0, mix(0.5, -0.3, t));
      },
      SOFT,
    );
    await this.rest(200);
    if (!ok()) return;
    S.flash(man);
    on.blind(...this.screen(SEAT[0] - 24, 70, SEAT[2]));
    await this.rest(420);
    if (!ok()) return;
    this.cut('dizzy', 1900);
    this.dizzy = 1;
    on.grumf(over(cat, 190));
    await this.go(
      300,
      (t) => {
        cat.body.rotation.x = mix(0.26, -0.2, t);
        cat.armL.rotation.set(-2.35, 0, mix(0.6, -0.5, t));
        cat.armR.rotation.set(-2.35, 0, mix(-0.6, 0.5, t));
      },
      SOFT,
    );
    await this.rest(1250);
    if (!ok()) return;
    // he reels backwards until his own tower stops him, and she is up again
    this.cut('bump', 2600);
    this.go(
      460,
      (t) => {
        this.put(man, mix(SEAT[0], GEM[0] + 18, t), mix(SEAT[1], SNOW, t) + 16 * Math.sin(Math.PI * t), mix(SEAT[2], GEM[2] + 4, t));
        man.step.L.rotation.set(-1.45 * (1 - t), 0, 0);
        man.step.R.rotation.set(-1.3 * (1 - t), 0, 0);
        man.body.rotation.x = 0.35 * t;
        man.armL.rotation.set(mix(-1.5, -0.7, t), 0, 0);
        man.armR.rotation.set(mix(SNAP - 0.35, -0.6, t), 0, -0.15);
      },
      SOFT,
    );
    await this.trek(cat, BUMP, 1350, 'stomp', on, true);
    if (!ok()) return;
    S.impact(1.4);
    on.bump(...this.screen(BUMP[0] - 10, 70, BUMP[2]));
    cat.body.rotation.x = 0.1;
    await this.go(340, (t) => {
      cat.armL.rotation.set(mix(-2.35, -1.1, t), 0, mix(-0.5, 0.9, t));
      cat.armR.rotation.set(mix(-2.35, -1.1, t), 0, mix(0.5, -0.9, t));
    });
    await this.rest(520);
    if (!ok()) return;
    // the gem is hers
    this.loose = this.loose.filter((b) => b.o !== this.gem);
    man.armL.grip.add(this.gem);
    this.gem.position.set(0, 0, 0);
    this.gem.quaternion.copy(this.A.turned.gem).invert();
    this.glow = 0.7;
    man.root.rotation.y = -0.1;
    this.cut('end', 3400);
    on.say('*Got it!* And what a picture!', over(man), 2400);
    await this.go(
      480,
      (t) => {
        man.armL.rotation.set(mix(-0.7, -2.4, t), 0, 0.35 * t);
        man.body.rotation.x = 0.35 * (1 - t);
        man.head.rotation.set(-0.1 * t, 0, 0);
      },
      SOFT,
    );
    await this.rest(1900);
  }
  plantAxe() {
    const a = this.axe;
    this.A.box.add(a);
    a.position.copy(this.A.at(PICTURE[0] + 36, SNOW + 24, PICTURE[2] - 8));
    a.rotation.set(0.12, 0.6, Math.PI - 0.28); // head down in the snow, handle up
  }
  icicle(after = 0) {
    const o = this.A.piece.icicle;
    if (!o || this.loose.some((b) => b.o === o)) return;
    this.loose.push({
      o,
      y: o.position.y,
      from: o.position.y,
      vy: 0,
      wait: after / 1000,
      low: this.A.at(0, 13, 0).y,
      move: (b, k) => (o.rotation.z = 1.45 * k * k),
    });
  }
  // The gem slips out of her hand
  gemFlies() {
    const o = this.gem;
    this.A.box.attach(o);
    const a = o.position.clone(),
      b = this.A.at(...GEM),
      far = { x: b.x - a.x, z: b.z - a.z },
      spin = o.quaternion.clone(),
      lie = new THREE.Quaternion();
    this.loose.push({
      o,
      y: a.y,
      from: a.y,
      vy: 2,
      low: b.y,
      move: (q) => {
        const t = clamp(q.age / 0.75);
        o.position.x = a.x + far.x * t;
        o.position.z = a.z + far.z * t;
        o.quaternion.slerpQuaternions(spin, lie, t);
      },
    });
  }
  // How it is left while the reels turn: the door wide open and nobody behind it, the drawer open too, and empty
  middle() {
    this.open();
    this.man.armL.grip.add(this.gem);
    this.gem.position.set(0, 0, 0);
    this.gem.quaternion.copy(this.A.turned.gem).invert();
    super.middle();
  }
  open() {
    const { piece } = this.A;
    this.awake = true;
    this.glow = 0;
    piece.wall.rotation.y = WIDE;
    piece.drawer.position.z = OPEN;
    this.pulled = true;
    this.string.visible = true;
    if (piece.string) piece.string.visible = false;
    this.thread();
    this.pulled = false;
    this.icicle();
    this.plantAxe();
  }
  // And for good: he leans against his own tower
  wreck() {
    const { cat } = this;
    this.open();
    this.loose = this.loose.filter((b) => b.o !== this.gem);
    this.man.armL.grip.add(this.gem);
    this.put(cat, ...BUMP, 1.15);
    cat.root.rotation.x = 0;
    cat.body.rotation.set(0.1, 0, 0);
    cat.armL.rotation.set(-1.1, 0, 0.9);
    cat.armR.rotation.set(-1.1, 0, -0.9);
    this.dizzy ||= 1;
    super.wreck();
  }
}
