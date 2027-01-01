// The comic in the instructions of set 7417, played as a film on the model of it that stands at the Temple of Mount Everest. Lord Sinister is there first,
// in his biplane. He has Ngan Pa bar the doors, pulls the pin of the bridge half out, and sees through his binoculars who is coming. So the bridge rolls
// over under Johnny Thunder, as it does on the set. There the first half stops: only the Aero Nomad can get him down, and that is the bonus (flight.js).
// In the second one he is back on the platform, and every trap of the temple goes off: the axes behind the doors, the flap in the floor under Lord
// Sinister, and the wall of ice that slides away from the Golden Sword. See play.js for the places.
import { THREE, Kit, C, inBody, inHead } from './models.js';
import { CAST, runner, mapTile } from './cast.js';
import { biplane } from './biplane.js';
import { nomad } from './flight.js';
import { hinge } from './moving.js';
import { fireMat, FRAME12 } from './flame.js';
import { starRing } from './stars.js';
import { Play, V, SOFT } from './play.js';
import { T } from './core.js';
import { mix, clamp } from './util.js';

const FLOOR = 176, // the platform in front of the doors,
  PLATE = 193, // the yellow plates on the flap behind them,
  PINS = [158, 60], // and the pins the bridge lies on: how high, and how far back
  HELD = 0.75, // so far the third pin is pulled out when it just about holds (studs),
  ROLL = 1.78, // how far the bridge rolls over without it,
  FLUNG = 1.15, // how far the flap flies open,
  DOWN = 1.95, // how far the axes swing,
  SWUNG = 2.6, // and how far that throws the near door open; the far one opens this far:
  AJAR = 1.15,
  SLIDE = 7, // the way of the wall of ice, in studs
  PARKED = [-170, -560], // the plane in the snow,
  WRECK = [-470, -150], // and after the bonus
  SEAT = [26, -11, -141], // where Johnny lands on the seat of his trousers,
  HEAP = [-372, -214]; // and where Lord Sinister does
// The cameras. yaw 0 looks at the front of the temple, plus = from the right. air: seen from the plane, 0 = at its nose. shaky: in somebody's hands
const SHOTS = {
  dive: { x: 120, up: 560, z: 20, high: 30, wide: 42, pitch: 46, yaw: 118 },
  salute: { x: 2, up: 86, z: -10, high: 4.8, wide: 6.6, pitch: 6, yaw: 96, air: 1 },
  wrrr: { x: -96, up: 118, z: -520, high: 19, wide: 27, pitch: 4, yaw: -14 },
  doors: { x: 72, up: 250, z: 66, high: 8.8, wide: 12, pitch: 5, yaw: -54 },
  pin: { x: -336, up: 166, z: 42, high: 4.6, wide: 6.6, pitch: 9, yaw: 14 },
  grin: { x: -172, up: 216, z: 60, high: 5, wide: 7, pitch: 0, yaw: -10 },
  glass: { x: 58, up: 262, z: 58, high: 4.6, wide: 6.6, pitch: 1, yaw: -66 },
  far: { x: -630, up: 56, z: 356, high: 10.2, wide: 14, pitch: 3, yaw: 66, shaky: 1 },
  bridge: { x: 2, up: 221, z: 56, high: 9.2, wide: 12.6, pitch: 6, yaw: -46 },
  snap: { x: -330, up: 160, z: 40, high: 3, wide: 4.4, pitch: 8, yaw: -16 },
  pluk: { x: -96, up: 138, z: 50, high: 14, wide: 20, pitch: 3, yaw: -10 },
  vuak: { x: -24, up: 88, z: 40, high: 8.6, wide: 12, pitch: -5, yaw: 8 },
  away: { x: -84, up: 224, z: 20, high: 27, wide: 37, pitch: 5, yaw: -26, far: 84 },
  dig: { x: -440, up: 46, z: -200, high: 6.6, wide: 9.6, pitch: 4, yaw: -14 },
  bar: { x: 82, up: 250, z: 56, high: 7, wide: 10, pitch: 5, yaw: -30 },
  peek: { x: 112, up: 262, z: 66, high: 4.4, wide: 6.4, pitch: 0, yaw: 82 },
  axes: { x: 140, up: 288, z: 56, high: 10, wide: 13, pitch: 0, yaw: 76 },
  dazed: { x: 26, up: 54, z: -146, high: 6.8, wide: 9.8, pitch: 8, yaw: -18 },
  click: { x: 264, up: 261, z: 62, high: 7.2, wide: 10.2, pitch: 15, yaw: 54 },
  svung: { x: 96, up: 264, z: 48, high: 11, wide: 15.5, pitch: 4, yaw: -60 },
  what: { x: 26, up: 62, z: -146, high: 4.6, wide: 6.8, pitch: -4, yaw: 10 },
  wall: { x: 238, up: 84, z: -60, high: 9.9, wide: 14.3, pitch: 4, yaw: -8 },
  sword: { x: 336, up: 105, z: -152, high: 6.6, wide: 9.2, pitch: -6, yaw: -58 },
  end: { x: -372, up: 52, z: -214, high: 7.4, wide: 10.6, pitch: 4, yaw: 14 },
};
// snow in the shade, and in the light: [red, green, blue] of each
const FROST = [
    [0.13, 0.5],
    [0.32, 0.64],
    [0.58, 0.78],
  ],
  LEFT = -Math.PI / 2,
  RIGHT = Math.PI / 2;
// how high the planks of the bridge are, and its rails
const sag = (x) => (Math.min(136, Math.abs(x + 120)) / 136) ** 1.75,
  deck = (x) => 129 + 23 * sag(x),
  rail = (x) => 162 + 21 * sag(x);

// A door from the inside, which one of the shots looks at: everything beyond x. It was drawn to be seen from the front only, and nobody worked out the
// light in there. The sun does not come in, so all it needs is a brown that is lighter on top of a ledge and darker below it.
function hollow(door, x) {
  const brown = new THREE.Color(0x583927).toArray();
  for (const m of [...door.children]) {
    const g = m.geometry,
      { position, normal } = g.attributes,
      front = [],
      back = [];
    for (let i = 0; i < g.index.count; i += 3) {
      const f = [0, 1, 2].map((k) => g.index.getX(i + k));
      (f.every((v) => position.getX(v) > x) ? back : front).push(...f);
    }
    if (!back.length) continue;
    const b = new THREE.BufferGeometry(),
      tint = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      const lit = 0.5 + 0.35 * normal.getY(i) - 0.12 * Math.abs(normal.getZ(i));
      tint.set(
        brown.map((v) => v * lit),
        i * 3,
      );
    }
    b.setAttribute('position', position.clone());
    b.setAttribute('color', new THREE.BufferAttribute(tint, 3));
    b.setIndex(back);
    g.setIndex(front);
    const o = new THREE.Mesh(b, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    o.castShadow = true;
    door.add(o);
  }
}

