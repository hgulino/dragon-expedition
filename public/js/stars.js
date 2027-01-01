// The stars, the moon and the little planet that go round the head of somebody who has just had a hard landing, as in the comic of set 7411.
import { THREE, Kit } from './models.js';

const star = (r, col) =>
  new Kit().slab(
    Array.from({ length: 10 }, (_, i) => {
      const a = (i / 5) * Math.PI + Math.PI / 2,
        d = i % 2 ? r * 0.46 : r;
      return [d * Math.cos(a), d * Math.sin(a)];
    }),
    r * 0.3,
    col,
  );
const moon = (r, col) => {
  const pts = [];
  for (let i = 0; i <= 12; i++) pts.push([r * Math.cos(0.9 + (i / 12) * 4.48), r * Math.sin(0.9 + (i / 12) * 4.48)]);
  for (let i = 12; i >= 0; i--)
    pts.push([r * 0.42 + r * 0.8 * Math.cos(1.32 + (i / 12) * 3.64), r * 0.8 * Math.sin(1.32 + (i / 12) * 3.64)]);
  return new Kit().slab(pts, r * 0.3, col);
};
const planet = (r) =>
  new Kit().ball(r * 0.62, 0x2f7de0).add(new THREE.TorusGeometry(r * 0.95, r * 0.13, 6, 28), 0xf2cd37, { rx: 1.25, ry: 0.35, sz: 0.5 });

// r: how wide the ring is, size: of one star. Hang it on a head or a body; next(t, k) moves it, k = 0 to 1 lets it grow in.
export function starRing(r, size) {
  const o = new THREE.Group(),
    list = [
      star(size, 0xffd21a),
      planet(size * 0.8),
      star(size * 0.8, 0xffd21a),
      star(size, 0xffd21a),
      moon(size * 0.62, 0xfff0a0),
      star(size * 0.8, 0xffd21a),
    ].map((k) => {
      const m = k.build();
      o.add(m);
      return m;
    });
  o.traverse((m) => {
    m.layers.enable(1);
    if (!m.isMesh) return;
    m.material = m.material.clone(); // they shine a little by themselves, so they show against a dark sky as well
    m.material.emissive.set(0x5a4200);
    m.castShadow = false;
  });
  o.next = (t, k = 1) => {
    list.forEach((m, i) => {
      const a = (i / list.length) * Math.PI * 2 + t * 2.1;
      m.position.set(r * Math.sin(a), 0.16 * Math.sin(t * 3 + i * 2), r * 0.92 * Math.cos(a));
      m.rotation.set(0, 0.5 * Math.sin(t * 2.6 + i), i === 1 ? 0.3 : 0.35 * Math.sin(t * 3.1 + i * 1.7));
      m.scale.setScalar(Math.max(0.001, k * (0.92 + 0.12 * Math.sin(t * 5 + i * 2.3))));
    });
    o.rotation.set(0.12 + 0.05 * Math.sin(t * 1.3), 0, 0.07 * Math.sin(t * 1.7)); // the ring rocks as he sways
  };
  o.next(0, 0);
  return o;
}
