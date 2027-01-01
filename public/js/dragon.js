// The Golden Dragon of set 7419, built from its real parts (LDraw 75174p01c01) and moved on its real hinges.
// Model space: +z is the way it faces, +y is up.
import * as THREE from '../vendor/three.module.js';
import { part, place } from './ldraw.js';
import { FRAME12, fireMat } from './flame.js';
const S = 0.0165,
  M = (o) => new THREE.MeshStandardMaterial(o),
  at = (x, y, z) => new THREE.Vector3(x, -y, -z);
const FLAME = new THREE.Vector3(0, -0.383, 0.924); // which way the flame piece points
// The flame has two little bars at its foot, a quarter turn apart, and either one plugs into the side of his mouth. So it sits flat or on
// edge, nothing in between, and all it can do is tip up and down on the bar that is plugged in.
const ACROSS = new THREE.Vector3(1, 0, 0),
  PEG = [0, Math.PI / 2].map((a) => new THREE.Quaternion().setFromAxisAngle(FLAME, a)),
  TIP = [0.04, -0.2, 0.16, -0.06, 0.24, -0.14, 0.1, -0.26];
let mats = null;
export async function loadDragon() {
  mats = {
    black: M({ color: 0x15151a, roughness: 0.3, envMapIntensity: 1.25 }),
    print: M({ color: 0xe0a640, emissive: 0xffa21a, emissiveIntensity: 0.3, roughness: 0.28, metalness: 0.65, envMapIntensity: 1.5 }),
    chrome: M({ color: 0xffcc58, emissive: 0x9a6410, emissiveIntensity: 0.5, roughness: 0.16, metalness: 0.78, envMapIntensity: 2.1 }),
    wing: M({
      color: 0xb4000e,
      emissive: 0xa0000c,
      emissiveIntensity: 0.3,
      roughness: 0.1,
      transparent: true,
      opacity: 0.84,
      side: THREE.DoubleSide,
      envMapIntensity: 1.5,
    }),
    eye: M({ color: 0xe0061c, emissive: 0xff0018, emissiveIntensity: 0.4, roughness: 0.04, envMapIntensity: 2, flatShading: true }),
    fire: fireMat(),
  };
}
const GEO = {}; // geometry is shared by every dragon and kept for the life of the page
const piece = (name, main) => {
  const g = new THREE.Group();
  (GEO[name] ||= part(name)).forEach((e) => {
    const o = new THREE.Mesh(e.g, mats[e.c === null ? main : 'print']);
    o.castShadow = e.c === null && main !== 'wing' && main !== 'eye' && main !== 'fire';
    g.add(o);
  });
  return g;
};

export class Dragon {
  constructor() {
    const g = (this.group = new THREE.Group()),
      inner = new THREE.Group();
    inner.scale.setScalar(S);
    inner.position.set(0, -0.35, -0.1);
    g.add(inner);
    const hang = (o, x, y, z, parent = inner) => {
      const h = new THREE.Group();
      h.position.copy(at(x, y, z));
      h.add(o);
      parent.add(h);
      return h;
    };
    inner.add(piece('75174p01', 'black'));
    this.head = hang(piece('43900', 'chrome'), 0, -57.5, -61);
    for (const s of [-1, 1]) {
      const e = piece('30153', 'eye');
      e.applyMatrix4(place(s * 12, -14.6, -23.4, 0, -s, 0, 1, 0, 0, 0, 0, s));
      this.head.add(e);
    }
    this.arms = [hang(piece('6127', 'black'), -20, 14, -77), hang(piece('6128', 'black'), 20, 14, -77)];
    // wings turn in sockets tilted 30 degrees, smooth edge towards the head and points trailing; the left one is a mirror image
    this.wings = [-1, 1].map((s) => {
      const side = new THREE.Group(),
        tilt = new THREE.Group(),
        turn = new THREE.Group();
      side.scale.x = s;
      tilt.position.copy(at(29, 19, -57));
      tilt.rotation.x = -Math.PI / 6;
      turn.add(piece('6133', 'wing'));
      tilt.add(turn);
      side.add(tilt);
      inner.add(side);
      return turn;
    });
    // the tail is one rigid piece in the box; here it bends along its length
    const tail = piece('45106p01', 'black');
    this.tail = hang(tail, 0, 64, 64);
    this.skin = tail.children.map((m) => {
      m.geometry = m.geometry.clone();
      const r = m.geometry.attributes.position.array.slice(),
        s = new Float32Array(r.length / 3);
      for (let i = 0; i < s.length; i++) s[i] = Math.max(0, Math.min(1, r[i * 3 + 1] / 132));
      return { p: m.geometry.attributes.position, r, s };
    });
    this.fire = hang(piece('6126a', 'fire'), 0, -31.8, -116.3);
    this.fire.children[0].applyMatrix4(place(0, 0, 0, 0, -1, 0, -0.924, 0, 0.383, -0.383, 0, -0.924));
    this.fire.visible = false;
    this.mouth = new THREE.Object3D();
    this.mouth.position.copy(at(0, -34, -122));
    inner.add(this.mouth);
  }
  // v: 0 = as it comes in the box, 1 = blazing gold after it is freed
  gild(v) {
    this.gold = v;
  }
  glow(v) {
    const k = this.gold || 0;
    mats.print.emissiveIntensity = v + 0.7 * k;
    mats.chrome.emissiveIntensity = 0.4 + 0.3 * v + 0.6 * k;
    mats.eye.emissiveIntensity = 0.3 + v * 0.9 + k * 0.5;
    mats.wing.emissiveIntensity = 0.2 + 0.3 * v;
  }
  // flap: 0 wings low .. 1 raised. jaw: 0 shut .. 1 wide open (the head hinges up off the lower jaw). tuck: 0 standing .. 1 flying
  pose({ t = 0, jaw = 0, flap = 0.5, tuck = 1, wave = 0.3, freq = 1, speed = 3 }) {
    this.head.rotation.x = 0.36 - 0.62 * jaw + 0.03 * Math.sin(t * 1.7);
    for (const w of this.wings) w.rotation.z = -0.35 + 1.55 * flap;
    this.arms.forEach((a, i) => {
      a.rotation.x = 0.15 + 0.3 * Math.sin(t * 2.2 + i * 2.4) - 0.5 * jaw;
    });
    this.tail.rotation.x = -0.55 * tuck + 0.05 * Math.sin(t * speed * 0.5);
    for (const { p, r, s } of this.skin) {
      for (let i = 0; i < p.count; i++) {
        const k = s[i] * s[i],
          a = s[i] * freq * 6.283 - t * speed;
        p.array[i * 3] = r[i * 3] + wave * k * 62 * Math.sin(a);
        p.array[i * 3 + 2] = r[i * 3 + 2] + wave * k * 16 * Math.cos(a * 0.8);
      }
      p.needsUpdate = true;
    }
    const f = Math.max(0, (jaw - 0.75) / 0.25);
    this.fire.visible = f > 0;
    if (f > 0) {
      const n = FRAME12(t);
      this.fire.quaternion.setFromAxisAngle(ACROSS, TIP[n % TIP.length]).multiply(PEG[(n >> 1) % 2]);
      this.fire.scale.setScalar(1.35);
    } // a new pose twelve times a second, but only ones the real piece can take
  }
}
