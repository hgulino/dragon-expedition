// The ground of a place that has a landscape of its own: a picture of crumbs with its relief, bumps in it, snow on it, and how models lie there.
// Measured in studs like the whole stage: x to the right, z towards the ordinary camera, which stands at z 17.6.
import { THREE } from './models.js';
import { clamp } from './util.js';
import { asset } from './core.js';

export const LOW = -0.34; // how high the ground lies, until a model brings it up
const WIDE = 200,
  DEEP = 60;

// crumbs: the picture, public/art/bg/<crumbs>.webp, how many studs it is wide, and the colour it is lit with. rise(x, z): how much higher than LOW the ground is there.
// shade(x, z): how light. snow(x, z), if there is any: 0 to 1, how much of it lies there; from about a half on it covers the crumbs.
// beyond: so many studs more of it behind the far edge, as a mesh of its own (.beyond), for a camera that stands higher than the ordinary one.
export function buildGround({ crumbs, size = 12, color, rise, shade, snow, beyond = 0 }) {
  const lay = (deep, mid) => {
      const plane = new THREE.PlaneGeometry(WIDE, deep, 160, Math.round((deep * 64) / DEEP)).rotateX(-Math.PI / 2).translate(0, 0, mid),
        at = plane.attributes.position,
        uv = plane.attributes.uv,
        tone = new Float32Array(at.count * 3);
      for (let i = 0; i < at.count; i++) {
        const x = at.getX(i),
          z = at.getZ(i);
        at.setY(i, rise(x, z));
        uv.setY(i, 0.5 - z / DEEP);
        tone.fill(shade(x, z), i * 3, i * 3 + 3);
      }
      plane.setAttribute('color', new THREE.BufferAttribute(tone, 3));
      plane.computeVertexNormals();
      const m = new THREE.Mesh(plane, mat);
      m.receiveShadow = true;
      return m;
    },
    picture = (name, colour) => {
      const t = new THREE.TextureLoader().load(asset(`/art/bg/${name}.webp`));
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(WIDE / size, DEEP / size);
      t.anisotropy = 8;
      if (colour) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    },
    mat = new THREE.MeshLambertMaterial({ map: picture(crumbs, true), normalMap: picture('relief'), color, vertexColors: true }),
    lie = snow && blanket(snow);
  mat.addEventListener('dispose', () => [mat.map, mat.normalMap, lie].forEach((t) => t?.dispose())); // its pictures go when it does
  mat.onBeforeCompile = (s) => {
    // The same picture twice, in two sizes and directions, changing from one to the other: so nobody sees that it repeats
    s.fragmentShader = s.fragmentShader.replace(
      '#include <map_fragment>',
      `vec2 q = vMapUv * ${size}.;
      diffuseColor *= mix( texture2D( map, vMapUv ), texture2D( map, vMapUv.yx * vec2( .61, -.61 ) + .37 ), smoothstep( -.35, .35, sin( q.x * .37 + 1.9 * sin( q.y * .29 ) ) * sin( q.y * .41 + 1.3 * sin( q.x * .23 + 2. ) ) ) );`,
    );
    if (!lie) return;
    s.uniforms.lie = { value: lie };
    s.fragmentShader = ('uniform sampler2D lie;\n' + s.fragmentShader)
      // the big stones stick out of it where it is thin; it is blue there, and white where it is deep
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 on = vMapUv * vec2( ${size / WIDE}, ${size / DEEP} ), e = vec2( ${0.35 / WIDE}, ${0.35 / DEEP} );
        float deep = texture2D( lie, on ).r, snow = smoothstep( .44, .6, deep - .55 * ( dot( diffuseColor.rgb, vec3( .34 ) ) - .09 ) ),
          wind = .5 + .5 * sin( q.x * 1.7 + 2.3 * sin( q.y * .9 + q.x * .3 ) ) * sin( q.y * 2.1 + 1.7 * sin( q.x * .8 ) );
        diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( .3, .58, .84 ), vec3( .88, .945, 1. ), smoothstep( .42, .8, deep + .1 * wind ) ), snow );`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2. - 1.;
        mapN.xy *= normalScale * ( 1. - .93 * snow );
        mapN.xy -= snow * 1.1 * vec2( texture2D( lie, on + vec2( e.x, 0. ) ).r - texture2D( lie, on - vec2( e.x, 0. ) ).r, texture2D( lie, on + vec2( 0., e.y ) ).r - texture2D( lie, on - vec2( 0., e.y ) ).r );
        normal = normalize( tbn * mapN );`,
      );
  };
  const m = lay(DEEP, 0);
  if (beyond) {
    m.beyond = lay(beyond, -(DEEP + beyond) / 2);
    m.beyond.visible = false;
    m.add(m.beyond);
  }
  return m;
}
// Where the snow lies, as a picture of two points to the stud
function blanket(snow) {
  const w = WIDE * 2,
    h = DEEP * 2,
    d = new Uint8Array(w * h);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) d[j * w + i] = 255 * clamp(snow((i + 0.5) / 2 - WIDE / 2, DEEP / 2 - (j + 0.5) / 2));
  const t = new THREE.DataTexture(d, w, h, THREE.RedFormat);
  t.wrapT = THREE.MirroredRepeatWrapping; // beyond the edge the same again, backwards
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

// Loose lumps that lie about: n of them, most near the middle. lots: a list of everything there is many of, [mesh, number, x, z, how much room it needs]
export function buildClods({ n, r, rise, lots, tint }) {
  const pick = (f) => (r() * 2 - 1) * f,
    o = new THREE.Object3D(),
    c = new THREE.Color(),
    m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }), n);
  o.rotation.order = 'YXZ';
  for (let i = 0; i < n; i++) {
    const wide = i % 3 === 0,
      x = wide ? pick(44) : 2 + pick(17),
      z = wide ? pick(27) : -5 + pick(13),
      size = 0.045 + 0.13 * r() ** 4 * (wide ? 2 : 1.4);
    o.position.set(x, rise(x, z), z);
    o.rotation.set(r() * 6, r() * 6, r() * 6);
    o.scale.set(size * (0.9 + 0.8 * r()), size * (0.6 + 0.4 * r()), size * (0.8 + 0.5 * r()));
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    const v = 0.5 + 0.9 * r();
    m.setColorAt(i, c.setRGB(...tint.map((t) => t * v), THREE.SRGBColorSpace));
    lots.push([m, i, x, z, 0.25]);
  }
  m.receiveShadow = true;
  return m;
}
// Gives a place its clear(taken): nothing grows or lies where taken(x, z, room) says so. That gives what puts it all back.
// lots: see above. list: meshes that stand alone, each with its userData.at = [x, z, room]
export function clearer(out, lots, list = []) {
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
}

// Gives a place `out` its settle(): out.group is everything on the ground, out.clear(taken) takes away what grows where taken(x, z, room) says so
export function settler(out) {
  const { group } = out;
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
}
