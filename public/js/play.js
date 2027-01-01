// What the stories on the way into a bonus have in common: a small play with two figures on the LEGO model of a set that stands in the place.
// theft.js is the one for the Jungle, hideout.js the one for the Yeti. moving.js takes the model apart for them.
// Places are measured from the middle of the model's baseplate in LDraw numbers (20 = one stud): x to the right, up, and z away from us.
import { THREE } from './models.js';
import { T, tween, wait } from './core.js';
import { mix, clamp } from './util.js';

const PACE = 1.1, // everything they do takes this much longer than the numbers in the stories say
  LENS = 32, // degrees from the top to the bottom of the picture
  FALL = 300; // studs per second, per second, for the model: fast enough to look heavy
export const V = (...a) => new THREE.Vector3(...a);
export const SOFT = [0.4, 0, 0.3, 1];

export class Play {
  // A: from takeApart(), standing in the scene already. shots: the camera's places: what it looks at, how much of the model fits on the screen
  // (studs high and wide), and from where (degrees up and sideways; roll = tipped over, far = studs to the painted landscape). cat: who comes after man.
  constructor(stage, A, shots, cat, man) {
    Object.assign(this, { S: stage, A, shots, cat, man, k: 0, time: 0, loose: [], done: false, running: false });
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
  // While the story plays (this.k = 1) the camera is the scene's own. Called last, when the ordinary camera has its place.
  aim(c) {
    if (!this.k) return;
    if (c.fov !== LENS) {
      c.fov = LENS;
      c.updateProjectionMatrix();
    }
    const S = this.S,
      v = this.view;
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

  // The monster alone, from the front and a little from below, on a canvas with nothing behind it
  portrait() {
    const S = this.S,
      r = S.renderer,
      q = this.cat.root,
      on = [q.visible, this.stars.visible],
      lit = [];
    q.visible = true;
    this.stars.visible = false;
    this.A.box.updateMatrixWorld(true);
    q.traverse((m) => m.layers.enable(3));
    S.scene.traverse((m) => m.isLight && !m.layers.isEnabled(3) && (lit.push(m), m.layers.enable(3)));
    const b = new THREE.Box3().setFromObject(q),
      mid = b.getCenter(V()),
      c = new THREE.PerspectiveCamera(24, S.w / S.h, 0.1, 200),
      way = q.getWorldDirection(V()),
      tall = b.max.y - b.min.y,
      far = (tall * 1.08) / 2 / Math.tan((12 * Math.PI) / 180);
    way.applyAxisAngle(V(0, 1, 0), 0.32);
    c.position.copy(mid).addScaledVector(way, far);
    c.position.y -= tall * 0.22;
    c.lookAt(mid);
    c.layers.set(3);
    const fog = S.scene.fog;
    S.scene.fog = null;
    r.render(S.scene, c);
    S.scene.fog = fog;
    const o = document.createElement('canvas'),
      w = Math.min(r.domElement.width, Math.round(r.domElement.height * 1.25));
    o.width = w;
    o.height = r.domElement.height;
    o.getContext('2d').drawImage(r.domElement, (w - r.domElement.width) / 2, 0);
    q.traverse((m) => m.layers.disable(3));
    for (const m of lit) m.layers.disable(3);
    [q.visible, this.stars.visible] = on;
    r.render(S.scene, S.camera);
    return o;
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
  // Also where a button tap jumps to: everything that still hangs in the air comes to rest.
  settle() {
    this.moving = null;
    this.running = false;
    this.done = true;
    for (const b of this.loose) {
      b.wait = 0;
      b.onHit = null;
      if (b.lie) b.lie();
      for (let i = 0; i < 200 && !b.still; i++) this.drop(b, 0.02);
    }
  }
  // Behind the falling stones: the two of them go, what they did to the place stays
  clear() {
    this.k = this.dizzy = 0;
    if (!this.done) this.wreck();
    this.man.root.visible = this.cat.root.visible = false;
  }
}
