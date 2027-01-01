// Gets a LEGO model ready for the game, in the browser of the scene editor. The camera of the game hardly moves, so most of a model is never
// seen: the insides of bricks, the backs, the studs under other bricks. Those faces are left out. For the rest it works out once how much light
// reaches every corner, and keeps that in the colours. What is left is still a real 3D model, but as light as a picture.
import * as THREE from '../vendor/three.module.js';

const LDU = 1 / 2000; // the numbers in the file are hundredths of an LDraw unit; 20 units are one stud
const breathe = () => new Promise((r) => setTimeout(r));

// Every face of a model, put together from its parts. The middle of the floor under it becomes its origin.
// part[f]: which line of the parts list a face belongs to. at(x, y, z): where a point of the LDraw file is now.
export function expand(buf) {
  const size = new Uint32Array(buf, 0, 1)[0],
    { parts, list } = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, size))),
    base = 4 + size,
    kind = (c) => (c.a < 250 ? 2 : c.m ? 1 : 0),
    jobs = [[], [], []];
  list.forEach((q, i) => {
    for (const e of parts[q.p].pieces) jobs[kind(e.c || q.c)].push([q.m, e, e.c || q.c, i]);
  });
  const count = jobs.map((l) => l.reduce((n, [, e]) => n + e.i / 3, 0)),
    faces = count[0] + count[1] + count[2],
    pos = new Float32Array(faces * 9),
    nor = new Int8Array(faces * 9),
    col = new Uint8Array(faces * 4),
    part = new Uint16Array(faces);
  let f = 0;
  for (const [m, e, c, n] of jobs.flat()) {
    const P = new Int32Array(buf, base + e.po, e.n * 3),
      N = new Int8Array(buf, base + e.no, e.n * 3),
      I = new Uint32Array(buf, base + e.io, e.i),
      // LDraw points y down and z back; the shapes were turned around already, so the placement has to be as well
      [x, y, z, a, b, d, g, h, i, j, k, l] = m,
      M = [a, -b, -d, -g, h, i, -j, k, l],
      flip = M[0] * (M[4] * M[8] - M[5] * M[7]) - M[1] * (M[3] * M[8] - M[5] * M[6]) + M[2] * (M[3] * M[7] - M[4] * M[6]) < 0;
    for (let t = 0; t < e.i; t += 3, f++) {
      for (let v = 0; v < 3; v++) {
        const s = I[t + (flip && v ? 3 - v : v)] * 3,
          o = f * 9 + v * 3;
        for (let r = 0; r < 3; r++) {
          pos[o + r] = (M[r * 3] * P[s] + M[r * 3 + 1] * P[s + 1] + M[r * 3 + 2] * P[s + 2]) * LDU + [x, -y, -z][r] / 20;
          nor[o + r] = Math.max(-127, Math.min(127, M[r * 3] * N[s] + M[r * 3 + 1] * N[s + 1] + M[r * 3 + 2] * N[s + 2]));
        }
      }
      col[f * 4] = c.c >> 16;
      col[f * 4 + 1] = (c.c >> 8) & 255;
      col[f * 4 + 2] = c.c & 255;
      col[f * 4 + 3] = c.a;
      part[f] = n;
    }
  }
  const lo = [1e9, 1e9, 1e9],
    hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < pos.length; i++) {
    const v = pos[i],
      r = i % 3;
    if (v < lo[r]) lo[r] = v;
    if (v > hi[r]) hi[r] = v;
  }
  const mid = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2];
  for (let i = 0; i < pos.length; i++) pos[i] -= mid[i % 3];
  return {
    faces,
    count,
    pos,
    nor,
    col,
    part,
    list,
    size: [0, 1, 2].map((r) => hi[r] - lo[r]),
    at: (x, y, z) => new THREE.Vector3(x / 20 - mid[0], -y / 20 - mid[1], -z / 20 - mid[2]),
  };
}
// Cuts a big face up, so that shade can fall on a part of it. The edge decides, not the face, so faces next to each other are cut at the same
// points. Corners are [x, y, z, normal x, y, z]; put(a, b, c) gets the pieces.
const LONG = 1.6 * 1.6,
  d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2,
  half = (a, b) => a.map((v, i) => (v + b[i]) / 2);
