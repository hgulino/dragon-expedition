// The country around the Passage of Jun-Chi, after the front page of the instructions of set 7413: crumbly dirt, long grass, bamboo canes, and
// low-poly ripples that come down in steps. What stands behind them, the hills with the Great Wall, is painted: see tools/passage-backdrop.mjs.
// Measured in studs like the whole stage: x to the right, z towards the ordinary camera, which stands at z 17.6. In the stories the camera also
// looks the other way, so there is some of everything behind it too.
import { THREE } from './models.js';
import { rng, clamp, mix } from './util.js';
import { asset, PHONE } from './core.js';

const LOW = -0.34, // how high the ground lies, until a model brings it up
  TILE = 12, // studs: the size of the dirt picture
  // Patches of grass: [x, z, how far it spreads, how many blades, how long]
  GRASS = [
    [-6.2, -15.6, 2.7, 400, 6.2],
    [-10.6, -13.6, 2.4, 300, 5.0],
    [-1.8, -18.2, 3.0, 300, 6.4],
    [-16.2, -15.5, 3.0, 300, 6.0],
    [-25, -14.5, 3.8, 260, 5.4],
    [-35, -17, 4.6, 260, 6.0],
    [14.4, -11.6, 2.0, 330, 5.6],
    [12.6, -16.0, 2.9, 330, 6.6],
    [19.2, -13.4, 2.5, 330, 5.6],
    [5, -19.5, 4, 200, 6.0],
    [25.8, -17.0, 3.0, 300, 6.2],
    [31.8, -12.6, 2.2, 230, 4.6],
    [39, -18, 4.0, 320, 6.4],
    [47.5, -14.6, 3.2, 220, 5.2],
    // behind the ordinary camera, for the stories
    [-13, 24, 5, 300, 4.4],
    [0, 27, 5, 320, 4.7],
    [12, 25, 5, 300, 4.3],
    [24, 21, 5, 300, 4.5],
    [35, 12, 5, 260, 4.3],
    [-26, 18, 5, 280, 4.5],
    [-33, 6, 5, 240, 4.3],
    [40, -2, 5, 240, 4.3],
    [-32, -6, 5, 240, 4.2],
  ],
  // Bamboo: [x, z, how high, how far it leans to the right, and away from us]
  CANES = [
    [-8.95, -14.9, 10.2, 0.012, 0.0],
    [-12.4, -14.2, 8.3, -0.045, 0.02],
    [-4.7, -15.8, 8.6, 0.03, 0.02],
    [-3.7, -14.9, 6.6, 0.17, -0.02],
    [14.9, -12.6, 11.2, 0.045, 0.02],
    [16.1, -11.5, 9.4, 0.012, 0.0],
    [17.7, -13.6, 7.4, 0.075, -0.03],
    [26.4, -15.6, 9.8, -0.03, 0.02],
    [27.7, -16.8, 11.6, 0.03, 0.02],
    [37.6, -16.2, 10.6, -0.02, 0.0],
    [39.2, -17.2, 8.2, 0.07, 0.03],
    [-22, -15.5, 9.6, 0.03, 0.0],
    [-23.6, -14.6, 7.8, -0.05, 0.0],
    [-5.4, 27.6, 10.4, 0.03, 0.0],
    [-3.6, 28.2, 8.2, -0.05, 0.02],
    [13.2, 27, 10.8, 0.04, 0.0],
    [25.4, 22, 9.2, -0.03, 0.03],
    [-28, 17, 9.8, 0.04, 0.0],
    [36, 10, 10.2, -0.04, 0.0],
  ];
const sRGB = (r, g, b) => new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);

// Soft lumps in the ground, between about -1 and 1
const lumps = (x, z) =>
  0.6 * Math.sin(x * 0.43 + 1.7 * Math.sin(z * 0.31)) * Math.sin(z * 0.5 + 1.1 * Math.sin(x * 0.27 + 2)) +
  0.4 * Math.sin(x * 1.1 + 2 * z) * Math.sin(z * 0.9 - x * 0.6 + 1);
// How much higher than LOW the ground is. It is level around the gate, where everybody walks.
const rise = (x, z) => {
  const k = clamp((Math.hypot(x - 4, (z + 6) * 1.25) - 11) / 9);
  return k * k * (3 - 2 * k) * (0.16 + 0.24 * lumps(x, z));
};

