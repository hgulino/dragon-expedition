// Where the game over plays: a dark cave, the same one wherever the expedition ended, so nothing distracts from the explorers.
// Behind them the ground falls in, and the villain climbs out of the pit.
// One cold beam of light falls on them and follows whoever is next. The dark closes in a little more each time one of them is gone.
import { THREE, Kit, canvasTexture } from './models.js';
import { T } from './core.js';

const ROCK = [0x4a4c55, 0x3e4048, 0x565862, 0x34363d],
  rand = (n) => () => (n = (n * 16807) % 2147483647) / 2147483647,
  COLD = 0xcfdcf2;
// pit: { w, z0, z1 } = half its width, its back and its front edge; made to measure for the villain (ground in gameover.js)
export function buildCave(S, pit) {
  const { w: PW, z0, z1 } = pit,
    over = (x, z, m = 0) => Math.abs(x) < PW + m && z > z0 - m && z < z1 + m;
  const root = new THREE.Group(),
    k = new Kit(),
    r = rand(23),
    pick = () => ROCK[Math.floor(r() * 4)];
  {
    const G = 0x2a2b31,
      y = -0.26,
      D = z1 - z0;
    k.box(120, 0.5, 40, G, { y, z: z1 + 20 }).box(120, 0.5, 20, G, { y, z: z0 - 10 });
    for (const s of [-1, 1]) k.box(60, 0.5, D, G, { x: s * (PW + 30), y, z: z0 + D / 2 });
  }
  // the pit: rough walls that go down into the black, and broken stones along the edge
  for (let d = 0; d < 9; d++) {
    const c = new THREE.Color(ROCK[d % 4]).multiplyScalar(Math.pow(0.8, d)).getHex();
    for (let x = -PW - 1; x < PW + 1; x += 1.5) k.box(1.46, 0.96, 1.2, c, { x: x + 0.75, y: -0.55 - d, z: z0 - 0.6 + (r() - 0.5) * 0.4 });
    for (const s of [-1, 1])
      for (let z = z0; z < z1; z += 1.5) k.box(1.2, 0.96, 1.46, c, { x: s * (PW + 0.6 + (r() - 0.5) * 0.4), y: -0.55 - d, z: z + 0.75 });
  }
  for (let x = -PW - 0.6; x < PW + 0.6; x += 0.9 + r() * 0.5) {
    k.box(0.7 + r() * 0.6, 0.2 + r() * 0.5, 0.6 + r() * 0.5, pick(), { x, y: 0.1, z: z0 - 0.3, ry: r() * 0.5 }).box(
      0.7 + r() * 0.5,
      0.12 + r() * 0.2,
      0.4,
      pick(),
      { x, y: 0.04, z: z1 + 0.25, ry: (r() - 0.5) * 0.3 },
    );
  }
  for (const s of [-1, 1])
    for (let z = z0; z < z1 + 0.3; z += 0.9 + r() * 0.4)
      k.box(0.6 + r() * 0.6, 0.2 + r() * 0.5, 0.7 + r() * 0.5, pick(), { x: s * (PW + 0.35), y: 0.1, z, ry: r() * 0.6 });
  for (let i = 0; i < 46; i++) {
    const w = 1.2 + r() * 2.6,
      x = (r() - 0.5) * 38,
      z = -6 + r() * 14;
    if (!over(x, z, 1.9)) k.box(w, 0.1 + r() * 0.1, 1.2 + r() * 1.6, [0x34353c, 0x2f3037, 0x3a3b43][i % 3], { x, y: 0, z });
  }
  // the back wall: stacked rock, stepping forward towards the sides
  for (let x = -34; x <= 34; x += 2.2) {
    const a = Math.abs(x);
    let y = 0;
    while (y < 24) {
      const h = 1.2 + Math.floor(r() * 3) * 0.6,
        z = -12 + Math.max(0, a - 7) * 0.45 + r() * 1.3 + Math.max(0, y - 9) * 0.35;
      k.box(2.16, h - 0.04, 3, pick(), { x, y: y + h / 2, z });
      y += h;
    }
  }
  // stone teeth from the ceiling and from the floor, out at the sides
  const tooth = (x, z, y, n, w, up) => {
    for (let i = 0; i < n; i++) {
      const f = 1 - i / n,
        h = 0.95;
      k.box(w * f + 0.18, h - 0.03, w * f + 0.18, pick(), { x, y: y + (up ? 1 : -1) * h * (i + 0.5), z });
    }
  };
  for (let i = 0; i < 30; i++) {
    const s = i % 2 ? 1 : -1;
    tooth(s * (1 + (i >> 1) * 1.9 + r()), -6 + r() * 5, 16 + r() * 1.5, 3 + Math.floor(r() * 5), 1.1 + r() * 1.3, false);
  }
  for (let i = 0; i < 16; i++) {
    const s = i % 2 ? 1 : -1;
    tooth(s * (7.5 + (i >> 1) * 2.6 + r()), -6 + r() * 4, 0, 2 + Math.floor(r() * 4), 1.5 + r() * 1.2, true);
  }
  root.add(k.build());
  root.traverse((m) => {
    m.castShadow = false;
    m.receiveShadow = true;
  });

  // the ground over the pit, stone by stone, until it falls in
  const lid = [],
    nx = Math.ceil((PW * 2) / 1.5),
    nz = Math.ceil((z1 - z0) / 1.5),
    lw = (PW * 2) / nx,
    ld = (z1 - z0) / nz;
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++)
      lid.push({
        x: -PW + lw * (i + 0.5),
        y: -0.2,
        z: z0 + ld * (j + 0.5),
        rx: 0,
        rz: 0,
        v: 0,
        go: 0.25 + 0.1 * Math.hypot(i - nx / 2, j - nz / 2) + r() * 0.35,
        sx: (r() - 0.5) * 5,
        sz: (r() - 0.5) * 5,
      });
  const stones = new THREE.InstancedMesh(
      new THREE.BoxGeometry(lw - 0.04, 0.45, ld - 0.04),
      new THREE.MeshStandardMaterial({ roughness: 0.7 }),
      lid.length,
    ),
    O = new THREE.Object3D(),
    tint = new THREE.Color();
  stones.frustumCulled = false;
  const lay = () => {
    lid.forEach((b, i) => {
      O.position.set(b.x, b.y, b.z);
      O.rotation.set(b.rx, 0, b.rz);
      O.updateMatrix();
      stones.setMatrixAt(i, O.matrix);
    });
    stones.instanceMatrix.needsUpdate = true;
  };
  lid.forEach((b, i) => stones.setColorAt(i, tint.set([0x34353c, 0x2f3037, 0x3a3b43][Math.floor(r() * 3)])));
  lay();
  root.add(stones);
  let age = -1;

  // the beam, a weak cold light on his face from below, and a faint glow on the rock behind him, so he looms as a shape; every light is there from the start, adding one later makes the picture stutter
  const spot = new THREE.SpotLight(COLD, 0, 60, 0.3, 0.75, 1),
    low = new THREE.PointLight(0x9fb4d8, 0, 26, 1.2),
    glow = new THREE.PointLight(0x7f9ad0, 0, 30, 1.3),
    deep = new THREE.PointLight(0x6f8fd8, 0, 16, 1.1);
  deep.position.set(0, -2.2, z0 + 1.2);
  root.add(deep, spot, spot.target, low, glow);
  const beam = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(128, 256, (g) => {
        for (let y = 0; y < 256; y++) {
          const w = 14 + (48 * y) / 256,
            a = 0.9 * Math.pow(1 - y / 256, 0.8),
            G = g.createLinearGradient(64 - w, 0, 64 + w, 0);
          G.addColorStop(0, 'rgba(190,210,245,0)');
          G.addColorStop(0.5, `rgba(190,210,245,${a})`);
          G.addColorStop(1, 'rgba(190,210,245,0)');
          g.fillStyle = G;
          g.fillRect(0, y, 128, 1);
        }
      }),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      fog: false,
    }),
  );
  root.add(beam);

  const at = new THREE.Vector3(0, 2, 3),
    to = new THREE.Vector3(),
    back = S.scene.fog.color;
  back.set(0x05060a);
  let gone = 0,
    fill = 1,
    flare = 0,
    wide = 1,
    first = true;
  return {
    w: PW,
    group: root,
    fog: 0.022,
    hole: (x, z) => age > 0.6 && over(x, z),
    open() {
      age = 0;
    },
    tick(t, dt) {
      const D = S.doom,
        C = S.crew || [],
        left = C.filter((h) => !h.gone),
        dead = C.length - left.length,
        bright = T('over.light'),
        ease = first ? 1 : 1 - Math.exp(-dt * 5);
      if (C.length) first = false;
      if (dead > gone) {
        gone = dead;
        flare = 1;
      }
      flare = Math.max(0, flare - dt * 1.6);
      if (age >= 0 && stones.visible) {
        age += dt;
        for (const b of lid) {
          if (age < b.go) {
            b.y = -0.2 + 0.05 * Math.sin(age * 60 + b.x * 9);
            continue;
          }
          b.v -= 22 * dt;
          b.y += b.v * dt;
          b.rx += b.sx * dt;
          b.rz += b.sz * dt;
        }
        lay();
        if (age > 3) stones.visible = false;
      }
      deep.intensity =
        age < 0 ? 0 : 26 * bright * Math.min(1, age / 1.2) * (0.55 + 0.45 * (1 - (D?.up || 0))) * (0.92 + 0.08 * Math.sin(t * 5)); // a cold light out of the pit
      const flick = age >= 0 && age < 1.5 ? 0.45 + 0.55 * Math.abs(Math.sin(age * 23) * Math.sin(age * 9.1)) : 1;
      // all of them, then the one he is after, then what is left of them
      const one = D?.mark && !D.mark.gone ? D.mark : null,
        who = one ? [one] : left;
      if (who.length) {
        to.set(0, 0, 0);
        for (const h of who) to.add(h.root.position);
        to.divideScalar(who.length);
        at.lerp(to, ease);
      } else at.x += (0 - at.x) * ease * 0.5;
      const spread = one ? 2.6 : left.length ? 4.6 : 5.2;
      wide += (spread - wide) * ease;
      spot.target.position.set(at.x, at.y + 1.6, at.z);
      spot.position.set(at.x * 0.55, at.y + 15, at.z + 5);
      spot.angle = Math.atan(wide / 14.5);
      fill += (1 - 0.16 * gone - fill) * Math.min(1, dt * 1.5);
      spot.intensity = 98 * bright * flick * (1 + 0.7 * flare * flare) * (0.97 + 0.03 * Math.sin(t * 7) * Math.sin(t * 2.3));
      const far = (D?.K || 1) - 1;
      low.position.set(0, at.y + 3.2 + far * 14, at.z + 1 - far * 16);
      low.intensity = 5 * (1 + 4.5 * far) * bright * fill;
      /* it goes along with whoever stands further back, and high enough not to shine on the floor */ const v = D?.at;
      glow.position.set(0, v ? v.y + 5 : 7, (v ? v.z : 0) - 5);
      glow.intensity = 34 * bright * fill;
      S.hemi.intensity = 0.2 * bright * fill;
      S.key.color.set(COLD);
      S.key.intensity = 0.26 * bright * fill;
      S.rim.intensity = 0;
      beam.position.set(at.x * 0.8, at.y + 7.6, at.z - 1.2);
      beam.rotation.z = -at.x * 0.028;
      beam.scale.set(wide * 2.7, 16, 1);
      beam.material.opacity = 0.3 * bright * (1 + flare);
    },
  };
}