export class Summit extends Play {
  constructor(stage, A) {
    super(stage, A, SHOTS, runner('pilot'), runner('johnnyWinter'));
    const { piece, box, where } = A,
      p = (...a) => A.at(...a),
      { man, cat } = this,
      LD = new THREE.Matrix4().makeScale(0.05, 0.05, 0.05);
    for (const o of [piece.doorN, piece.doorF]) hollow(o, p(111, 0, 0).x);
    hinge(piece.bridge, p(0, ...PINS));
    hinge(piece.doorN, p(118, 0, -30));
    hinge(piece.doorF, p(118, 0, 150));
    hinge(piece.axes, p(180, 374, 60));
    hinge(piece.flap, p(170, 175, 60));
    if (piece.crank) hinge(piece.crank, p(220, 158, 0));
    for (const n of ['pin', 'bar', 'sword']) hinge(piece[n], where[n]);
    this.flags = [0, 1, 2].filter((i) => piece['flag' + i]).map((i) => hinge(piece['flag' + i], where['flag' + i]));
    this.fires = [0, 1, 2, 3].map((i) => {
      const o = hinge(piece['fire' + i], where['fire' + i]);
      for (const m of o.children) {
        m.material = fireMat();
        m.castShadow = m.receiveShadow = false;
      }
      return o;
    });
    // the Sherpa with his ice axe and his backpack, and Ngan Pa
    this.mate = runner('sherpa');
    this.mate.armR.held.visible = true;
    this.mate.body.add(new Kit().ld('2524', 0x583927, inBody(0, 0, 0)).build());
    this.aide = runner('nganpa');
    this.plane = biplane();
    this.plane.rotation.order = 'YXZ';
    for (const o of [this.mate.root, this.aide.root, this.plane]) {
      o.traverse((m) => {
        m.castShadow = true;
      });
      if (o !== this.plane) o.rotation.order = 'YXZ';
      box.add(o);
    }
    // the balloon that has brought him back
    this.nomad = nomad(CAST.kilroy());
    box.add(this.nomad);
    // Johnny's snowshoes, 30284, and his map; Lord Sinister's binoculars, 30162
    this.shoes = ['L', 'R'].map((s) => {
      const o = new Kit().ld('30284', 0x583927, LD.clone().setPosition(s === 'L' ? 0.5 : -0.5, -1.42, 0)).build();
      man.step[s].add(o);
      return o;
    });
    const map = mapTile();
    map.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 1, 0), V(-1, 0, 0), V(0, 0, 1)));
    this.map = new THREE.Group().add(map);
    man.armL.grip.add(this.map);
    this.map.position.set(-0.2, 0, 0.86);
    this.glasses = new Kit().ld('30162', C.black, inHead(0, 8, -24)).build();
    cat.head.add(this.glasses);
    // snow that somebody has landed in
    const snow = new THREE.MeshLambertMaterial({ vertexColors: true }),
      lump = new THREE.MeshLambertMaterial({ color: new THREE.Color(...FROST.map(([, v]) => v)) });
    this.heaps = [
      [5.2, 1.7, 4.6],
      [3.4, 1.3, 2.8],
    ].map(([w, h, d], n) => {
      const g = new THREE.SphereGeometry(1, 44, 20, 0, 2 * Math.PI, 0, Math.PI * 0.56),
        at = g.attributes.position,
        tint = new Float32Array(at.count * 3);
      for (let i = 0; i < at.count; i++) {
        const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)],
          k =
            1 +
            0.13 * Math.sin(x * 3.1 + n * 2 + z * 2.2) +
            0.09 * Math.sin(z * 4.3 - x * 2.1 + y * 3) +
            0.05 * Math.sin(x * 9 + z * 7 + n) * (1 - y),
          lit = clamp(0.1 + 0.8 * y + 2 * (k - 1));
        at.setXYZ(i, x * k * w, y * (0.5 + 0.5 * k) * h, z * k * d);
        tint.set(
          FROST.map(([v, u]) => mix(v, u, lit)),
          i * 3,
        );
      }
      g.setAttribute('color', new THREE.BufferAttribute(tint, 3));
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, snow);
      // and what it has thrown about
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4 + n,
          far = 1.02 + 0.34 * ((i * 0.618) % 1),
          s = 0.16 + 0.3 * ((i * 0.383) % 1) ** 2,
          q = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 1), lump);
        q.position.set(w * far * Math.cos(a), 0.4 * s + 0.35, d * far * Math.sin(a));
        q.rotation.set(i, 2 * i, 0);
        q.scale.y = 0.75;
        q.castShadow = q.receiveShadow = true;
        m.add(q);
      }
      m.receiveShadow = m.castShadow = true;
      box.add(m);
      return m;
    });
    this.stars = starRing(1.5, 0.4); // small, and over his helmet: somebody stands close by
    this.stars.position.y = 3.95;
    cat.body.add(this.stars);
    this.reset();
  }
  reset() {
    const { piece } = this.A,
      { man, cat, mate, aide } = this;
    this.half = this.done = this.running = false;
    this.k = this.dizzy = this.rev = this.angle = 0;
    this.loose = [];
    for (const n of ['pin', 'bar', 'sword']) {
      this.A.box.add(piece[n]);
      piece[n].position.copy(piece[n].userData.home);
      piece[n].rotation.set(0, 0, 0);
      piece[n].visible = true;
    }
    for (const n of ['bridge', 'doorN', 'doorF', 'axes', 'flap', 'crank']) piece[n]?.rotation.set(0, 0, 0);
    piece.wall.position.x = 0;
    if (piece.shoes) piece.shoes.visible = true;
    this.dress();
    for (const q of [man, cat, mate, aide]) this.ease(q);
    for (const o of [this.plane, this.nomad, this.glasses, this.map, ...this.shoes, ...this.heaps]) o.visible = false;
    this.alight();
  }
  // Standing up straight, arms down, and not to be seen
  ease(q) {
    q.root.visible = false;
    q.root.rotation.set(0, 0, 0);
    q.body.rotation.set(0, 0, 0);
    q.head.rotation.set(0, 0, 0);
    q.armR.rotation.set(-0.3, 0, -0.1);
    q.armL.rotation.set(-0.3, 0, 0.1);
    q.armL.wrist.rotation.z = q.armR.wrist.rotation.z = 0;
    for (const s of [q.step.L, q.step.R]) s.rotation.set(0, 0, 0);
  }
  show(q, x, up, z, ry) {
    q.root.visible = true;
    this.put(q, x, up, z, ry);
  }

  // ---------- places ----------
  // how high the snow lies somewhere
  land(x, z) {
    const { box } = this.A,
      n = this.S.set?.nature;
    if (!n?.height) return -4;
    box.updateWorldMatrix(true, false);
    const p = box.localToWorld(this.A.at(x, 0, z));
    return ((n.height(p.x, p.z) - p.y) / box.getWorldScale(V()).x) * 20;
  }
  // where a point of somebody's head, hand or hat is now
  spot(o, v = V()) {
    o.updateWorldMatrix(true, false);
    this.A.box.updateWorldMatrix(true, false);
    const p = this.A.box.worldToLocal(o.localToWorld(v.clone())),
      m = this.A.at(0, 0, 0);
    return [(p.x - m.x) * 20, (p.y - m.y) * 20, (m.z - p.z) * 20];
  }
  // Where on the screen somebody's words are: just over his hat. x: so many studs to the side
  above(q, x = 0) {
    const [px, up, z] = this.spot(q.head),
      a = (this.view.yaw * Math.PI) / 180;
    return this.screen(px + 20 * x * Math.cos(a), up + 30, z + 20 * x * Math.sin(a));
  }
  // and a point of the bridge, however far it has rolled over: x along it, h above its pins, d towards us
  onBridge(x, h, d) {
    const c = Math.cos(this.A.piece.bridge.rotation.x),
      s = Math.sin(this.A.piece.bridge.rotation.x);
    return [x, PINS[0] + h * c - d * s, PINS[1] - h * s - d * c];
  }
  mark(v) {
    const w = { ...v };
    if (v.air) {
      const p = this.air,
        c = Math.cos(p.ry),
        s = Math.sin(p.ry);
      Object.assign(w, { x: p.x + v.x * c - v.z * s, up: p.up + v.up, z: p.z + v.x * s + v.z * c, yaw: v.yaw + (p.ry * 180) / Math.PI });
    }
    if (v.shaky) {
      w.x += 5 * Math.sin(this.time * 1.3);
      w.up += 3.5 * Math.sin(this.time * 1.9 + 1);
      w.roll = 0.8 * Math.sin(this.time * 1.1);
    }
    return w;
  }

  // ---------- the plane ----------
  // ry: which way its nose points (0 = at us, plus = to the right), rx: how far it is tipped down, rz: how far it banks
  fly(x, up, z, ry, rx = 0, rz = 0) {
    this.plane.position.copy(this.A.at(x, up, z));
    this.plane.rotation.set(rx, ry, rz);
    this.air = { x, up, z, ry };
  }
  // on its wheels in the snow
  park(x, z, ry) {
    this.fly(x, this.land(x, z) + 48, z, ry, -0.2);
  }
  // Lord Sinister climbs in, and out again
  board() {
    const q = this.cat;
    this.plane.add(q.root);
    q.root.visible = true;
    q.root.position.set(0, -0.1, 0.62);
    q.root.rotation.set(0, 0, 0);
    q.step.L.rotation.x = q.step.R.rotation.x = -1.5;
    q.armL.rotation.set(-1.15, 0, 0);
    q.armR.rotation.set(-1.15, 0, 0);
  }
  alight() {
    this.A.box.add(this.cat.root);
    this.stand(this.cat);
  }
  // nose first in the snow
  crash() {
    const [x, z] = WRECK,
      up = this.land(x, z);
    this.plane.visible = true;
    this.rev = 0;
    this.fly(x, up - 26, z, 0.5, 1.02, 0.18);
    this.heaps[0].position.copy(this.A.at(x + 34, up - 8, z - 40));
    this.heaps[0].visible = true;
  }

  // ---------- every frame ----------
  update(t, dt) {
    this.time = t;
    this.calm = 1 - 0.45 * this.k; // a little less snow in front of the camera while they play
    const more = this.S.set?.nature?.ground.beyond;
    if (more) more.visible = this.k > 0;
    const f = FRAME12(t);
    if (f !== this.f12) {
      // like all the fire here: stop motion, sitting in one of its two seatings and tipping about
      this.f12 = f;
      this.fires.forEach((o, i) => {
        const n = f + i * 5;
        o.rotation.set(
          [0.06, -0.09, 0.03, 0.1, -0.05][n % 5],
          [1.15, -1.15, 0, 0][i] + ((Math.floor(n / 3) * 7) % 3 ? 0 : Math.PI),
          [-0.05, 0.08, -0.1, 0.02][n % 4],
        );
      });
    }
    const wind = this.S.gust * T('weather.wind');
    this.flags.forEach((o, i) =>
      o.rotation.set(0, 0.16 * Math.sin(t * 1.3 + i) + (0.1 + 0.12 * wind) * Math.sin(t * 4.3 + i * 2 + Math.sin(t + i)), 0),
    );
    if (this.plane.visible) this.plane.whirl((this.angle += dt * (4 + 38 * this.rev) * Math.min(1, this.rev * 5)), this.rev);
    if (this.nomad.visible) this.nomad.fire.next(f, 0);
    for (const b of this.loose) this.drop(b, dt);
    if (this.dizzy) {
      this.stars.next(t, Math.min(1, (this.dizzy += dt * 3) - 1));
      const k = T('theft.dizzy');
      this.cat.body.rotation.z = 0.09 * k * Math.sin(t * 2.6);
      this.cat.body.rotation.y = 0.12 * k * Math.sin(t * 1.9);
    }
    this.stars.visible = this.dizzy > 1;
  }

  // ---------- what they do ----------
  // Somebody who hangs on with one hand. head: which way his head points, front: which way he looks (x, up, towards us)
  hang(q, arm, [x, up, z], head, front) {
    const Y = V(...head).normalize(),
      X = V()
        .crossVectors(Y, V(...front))
        .normalize(),
      turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, V().crossVectors(X, Y)));
    q.root.updateMatrixWorld(true);
    const hand = q.root.worldToLocal(arm.grip.getWorldPosition(V())).applyQuaternion(turn);
    return { at: this.A.at(x, up, z).sub(hand), turn };
  }
  // Backwards through the air from one place to another, arms up. high: how far above the straight line
  async tumble(q, to, ms, { high = 60, ry = q.root.rotation.y, kick = 1 } = {}) {
    const a = [q.x, q.up, q.z],
      r = q.root.rotation.y,
      x = q.root.rotation.x;
    await this.go(
      ms,
      (t) => {
        const w = t * 24;
        this.put(q, mix(a[0], to[0], t), mix(a[1], to[1], t) + high * 4 * t * (1 - t), mix(a[2], to[2], t), mix(r, ry, t));
        q.root.rotation.x = mix(x, 0, t);
        q.armL.rotation.set(-2.85 + 0.25 * Math.sin(w), 0, 0.35);
        q.armR.rotation.set(-2.85 - 0.25 * Math.sin(w), 0, -0.35);
        q.step.L.rotation.x = 0.7 * kick * Math.sin(w * 0.8);
        q.step.R.rotation.x = -0.7 * kick * Math.sin(w * 0.8);
      },
      [0.1, 0.2, 0.8, 0.8],
    );
  }
  // On the seat of his trousers
  sit(q, x, up, z, ry) {
    this.show(q, x, up, z, ry);
    q.root.rotation.x = q.root.rotation.z = 0;
    q.step.L.rotation.set(-1.45, 0, 0.12);
    q.step.R.rotation.set(-1.32, 0, -0.12);
  }
  // Lord Sinister in the snow where he came down: leaning back, with his boots up
  lounge() {
    const { cat } = this,
      [x, z] = HEAP,
      g = this.land(x, z);
    this.sit(cat, x, g - 14, z, 0.25);
    cat.root.rotation.x = -0.42;
    cat.head.rotation.set(0.21, 0, 0);
    cat.step.L.rotation.x = -1.65;
    cat.step.R.rotation.x = -1.52;
    cat.armR.rotation.set(0.35, 0, -0.5);
    cat.armL.rotation.set(-2.3, 0, 0.3);
    this.heaps[1].visible = true;
    this.heaps[1].position.copy(this.A.at(x + 6, g - 26, z + 6));
  }
  // Both hands on the bar that holds the doors shut. It is somewhere in front of them: up, and away from its place by `off`
  carry(q, up, off = 0, lean = 0) {
    const { bar } = this.A.piece;
    bar.position.copy(this.A.at(102 - off, up, 60));
    bar.rotation.set(0, 0, lean);
    this.touch(q, q.armR, 97 - off, up - 6, q.z - 24);
    this.touch(q, q.armL, 97 - off, up - 6, q.z + 24);
  }
  binoculars(k) {
    const q = this.cat;
    this.glasses.visible = true;
    for (const [arm, s] of [
      [q.armR, -1],
      [q.armL, 1],
    ])
      this.touch(q, arm, ...this.spot(q.head, V(s * 0.72, 0.02, 1.1)), k, { x: -0.5, z: s * 0.1 });
  }
  // The pin of the bridge, so far out (studs)
  pull(k) {
    const { pin } = this.A.piece;
    pin.position.copy(pin.userData.home).x -= k;
  }

  // on: { step(), say(text, where, ms), word(text, where, size, tilt, ms), ... }: see journey.js.
  // The first half ends with Johnny hanging on by one hand,
  async begin(on) {
    const S = this.S,
      { man, cat, mate, aide } = this,
      { piece } = this.A,
      ok = () => S.play === this && this.running,
      over = (q, x) => () => this.above(q, x);
    for (const q of [man, cat, mate, aide]) this.ease(q);
    if (piece.shoes) piece.shoes.visible = false; // whoever wears those is not here yet
    this.pull(0);
    for (const m of S.set.movers) m.o.visible = false; // the plane that circles here is the one that comes down now

    // 1: a dive over the roof of the temple
    this.board();
    this.plane.visible = true;
    this.rev = 1;
    const way = new THREE.CatmullRomCurve3(
        [V(-760, 1180, 640), V(-180, 850, 300), V(250, 715, 30), V(820, 800, -420)],
        false,
        'centripetal',
      ),
      dive = (t) => {
        const a = way.getPointAt(clamp(t)),
          d = way.getTangentAt(clamp(t));
        this.fly(a.x, a.y, a.z, Math.atan2(d.x, -d.z), -Math.asin(d.y), 0.5 * Math.sin(3 * t + 0.4));
      };
    dive(0);
    this.cut('dive', 2200);
    on.dive(2300);
    this.rest(520).then(() => ok() && on.vroom(() => this.screen(this.air.x, this.air.up, this.air.z)));
    await this.go(1750, dive, [0, 0, 1, 1]);
    if (!ok()) return;

    // 2: who it is
    this.cut('salute', 1900);
    {
      const fly = (t) => this.fly(300 - 600 * t, 470 + 9 * Math.sin(t * 7), 440, -1.25, 0.03 * Math.sin(t * 5), 0.06 * Math.sin(t * 6)),
        brow = () => this.spot(cat.head, V(-0.78, 0.34, 0.62));
      fly(0);
      await this.go(
        380,
        (t) => {
          fly(t * 0.2);
          cat.head.rotation.y = 1.2 * t;
          this.touch(cat, cat.armR, ...brow(), t, { x: -1.15, z: 0 });
        },
        SOFT,
      );
      on.say('*Ha!* First one here!', over(cat), 1500);
      await this.go(
        1400,
        (t) => {
          fly(0.2 + 0.8 * t);
          this.touch(cat, cat.armR, ...brow());
          cat.head.rotation.set(0.03 * Math.sin(t * 9), 1.2 + 0.1 * Math.sin(t * 4), 0);
        },
        [0, 0, 1, 1],
      );
    }
    if (!ok()) return;

    // 3: down in the snow
    cat.head.rotation.set(0, 0, 0);
    cat.armR.rotation.set(-1.15, 0, 0);
    this.park(PARKED[0] + 120, PARKED[1], LEFT);
    this.cut('wrrr', 2400);
    on.sputter(1900);
    this.rest(260).then(() => ok() && on.wrrr(...this.screen(PARKED[0] + 150, 250, PARKED[1])));
    await this.go(
      1700,
      (t) => {
        this.park(PARKED[0] + 120 * (1 - t) ** 2, PARKED[1], LEFT);
        this.plane.position.y += 0.06 * Math.abs(Math.sin(t * 17)) * (1 - t);
        this.rev = 1 - 0.9 * t;
        if (Math.floor(t * 9) !== this.puffs) {
          this.puffs = Math.floor(t * 9);
          if (t < 0.7) on.powder(...this.screen(this.air.x - 60, this.air.up - 66, PARKED[1] - 40), 1);
        }
      },
      [0, 0, 1, 1],
    );
    await this.rest(450);
    if (!ok()) return;

    // 4: nobody gets in
    this.rev = 0;
    this.alight();
    piece.bar.position.copy(this.A.at(102, 300, 60));
    this.cut('doors', 3300);
    this.show(aide, 62, FLOOR, 30, RIGHT);
    this.show(cat, 54, FLOOR, 122, 0.3);
    cat.armR.rotation.set(-0.5, 0, -0.4);
    cat.armL.rotation.set(-1.5, 0, 0.3);
    cat.head.rotation.set(0, -0.5, 0);
    aide.body.rotation.x = -0.05;
    this.carry(aide, 292, 12);
    on.say('Bar the doors, Ngan Pa! *Nobody* gets in.', over(cat), 2300);
    await this.go(700, (t) => this.carry(aide, mix(292, 282, t), 12), SOFT);
    await this.go(420, (t) => this.carry(aide, 282, 12 * (1 - t)), SOFT);
    await this.go(420, (t) => (this.carry(aide, mix(282, 240, t)), (aide.body.rotation.x = 0.16 * t)), [0.6, 0, 0.9, 0.7]);
    if (!ok()) return;
    S.impact(0.5);
    on.klonk(...this.screen(96, 246, 60));
    await this.go(
      1100,
      (t) => {
        aide.armR.rotation.x = mix(aide.armR.rotation.x, -0.3, 0.14);
        aide.armL.rotation.x = mix(aide.armL.rotation.x, -0.3, 0.14);
        aide.body.rotation.x = 0.16 * (1 - t);
        cat.head.rotation.set(0.1 * Math.sin(t * 12), -0.5 - 0.2 * t, 0);
      },
      SOFT,
    );
    if (!ok()) return;

    // 5: and the bridge only looks safe. This close nobody sees what he stands on
    this.cut('pin', 2300);
    aide.root.visible = false;
    this.show(cat, -372, 96, 52, RIGHT);
    cat.head.rotation.set(0.25, 0, 0);
    cat.armL.rotation.set(-0.9, 0, -0.2);
    {
      const from = { x: -0.8, z: -0.3 };
      await this.go(420, (t) => this.touch(cat, cat.armR, -338, 158, 40, t, from), SOFT);
      on.creak();
      for (const [a, b] of [
        [0, 0.35],
        [0.35, HELD],
      ]) {
        await this.go(
          360,
          (t) => {
            const k = mix(a, b, t);
            this.pull(k);
            this.put(cat, -372 - 20 * k, 96, 52);
            this.touch(cat, cat.armR, -338 - 20 * k, 158, 40);
            cat.body.rotation.x = -0.08 * t;
          },
          SOFT,
        );
        if (!ok()) return;
        on.tick();
        await this.rest(200);
      }
    }
    await this.rest(260);
    if (!ok()) return;

    // 6: that will teach somebody
    this.cut('grin', 2500);
    this.show(cat, -196, deck(-196), 60, 0.1);
    cat.body.rotation.set(0.04, 0, 0);
    cat.head.rotation.set(0.04, -0.06, 0);
    cat.armR.rotation.set(-1.02, 0, 0.55);
    cat.armL.rotation.set(-0.97, 0, -0.55);
    on.plot(over(cat, 2.6), 2200);
    await this.go(
      2150,
      (t) => {
        const w = Math.sin(t * 30);
        cat.armR.rotation.x = -1.02 + 0.1 * w;
        cat.armL.rotation.x = -0.97 - 0.1 * w;
        cat.body.rotation.z = 0.03 * Math.sin(t * 30);
        cat.head.rotation.z = 0.05 * Math.sin(t * 9);
      },
      [0, 0, 1, 1],
    );
    if (!ok()) return;

    // 7: here he comes already
    this.cut('glass', 1500);
    this.show(cat, 58, FLOOR, 60, LEFT - 0.2);
    cat.body.rotation.set(0, 0, 0);
    cat.head.rotation.set(0, 0, 0);
    await this.go(520, (t) => this.binoculars(t), SOFT);
    await this.rest(620);
    if (!ok()) return;

    // 8: what he sees
    this.cut('far', 3600);
    on.lens(true);
    for (const o of this.shoes) o.visible = true;
    this.trudge(0, 0);
    this.rest(700).then(() => ok() && on.say('Almost there, Sangye!', over(man), 2000));
    {
      let n = 0;
      await this.go(
        3200,
        (t) => {
          this.trudge(t * 92, t * 92 * 0.13);
          if (Math.floor(t * 5) > n) (n++, on.step());
        },
        [0, 0, 1, 1],
      );
    }
    on.lens(false);
    if (!ok()) return;

    // 9: a fine bridge
    this.glasses.visible = false;
    for (const o of this.shoes) o.visible = false;
    if (piece.shoes) piece.shoes.visible = true;
    for (const q of [man, mate, cat]) this.ease(q);
    this.map.visible = true;
    this.cut('bridge', 3300);
    this.show(man, -24, deck(-24), 60, LEFT + 0.75);
    man.armL.rotation.set(-1.25, 0, 0.1);
    man.head.rotation.set(0.1, 0.3, 0);
    await this.rest(300);
    on.say('Solid as a rock!', over(man), 1900);
    await this.go(
      360,
      (t) => {
        man.armR.rotation.set(mix(-0.3, -1.75, t), 0, mix(-0.1, 0.1, t));
        man.armR.wrist.rotation.z = (t * Math.PI) / 2;
        man.head.rotation.set(0.1 - 0.14 * t, 0.3 - 0.3 * t, 0);
      },
      SOFT,
    );
    await this.rest(460);
    for (const i of [0, 1]) {
      if (!ok()) return;
      await this.go(
        330,
        (t) => {
          this.put(man, -24, deck(-24) + 15 * 4 * t * (1 - t), 60);
          piece.bridge.rotation.x = 0;
        },
        [0, 0, 1, 1],
      );
      if (!ok()) return;
      on.hop(...this.screen(-24, deck(-24), 60));
      S.impact(0.25 + 0.2 * i);
      this.go(260, (t) => (piece.bridge.rotation.x = 0.045 * Math.sin(t * 13) * (1 - t)));
      await this.rest(240);
    }
    await this.rest(200);
    if (!ok()) return;

    // 10: snap
    piece.bridge.rotation.x = 0;
    this.cut('snap', 1000);
    this.pull(HELD);
    await this.go(420, (t) => this.pull(HELD + 0.35 * t + 0.03 * Math.sin(t * 50)), [0, 0, 1, 1]);
    if (!ok()) return;
    on.snap(...this.screen(-312, 158, 40));
    S.impact(0.6);
    this.letGo();
    await this.rest(480);
    if (!ok()) return;

    // 11: over it goes, and he with it
    this.cut('pluk', 1500);
    this.show(mate, -396, this.land(-396, -60), -60, RIGHT - 0.5);
    on.pluk(...this.screen(-170, 250, 60));
    await this.topple();
    if (!ok()) return;

    // 12: one hand
    this.cut('vuak', 3400);
    S.impact(0.8);
    on.vuak(...this.screen(-20, 128, 50));
    this.rest(420).then(() => ok() && on.help(over(man)));
    await this.go(2200, (t) => this.dangle(t), [0, 0, 1, 1]);
    this.go(9000, (t) => this.k && !this.done && this.dangle(1 + t * 4), [0, 0, 1, 1]); // and so on, until the balloon hides him
  }
  // Johnny and the Sherpa on their way through the snow, x units farther on
  trudge(x, side) {
    const { man, mate } = this;
    for (const [q, a, off] of [
      [man, [-656, 330], 0],
      [mate, [-712, 436], 1.4],
    ]) {
      const w = (x / 92) * 5 * Math.PI + off,
        px = a[0] + x,
        pz = a[1] - side,
        s = Math.sin(w);
      this.show(q, px, this.land(px, pz) + 5 * Math.abs(Math.cos(w)) - (q === man ? 0 : 7), pz, RIGHT - 0.25);
      q.step.L.rotation.x = 0.55 * s;
      q.step.R.rotation.x = -0.55 * s;
      q.body.rotation.set(0.1, 0, 0.05 * s);
      q.armL.rotation.set(0.15 + 0.5 * s, 0, 0.2);
    }
    man.head.rotation.set(-0.06, 0.2 * Math.sin(x * 0.04), 0);
    this.touch(man, man.armR, ...this.spot(man.head, V(-0.74, 0.5, 0.78))); // against the glare
    mate.armR.rotation.set(-0.75 - 0.12 * Math.sin(x * 0.17), 0, -0.1);
  }
  // The pin drops into the snow
  letGo() {
    const o = this.A.piece.pin,
      up = this.land(-352, 30) + 6;
    this.pull(HELD + 0.4);
    const x = o.position.x;
    this.loose = this.loose.filter((b) => b.o !== o);
    this.loose.push({
      o,
      y: o.position.y,
      from: o.position.y,
      vy: 3.5,
      low: this.A.at(0, up, 0).y,
      move: (b, k, dt) => {
        if (b.hit) return;
        o.position.x -= 2.6 * dt;
        o.rotation.z += 9 * dt;
      },
      lie: () => {
        o.position.x = Math.min(o.position.x, x - 1.2);
        o.rotation.set(0.2, 0.5, 0.05);
      },
    });
  }
  // The bridge rolls over, swings back and forth, and stays like that. Johnny slides out of it and gets hold of the lower rail
  async topple() {
    const { man } = this,
      { bridge } = this.A.piece,
      x = -24,
      up = deck(x) - PINS[0],
      face = man.root.quaternion.clone();
    for (const a of [man.armL, man.armR]) a.wrist.rotation.z = 0;
    this.map.visible = false;
    await this.go(
      1150,
      (t) => {
        const a =
          t < 0.55
            ? ROLL * 1.12 * (t / 0.55) ** 2
            : ROLL * (1 + 0.12 * Math.cos(((t - 0.55) / 0.45) * 2 * Math.PI) * (1 - (t - 0.55) / 0.45));
        bridge.rotation.x = a;
        // first he goes round with it, then he falls out of it, and then he hangs
        const k = clamp((t - 0.3) / 0.45),
          w = k * k * (3 - 2 * k),
          lean = Math.min(a, 1.1),
          out = 46 * clamp((t - 0.25) / 0.3),
          on = this.A.at(...this.onBridge(x, up + out, 0)),
          tip = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), lean).multiply(face);
        man.armL.rotation.set(mix(-1.4, -2.95, w), 0, mix(0.5, 0.8, w));
        man.armR.rotation.set(-2.2 + 0.6 * Math.sin(t * 20), 0, -0.9);
        man.armL.wrist.rotation.z = (w * Math.PI) / 2;
        man.step.L.rotation.x = 0.6 * Math.sin(t * 19);
        man.step.R.rotation.x = -0.6 * Math.sin(t * 19);
        const h = this.hang(man, man.armL, this.grasp(), [-0.76 - 0.2 * (1 - w), 0.65, 0], [0.12, -0.1, 1]);
        man.root.position.lerpVectors(on, h.at, w);
        man.root.quaternion.slerpQuaternions(tip, h.turn, w);
      },
      [0, 0, 1, 1],
    );
    this.man.x = x;
  }
  // the place on the lower rail that he holds on to
  grasp(x = -24) {
    return this.onBridge(x, rail(x) - PINS[0] - 4, 28);
  }
  dangle(t) {
    const { man } = this,
      w = Math.sin(t * 7.2),
      swing = 0.14 * w * Math.exp(-t * 0.35);
    this.A.piece.bridge.rotation.x = ROLL + 0.03 * w;
    man.armL.rotation.set(-2.95, 0, 0.8);
    man.armL.wrist.rotation.z = Math.PI / 2;
    man.armR.rotation.set(-1.1 + 0.5 * Math.sin(t * 11), 0, -0.9);
    man.step.L.rotation.x = 0.55 * Math.sin(t * 13);
    man.step.R.rotation.x = -0.55 * Math.sin(t * 13);
    man.head.rotation.set(0.05, 0.3 * Math.sin(t * 4), 0);
    const h = this.hang(man, man.armL, this.grasp(), [-0.76 + swing, 0.65, 0], [0.12, -0.1, 1]);
    man.root.position.copy(h.at);
    man.root.quaternion.copy(h.turn);
    [man.x, man.up, man.z] = this.spot(man.root);
  }

  // and the second one, when the balloon has brought him back, with the Golden Sword in his hand and everybody else in the snow.
  async finish(on) {
    const S = this.S,
      { man, cat, mate, aide } = this,
      { piece } = this.A,
      ok = () => S.play === this && this.running,
      over = (q, x) => () => this.above(q, x);
    for (const q of [man, cat, mate, aide]) this.ease(q);

    // there goes the balloon. Something sticks out of the snow
    this.crash();
    this.nomad.visible = true;
    this.cut('away', 3000);
    this.show(man, 62, FLOOR, 20, LEFT + 0.35);
    this.show(mate, -352, this.land(-352, -64), -64, 0.5);
    on.burn();
    on.say('Much obliged, Doctor!', over(man), 2000);
    await this.go(
      2700,
      (t) => {
        this.nomad.position.copy(this.A.at(mix(-40, -100, t), mix(60, 190, t), mix(700, 740, t)));
        this.nomad.rotation.set(0, 0.2 + 0.1 * t, 0.03 * Math.sin(t * 5));
        const w = Math.sin(t * 24);
        man.armR.rotation.set(-2.75, 0, -0.3 + 0.24 * w);
        mate.armL.rotation.set(-2.7, 0, 0.3 + 0.24 * w);
      },
      [0, 0, 1, 1],
    );
    if (!ok()) return;

    // and somebody is in a bad temper
    this.nomad.visible = false;
    mate.root.visible = false;
    this.cut('dig', 2300);
    {
      const [x, z] = HEAP,
        g = this.land(x, z);
      this.heaps[1].visible = true;
      this.heaps[1].position.copy(this.A.at(x, g - 6, z));
      this.show(cat, x, g - 92, z, -0.2);
      cat.armR.rotation.set(-2.6, 0, -0.35);
      cat.armL.rotation.set(-2.6, 0, 0.35);
      await this.rest(280);
      if (!ok()) return;
      on.dig(...this.screen(x, g + 20, z));
      await this.go(300, (t) => this.put(cat, x, mix(g - 92, g - 34, t), z), [0.2, 0.6, 0.3, 1.5]);
      on.say('*Curses!* My beautiful plane!', over(cat), 1500);
      await this.go(
        1350,
        (t) => {
          const w = Math.sin(t * 34);
          cat.armL.rotation.set(-2.5 + 0.35 * w, 0, 0.3);
          cat.armR.rotation.set(-2.2 - 0.3 * w, 0, -0.3);
          cat.head.rotation.set(-0.05, 0.5 * clamp(t * 3) * Math.cos(t * 2), 0.06 * w);
        },
        [0, 0, 1, 1],
      );
    }
    if (!ok()) return;

    // off with the bar
    cat.root.visible = false;
    this.cut('bar', 2300);
    this.show(man, 62, FLOOR, 62, RIGHT);
    man.armR.rotation.set(-0.3, 0, -0.1);
    {
      const from = { x: -0.5, z: 0 };
      await this.go(
        360,
        (t) => {
          this.touch(man, man.armR, 100, 234, 38, t, from);
          this.touch(man, man.armL, 100, 234, 86, t, from);
        },
        SOFT,
      );
      if (!ok()) return;
      on.lift();
      await this.go(620, (t) => (this.carry(man, mix(240, 284, t)), (man.body.rotation.x = -0.1 * t)), [0.5, 0, 0.3, 1]);
      if (!ok()) return;
      this.toss();
      await this.go(620, (t) => (man.armR.rotation.set(-1.9 + 1.2 * t, 0, -0.3), man.armL.rotation.set(-1.9 + 1.2 * t, 0, 0.3)), SOFT);
    }
    if (!ok()) return;

    // anybody home?
    this.cut('peek', 2400);
    man.body.rotation.x = 0;
    this.show(man, 70, FLOOR, 18, RIGHT);
    man.armR.rotation.set(0.1, 0, -0.1);
    on.door();
    {
      // the far door, past himself, with his hand on its edge
      await this.go(
        520,
        (t) => {
          const a = 0.75 * t;
          piece.doorF.rotation.y = -a;
          this.touch(man, man.armL, 103 - 90 * Math.sin(a), 232, 146 - 90 * Math.cos(a));
        },
        [0.5, 0, 0.8, 0.9],
      );
      if (!ok()) return;
      const from = { x: man.armL.rotation.x, z: man.armL.rotation.z };
      await this.go(
        560,
        (t) => {
          piece.doorF.rotation.y = mix(-0.75, -AJAR, t);
          this.put(man, mix(70, 78, t), FLOOR, mix(18, 64, t), RIGHT - 0.1 * t);
          man.body.rotation.set(0.1 * t, 0, -0.26 * t);
          man.head.rotation.set(0, 0.2 - 0.25 * t, 0.16 * t);
          this.touch(man, man.armL, 108, 226, 64, t, from);
        },
        [0.2, 0.2, 0.3, 1],
      );
    }
    await this.rest(380);
    if (!ok()) return;
    on.word('!', () => this.screen(...this.spot(man.head, V(0.5, 1.5, 0))), 13, 12, 900);
    await this.go(520, (t) => man.head.rotation.set(-0.34 * t, man.head.rotation.y * (1 - 0.1 * t), 0), SOFT);
    await this.rest(260);
    if (!ok()) return;

    // the axes are
    this.cut('axes', 1900);
    on.axes(...this.screen(150, 300, 60));
    await this.go(330, (t) => (piece.axes.rotation.z = -1.5 * t), [0.6, 0, 1, 0.8]);
    if (!ok()) return;
    S.impact(1.2);
    on.bam(...this.screen(104, 262, 20));
    this.go(
      700,
      (t) => (piece.axes.rotation.z = t < 0.35 ? mix(-1.5, -DOWN, t / 0.35) : mix(-DOWN, 0, (t - 0.35) / 0.65)),
      [0.1, 0.5, 0.5, 1],
    );
    this.go(
      760,
      (t) => {
        // the door is behind him, as long as it can reach him
        const [x, z] = [118 - man.x, man.z + 30],
          far = Math.hypot(x, z),
          most = far < 130 ? Math.atan2(x, z) - Math.asin(Math.min(1, 42 / far)) : SWUNG;
        piece.doorN.rotation.y =
          t < 1 ? Math.max(piece.doorN.rotation.y, Math.min(most, SWUNG * (1 - (1 - Math.min(1, t * 1.8)) ** 2.4))) : SWUNG;
      },
      [0, 0, 1, 1],
    );
    man.root.rotation.x = -0.15;
    this.hop(1.1);
    await this.tumble(man, SEAT, 760, { high: 42, ry: 0.15, kick: 0.6 });
    if (!ok()) return;

    // ouch
    S.impact(0.9);
    this.cut('dazed', 1900);
    this.sit(man, ...SEAT, 0.15);
    on.thump(...this.screen(SEAT[0], 6, SEAT[2]));
    man.body.rotation.set(0.08, 0, 0);
    man.armR.rotation.set(0.45, 0, -0.5);
    this.hop(0.5);
    {
      const from = { x: -0.6, z: 0.2 };
      await this.go(420, (t) => this.touch(man, man.armL, ...this.spot(man.head, V(0.8, 0.25, 0.35)), t, from), SOFT);
      on.say('Some welcome …', over(man), 1300);
      await this.go(
        1150,
        (t) => {
          man.head.rotation.set(0.1, 0.2 * Math.sin(t * 9), 0.1 * Math.sin(t * 12));
          this.touch(man, man.armL, ...this.spot(man.head, V(0.8, 0.25 + 0.06 * Math.sin(t * 40), 0.35)));
        },
        [0, 0, 1, 1],
      );
    }
    if (!ok()) return;

    // in by the back way. There is no sword, but something else that glitters, and a yellow plate in front of it
    piece.axes.rotation.z = 0;
    piece.doorN.rotation.y = SWUNG;
    this.cut('click', 4600);
    this.ease(cat);
    this.show(cat, 246, 192, 152, 0.1);
    cat.armR.rotation.set(-0.9, 0, -0.3);
    cat.armL.rotation.set(-1.1, 0, 0.3);
    await this.trek(cat, [234, PLATE, 70], 820, { step: () => on.pad() });
    if (!ok()) return;
    on.say('No sword? *This* will do!', over(cat), 2000);
    await this.go(420, (t) => cat.head.rotation.set(0, mix(0, -0.5, t), 0), SOFT);
    await this.go(
      420,
      (t) => {
        cat.head.rotation.y = mix(-0.5, -0.25, t);
        cat.root.rotation.y = mix(0.1, RIGHT, t);
      },
      SOFT,
    );
    if (!ok()) return;
    await this.go(700, (t) => ((cat.body.rotation.x = 0.16 * t), this.touch(cat, cat.armR, 300, 250, 52, t, { x: -0.9, z: -0.3 })), SOFT);
    if (!ok()) return;
    on.click(...this.screen(232, PLATE, 30));
    await this.go(120, (t) => (piece.flap.rotation.z = -0.035 * t), SOFT);
    await this.go(
      620,
      (t) => {
        cat.body.rotation.x = 0.16 * (1 - t);
        cat.head.rotation.set(0.42 * t, 0, 0);
        cat.armR.rotation.x = mix(cat.armR.rotation.x, -0.7, 0.2);
        cat.armL.rotation.x = mix(cat.armL.rotation.x, -0.7, 0.2);
      },
      SOFT,
    );
    if (!ok()) return;

    // out he goes, through the doors that are so nicely open
    this.cut('svung', 1700);
    S.impact(1.2);
    on.svung(...this.screen(118, 372, 168));
    this.rest(160).then(() => ok() && on.yell());
    this.go(
      210,
      (t) => {
        piece.flap.rotation.z = FLUNG * t;
        if (piece.crank) piece.crank.rotation.z = -2.6 * t;
      },
      [0.2, 0.6, 0.4, 1],
    ).then(() =>
      this.go(900, (t) => {
        if (this.S.play !== this) return;
        piece.flap.rotation.z = FLUNG * (1 - t) ** 2;
        if (piece.crank) piece.crank.rotation.z = -2.6 * (1 - t);
      }),
    );
    cat.head.rotation.set(0, 0, 0);
    await this.fling();
    if (!ok()) return;

    // what was that?
    this.cut('what', 1600);
    this.sit(man, ...SEAT, 0.15);
    this.ease(cat);
    on.word('?!', over(man, 2.2), 10, 8, 1300);
    await this.go(
      700,
      (t) => {
        man.head.rotation.set(-0.35, mix(0.9, -0.9, t), 0);
        man.armL.rotation.set(mix(-0.9, -0.4, t), 0, 0.3);
      },
      SOFT,
    );
    on.splat();
    await this.rest(620);
    if (!ok()) return;

    // now where would somebody hide a sword?
    this.ease(man);
    this.cut('wall', 5200);
    const snow = this.land(350, -90);
    this.show(man, 350, snow, -84, LEFT + 0.95);
    {
      const from = { x: -0.3, z: -0.1 };
      on.say('Now where would I hide a sword?', over(man), 1900);
      await this.go(
        1300,
        (t) => {
          const k = clamp(t * 4);
          this.touch(man, man.armL, ...this.spot(man.head, V(0.55, -0.8, 0.9)), k, { x: -0.3, z: 0.1 });
          man.head.rotation.set(0.05, 0.35 * Math.sin(t * 6), 0.08);
        },
        [0, 0, 1, 1],
      );
      if (!ok()) return;
      await this.go(
        420,
        (t) => {
          this.touch(man, man.armR, 290, 92, -79, t, from);
          man.body.rotation.z = 0.12 * t;
        },
        SOFT,
      );
      if (!ok()) return;
      on.grind(1900);
      S.impact(0.5);
      await this.go(
        1700,
        (t) => {
          piece.wall.position.x = -SLIDE * t;
          const k = clamp(t * 3.4);
          man.body.rotation.z = 0.12 + 0.2 * Math.sin(Math.PI * k);
          man.body.rotation.x = 0.1 * Math.sin(Math.PI * k);
          this.put(
            man,
            mix(350, 345, clamp((t - 0.08) * 4)),
            snow,
            mix(-84, -96, clamp(t * 3)),
            mix(LEFT + 0.95, LEFT - 0.35, clamp((t - 0.2) * 2)),
          );
          man.armR.rotation.set(mix(-1.4, -0.5, clamp((t - 0.25) * 3)), 0, mix(0.2, -0.2, clamp((t - 0.25) * 3)));
          man.armL.rotation.set(mix(-1.3, -0.4, t), 0, 0.3);
          if (Math.floor(t * 8) !== this.puffs) {
            this.puffs = Math.floor(t * 8);
            on.powder(...this.screen(300 - 140 * t, 10, -90), 1);
          }
        },
        [0.35, 0.05, 0.35, 1],
      );
      if (!ok()) return;
      man.body.rotation.set(0, 0, 0);
      on.find(...this.screen(220, 84, -30));
      on.word('!', over(man, 1.5), 12, 10, 1200);
      await this.go(
        300,
        (t) => {
          man.armR.rotation.set(mix(-0.5, -1.2, t), 0, mix(-0.2, -0.8, t));
          man.armL.rotation.set(mix(-0.4, -1.2, t), 0, mix(0.3, 0.8, t));
          man.root.position.y = this.A.at(0, snow + 10 * Math.sin(Math.PI * t), 0).y;
        },
        SOFT,
      );
      await this.rest(1100);
    }
    if (!ok()) return;

    // that is two of them
    this.cut('sword', 3000);
    this.ease(man);
    this.show(man, 350, this.land(350, -150), -150, -1.12);
    this.wield();
    man.armL.rotation.set(-0.5, 0, 0.3);
    await this.go(520, (t) => this.raise(t), [0.3, 0, 0.3, 1.3]);
    if (!ok()) return;
    on.got(...this.screen(...this.spot(piece.sword, V(0, 3, 0))));
    on.say('The shield, the sword … *one to go!*', over(man, 3), 2100);
    await this.rest(2200);
    if (!ok()) return;

    // and for the others it is a long way to the Dragon Fortress
    this.cut('end', 3700);
    {
      const [x, z] = HEAP;
      this.lounge();
      this.dizzy = 1;
      this.show(aide, x + 62, this.land(x, z) - 4, z + 28, -0.85);
      this.touch(aide, aide.armR, ...this.spot(cat.body, V(1, 1.4, -0.4)));
      aide.armL.rotation.set(-0.4, 0, 0.15);
      this.rest(500).then(() => ok() && on.dream(over(cat, -2.8), 2800));
      await this.go(
        3300,
        (t) => {
          cat.armL.rotation.set(-2.3 + 0.16 * Math.sin(t * 20), 0, 0.3);
          aide.head.rotation.set(0.12, -0.3 + 0.1 * Math.sin(t * 7), 0);
        },
        [0, 0, 1, 1],
      );
    }
  }
  // The bar goes over his shoulder and down in the snow
  toss() {
    const o = this.A.piece.bar,
      a = o.position.clone();
    this.loose = this.loose.filter((b) => b.o !== o);
    this.loose.push({
      o,
      y: a.y,
      from: a.y,
      vy: 4,
      low: this.A.at(0, this.land(-40, -190) + 6, 0).y,
      move: (b, k, dt) => {
        if (b.hit) return;
        o.position.x -= 4.6 * dt;
        o.position.z += 9.5 * dt;
        o.rotation.z += 5 * dt;
        o.rotation.y += 2.2 * dt;
      },
      lie: () => o.rotation.set(0, 1.1, Math.PI / 2),
    });
  }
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
  // Lord Sinister leaves the temple, lying on the air
  async fling() {
    const { cat } = this,
      way = new THREE.CatmullRomCurve3(
        [V(250, 193, 60), V(196, 250, 60), V(96, 252, 58), V(-60, 272, 40), V(-420, 205, -20)],
        false,
        'centripetal',
      );
    await this.go(
      1300,
      (t) => {
        const p = way.getPointAt(t),
          w = t * 26;
        this.put(cat, p.x, p.y, p.z, RIGHT);
        // on his back, feet first at the start and head over heels from there
        cat.root.rotation.x = -1.35 * clamp(t * 5) - 1.2 * t;
        cat.armL.rotation.set(-2.5 + 0.5 * Math.sin(w), 0, 0.8);
        cat.armR.rotation.set(-2.5 - 0.5 * Math.sin(w), 0, -0.8);
        cat.step.L.rotation.x = -0.5 + 0.5 * Math.sin(w * 0.8);
        cat.step.R.rotation.x = -0.5 - 0.5 * Math.sin(w * 0.8);
      },
      [0.35, 0.1, 0.8, 0.8],
    );
  }
  // the sword in his right hand
  wield() {
    const o = this.A.piece.sword,
      { armR } = this.man;
    armR.grip.add(o);
    o.position.set(0, 0, 0);
    o.rotation.set(0, 0.87, 0); // the flat of the blade to the camera
    o.visible = true;
  }
  raise(k) {
    const a = this.man.armR;
    a.rotation.set(mix(-0.35, -1.22, k), 0, mix(-0.3, -0.92, k));
    a.wrist.rotation.z = 0.38 * k;
    this.man.body.rotation.x = -0.06 * k;
    this.man.head.rotation.set(-0.12 * k, 0.1 - 0.14 * k, 0);
  }
  // How it is left while they are up in the balloon: the bridge hangs down on one side, and the doors are barred
  middle() {
    const { piece } = this.A;
    for (const q of [this.cat, this.mate, this.aide]) this.ease(q);
    this.alight();
    for (const o of [this.glasses, this.map, ...this.shoes]) o.visible = false;
    if (piece.shoes) piece.shoes.visible = true;
    piece.bar.position.copy(piece.bar.userData.home);
    piece.bar.rotation.set(0, 0, 0);
    piece.bridge.rotation.x = ROLL;
    if (!this.loose.some((b) => b.o === piece.pin)) this.letGo();
    super.middle();
  }
  // And for good: the doors stand open, the wall is out of the way, and somebody sits in the snow
  wreck() {
    const { piece } = this.A,
      { cat } = this;
    piece.bridge.rotation.x = ROLL;
    piece.axes.rotation.z = piece.flap.rotation.z = 0;
    piece.crank?.rotation.set(0, 0, 0);
    piece.doorN.rotation.y = SWUNG;
    piece.doorF.rotation.y = -AJAR;
    piece.wall.position.x = -SLIDE;
    for (const o of [piece.pin, piece.bar]) if (!this.loose.some((b) => b.o === o)) o === piece.pin ? this.letGo() : this.toss();
    this.nomad.visible = false;
    this.crash();
    this.alight();
    this.ease(cat);
    this.lounge();
    this.dizzy ||= 1;
    this.wield();
    super.wreck();
  }
  clear() {
    super.clear();
    for (const q of [this.mate, this.aide]) q.root.visible = false;
    for (const o of [this.nomad, this.glasses]) o.visible = false;
    if (!this.done) this.plane.visible = false;
  }
}