export function buildNature(hide) {
  const group = new THREE.Group(),
    r = rng(7413),
    time = { value: 0 },
    wind = { value: 1 },
    pick = (f) => (r() * 2 - 1) * f;
  group.position.y = LOW;

  // ---------- dirt ----------
  const plane = new THREE.PlaneGeometry(200, 60, 160, 64).rotateX(-Math.PI / 2),
    at = plane.attributes.position,
    shade = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i),
      z = at.getZ(i);
    at.setY(i, rise(x, z));
    let dark = 0; // in the grass
    if (!hide) for (const [gx, gz, far] of GRASS) dark = Math.max(dark, 1 - Math.hypot(x - gx, z - gz) / (far * 1.25));
    shade.fill((0.95 + 0.16 * lumps(x * 0.5 + 9, z * 0.5)) * (1 - 0.55 * clamp(dark * 1.6)), i * 3, i * 3 + 3);
  }
  plane.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  plane.computeVertexNormals();
  const picture = (name, colour) => {
      const t = new THREE.TextureLoader().load(asset(`/art/bg/${name}.webp`));
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(200 / TILE, 60 / TILE);
      t.anisotropy = 8;
      if (colour) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    },
    dirt = new THREE.MeshLambertMaterial({ map: picture('dirt', true), normalMap: picture('relief'), color: 0xc49a84, vertexColors: true });
  // The same picture twice, in two sizes and directions, changing from one to the other: so nobody sees that it repeats
  dirt.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <map_fragment>',
      `vec2 q = vMapUv * ${TILE}.;
      diffuseColor *= mix( texture2D( map, vMapUv ), texture2D( map, vMapUv.yx * vec2( .61, -.61 ) + .37 ), smoothstep( -.35, .35, sin( q.x * .37 + 1.9 * sin( q.y * .29 ) ) * sin( q.y * .41 + 1.3 * sin( q.x * .23 + 2. ) ) ) );`,
    );
  };
  const ground = new THREE.Mesh(plane, dirt);
  ground.receiveShadow = true;
  group.add(ground);
  const out = { group, ground, update() {}, clear: () => () => {} };
  // Models have been put here. Nothing grows where they stand, and they lie in their own shade. bare: there is no baseplate, so the dirt comes up
  // to the lowest one. In the scene editor they can be moved again after that.
  const dim = new Uint8Array(64 * 64 * 4),
    edge = (i) => {
      const k = clamp((Math.min(i, 63 - i) - 2) / 22);
      return k * k * (3 - 2 * k);
    };
  for (let i = 0; i < 4096; i++) dim[i * 4 + 3] = 255 * edge(i % 64) * edge(i >> 6);
  const shape = new THREE.DataTexture(dim, 64, 64);
  shape.magFilter = THREE.LinearFilter;
  shape.needsUpdate = true;
  const soft = new THREE.MeshBasicMaterial({ map: shape, transparent: true, opacity: 0.75, depthWrite: false });
  let undo = () => {};
  out.settle = (models, bare) => {
    undo();
    for (const m of models) for (const q of m.children.filter((c) => c.userData.shade)) q.removeFromParent(); // from before the place was built again
    const places = models.map((m) => {
        m.updateWorldMatrix(true, true);
        const back = m.matrixWorld.clone().invert(),
          box = new THREE.Box3();
        m.traverse((q) => {
          if (!q.isMesh) return;
          if (!q.geometry.boundingBox) q.geometry.computeBoundingBox();
          box.union(q.geometry.boundingBox.clone().applyMatrix4(back.clone().multiply(q.matrixWorld)));
        });
        return { back, box, size: m.getWorldScale(new THREE.Vector3()).x, low: box.min.clone().applyMatrix4(m.matrixWorld).y };
      }),
      v = new THREE.Vector3(),
      shades = [],
      grow = out.clear((x, z, room) =>
        places.some(({ back, box, size }) => {
          v.set(x, 0, z).applyMatrix4(back);
          const e = room / size;
          return v.x > box.min.x - e && v.x < box.max.x + e && v.z > box.min.z - e && v.z < box.max.z + e;
        }),
      );
    undo = () => {
      grow();
      for (const m of shades) {
        m.removeFromParent();
        m.geometry.dispose();
      }
      group.position.y = LOW;
    };
    if (!bare || !models.length) return;
    group.position.y = clamp(Math.min(...places.map((p) => p.low)), LOW, 0.3) - 0.01;
    for (const [i, { box }] of places.entries()) {
      const w = box.max.x - box.min.x,
        d = box.max.z - box.min.z,
        under = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.55, d * 1.55).rotateX(-Math.PI / 2), soft);
      under.position.set((box.min.x + box.max.x) / 2, box.min.y + 0.02, (box.min.z + box.max.z) / 2);
      under.userData.shade = true;
      models[i].add(under);
      shades.push(under);
    }
  };
  if (hide) return out;

  // ---------- grass ----------
  // One blade: a long thin leaf, a stud high and a stud wide, bent by a stud
  const blade = new THREE.BufferGeometry();
  {
    const P = [],
      col = [],
      F = [],
      N = 5,
      foot = sRGB(0.09, 0.16, 0.05),
      half = sRGB(0.19, 0.37, 0.09),
      tip = sRGB(0.5, 0.57, 0.22);
    for (let i = 0; i <= N; i++) {
      const h = i / N,
        w = i === N ? 0 : 0.5 * (0.72 + 0.28 * Math.min(1, h * 4)) * (1 - h ** 2.4),
        c = h < 0.45 ? foot.clone().lerp(half, h / 0.45) : half.clone().lerp(tip, ((h - 0.45) / 0.55) ** 1.4);
      for (const s of i === N ? [0] : [-1, 1]) {
        P.push(s * w, h, h * h);
        col.push(c.r, c.g, c.b);
      }
      if (i < N - 1) F.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3);
      else if (i < N) F.push(2 * i, 2 * i + 1, 2 * i + 2);
    }
    blade.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    blade.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(P.length).fill(0), 3)); // worked out below
    blade.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    blade.setIndex(F);
  }
  const leaf = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  leaf.onBeforeCompile = (s) => {
    s.uniforms.time = time;
    s.uniforms.wind = wind;
    s.vertexShader = ('uniform float time, wind;\n' + s.vertexShader)
      // lit from above as a whole, with a fold down the middle
      .replace(
        '#include <defaultnormal_vertex>',
        'vec3 transformedNormal = normalMatrix * ( vec3( 0., 1., 0. ) + .5 * normalize( instanceMatrix[ 2 ].xyz ) + .5 * sign( position.x ) * normalize( instanceMatrix[ 0 ].xyz ) );',
      )
      .replace(
        '#include <project_vertex>',
        `vec4 mvPosition = instanceMatrix * vec4( transformed, 1. );
        vec3 root = instanceMatrix[ 3 ].xyz;
        float sway = sin( time * 1.5 + root.x * .5 + root.z * .35 ) + .45 * sin( time * 3.3 + root.x * 1.9 - root.z * 1.3 );
        mvPosition.xz += position.y * position.y * length( instanceMatrix[ 1 ].xyz ) * wind * vec2( -.05 - .042 * sway, .02 * sway );
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;`,
      );
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      'vec3 normal = normalize( vNormal ), nonPerturbedNormal = normal;',
    );
  };
  const o = new THREE.Object3D(),
    c = new THREE.Color(),
    lots = []; // everything there is many of: [mesh, number, x, z, how much room it needs]
  o.rotation.order = 'YXZ';
  for (const back of [false, true]) {
    const list = GRASS.filter((g) => g[1] > 17 === back || (back && Math.abs(g[0]) > 30 && g[1] > -8)).filter(
        (g) => back || !(Math.abs(g[0]) > 30 && g[1] > -8),
      ),
      number = (g) => Math.round(g[3] * (PHONE ? 0.6 : 1)),
      m = new THREE.InstancedMesh(
        blade,
        leaf,
        list.reduce((n, g) => n + number(g), 0),
      );
    let n = 0;
    for (const g of list)
      for (let i = number(g); i > 0; i--) {
        const [x, z, far, , long] = g,
          a = r() * 6.283,
          d = Math.sqrt(r()),
          px = x + far * d * Math.cos(a),
          pz = z + far * d * Math.sin(a) * 0.72,
          h = long * (0.28 + 1.1 * r() ** 1.5) * (1 - 0.5 * d * d);
        o.position.set(px, rise(px, pz) - 0.05, pz);
        o.rotation.set(pick(0.2), r() * 6.283, pick(0.2));
        o.scale.set(0.05 + 0.045 * r(), h, h * (0.05 + 0.34 * r() * r()));
        o.updateMatrix();
        m.setMatrixAt(n, o.matrix);
        // every blade has a green of its own, and a few are dry
        if (r() > 0.86) c.setRGB(1.7, 1.15, 0.9);
        else c.setRGB(0.85 + 0.4 * r(), 1, 0.8 + 0.3 * r());
        m.setColorAt(n, c.multiplyScalar(0.62 + 0.6 * r()));
        lots.push([m, n++, px, pz, 0.55]);
      }
    group.add(m);
  }

  // ---------- bamboo ----------
  const canes = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, envMapIntensity: 0.6 }),
    list = [];
  for (const [x, z, high, right, back] of CANES) {
    const P = [],
      col = [],
      F = [],
      S = 10,
      R = 0.15 + 0.014 * high + 0.03 * r(),
      tone = 0.86 + 0.28 * r(),
      skin = sRGB(0.57 * tone, 0.385 * tone, 0.17 * tone),
      pale = sRGB(0.69 * tone, 0.51 * tone, 0.26 * tone),
      dark = sRGB(0.28, 0.15, 0.05),
      ring = (y, k, c, cut = 0) => {
        for (let i = 0; i < S; i++) {
          const a = (i / S) * 6.283,
            px = Math.cos(a),
            pz = Math.sin(a),
            w = R * k * (1 - (0.22 * y) / high);
          P.push(px * w, y + cut * px * R, pz * w);
          const v = 1 + 0.1 * Math.sin(i * 2.4 + x);
          col.push(c.r * v, c.g * v, c.b * v);
        }
        const n = P.length / 3 - S;
        if (n >= S)
          for (let i = 0; i < S; i++) F.push(n - S + i, n + i, n - S + ((i + 1) % S), n - S + ((i + 1) % S), n + i, n + ((i + 1) % S));
      };
    let y = -0.3,
      long = 0.9 + 0.4 * r();
    ring(y, 1, dark);
    while (y + long < high - 0.35) {
      // from knot to knot
      const c = skin.clone().lerp(dark, 0.16 * r());
      ring(y + 0.16, 0.97, c);
      ring(y + long * 0.5, 0.95, c.clone().lerp(pale, 0.35));
      ring(y + long - 0.1, 0.99, c);
      ring(y + long - 0.035, 1.03, dark);
      ring(y + long, 1.24, pale);
      ring(y + long + 0.06, 1.2, pale);
      ring(y + long + 0.1, 1.0, dark);
      y += long + 0.1;
      long = mix(long, 1.9 + 0.35 * r(), 0.5);
    }
    const cut = r() < 0.5 ? 0.15 + 0.3 * r() : 1.2 + 1.5 * r(); // cut off, or broken at a slant
    ring(y + 0.16, 0.97, skin);
    ring(high, 0.95, skin, cut);
    ring(high, 0.76, pale, cut);
    ring(high - 0.35, 0.7, dark, 0);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(F);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, canes);
    m.position.set(x, rise(x, z), z);
    m.rotation.set(-back, r() * 6, -right, 'ZXY');
    m.castShadow = z > -12 && z < 8;
    m.userData.at = [x, z, 0.8 + Math.abs(right) * high];
    list.push(m);
    group.add(m);
  }

  // ---------- ripples ----------
  // Steps of water behind everything: each has a pale top with a ragged edge towards us, and a dark front
  const P = [],
    col = [],
    STEPS = 6,
    LONG = 150,
    row = (k) =>
      Array.from({ length: LONG + 1 }, (_, i) => {
        const x = i - LONG / 2 + pick(0.36);
        return {
          x,
          z: -17.8 - k * 2.05 + 0.6 * Math.sin(x * 0.21 + k * 2.1) + 0.3 * Math.sin(x * 0.63 + k * 4) + pick(0.4),
          step: 0.3 * clamp(0.8 + 0.5 * Math.sin(x * 0.17 + k * 3.3) + pick(0.35), 0.08, 1.5),
          lift: pick(0.06),
        };
      }),
    tri = (a, b, c, tint) => {
      P.push(...a, ...b, ...c);
      for (let i = 0; i < 3; i++) col.push(tint.r, tint.g, tint.b);
    },
    rows = Array.from({ length: STEPS + 1 }, (_, k) => row(k)),
    foot = (k, i) => k * 0.58 + rows[k][i].lift, // where a front begins
    lip = (k, i) => foot(k, i) + rows[k][i].step; // and where it ends
  for (let k = 0; k < STEPS; k++)
    for (let i = 0; i < LONG; i++) {
      const [p, q, s, t] = [rows[k][i], rows[k][i + 1], rows[k + 1][i], rows[k + 1][i + 1]],
        a = [p.x, lip(k, i), p.z],
        b = [q.x, lip(k, i + 1), q.z],
        e = [s.x, foot(k + 1, i), s.z - 0.12],
        f = [t.x, foot(k + 1, i + 1), t.z - 0.12],
        top = () => {
          const v = 0.82 + 0.3 * r();
          return sRGB(0.35 * v, 0.43 * v, 0.32 * v);
        },
        front = () => {
          const v = 0.6 + 0.8 * r();
          return sRGB(0.1 * v, 0.14 * v, 0.1 * v);
        },
        u = [p.x, foot(k, i), p.z - 0.12],
        v = [q.x, foot(k, i + 1), q.z - 0.12];
      tri(a, b, e, top());
      tri(b, f, e, top());
      tri(u, v, a, front());
      tri(v, b, a, front());
    }
  const ripple = new THREE.BufferGeometry();
  ripple.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  ripple.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  ripple.computeVertexNormals();
  const water = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  water.onBeforeCompile = (s) => {
    s.uniforms.time = time;
    s.vertexShader = ('uniform float time;\n' + s.vertexShader).replace(
      '#include <begin_vertex>',
      `vec3 transformed = position;
      transformed.y += .07 * sin( time * 1.1 + position.x * .9 + position.z * 1.7 );
      transformed.z += .2 * sin( time * .62 + position.x * .45 - position.z * .8 );`,
    );
  };
  const near = new THREE.Mesh(ripple, water),
    other = new THREE.Mesh(ripple, water);
  other.rotation.y = Math.PI; // the same behind the ordinary camera
  other.position.z = 11.5;
  group.add(near, other);

  // ---------- clods ----------
  const clod = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }), 620);
  for (let i = 0; i < clod.count; i++) {
    const wide = i % 3 === 0,
      x = wide ? pick(44) : 2 + pick(17),
      z = wide ? pick(27) : -5 + pick(13),
      size = 0.045 + 0.13 * r() ** 4 * (wide ? 2 : 1.4);
    o.position.set(x, rise(x, z), z);
    o.rotation.set(r() * 6, r() * 6, r() * 6);
    o.scale.set(size * (0.9 + 0.8 * r()), size * (0.6 + 0.4 * r()), size * (0.8 + 0.5 * r()));
    o.updateMatrix();
    clod.setMatrixAt(i, o.matrix);
    const v = 0.5 + 0.9 * r();
    clod.setColorAt(i, sRGB(0.36 * v, 0.225 * v, 0.165 * v));
    lots.push([clod, i, x, z, 0.25]);
  }
  clod.receiveShadow = true;
  group.add(clod);

  out.update = (t, gust) => {
    time.value = t;
    wind.value = gust;
  };
  // Nothing grows or lies where taken(x, z, room) says so. Gives what puts it all back.
  const nothing = new THREE.Matrix4().makeScale(0, 0, 0);
  out.clear = (taken) => {
    const gone = [],
      cut = list.filter((m) => m.visible && taken(...m.userData.at)),
      set = (m, i, as) => {
        m.setMatrixAt(i, as);
        m.instanceMatrix.needsUpdate = true;
      };
    for (const [m, i, x, z, room] of lots)
      if (taken(x, z, room)) {
        const was = new THREE.Matrix4();
        m.getMatrixAt(i, was);
        gone.push([m, i, was]);
        set(m, i, nothing);
      }
    for (const m of cut) m.visible = false;
    return () => {
      for (const q of gone) set(...q);
      for (const m of cut) m.visible = true;
    };
  };
  return out;
}
