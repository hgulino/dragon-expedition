// The comic in the instructions of set 7413, played as a film on the model of it that stands at the Passage of Jun-Chi: Johnny Thunder takes the red
// gem off its pedestal, something clicks, and the floor under him turns. It is a turntable (the 2 x 2 one in the middle of the set), and on the other
// side of the wall stands Jun-Chi. The first half stops there. In the second one Johnny pushes him away with a torch, and that sets the table spinning.
// Between bonuses nothing shows that there is anybody behind the wall. See play.js for the places; the ones on the table are where things stand while
// the table looks at us.
import { THREE, Kit } from './models.js';
import { runner, stride } from './cast.js';
import { hinge } from './moving.js';
import { fireMat, FRAME12 } from './flame.js';
import { starRing } from './stars.js';
import { Play, V, SOFT, level } from './play.js';
import { T } from './core.js';
import { mix, clamp } from './util.js';

const ROUND = 2 * Math.PI,
  GROUND = -4, // how high the dirt is,
  FLOOR = 16, // and the turntable
  POST = [0, 24, 40, Math.PI], // Jun-Chi's place: with his back to the wall, and each foot on the studs of two jumper plates
  PIN = [-60, 30, -50], // the pin of the hinge that the left torch stands on
  LEAN = 0.16, // how far that torch leans out while the table spins: less than the gate is wide,
  TIP = 0.5, // how far it tips over in the end,
  HIT = 1.54, // and how far round the table is when it hits the pillar of the gate (radians, to the right)
  BACK = 0.34, // it bounces back to here,
  OUT = Math.PI, // and comes all the way round to here, with Jun-Chi in front
  GEM = [35, 27, -61], // where the gem ends up on the table,
  GUN = [
    [-72, GROUND, -94],
    [-90, 102, -64],
  ], // how Johnny leans his rifle against the left pillar, from the butt to the muzzle
  FIRE = [112, GROUND + 8, -112], // the flame that falls off the torch,
  TORCH = [-215, GROUND + 9, -170]; // and the torch itself, when Johnny has let go of it
// The cameras. yaw 0 looks straight at the gate, plus = from the right. ride: the camera stands on the turntable.
const SHOTS = {
  ruins: { x: -6, up: 122, z: -90, high: 17.5, wide: 23, pitch: 5, yaw: 22 },
  think: { x: -36, up: 82, z: -230, high: 5.8, wide: 8, pitch: 0, yaw: 162 },
  gate: { x: -8, up: 102, z: -60, high: 12.4, wide: 16, pitch: 2, yaw: -8 },
  reach: { x: -4, up: 92, z: -48, high: 5.6, wide: 8.2, pitch: 4, yaw: 52 },
  click: { x: -4, up: 105, z: -42, high: 2.8, wide: 4.4, pitch: 6, yaw: 60 },
  jolt: { x: -4, up: 88, z: -64, high: 8, wide: 11, pitch: 13, yaw: -18 },
  whirl: { x: -66, up: 82, z: -14, high: 6.6, wide: 9.6, pitch: 7, yaw: -62, ride: 1 },
  klang: { x: 4, up: 106, z: -40, high: 10.6, wide: 14.5, pitch: 3, yaw: -22 },
  phew: { x: -24, up: 120, z: -40, high: 7.4, wide: 10.6, pitch: -1, yaw: 12 },
  face: { x: -22, up: 125, z: -74, high: 4.3, wide: 6.6, pitch: -3, yaw: -6 },
  roar: { x: -26, up: 134, z: -50, high: 10.4, wide: 14, pitch: -6, yaw: -7 },
  easy: { x: -30, up: 90, z: -236, high: 3.3, wide: 5, pitch: 0, yaw: 177 },
  ram: { x: -12, up: 112, z: -74, high: 9.8, wide: 13.4, pitch: 2, yaw: 15 },
  swung: { x: 2, up: 112, z: -16, high: 9.6, wide: 13, pitch: 3, yaw: -24 },
  vrrr: { x: 0, up: 112, z: -60, high: 12.4, wide: 17, pitch: 4, yaw: 10 },
  out: { x: -30, up: 104, z: -180, high: 9.4, wide: 13, pitch: 1, yaw: 3 },
  land: { x: -8, up: 76, z: -290, high: 9.4, wide: 13, pitch: 4, yaw: 22 },
  away: { x: 46, up: 88, z: -290, high: 8.4, wide: 12, pitch: 2, yaw: -12 },
};
// which way somebody has to look to see one place from another
const towards = (a, b) => Math.atan2(b[0] - a[0], a[2] - b[2]);
const UP = V(0, 1, 0),
  Q = new THREE.Quaternion();

