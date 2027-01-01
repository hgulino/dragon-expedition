// LEGO models that were added to the places on the scene editor. The server keeps them; see server/builds.js and bake.js.
import { THREE, plastic, golden } from './models.js';
import { load } from './core.js';
import { takeApart } from './moving.js';

export const clear = new THREE.MeshStandardMaterial({
  vertexColors: true,
  transparent: true,
  roughness: 0.12,
  envMapIntensity: 1.2,
  depthWrite: false,
});
export const MATERIAL = [plastic, golden, clear];

let list = null;
const shapes = {}; // id + version -> a promise of its shape
export const builds = async (again = false) => {
  if (again || !list)
    list = await load('/api/builds')
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => ({}));
  return list;
};
export const hidden = (place) => list?.hide?.[place] || [];

// A finished model (made by bake.js): sizes, then positions, colours, faces and normals.
export function unpack(buf) {
  const [n, faces, solid, metal] = new Uint32Array(buf, 0, 4),
    [scale] = new Float32Array(buf, 16, 1);
  let o = 32;
  const take = (Kind, count) => {
    const a = new Kind(buf, o, count);
    o += Math.ceil(a.byteLength / 4) * 4;
    return a;
  };
  const pos = take(Int16Array, n * 4),
    col = take(Uint16Array, n * 4),
    nor = take(Int8Array, n * 4),
    idx = take(Uint32Array, faces * 3);
  const box = new THREE.Group(),
    at = [new THREE.BufferAttribute(pos, 4, true), new THREE.BufferAttribute(col, 4, true), new THREE.BufferAttribute(nor, 4, true)],
    cuts = [0, solid, solid + metal, faces];
  // one shape for each kind of plastic; the numbers are shared between them
  MATERIAL.forEach((m, i) => {
    if (cuts[i + 1] === cuts[i]) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', at[0]);
    g.setAttribute('color', at[1]);
    g.setAttribute('normal', at[2]);
    g.setIndex(new THREE.BufferAttribute(idx.subarray(cuts[i] * 3, cuts[i + 1] * 3), 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.75);
    const mesh = new THREE.Mesh(g, m);
    mesh.receiveShadow = true;
    mesh.scale.setScalar(scale);
    box.add(mesh);
  });
  return box;
}
export const stand = (o, i) => {
  o.position.set(i.x, i.y, i.z);
  o.rotation.y = (i.turn * Math.PI) / 180;
  o.scale.setScalar(i.size);
};
const fetchShape = (i, kind = 'bin') =>
  (shapes[i.id + i.v + kind] ||= load(`/builds/${i.id}.${kind}?v=${i.v}`)
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .catch(() => null));
// The model a place's own scene is played on, if somebody built it, by set number. Only there is a model taken apart.
const PLAYED = { jungle: 7411, yeti: 7412, junchi: 7413, everest: 7417 };

// Everything that was added to a place. Asked for early, while the map is up; then it is there at once.
export async function modelsOf(place) {
  const items = ((await builds()).items || []).filter((i) => i.place === place);
  return (
    await Promise.all(
      items.map(async (i) => {
        const buf = await fetchShape(i);
        if (!buf) return null;
        let o = null;
        if (PLAYED[place]) {
          const raw = await fetchShape(i, 'raw');
          try {
            const a = raw && takeApart(raw, buf, place);
            if (a) (o = a.box).userData.moving = a;
          } catch (e) {
            console.warn('This model stands still:', e.message);
          }
        }
        o ||= unpack(buf);
        stand(o, i);
        o.userData.id = i.id;
        return o;
      }),
    )
  ).filter(Boolean);
}
