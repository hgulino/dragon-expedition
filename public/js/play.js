// What the stories on the way into a bonus have in common: a small play with two figures on the LEGO model of a set that stands in the place.
// theft.js is the one for the Jungle, hideout.js for the Yeti, passage.js for Jun-Chi, summit.js for Mount Everest. moving.js takes the model apart for them.
// Each is told in two halves, begin() and finish(), with the bonus in between: somebody takes the gem and a monster wakes up. While the reels turn
// the monster holds on to them, wide awake, and only when everything is won and counted do we hear how it ends.
// Places are measured from the middle of the model's baseplate in LDraw numbers (20 = one stud): x to the right, up, and z away from us.
import { THREE } from './models.js';
import { T, tween, wait } from './core.js';
import { mix, clamp } from './util.js';
import { stride } from './cast.js';

const PACE = 1.1, // everything they do takes this much longer than the numbers in the stories say
  LENS = 32, // degrees from the top to the bottom of the picture
  FALL = 300; // studs per second, per second, for the model: fast enough to look heavy
export const V = (...a) => new THREE.Vector3(...a);
export const SOFT = [0.4, 0, 0.3, 1];
// Where the hand of an arm hangs when it is not turned at all, seen from the shoulder: the middle of the grip
const hang = (arm) => {
  const o = arm.grip || arm.hand,
    p = V(0, arm.grip ? 0 : -0.37, 0);
  for (let n = o; n !== arm; n = n.parent) p.applyMatrix4((n.updateMatrix(), n.matrix));
  return p.multiply(arm.scale);
};
// A thing with a handle across it, like a rifle, in a hand: turns the wrist, and the thing about its handle, until its barrel points to `to` (seen from the
// body). near: of the two ways the wrist can be turned for that, the one nearest to this is taken.
export const level = (arm, o, to, near = Math.PI / 2) => {
  const { wrist, grip } = arm,
    t = to.clone().normalize().applyQuaternion(arm.quaternion.clone().invert()).applyQuaternion(wrist.parent.quaternion.clone().invert()), // seen from the hand's post, about which the wrist turns
    a = Math.acos(clamp((-Math.tan(grip.rotation.x) * t.z) / Math.hypot(t.x, t.y), -1, 1)),
    turn = (r) => Math.atan2(Math.sin(r), Math.cos(r)),
    off = -Math.atan2(t.x, t.y);
  wrist.rotation.z = [off + a, off - a].map(turn).sort((p, q) => Math.abs(turn(p - near)) - Math.abs(turn(q - near)))[0];
  t.applyQuaternion(wrist.quaternion.clone().invert()).applyQuaternion(grip.quaternion.clone().invert());
  o.rotation.set(0, Math.atan2(t.x, t.z), 0);
};

export class Play {
  // A: from takeApart(), standing in the scene already. shots: the camera's places: what it looks at, how much of the model fits on the screen
  // (studs high and wide), and from where (degrees up and sideways; roll = tipped over, far = studs to the painted landscape). cat: who comes after man.
  constructor(stage, A, shots, cat, man) {
    Object.assign(this, { S: stage, A, shots, cat, man, k: 0, time: 0, loose: [], half: false, done: false, running: false });
    this.view = { ...shots.all };
    for (const q of [cat, man]) {
      q.root.traverse((m) => {
        m.castShadow = true;
      });
      q.root.rotation.order = 'YXZ';
      A.box.add(q.root);
    }
    this.hat = man.head.children.at(-1);
    this.hair = man.hair?.();
    if (this.hair) man.head.add(this.hair);
  }
  put(q, x, up, z, ry) {
    q.root.position.copy(this.A.at(x, up, z));
    if (ry !== undefined) q.root.rotation.y = ry;
    Object.assign(q, { x, up, z });
  }
  screen(x, up, z) {
    const p = this.A.box.localToWorld(this.A.at(x, up, z)).project(this.S.camera);
    return [((p.x + 1) / 2) * this.S.w, ((1 - p.y) / 2) * this.S.H + (this.S.band?.top || 0)];
  }