export function cutUp(put, a, b, c, depth = 0) {
  const l = [d2(a, b) > LONG, d2(b, c) > LONG, d2(c, a) > LONG],
    n = l[0] + l[1] + l[2];
  if (!n || depth > 7) return put(a, b, c);
  if (n === 1 || n === 2) while (!(l[0] && (n === 1 || l[1]))) [a, b, c, l[0], l[1], l[2]] = [b, c, a, l[1], l[2], l[0]];
  const ab = half(a, b),
    go = (x, y, z) => cutUp(put, x, y, z, depth + 1);
  if (n === 1) return (go(a, ab, c), go(ab, b, c));
  const bc = half(b, c);
  if (n === 2) return (go(a, ab, c), go(ab, bc, c), go(ab, b, bc));
  const ca = half(c, a);
  (go(a, ab, ca), go(ab, b, bc), go(ca, bc, c), go(ab, bc, ca));
}

const linear = Float32Array.from({ length: 256 }, (_, i) => new THREE.Color().setRGB(i / 255, 0, 0, THREE.SRGBColorSpace).r);
// The whole model as it is, to look at while it is being moved.
export function rough(E, materials) {
  const box = new THREE.Group();
  let from = 0;
  E.count.forEach((n, kind) => {
    if (!n) return;
    const g = new THREE.BufferGeometry(),
      c = new Uint16Array(n * 12);
    for (let f = 0; f < n; f++)
      for (let v = 0; v < 3; v++)
        for (let r = 0; r < 4; r++) {
          const q = E.col[(from + f) * 4 + r];
          c[f * 12 + v * 4 + r] = 65535 * (r < 3 ? linear[q] : q / 255);
        }
    g.setAttribute('position', new THREE.BufferAttribute(E.pos.subarray(from * 9, (from + n) * 9), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(E.nor.subarray(from * 9, (from + n) * 9), 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(c, 4, true));
    const m = new THREE.Mesh(g, materials[kind]);
    m.receiveShadow = true;
    box.add(m);
    from += n;
  });
  return box;
}

const NUMBERED = `out vec4 o; flat in highp int id;
  void main(){ int v = id * 2 + (gl_FrontFacing ? 1 : 0); o = vec4(float(v & 255), float((v >> 8) & 255), float((v >> 16) & 255), 255.) / 255.; }`;
const DISTANCE = `out vec4 o; void main(){ highp float d = gl_FragCoord.z * 16777215.;
  highp int v = int(d); o = vec4(float(v & 255), float((v >> 8) & 255), float((v >> 16) & 255), 255.) / 255.; }`;

// E: from expand(). at: where the model stands { x, y, z, turn, size }. say: told how far it is, 0..1.
export async function bake(E, at, say = () => {}) {
  const N = 2048,
    solid = E.count[0] + E.count[1],
    r = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: false });
  r.autoClear = false;
  const target = new THREE.WebGLRenderTarget(N, N, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      stencilBuffer: false,
    }),
    bytes = new Uint8Array(N * N * 4),
    numbers = new Uint32Array(bytes.buffer),
    scene = new THREE.Scene(),
    made = [];
  scene.matrixWorldAutoUpdate = true;
  const place = new THREE.Matrix4().compose(
    new THREE.Vector3(at.x, at.y, at.z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (at.turn * Math.PI) / 180),
    new THREE.Vector3().setScalar(at.size),
  );
  const CHUNK = 400000;
  for (let f = 0; f < solid; f += CHUNK) {
    const n = Math.min(CHUNK, solid - f),
      g = new THREE.BufferGeometry(),
      m = new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        side: THREE.DoubleSide,
        blending: THREE.NoBlending,
        uniforms: { first: { value: f + 1 } },
        vertexShader:
          'uniform int first; flat out highp int id; void main(){ id = first + gl_VertexID / 3; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: NUMBERED,
      });
    g.setAttribute('position', new THREE.BufferAttribute(E.pos.subarray(f * 9, (f + n) * 9), 3));
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(place);
    scene.add(mesh);
    made.push(mesh);
  }
  const shoot = (cam) => {
    r.setRenderTarget(target);
    r.setClearColor(0, 0);
    r.clear();
    r.render(scene, cam);
    r.readRenderTargetPixels(target, 0, 0, N, N, bytes);
  };
  const mid = new THREE.Vector3(0, E.size[1] / 2, 0).applyMatrix4(place),
    radius = (Math.hypot(...E.size) / 2) * at.size;

  // 1. Which faces can be seen from anywhere the camera of the game goes, and from which side?
  const front = new Uint8Array(solid),
    seen = new Uint8Array(solid),
    eyes = [];
  for (const x of [-1.2, -0.4, 0.4, 1.2]) for (const y of [4.6, 5.2, 5.8]) for (const z of [17.6, 14.5, 11.4]) eyes.push([x, y, z]);
  for (const [i, e] of eyes.entries()) {
    const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 300);
    cam.position.set(...e);
    const far = cam.position.distanceTo(mid);
    if (far > radius * 1.15) {
      cam.fov = Math.min(100, 2 * Math.asin(radius / far) * 57.2958 + 1);
      cam.lookAt(mid);
    } else {
      cam.fov = 100; // it stands all around the camera
      cam.lookAt(0, 4, -8);
    }
    cam.updateProjectionMatrix();
    shoot(cam);
    for (let p = 0; p < numbers.length; p++) {
      const v = numbers[p] & 0xffffff;
      if (v) {
        const f = (v >> 1) - 1;
        seen[f] = 1;
        if (v & 1) front[f] = 1;
      }
    }
    say((0.4 * (i + 1)) / eyes.length);
    await breathe();
  }

  // 2. Keep those.
  let P = [],
    F = [],
    kept = [0, 0, 0];
  const all = solid + E.count[2],
    back = new Uint8Array(all);
  for (let f = 0; f < all; f++) {
    if (f < solid && !seen[f]) continue;
    const o = f * 9,
      q = [0, 1, 2].map((v) => [0, 1, 2].flatMap((k) => [E.pos[o + v * 3 + k]]).concat([0, 1, 2].map((k) => E.nor[o + v * 3 + k] / 127)));
    if (f < solid && !front[f]) {
      back[f] = 1; // seen from behind only: this part was drawn inside out
      [q[1], q[2]] = [q[2], q[1]];
      for (const v of q) for (const k of [3, 4, 5]) v[k] *= -1;
    }
    cutUp(
      (...three) => {
        P.push(...three.flat());
        F.push(f);
        kept[f < E.count[0] ? 0 : f < solid ? 1 : 2]++;
      },
      ...q,
    );
  }
  const corners = P.length / 6;
  P = Float32Array.from(P);

  // 3. How open is it around each corner? Look at the model from many sides and see which corners show.
  const DIRS = 56,
    open = new Float32Array(corners),
    total = new Float32Array(corners),
    turn = (at.turn * Math.PI) / 180;
  for (const m of made) {
    m.material = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      side: THREE.DoubleSide,
      blending: THREE.NoBlending,
      vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: DISTANCE,
    });
    m.matrix.identity();
  }
  const R = Math.hypot(...E.size) / 2 + 0.2,
    c = new THREE.Vector3(0, E.size[1] / 2, 0),
    ortho = new THREE.OrthographicCamera(-R, R, R, -R, 0, 2 * R),
    v = new THREE.Vector3(),
    slack = 0.05 + (3 * R) / N;
  for (let i = 0; i < DIRS; i++) {
    // evenly over the sky, and a little from below for what hangs over
    const y = 1 - (i + 0.5) * (1.35 / DIRS),
      s = Math.sqrt(1 - y * y),
      a = i * 2.39996 - turn,
      d = new THREE.Vector3(s * Math.cos(a), y, s * Math.sin(a));
    ortho.position.copy(c).addScaledVector(d, R);
    ortho.up.set(0, Math.abs(y) > 0.95 ? 0 : 1, Math.abs(y) > 0.95 ? 1 : 0);
    ortho.lookAt(c);
    ortho.updateMatrixWorld(true);
    shoot(ortho);
    const view = ortho.matrixWorldInverse;
    for (let k = 0; k < corners; k++) {
      const o = k * 6,
        w = P[o + 3] * d.x + P[o + 4] * d.y + P[o + 5] * d.z;
      if (w < 0.03) continue;
      v.set(P[o] + P[o + 3] * slack, P[o + 1] + P[o + 4] * slack, P[o + 2] + P[o + 5] * slack).applyMatrix4(view);
      const px = Math.floor(((v.x / R + 1) / 2) * N),
        py = Math.floor(((v.y / R + 1) / 2) * N);
      total[k] += w;
      if (px < 0 || py < 0 || px >= N || py >= N) {
        open[k] += w;
        continue;
      }
      const q = numbers[py * N + px],
        depth = q >>> 24 ? ((q & 0xffffff) / 16777215) * 2 * R : 1e9;
      if (-v.z <= depth + slack) open[k] += w;
    }
    say(0.4 + (0.5 * (i + 1)) / DIRS);
    await breathe();
  }
  for (const m of made) {
    m.geometry.dispose();
    m.material.dispose();
  }
  target.dispose();
  r.dispose();
  r.forceContextLoss();

  // 4. Corners that are the same are kept once.
  const scale = Math.max(...E.size, 0.01),
    ids = new Map(),
    pos = [],
    col = [],
    nor = [],
    idx = new Uint32Array(corners);
  for (let k = 0; k < corners; k++) {
    const o = k * 6,
      f = F[(k / 3) | 0] * 4,
      shade = total[k] ? 0.22 + 0.78 * Math.pow(open[k] / total[k], 0.9) : 0.6,
      light = Math.round(shade * 40) / 40,
      L = Math.hypot(P[o + 3], P[o + 4], P[o + 5]) || 1,
      p = [0, 1, 2].map((i) => Math.round((P[o + i] / scale) * 32767)),
      n = [3, 4, 5].map((i) => Math.round((P[o + i] / L) * 127)),
      key = `${p},${n},${light},${E.col[f]},${E.col[f + 1]},${E.col[f + 2]},${E.col[f + 3]}`;
    let id = ids.get(key);
    if (id === undefined) {
      ids.set(key, (id = ids.size));
      pos.push(...p, 0);
      nor.push(...n, 0);
      for (let i = 0; i < 3; i++) col.push(Math.round(65535 * linear[E.col[f + i]] * light));
      col.push(E.col[f + 3] * 257);
    }
    idx[k] = id;
  }
  const blocks = [Int16Array.from(pos), Uint16Array.from(col), Int8Array.from(nor), idx],
    pad = (a) => Math.ceil(a.byteLength / 4) * 4,
    out = new Uint8Array(32 + blocks.reduce((s, b) => s + pad(b), 0));
  new Uint32Array(out.buffer, 0, 4).set([ids.size, corners / 3, kept[0], kept[1]]);
  new Float32Array(out.buffer, 16, 1)[0] = scale;
  let o = 32;
  for (const b of blocks) {
    out.set(new Uint8Array(b.buffer, b.byteOffset, b.byteLength), o);
    o += pad(b);
  }
  say(1);
  return { data: out.buffer, faces: corners / 3 };
}