export class Passage extends Play {
  constructor(stage, A) {
    super(stage, A, SHOTS, runner('junchi'), runner('johnny'));
    const { piece, box, where } = A,
      p = (...a) => A.at(...a);
    this.axis = p(0, 0, 0);
    hinge(piece.turn, this.axis);
    hinge(piece.torch, p(...PIN));
    for (const n of ['fireL', 'fireR']) {
      hinge(piece[n], where[n]);
      for (const m of piece[n].children) {
        m.material = fireMat();
        m.castShadow = m.receiveShadow = false;
      }
    }
    hinge(piece.gem, where.gem);
    hinge(piece.cone, where.cone);
    this.gem = piece.gem;
    // his rifle, part 30141: the hand goes round the little handle under it
    this.gun = new Kit().ld('30141', 0x6a7076, new THREE.Matrix4().makeScale(0.05, 0.05, 0.05)).build();
    // the wind of the spinning table, as the comic draws it: white streaks that run round it
    this.wind = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false });
    this.streaks = new THREE.Group();
    for (let i = 0; i < 11; i++) {
      const r = 4.25 + 0.3 * ((i * 7) % 4),
        s = new THREE.Mesh(new THREE.TorusGeometry(r, 0.022 + 0.014 * (i % 3), 4, 40, 0.7 + 0.5 * ((i * 5) % 4)), this.wind);
      s.rotation.set(Math.PI / 2, 0, i * 2.4);
      s.position.y = 1.5 + 0.78 * i;
      this.streaks.add(s);
    }
    this.streaks.position.copy(this.axis);
    box.add(this.streaks);
    this.cat.body.rotation.order = 'YXZ'; // he leans the way he looks
    this.stars = starRing(2.25, 0.52);
    this.cat.body.add(this.stars);
    this.stars.position.y = 4.9;
    this.reset();
  }
  // Puts a piece back where it was built, as part of another one
  back(o, parent) {
    parent.add(o);
    o.position.copy(o.userData.home).sub(parent.userData.home || V(0, 0, 0));
    o.rotation.set(0, 0, 0);
    o.visible = true;
  }
  reset() {
    const { piece } = this.A,
      { man, cat, gun } = this;
    this.half = this.done = this.running = false;
    this.k = this.dizzy = this.spin = this.was = this.rush = 0;
    this.loose = [];
    for (const n of ['torch', 'fireR', 'gem', 'cone']) this.back(piece[n], piece.turn);
    this.back(piece.fireL, piece.torch);
    this.fires = [piece.fireL, piece.fireR];
    this.tumble = 0;
    this.dress();
    man.armL.grip.add(gun);
    gun.position.set(0, 0, 0);
    gun.visible = true;
    man.armL.wrist.rotation.z = man.armR.wrist.rotation.z = 0;
    man.seat = null;
    man.root.rotation.set(0, 0, 0);
    man.root.visible = cat.root.visible = false;
    cat.body.rotation.set(0, 0, 0);
    this.paws(0);
    this.sit(cat, ...POST);
    this.round();
  }
  // ---------- the turntable ----------
  // where a place on it is now
  spot(x, z) {
    const c = Math.cos(this.spin),
      s = Math.sin(this.spin);
    return [x * c - z * s, x * s + z * c];
  }
  mark(v) {
    if (!v.ride) return v;
    const [x, z] = this.spot(v.x, v.z);
    return { ...v, x, z, yaw: v.yaw + (this.spin * 180) / Math.PI };
  }
  // Somebody who stands on it goes round with it. ry: which way he looks while it faces us
  sit(q, x, up, z, ry = 0) {
    q.seat = { at: this.A.at(x, up, z).sub(this.axis), turn: new THREE.Quaternion().setFromAxisAngle(UP, ry), x, up, z };
    this.ride(q);
  }
  // Somebody who holds on with one hand to a place on it and flies out behind. head: which way his head points, front: which way he looks (x, up, z)
  cling(q, arm, [x, up, z], head, front) {
    const Y = V(head[0], head[1], -head[2]).normalize(),
      X = V()
        .crossVectors(Y, V(front[0], front[1], -front[2]))
        .normalize(),
      turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, V().crossVectors(X, Y)));
    q.root.updateMatrixWorld(true);
    const hand = q.root.worldToLocal(arm.grip.getWorldPosition(V())).applyQuaternion(turn);
    q.seat = { at: this.A.at(x, up, z).sub(this.axis).sub(hand), turn, x, up: up - 60, z };
    this.ride(q);
  }
  ride(q) {
    const s = q.seat;
    Q.setFromAxisAngle(UP, this.spin);
    q.root.position.copy(s.at).applyQuaternion(Q).add(this.axis);
    q.root.quaternion.copy(s.turn).premultiply(Q);
    [q.x, q.z] = this.spot(s.x, s.z);
    q.up = s.up;
  }
  round() {
    this.A.piece.turn.rotation.y = this.spin;
    for (const q of [this.man, this.cat]) if (q.seat) this.ride(q);
  }
  swing(to, ms, curve, also) {
    const from = this.spin;
    return this.go(
      ms,
      (t) => {
        this.spin = mix(from, to, t);
        this.round();
        also?.(t);
      },
      curve,
    );
  }
  // somebody gets off it: from now on it turns without him
  off(q, x, up, z, ry) {
    q.seat = null;
    q.root.rotation.set(0, 0, 0);
    this.put(q, x, up, z, ry);
  }

  // ---------- Jun-Chi ----------
  // His arms: 0 hanging down, 1 up in the air beside his head, shaking with rage. They are bowed: what brings the hands up also has to bring them in.
  // When he has turned at the waist, the wall is on his left: that arm keeps in front of him.
  paws(k, t = 0) {
    const { cat } = this,
      w = clamp(Math.abs(cat.body.rotation.y) / 1.2),
      s = 0.1 * k * Math.sin(t),
      x = -0.15 - 2.5 * k;
    cat.armR.rotation.set(x - s, 0, -0.05 + 0.27 * k);
    cat.armL.rotation.set(mix(x, -0.7, w) + s, 0, mix(0.05 - 0.27 * k, -0.9, w));
  }

  // ---------- every frame ----------
  update(t, dt) {
    this.time = t;
    const f = FRAME12(t);
    if (f !== this.f12) {
      // like all the fire here: stop motion, sitting in one of its two seatings and tipping about
      this.f12 = f;
      this.fires.forEach((o, i) => {
        const n = f + i * 5;
        o.rotation.set(
          [0.06, -0.09, 0.03, 0.1, -0.05][n % 5],
          (Math.floor(n / 3) * 7) % 3 ? 0 : Math.PI,
          [-0.05, 0.08, -0.1, 0.02][n % 4] + (i ? 0 : this.tumble),
        );
      });
    }
    // the faster it turns, the more wind
    const v = Math.abs(this.spin - this.was) / Math.max(dt, 0.004);
    this.was = this.spin;
    this.rush += (clamp((v - 2.2) / 6) - this.rush) * Math.min(1, dt * 9);
    this.streaks.visible = this.rush > 0.02;
    this.wind.opacity = 0.62 * this.rush;
    this.streaks.rotation.y = this.spin * 1.15;
    this.round();
    for (const b of this.loose) this.drop(b, dt);
    if (this.dizzy) {
      this.stars.next(t, Math.min(1, (this.dizzy += dt * 3) - 1));
      const k = T('theft.dizzy');
      this.cat.body.rotation.z = 0.08 * k * Math.sin(t * 2.6);
      this.cat.body.rotation.y = 0.14 * k * Math.sin(t * 1.9);
    }
    this.stars.visible = this.dizzy > 1;
  }

  // ---------- Johnny ----------
  // his rifle upright in his left hand
  shoulder(to = V(0.24, 1, 0)) {
    const a = this.man.armL;
    a.grip.add(this.gun);
    this.gun.position.set(0, 0, 0);
    level(a, this.gun, to);
  }
  // and leaning against the gate
  lean() {
    const g = this.gun,
      [a, b] = GUN.map((p) => this.A.at(...p)),
      z = b.clone().sub(a).normalize(),
      x = V(0, 0, 1).cross(z).normalize();
    this.A.box.add(g);
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, V().crossVectors(z, x), z));
    g.position.copy(a).addScaledVector(z, 1.87); // the handle is that far from the butt
  }
  // the bar of the torch, so many units above its hinge: where it is now
  bar(far) {
    const a = this.A.piece.torch.rotation.x,
      [x, z] = this.spot(PIN[0], PIN[2] - far * Math.sin(a));
    return [x, PIN[1] + far * Math.cos(a), z];
  }
  // the torch in his right hand, without its flame
  armed() {
    const o = this.A.piece.torch;
    this.man.armR.grip.add(o);
    this.man.armR.wrist.rotation.z = 0;
    o.position.set(0, -2.7, 0);
    o.rotation.set(0, 0, 0);
  }
  // Something he takes hold of: into the hand from wherever it is
  grab(o, arm, turn, ms = 160) {
    arm.grip.attach(o);
    const p = o.position.clone(),
      q = o.quaternion.clone();
    return this.go(ms, (t) => {
      o.position.copy(p).multiplyScalar(1 - t);
      o.quaternion.slerpQuaternions(q, turn, t);
    });
  }
  get held() {
    return this.A.turned.gem.clone().invert();
  }

  // on: { step(), say(text, where, ms), word(text, where, size, tilt, ms), find(x, y), click(x, y), jolt(x, y), turn(ms), whirl(ms), lose(x, y), klang(x, y), back(ms),
  // grr(where), meet(), roar(x, y), ram(x, y), swung(x, y), vrrr(x, y, ms), scream(where), land(x, y), got(x, y), growl(where), dream(where, ms) }.
  // The first half ends with Jun-Chi beside the wall,
  async begin(on) {
    const S = this.S,
      { man, cat, gem } = this,
      { piece } = this.A,
      ok = () => S.play === this && this.running,
      over =
        (q, up = 130) =>
        () =>
          this.screen(q.x, q.up + up, q.z);
    man.root.visible = true;
    cat.root.visible = false;
    man.seat = null;
    man.root.rotation.set(0, 0, 0);
    man.head.rotation.set(0, 0, 0);
    man.body.rotation.set(0, 0, 0);
    this.stand(man);

    // there it stands, in the middle of the hills
    this.put(man, -84, GROUND, -236, towards([-84, 0, -236], [0, 0, -40]));
    man.armR.rotation.set(-0.3, 0, -0.1);
    man.armL.rotation.set(-0.7, 0, 0.5);
    this.shoulder();
    this.cut('ruins', 3600);
    await this.rest(500);
    if (!ok()) return;
    on.say('The Passage of Jun-Chi …', over(man), 2300);
    await this.rest(2500);
    if (!ok()) return;

    // 1: nobody there? He scratches his head
    this.cut('think', 2900);
    this.put(man, -36, GROUND, -230, -0.16 + Math.PI - 0.35);
    {
      const from = { x: -0.3, z: -0.1 },
        side = (a) => [man.x - 21 * Math.cos(man.root.rotation.y) + a, man.up + 99, man.z - 21 * Math.sin(man.root.rotation.y)];
      await this.go(420, (t) => this.touch(man, man.armR, ...side(0), t, from), SOFT);
      on.say('Nobody home. So where is that gem?', over(man), 2100);
      await this.go(
        1900,
        (t) => {
          this.touch(man, man.armR, ...side(3 * Math.sin(t * 34)));
          man.head.rotation.set(0.05, 0.25 * Math.sin(t * 5), 0.06 * Math.sin(t * 34));
        },
        [0, 0, 1, 1],
      );
    }
    if (!ok()) return;

    // 2: there
    this.cut('gate', 2900);
    this.put(man, 8, GROUND, -206, Math.PI);
    man.head.rotation.set(0, 0, 0);
    await this.rest(420);
    if (!ok()) return;
    on.find(...this.screen(0, 112, -30));
    on.word('!', over(man, 158), 13, 9, 1500);
    await this.go(
      260,
      (t) => {
        man.armR.rotation.set(mix(-0.3, -1.1, t), 0, mix(-0.1, -0.9, t));
        man.root.position.y = this.A.at(0, GROUND + 9 * Math.sin(Math.PI * t), 0).y;
      },
      SOFT,
    );
    await this.rest(1700);
    if (!ok()) return;

    // 3: he looks over his shoulder, and reaches for it
    this.lean();
    this.cut('reach', 3900);
    this.sit(man, -32, FLOOR, -63, 2);
    man.armL.wrist.rotation.z = 0;
    man.armL.rotation.set(-0.4, 0, 0.15);
    man.armR.rotation.set(-0.5, 0, -0.15);
    await this.go(520, (t) => man.head.rotation.set(0, -1.1 * t, 0), SOFT);
    await this.rest(420);
    if (!ok()) return;
    on.say('Easy does it …', over(man, 128), 1700);
    await this.go(460, (t) => man.head.rotation.set(0, -1.1 + 1.1 * t, 0), SOFT);
    {
      const from = { x: -0.4, z: 0.15 };
      await this.go(
        1100,
        (t) => {
          man.body.rotation.x = 0.2 * t;
          this.touch(man, man.armL, -2, 104, -32, t, from);
        },
        [0.5, 0, 0.3, 1],
      );
    }
    await this.rest(300);
    if (!ok()) return;

    // 4: click
    this.cut('click', 1900);
    this.sit(man, -37, FLOOR, -57, 1.78); // this close nobody sees his feet
    man.body.rotation.x = 0;
    await this.go(420, (t) => this.touch(man, man.armL, -1, mix(112, 102, t), -31), SOFT);
    this.grab(gem, man.armL, this.held, 120);
    await this.rest(240);
    if (!ok()) return;
    on.click(...this.screen(0, 100, -30));
    {
      const y = piece.cone.position.y;
      this.go(90, (t) => (piece.cone.position.y = y + 0.16 * t));
      await this.go(800, (t) => this.touch(man, man.armL, -1 + 15 * t, 102 + 8 * t, -31 - 13 * t), SOFT);
    }
    await this.rest(300);
    if (!ok()) return;

    // and the floor moves
    this.cut('jolt', 2300);
    this.sit(man, 2, FLOOR, -71, Math.PI - 0.12);
    man.body.rotation.x = 0;
    man.head.rotation.set(0.1, 0, 0);
    man.armL.rotation.set(-1.75, 0, 0.35);
    man.armR.rotation.set(-1.0, 0, -0.5);
    on.jolt(...this.screen(0, 30, -80));
    S.impact(0.8);
    this.hop(0.75);
    on.word('!', over(man, 152), 9, 12, 900);
    await this.swing(0.1, 260, [0.2, 0.6, 0.4, 1]);
    await this.rest(300);
    if (!ok()) return;
    S.impact(0.6);
    this.hop(0.4);
    this.go(300, (t) => man.head.rotation.set(0.1 + 0.3 * t, 0.5 * Math.sin(t * 6), 0));
    on.turn(1500);
    await this.swing(0.5, 1050, [0.6, 0, 0.9, 0.7], (t) => {
      man.body.rotation.z = 0.1 * Math.sin(t * 14);
      man.armR.rotation.set(-1.0 - 0.9 * t, 0, -0.5 - 0.3 * t);
    });
    if (!ok()) return;

    // 5: faster and faster
    this.cut('whirl', 2900);
    man.body.rotation.set(0, 0, 0);
    man.armL.rotation.set(-2.95, 0, 0.8);
    man.armL.wrist.rotation.z = Math.PI / 2;
    man.armR.rotation.set(-2.2, 0, -0.7);
    piece.torch.rotation.x = LEAN;
    this.cling(man, man.armL, [PIN[0], PIN[1] + 36, PIN[2] - 36 * Math.sin(LEAN)], [0.18, 0.67, -0.72], [-0.862, -0.245, -0.443]);
    on.whirl(2600);
    on.lose(...this.fling()); // he needs that hand for the torch
    await this.swing(ROUND + 0.35, 2500, [0.3, 0.1, 0.9, 0.95], (t) => {
      const w = this.time * 17;
      man.step.L.rotation.x = 0.5 * Math.sin(w);
      man.step.R.rotation.x = -0.5 * Math.sin(w);
      man.armR.rotation.set(-2.1 + 0.3 * Math.sin(w * 0.7), 0, -0.8 + 0.25 * Math.cos(w * 0.6));
      man.head.rotation.set(0, 0.2 * Math.sin(w * 0.3), 0);
    });
    if (!ok()) return;

    // 6: until the torch tips over and gets in the way of a pillar
    this.cut('klang', 2500);
    cat.root.visible = true;
    cat.body.rotation.set(0, 0, 0);
    this.paws(0);
    this.stand(man);
    man.armL.wrist.rotation.z = 0;
    man.head.rotation.set(0, 0, 0);
    man.armR.rotation.set(-1.0, 0, 0.25);
    this.sit(man, -35, FLOOR, -61, -Math.PI / 2);
    await this.swing(ROUND + HIT, 620, [0.1, 0.15, 0.9, 0.9], (t) => {
      piece.torch.rotation.x = mix(LEAN, TIP, t);
      this.touch(man, man.armL, ...this.bar(38));
      man.body.rotation.set(0.1, 0, 0.16 * t);
    });
    if (!ok()) return;
    this.spin -= ROUND;
    this.was = this.spin;
    S.impact(1.8);
    on.klang(...this.screen(86, 100, -52));
    this.loseFlame();
    this.go(520, (t) => {
      this.spin = HIT - 0.05 * Math.abs(Math.sin(t * 9)) * (1 - t);
      this.round();
      piece.torch.rotation.x = TIP - 0.04 * Math.abs(Math.sin(t * 9)) * (1 - t);
      this.touch(man, man.armL, ...this.bar(38));
      man.body.rotation.z = 0.16 + 0.1 * Math.sin(t * 9) * (1 - t);
    });
    // who is that, on the other side of the wall?
    await this.go(
      900,
      (t) => {
        cat.body.rotation.y = 1.45 * t;
        this.paws(0);
      },
      SOFT,
    );
    await this.rest(900);
    if (!ok()) return;

    // 7: it swings back, and Johnny has the torch in his hand
    this.cut('phew', 4600);
    this.spin = 0.9;
    this.armed();
    this.sit(man, -8, FLOOR, -71, -BACK);
    man.body.rotation.set(0.12, 0, 0);
    man.armR.rotation.set(-0.9, 0, -0.1);
    man.armL.rotation.set(-0.3, 0, 0.15);
    this.peer(0);
    on.back(700);
    await this.swing(BACK, 760, [0.1, 0.6, 0.4, 1]);
    if (!ok()) return;
    {
      const from = { x: -0.3, z: 0.15 },
        brow = () => [man.x + 12, man.up + 104, man.z - 17];
      await this.go(380, (t) => this.touch(man, man.armL, ...brow(), t, from), SOFT);
      on.say('Phew! Now where did that gem get to?', over(man, 128), 2200);
      await this.go(700, (t) => man.head.rotation.set(0.08, 0.5 * Math.sin(t * 6.3), 0));
      this.go(300, (t) => man.armL.rotation.set(mix(man.armL.rotation.x, -0.3, t), 0, mix(man.armL.rotation.z, 0.15, t)));
    }
    // first a paw, and then a face
    await this.go(900, (t) => this.peer(0.5 * t), SOFT);
    if (!ok()) return;
    await this.rest(260);
    on.grr(() => this.screen(-92, 196, 0));
    await this.go(900, (t) => this.peer(0.5 + 0.5 * t), SOFT);
    await this.rest(500);
    if (!ok()) return;
    this.cut('face', 1500);
    man.body.rotation.x = 0;
    man.armR.rotation.set(-0.5, 0, -0.1);
    await this.go(
      900,
      (t) => {
        man.head.rotation.set(-0.08 * t, -0.85 * t, 0);
        man.armL.rotation.set(mix(-0.3, -2.3, t), 0, mix(0.15, 0.6, t));
      },
      [0.7, 0, 0.3, 1],
    );
    await this.rest(260);
    if (!ok()) return;

    // and there he is: one half turn, and he stands in front
    this.cut('roar', 3600, { high: 9.2, up: 140 });
    this.scared();
    this.spin = 0.8;
    this.sit(cat, ...POST);
    cat.body.rotation.set(0, 0, 0);
    on.back(1200);
    await this.swing(OUT, 1200, [0.35, 0, 0.35, 1], (t) => this.paws(clamp(t * 2 - 1), this.time * 30)); // past the pillars with his arms down
    if (!ok()) return;
    S.impact(1);
    on.roar(...this.screen(0, 250, 0));
    await this.go(520, (t) => {
      cat.body.rotation.x = -0.14 * Math.sin(Math.PI * t) + 0.16 * t;
      this.paws(1, this.time * 40);
    });
    if (!ok()) return;
    this.go(4000, () => this.running && !this.half && this.paws(1, this.time * 40), [0, 0, 1, 1]);
    await on.meet(); // and this is Jun-Chi
    if (!ok()) return;
    await this.rest(700);
  }

  // Johnny has jumped off the table, and looks up at him
  scared() {
    const { man } = this;
    this.off(man, 30, GROUND, -136, Math.PI - 0.3);
    man.head.rotation.set(-0.2, 0, 0);
    man.body.rotation.set(-0.06, 0, 0);
    man.armL.rotation.set(-1.9, 0, 0.9);
    man.armR.rotation.set(-0.9, 0, -0.1);
  }
  // His hat jumps off his head, and lands on it again
  hop(high) {
    const h = this.hat;
    return this.go(
      420,
      (t) => {
        h.position.y = high * 4 * t * (1 - t);
        h.rotation.z = 0.3 * high * Math.sin(Math.PI * t);
      },
      [0, 0, 1, 1],
    );
  }
  // The gem slips out of his hand and drops on the table, in front of the pedestal
  fling() {
    const { gem } = this;
    this.A.piece.turn.attach(gem);
    const a = gem.position.clone(),
      q = gem.quaternion.clone();
    this.drops();
    const b = gem.position.clone(),
      to = gem.quaternion.clone();
    this.go(
      700,
      (t) => {
        if (gem.parent !== this.A.piece.turn) return;
        gem.position.lerpVectors(a, b, t);
        gem.position.y += 2.4 * 4 * t * (1 - t);
        gem.quaternion.slerpQuaternions(q, to, t);
        gem.rotateX(t < 1 ? t * 9 : 0);
      },
      [0, 0, 1, 1],
    );
    return this.screen(this.man.x, 100, this.man.z);
  }
  // where it lies then
  drops() {
    const { gem } = this;
    this.A.piece.turn.add(gem);
    gem.position.copy(this.A.at(...GEM)).sub(this.axis);
    gem.rotation.set(0.3, 0.5, 1.95);
  }
  // The flame is knocked off the torch and goes on burning in the dirt
  loseFlame() {
    const o = this.A.piece.fireL,
      b = this.A.at(...FIRE);
    this.A.box.attach(o);
    const a = o.position.clone();
    this.loose.push({
      o,
      y: a.y,
      from: a.y,
      vy: 5,
      low: b.y,
      lie: () => {
        o.position.set(b.x, b.y, b.z);
        this.tumble = 0;
      },
      move: (q) => {
        const t = clamp(q.age / 0.85);
        o.position.x = mix(a.x, b.x, t);
        o.position.z = mix(a.z, b.z, t);
        this.tumble = t < 1 ? 2 * Math.PI * t : 0;
      },
    });
  }
  // Jun-Chi looks round the left end of the wall: first a paw (k = 0.5), then his face (1)
  peer(k) {
    const { cat } = this,
      a = clamp(k * 2),
      b = clamp(k * 2 - 1);
    this.sit(cat, mix(24, -30, a) - 8 * b, 24, 50, 0);
    cat.body.rotation.set(0.04, 0, 0.52 * b);
    cat.armL.rotation.set(-0.2, 0, 0.05);
    const [x, z] = this.spot(-66 - 2 * b, -7);
    this.touch(cat, cat.armR, x, 130 - 26 * b, z, a, { x: -0.2, z: 0.1 });
  }

  // and the second one, when the bonus is over, with Johnny alone on the road to Dragon Fortress.
  async finish(on) {
    const S = this.S,
      { man, cat, gem } = this,
      ok = () => S.play === this && this.running,
      over =
        (q, up = 130) =>
        () =>
          this.screen(q.x, q.up + up, q.z);
    // there he is, still
    man.root.visible = cat.root.visible = true;
    this.spin = this.was = OUT;
    this.sit(cat, ...POST);
    cat.body.rotation.set(0.02, 0, 0);
    this.paws(1);
    this.armed();
    this.stand(man);
    this.scared();
    this.cut('roar', 1700, { high: 9.4, up: 140 });
    await this.rest(260);
    if (!ok()) return;
    on.roar(...this.screen(0, 250, 0));
    await this.go(1150, (t) => {
      cat.body.rotation.x = 0.02 - 0.14 * Math.sin(Math.PI * Math.min(1, t * 1.6)) + 0.12 * t;
      this.paws(1, this.time * 40);
    });
    if (!ok()) return;

    // Johnny tries it the friendly way
    this.cut('easy', 2500);
    this.off(man, -30, GROUND, -238, Math.PI);
    man.body.rotation.set(0, 0, 0);
    man.head.rotation.set(0, 0, 0);
    man.armR.rotation.set(-0.5, 0, -0.1);
    man.armL.rotation.set(-1.6, 0, 0.5);
    on.say('Easy, boy. *Good* boy …', over(man, 124), 2100);
    await this.go(
      1900,
      (t) => {
        man.armL.rotation.set(-1.6 + 0.16 * Math.sin(t * 22), 0, 0.5);
        man.head.rotation.set(-0.06, 0.1 * Math.sin(t * 9), 0.05 * Math.sin(t * 9));
      },
      [0, 0, 1, 1],
    );
    if (!ok()) return;

    // 8: and then the other way
    // the black end of the torch in front, held low and pointing up
    this.cut('ram', 3000);
    man.armR.wrist.rotation.z = Math.PI + 0.35;
    man.armL.rotation.set(-0.4, 0, 0.9);
    await this.go(
      760,
      (t) => {
        cat.body.rotation.set(0.14 + 0.1 * t, -0.12 * t, 0);
        this.paws(1, this.time * 36);
        man.armR.rotation.set(mix(-0.3, -0.7, t), 0, -0.1);
        man.body.rotation.x = -0.14 * t;
        this.put(man, -42, GROUND, mix(-168, -182, t), Math.PI);
      },
      SOFT,
    );
    if (!ok()) return;
    on.say('*Down, boy!*', over(man, 128), 1100);
    await this.go(
      260,
      (t) => {
        this.put(man, -42, GROUND + 12 * Math.sin(1.9 * t), mix(-182, -124, t), Math.PI);
        man.body.rotation.x = mix(-0.14, 0.1, t);
        man.armR.rotation.x = mix(-0.7, -1.05, t);
        man.step.L.rotation.x = -0.7 * t;
        man.step.R.rotation.x = 0.6 * t;
      },
      [0.6, 0, 0.9, 0.6],
    );
    if (!ok()) return;
    S.impact(1.3);
    on.ram(...this.screen(74, 214, -20));
    await this.go(
      260,
      (t) => {
        cat.body.rotation.x = mix(0.24, -0.1, t);
        cat.armR.rotation.set(mix(-2.65, -1.9, t), 0, mix(0.22, -0.2, t));
        cat.armL.rotation.set(mix(-2.65, -1.9, t), 0, mix(-0.22, 0.2, t));
      },
      SOFT,
    );
    await this.rest(340);
    if (!ok()) return;
    // it turns away with Jun-Chi, and Johnny stumbles on to it after him
    on.back(800);
    await this.swing(0.3, 900, [0.5, 0, 0.9, 0.7], (t) => {
      cat.body.rotation.set(-0.1 * (1 - t), -0.12 * (1 - t), 0);
      const d = clamp(t * 6);
      cat.armR.rotation.set(mix(-1.9, -0.5, d) + 0.35 * Math.sin(t * 16), 0, -0.2 * (1 - d));
      cat.armL.rotation.set(mix(-1.9, -0.5, d) - 0.35 * Math.sin(t * 16), 0, 0.2 * (1 - d));
      const u = clamp((t - 0.6) / 0.4),
        [x, z] = this.spot(-33, -62);
      this.put(man, mix(-42, x, u), mix(GROUND + 11 * (1 - clamp(t * 4)), FLOOR, u) + 12 * u * (1 - u), mix(-124, z, u), Math.PI);
    });
    if (!ok()) return;

    // 9: off he goes, and Johnny with him
    this.cut('swung', 2200);
    this.stand(man);
    this.spin = -0.25;
    this.sit(man, -33, FLOOR, -62, 1.35);
    man.body.rotation.set(0.05, 0, 0);
    man.armR.wrist.rotation.z = 0;
    man.armL.rotation.set(-1.9, 0, 0.35);
    man.armR.rotation.set(-1.9, 0, -0.35);
    this.dropTorch();
    cat.body.rotation.set(-0.08, 0, 0);
    on.swung(...this.screen(0, 60, -70));
    await this.swing(-2.8, 2000, [0.15, 0.2, 0.9, 0.9], (t) => {
      cat.armL.rotation.set(-1.9 - 0.4 * Math.sin(t * 20), 0, 0.1);
      cat.armR.rotation.set(-1.9 + 0.4 * Math.sin(t * 20), 0, -0.1);
      man.head.rotation.set(-0.15, 0.3, 0);
      man.body.rotation.z = 0.12 * Math.sin(t * 15);
    });
    if (!ok()) return;

    // 10: round and round
    this.cut('vrrr', 1700);
    cat.body.rotation.set(0, 0, 0);
    this.paws(0.12);
    const out = -2 * ROUND - 1.25;
    on.vrrr(...this.screen(-60, 150, -60), 2600);
    await this.swing(out, 1500, [0.25, 0.1, 0.85, 0.85], (t) => {
      man.body.rotation.z = 0.2 * Math.sin(t * 40);
      man.armL.rotation.set(-2.4, 0, 0.45);
      man.armR.rotation.set(-2.4, 0, -0.45);
    });
    if (!ok()) return;
    // and out: straight at us, and the gem goes up into the sky
    this.cut('out', 1100);
    this.swing(-4 * ROUND, 3800, [0.1, 0.35, 0.3, 1]).then(() => {
      if (this.S.play !== this) return;
      this.spin = this.was = 0;
      this.round();
    });
    on.scream(() => this.screen(84, 196, -110));
    this.A.box.attach(gem);
    const a = [-20, 40, -96],
      b = [-4, GROUND - 11, -318],
      up = this.A.at(54, 130, -84),
      sky = this.A.at(74, 232, -230);
    this.off(man, ...a, -0.5);
    await this.go(
      900,
      (t) => {
        gem.position.lerpVectors(up, sky, t);
        gem.rotation.set(t * 11, t * 7, 0);
        this.put(man, mix(a[0], b[0], t), mix(a[1], b[1], t) + 110 * 4 * t * (1 - t) * 0.5, mix(a[2], b[2], t), mix(0.3, -0.5, t));
        man.root.rotation.x = -0.5 * Math.sin(Math.PI * t);
        man.root.rotation.z = -0.75 * Math.sin(Math.PI * t);
        const w = t * 26;
        man.armL.rotation.set(-2.5 + 0.5 * Math.sin(w), 0, 0.8);
        man.armR.rotation.set(-2.5 - 0.5 * Math.sin(w), 0, -0.8);
        const kick = 0.7 * Math.sin(w * 0.8) * (1 - t ** 4);
        man.step.L.rotation.x = kick - 1.42 * t * t;
        man.step.R.rotation.x = -kick - 1.38 * t * t;
      },
      [0.1, 0.2, 0.8, 0.8],
    );
    if (!ok()) return;
    // on the seat of his trousers; and there comes the gem
    gem.visible = false;
    S.impact(0.7);
    on.land(...this.screen(b[0], 10, b[2]));
    this.cut('land', 2100);
    this.dizzy = 1;
    this.put(man, ...b, -0.5);
    man.root.rotation.x = man.root.rotation.z = 0;
    man.body.rotation.set(0.1, 0, 0);
    man.step.L.rotation.set(-1.45, 0, 0.12);
    man.step.R.rotation.set(-1.3, 0, -0.12);
    man.armL.rotation.set(0.5, 0, 0.5);
    man.armR.rotation.set(-0.9, 0, -0.15);
    man.head.rotation.set(0, 0, 0);
    this.hop(0.5);
    await this.rest(450);
    if (!ok()) return;
    await this.catchGem();
    if (!ok()) return;
    on.got(...this.screen(man.x - 20, 70, man.z - 20));
    await this.rest(800);
    if (!ok()) return;

    // 11: three gems. What comes next?
    this.cut('away', 5200);
    this.stand(man);
    man.step.L.rotation.z = man.step.R.rotation.z = 0;
    man.armL.rotation.set(-1.15, 0, 0.1);
    this.shoulder(V(0.1, 0.72, -0.7));
    man.body.rotation.set(0.05, 0, 0);
    this.put(man, 92, GROUND, -290, 0.45);
    this.touch(man, man.armR, 52, 86, -306);
    const arms = [man.armL, man.armR].map((m) => m.rotation.clone());
    this.rest(900).then(() => ok() && on.growl(() => this.screen(-30, 235, 20)));
    this.rest(1700).then(() => ok() && on.dream(over(man, 138), 2700));
    await this.trek(man, [118, GROUND, -346], 2400, on, arms);
    await this.rest(1900);
  }
  // On foot to another place. arms: how he holds them on the way
  async trek(q, to, ms, on, arms = [q.armL, q.armR].map((m) => m.rotation.clone())) {
    const a = [q.x, q.up, q.z],
      steps = Math.max(1, Math.round(Math.hypot(to[0] - a[0], to[2] - a[2]) / 26));
    let n = 0;
    await this.go(
      ms,
      (t) => {
        const w = t * steps * Math.PI;
        this.put(q, mix(a[0], to[0], t), mix(a[1], to[1], t) + 2.5 * Math.abs(Math.sin(w)), mix(a[2], to[2], t));
        stride(q, w);
        [q.armL, q.armR].forEach((m, i) => m.rotation.copy(arms[i]));
        if (Math.floor(t * steps) > n) {
          n = Math.floor(t * steps);
          on.step();
        }
      },
      [0.2, 0.2, 0.8, 0.9],
    );
    this.stand(q);
  }
  // The gem comes down out of the sky, straight into his hand
  async catchGem() {
    const { gem, man } = this;
    gem.visible = true;
    this.A.box.add(gem);
    const to = this.A.box.worldToLocal(man.armR.grip.getWorldPosition(V()));
    await this.go(
      460,
      (t) => {
        gem.position.set(to.x + 2.4 * (1 - t), to.y + 7.5 * (1 - t * t), to.z - 3 * (1 - t));
        gem.rotation.set(9 * (1 - t), 5 * (1 - t), 0);
      },
      [0, 0, 1, 1],
    );
    man.armR.grip.add(gem);
    gem.position.set(0, 0, 0);
    gem.quaternion.copy(this.held);
  }
  // The torch stays behind in the dirt
  dropTorch() {
    const o = this.A.piece.torch;
    this.A.box.add(o);
    o.position.copy(this.A.at(...TORCH));
    o.rotation.set(0, 0.7, Math.PI / 2);
  }
  // How it is left while the reels turn: the table half round and nobody on it, and the torch gone from its hinge
  middle() {
    const { piece } = this.A;
    this.armed();
    this.lean();
    this.drops();
    piece.cone.position.copy(piece.cone.userData.home).sub(this.axis).y += 0.16;
    this.spin = this.was = OUT;
    this.sit(this.cat, ...POST);
    if (!this.loose.length) this.loseFlame();
    super.middle();
    this.round();
  }
  // And for good: he is back behind his wall, and his head goes round
  wreck() {
    const { man, cat, gem } = this;
    if (!this.loose.length) this.loseFlame();
    this.dropTorch();
    this.moving = null;
    this.spin = this.was = 0;
    gem.visible = true;
    man.armR.grip.add(gem);
    gem.position.set(0, 0, 0);
    gem.quaternion.copy(this.held);
    this.sit(cat, ...POST);
    cat.body.rotation.set(0, 0, 0);
    this.paws(0.12);
    this.dizzy ||= 1;
    super.wreck();
    this.round();
  }
}
