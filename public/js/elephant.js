// The elephant of set 7418, with the saddle and parasol from its building steps and Dr. Kilroy on board. Faces +z, feet at y = 0, 1 unit = 1 stud.
// Body, ears, trunk, tail, parasol and cones are the real parts. The legs are the real short ones, lengthened. The head (43890) is not in the LDraw library, so it is sculpted here.
import { THREE, Kit, C } from './models.js';
import { part } from './ldraw.js';
import { runner } from './cast.js';
const G = 0x949ca2,
  D = 0x767c80,
  BROWN = 0x4a2016,
  LD = 0.05;
const M = (p, x, y, z) =>
    new THREE.Matrix4()
      .makeBasis(x, y, z)
      .scale(new THREE.Vector3(LD, LD, LD))
      .setPosition(p),
  v = (x, y, z) => new THREE.Vector3(x, y, z); // parts are already turned to y up, facing +z
// A smooth skin over ellipses strung along a path. Each ring: [centre, half width across x, half height, tilt of the ring's own plane in y/z]
function loft(rings, seg = 28, sub = 6) {
  const cat = (a) => new THREE.CatmullRomCurve3(a, false, 'catmullrom', 0.5),
    n = (rings.length - 1) * sub,
    A = cat(rings.map((r) => v(...r[0]))),
    B = cat(rings.map((r) => v(r[1], r[2], r[3] || 0))),
    P = [],
    I = [];
  for (let i = 0; i <= n; i++) {
    const c = A.getPoint(i / n),
      s = B.getPoint(i / n),
      co = Math.cos(s.z),
      si = Math.sin(s.z);
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2,
        x = Math.max(0.001, s.x) * Math.cos(a),
        h = Math.max(0.001, s.y) * Math.sin(a);
      P.push(c.x + x, c.y + h * co, c.z + h * si);
    }
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < seg; j++) {
      const a = i * (seg + 1) + j,
        b = a + seg + 1;
      I.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  const N = g.attributes.normal;
  for (let i = 0; i <= n; i++) {
    const a = i * (seg + 1),
      b = a + seg,
      s = v(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize();
    N.setXYZ(a, s.x, s.y, s.z);
    N.setXYZ(b, s.x, s.y, s.z);
  }
  return g;
}
// The real pair of legs (40397), which the library only has in the short version. Hip and foot keep their shape, everything between the crossbar and the foot is
// drawn out by `more` studs, which gives the long version (45165) that the set uses. y = 0 is the hip.
const HIP = 7.075,
  SHORT = 4.72; // the body's pivot hole is 1.675 under its middle
function legs(k, z, turn) {
  const more = HIP - SHORT,
    top = -2.2,
    foot = -4.05,
    span = top - foot;
  for (const e of part('40397')) {
    const g = e.g.clone();
    g.scale(LD, LD, LD);
    const p = g.attributes.position,
      n = g.attributes.normal,
      w = v(0, 0, 0);
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i),
        t = Math.min(1, Math.max(0, (top - y) / span));
      p.setY(i, y - more * t);
      if (t > 0 && t < 1) {
        w.set(n.getX(i), n.getY(i) / (1 + more / span), n.getZ(i)).normalize();
        n.setXYZ(i, w.x, w.y, w.z);
      }
    }
    if (turn) g.rotateY(Math.PI);
    g.translate(0, HIP, z);
    k.add(g, G);
    g.dispose();
  }
}
export function elephant(rider = 'kilroy') {
  const root = new THREE.Group(),
    k = new Kit(),
    X = v(1, 0, 0),
    Y = v(0, 1, 0),
    Z = v(0, 0, 1),
    up = 8.75;
  for (const f of [1, -1]) {
    // front and back half of the body, two shells each
    const m = M(v(0, up, 0), v(-f, 0, 0), Y, v(0, 0, -f));
    k.ld('40373', G, m).ld('40374', G, m);
    legs(k, f * 3.0, false);
  }
  for (const f of [1, -1]) k.ball(1.8, G, { y: 7.7, z: f * 3.75, sx: 1.0, sy: 1.0, sz: 0.6 });
  k.cyl(1, 1.05, 1.6, G, { y: 7.9, z: 5.2, rx: 1.571 - 0.12 });
  // saddle: brown plates over the back, the platform, two posts and the tilted red parasol
  k.box(4.2, 0.4, 2.0, BROWN, { y: 10.15 }).box(4.0, 0.4, 4.0, BROWN, { y: 10.5 });
  k.box(6, 0.4, 5.9, BROWN, { y: 10.9, z: -0.1 }).box(4, 0.4, 1.4, BROWN, { y: 10.9, z: 3.2 });
  for (let x = -2.5; x < 3; x++) for (let z = -2.5; z < 3; z++) k.stud(x, 11.1, z - 0.1, BROWN);
  k.box(6, 1, 0.4, BROWN, { y: 11.5, z: -2.9 });
  for (const s of [-1, 1]) {
    k.box(0.4, 0.7, 4, BROWN, { x: s * 2.8, y: 11.4, z: -1 })
      .cyl(0.17, 0.17, 6.0, BROWN, { x: s * 1.0, y: 14.0, z: -2.5, rx: -0.04 })
      .ld('4589', 0xf2b80c, M(v(s * 2.4, 12.3, 2.2), X, Y, Z))
      .ld('4589', 0xf2b80c, M(v(s * 1.4, 12.3, 2.2), X, Y, Z));
  }
  {
    const t = 0.2,
      n = v(0, Math.cos(t), Math.sin(t));
    k.box(2.6, 0.7, 1, D, { y: 16.7, z: -2.4 });
    k.ld('3961', 0xc4161c, M(v(0, 17.6, -1.2), X, n, v(0, -Math.sin(t), Math.cos(t))));
  }
  k.box(2.2, 0.35, 1.0, 0xc4161c, { y: 11.35, z: 1.2 });
  root.add(k.build());
  // head
  const head = new THREE.Group(),
    h = new Kit();
  head.position.set(0, 8.3, 5.5);
  root.add(head);
  h.add(
    loft(
      [
        [[0, -0.1, -0.2], 0.98, 0.98, 0],
        [[0, 0.2, 0.7], 1.35, 1.4, 0.05],
        [[0, 0.5, 1.7], 1.72, 1.8, 0.15],
        [[0, 0.3, 2.7], 1.62, 1.75, 0.35],
        [[0, -0.55, 3.55], 1.22, 1.35, 0.75],
        [[0, -1.75, 4.1], 0.98, 1.02, 1.1],
        [[0, -2.7, 4.45], 0.98, 0.98, 1.2],
      ],
      32,
    ),
    G,
  );
  for (const s of [-1, 1]) {
    h.ball(1.3, G, { x: s * 0.62, y: 1.2, z: 1.75, sz: 1.2 })
      .ball(1.0, G, { x: s * 0.78, y: 0.72, z: 2.7, sx: 0.95, sy: 0.75, sz: 1.05 })
      .ball(1.25, G, { x: s * 0.62, y: -0.8, z: 2.35, sy: 1.0, sz: 1.15 });
    h.cyl(0.24, 0.24, 0.2, D, { x: s * 1.45, y: 0.12, z: 3.0, rz: 1.571, ry: s * -0.45 }).ball(0.2, C.black, {
      x: s * 1.55,
      y: 0.12,
      z: 3.06,
    });
    h.add(
      loft(
        [
          [[s * 0.95, -1.2, 3.0], 0.34, 0.34, 0.9],
          [[s * 1.15, -2.2, 3.9], 0.31, 0.31, 0.9],
          [[s * 1.35, -3.0, 5.2], 0.25, 0.25, 0.4],
          [[s * 1.35, -3.2, 6.6], 0.17, 0.17, 0],
          [[s * 1.2, -2.9, 7.7], 0.04, 0.04, -0.3],
        ],
        14,
      ),
      0xf6f4ea,
    );
  }
  h.add(
    loft(
      [
        [[0, -0.9, 0.9], 0.8, 0.6, 0.2],
        [[0, -1.5, 1.8], 0.85, 0.55, 0.5],
        [[0, -2.15, 2.6], 0.55, 0.38, 0.6],
        [[0, -2.6, 3.1], 0.05, 0.05, 0.6],
      ],
      20,
    ),
    G,
  );
  head.add(h.build());
  const ears = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 1.55, 0.55, 1.0);
    g.add(new Kit().ld('43891', G, new THREE.Matrix4().makeScale(LD * 1.12, LD * 1.12, LD * 1.12)).build());
    g.scale.x = 1;
    head.add(g);
    g.userData.s = s;
    return g;
  });
  // trunk: the S-shaped piece, then the thin tip with its bar end
  const trunk = new THREE.Group(),
    t = new Kit(),
    d = v(0, -0.86, 0.51),
    e = v(0, 0.51, 0.86);
  trunk.position.set(0, -2.75, 4.47);
  head.add(trunk);
  t.ld('40396', G, M(v(0, 0, 0), e, v(1, 0, 0), d.clone().negate()));
  const tip = d
      .clone()
      .multiplyScalar(59.5 * LD)
      .addScaledVector(e, 48 * LD),
    d2 = v(0, -0.86, 0.51);
  t.ld('43892', G, M(tip, v(1, 0, 0), e.clone().negate(), d2.clone().negate()));
  trunk.add(t.build());
  const tail = new THREE.Group();
  tail.position.set(0, 7.9, -4.9);
  tail.add(new Kit().ld('43892', G, M(v(0, 0, 0), X, Y, Z)).build());
  root.add(tail);
  // the professor, map in hand
  let man = null;
  if (rider) {
    man = runner(rider);
    const q = man.root;
    if (man.step) man.step.L.rotation.x = man.step.R.rotation.x = -1.5;
    q.position.set(0, 9.95, -0.7);
    root.add(q);
    man.armR.rotation.set(-1.2, 0, -0.1);
    man.armL.rotation.set(-1.2, 0, 0.1);
    const map = new Kit().box(1.7, 0.05, 1.3, 0x2fa34a).box(0.7, 0.06, 0.5, 0x1f74c8, { x: 0.3, z: 0.2 }).build();
    map.position.set(0, 13.1, 1.35);
    map.rotation.x = 0.9;
    root.add(map);
  }
  root.userData.move = (T) => {
    head.rotation.set(0.05 * Math.sin(T * 0.8), 0.12 * Math.sin(T * 0.47), 0.03 * Math.sin(T * 0.6));
    trunk.rotation.set(0.16 * Math.sin(T * 0.9 + 1) - 0.05, 0, 0.13 * Math.sin(T * 0.7));
    tail.rotation.set(0, 0.4 * Math.sin(T * 1.7), 0.3 * Math.sin(T * 1.3));
    for (const g of ears) {
      const s = g.userData.s,
        f = 0.75 + 0.28 * Math.sin(T * 1.6) * Math.max(0, Math.sin(T * 0.45));
      g.rotation.set(0, s > 0 ? f : Math.PI - f, 0);
    }
    if (man) {
      man.head.rotation.y = 0.45 * Math.sin(T * 0.55);
    }
  };
  root.userData.move(0);
  return root;
}