  // Something that falls: down to b.low, a little hop, and lies still
  drop(b, dt) {
    if (b.wait > 0) {
      b.wait -= dt;
      return;
    }
    if (b.still) return;
    if (b.step) return b.step(dt); // it knows how to fall by itself
    b.age = (b.age || 0) + dt;
    b.vy -= (FALL / 20) * dt * (b.heavy || 1);
    b.y += b.vy * dt;
    if (b.y <= b.low) {
      b.y = b.low;
      if (!b.hit) b.onHit?.();
      b.hit = true;
      b.vy *= -0.22;
      if (Math.abs(b.vy) < 1.2) b.still = true;
    }
    b.o.position.y = b.y;
    if (b.move) b.move(b, clamp((b.from - b.y) / (b.from - b.low)), dt);
  }
  // The shot as it is now; a story whose camera goes round with something changes it here
  mark(v) {
    return v;
  }
  // Turns an arm at the shoulder until its hand is on a place (or points at it, when it is too far away). on: 0 to 1, how much of the way from the pose
  // `from` ({ x, z }, the arm's turns). Gives how far the hand still is from there, in studs.
  touch(q, arm, x, up, z, on = 1, from = null) {
    const g = (arm.reach ||= hang(arm)),
      d = this.A.box.localToWorld(this.A.at(x, up, z));
    this.A.box.updateWorldMatrix(true, false);
    q.body.updateWorldMatrix(true, false);
    q.body.worldToLocal(d).sub(arm.position);
    const far = d.length(),
      L = Math.hypot(g.x, g.y),
      a = Math.atan2(g.y, g.x),
      w = Math.acos(clamp(((d.x / far) * g.length()) / L, -1, 1)),
      near = [w - a, -w - a].map((r) => Math.atan2(Math.sin(r), Math.cos(r))).sort((m, n) => Math.abs(m) - Math.abs(n))[0],
      y = g.x * Math.sin(near) + g.y * Math.cos(near);
    let s = Math.atan2(d.z, d.y) - Math.atan2(g.z, y);
    if (s > 1.2) s -= 2 * Math.PI; // arms go up at the front
    if (s < -4.4) s += 2 * Math.PI;
    from ||= { x: arm.rotation.x, z: arm.rotation.z };
    arm.rotation.set(mix(from.x, s, on), 0, mix(from.z, near, on));
    return far - g.length();
  }
  // While the story plays (this.k = 1) the camera is the scene's own. Called last, when the ordinary camera has its place.
  aim(c) {
    if (!this.k) return;
    if (c.fov !== LENS) {
      c.fov = LENS;
      c.updateProjectionMatrix();
    }
    const S = this.S,
      v = this.mark(this.view);
    this.turned = new THREE.Euler().setFromQuaternion(this.A.box.getWorldQuaternion(new THREE.Quaternion()), 'YXZ').y;
    const size = this.A.box.getWorldScale(V()).x,
      tan = Math.tan(c.fov / 114.592),
      room = S.h,
      d = Math.max((v.high * size) / room, (v.wide * size) / S.w) * (S.h / 2 / tan),
      px = (2 * d * tan) / S.h,
      off = c.view?.enabled ? c.view.offsetY : 0,
      p = this.A.box.localToWorld(this.A.at(v.x, v.up, v.z)),
      a = (v.yaw * Math.PI) / 180 + this.turned, // seen from the model, however it was turned in the scene editor
      e = (v.pitch * Math.PI) / 180,
      eye = p.clone().add(V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(d)),
      turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(eye, p, V(0, 1, 0)));
    turn.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), ((v.roll || 0) * Math.PI) / 180));
    eye.y = Math.max(eye.y, this.A.box.localToWorld(this.A.at(0, 8, 0)).y); // never under the ground
    eye.add(V(0, off * px, 0).applyQuaternion(turn)); // undoes the shift that makes room for the logos
    const jolt = S.shake * T('cam.shake') * 0.16;
    eye.x += jolt * Math.sin(this.time * 71);
    eye.y += jolt * Math.cos(this.time * 83);
    c.position.copy(eye);
    c.quaternion.copy(turn);
    c.updateMatrixWorld();
    S.backdrop(c, v.far);
  }
  // A cut to another camera. It then drifts for ms: by itself a little closer, or to what `to` says.
  cut(name, ms = 2600, to = null) {
    const a = this.shots[name];
    this.view = { roll: 0, ...a };
    this.aim(this.S.camera); // at once: the words that come with it look up where things are
    return this.drift(to ? { ...a, ...to } : { ...a, high: a.high * 0.92, wide: a.wide * 0.92 }, ms, [0.2, 0.2, 0.8, 0.9]);
  }
  // The same camera moves to another shot
  shot(name, ms) {
    return this.drift(this.shots[name], ms);
  }
  drift(to, ms, curve = [0.45, 0, 0.2, 1]) {
    const from = { ...this.view },
      me = (this.moving = {});
    return this.go(
      ms,
      (t) => {
        if (this.moving === me) for (const k in to) this.view[k] = mix(from[k], to[k], t);
      },
      curve,
    );
  }
  go(ms, f, curve) {
    return tween((ms * PACE) / T('theft.speed'), f, curve, true);
  }
  rest(ms) {
    return wait((ms * PACE) / T('theft.speed'), true);
  }

  // The half that is next. It always ends with everything in its place, however much of a hurry somebody was in.
  async run(on) {
    const two = this.half;
    this.running = true;
    this.k = 1;
    await (two ? this.finish(on) : this.begin(on));
    if (this.S.play !== this || !this.running) return;
    if (two) this.wreck();
    else this.middle();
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
  stand(q) {
    q.step.L.rotation.x = q.step.R.rotation.x = 0;
    q.body.rotation.z = 0;
  }
  fall(q, up, hit, heavy) {
    const o = q.root;
    this.loose.push({
      o,
      y: o.position.y,
      from: o.position.y,
      vy: 0,
      heavy,
      low: this.A.at(0, up, 0).y,
      onHit: () => {
        this.S.impact(1.2);
        hit();
      },
      move: (b, k) => {
        q.body.rotation.x = 0.1 * k;
        q.armL.rotation.x = mix(q.armL.rotation.x, -2.7, 0.15);
        q.armR.rotation.x = mix(q.armR.rotation.x, -2.7, 0.15);
        if (q.step) q.step.L.rotation.x = q.step.R.rotation.x = 0;
      },
    });
  }
  // v: which way it flies, in studs per second
  throwHat(v = V(-4.2, 9.5, 1.2), low = 6) {
    const h = this.hat,
      box = this.A.box;
    this.hairdo(true);
    box.attach(h);
    this.loose.push({
      o: h,
      y: h.position.y,
      from: h.position.y,
      vy: v.y,
      heavy: 0.8,
      low: this.A.at(0, low, 0).y - 2.3, // the origin of a hat is in the middle of the head
      move: (b, k, dt) => {
        if (b.hit) return;
        h.position.x += v.x * dt;
        h.position.z += v.z * dt;
        h.rotation.x += 5 * dt;
      },
    });
  }
  hairdo(on) {
    if (this.hair) this.man.printed.visible = !(this.hair.visible = on);
  }
  // The hat back on his head
  dress() {
    this.hairdo(false);
    this.man.head.add(this.hat);
    this.hat.position.set(0, 0, 0);
    this.hat.rotation.set(0, 0, 0);
  }
  // Everything that still hangs in the air comes to rest
  settle() {
    this.moving = null;
    this.running = false;
    for (const b of this.loose) {
      b.wait = 0;
      b.onHit = null;
      if (b.lie) b.lie();
      for (let i = 0; i < 200 && !b.still; i++) this.drop(b, 0.02);
    }
  }
  // How it is left after the first half, and after the second
  middle() {
    this.half = true;
    this.settle();
  }
  wreck() {
    this.half = this.done = true;
    this.settle();
  }
  // While nobody can see it the camera goes back to the reels. The adventurer goes with it; what the two of them did to the place stays, and so does
  // a monster who has come to his end.
  clear() {
    this.k = 0;
    if (this.running) this.half ? this.wreck() : this.middle();
    this.man.root.visible = false;
    this.cat.root.visible = this.done;
  }
}
