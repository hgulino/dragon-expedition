// Packs LDraw parts into public/art/ldraw.json + ldraw.bin for the game.
// Run:  runtime\node.exe tools\ldraw-build.mjs C:\path\to\ldraw
// The folder is an unzipped https://library.ldraw.org/library/updates/complete.zip (it holds "parts" and "p").
// Your own .dat or .ldr files can go in tools\my-parts; they are found first. List them in PARTS below.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Library, Pack } from '../server/ldraw.js';
const here = path.dirname(fileURLToPath(import.meta.url)),
  lib = process.argv[2];
if (!lib || !fs.existsSync(path.join(lib, 'parts'))) {
  console.error('Give the path of the unzipped ldraw folder.');
  process.exit(1);
}
const PARTS = [
  '75174p01',
  '6127',
  '6128',
  '45106p01',
  '43900',
  '30153',
  '6133',
  '6126a', // the dragon
  '973',
  '973pax',
  '973pa8',
  '973pay',
  '3818',
  '3819',
  '3820',
  '2531',
  '3815b',
  '3816b',
  '3817b', // bodies
  '3626b',
  '3626bpap',
  '3626bpa6',
  '3626bpa1',
  '3626bpa7', // heads
  '30167',
  '30171b',
  '30170b',
  '30172',
  '3878',
  '30105',
  '30174',
  '43887',
  '43899',
  '71015',
  '87994',
  '2586',
  '40359a',
  '43892',
  '43894',
  '11256', // Pippin's hair, for when her hat has gone
  '3068b', // Dr. Kilroy's map, printed in prints.js
  '40235',
  '43898pa2',
  '6093a', // hats and gear
  '40373',
  '40374',
  '43889',
  '43891',
  '40396',
  '3961',
  '44511',
  '30115',
  '30169',
  '30193',
  '30055',
  '30056',
  '2417',
  '4589', // the elephant and the Scorpion Palace
  '40397',
  '30089b', // the elephant's legs (the short version, lengthened in elephant.js) and Pippin's camera
  '4738a',
  '4739a', // the treasure chest
  '30132', // Lord Sinister's revolver
  '30141', // Johnny Thunder's rifle
  '30152', // Dr. Kilroy's magnifying glass
  '6141', // the studs: plate 1 x 1 round
  '6020',
  '6057', // the girders of the Aero Nomad: ladder with clips, and the rigging it is clipped to
  '2598', // its balloon: two of these canopies
  '15790', // its propeller
  '30284',
  '30162',
  '2524', // snowshoes, binoculars and the Sherpa's backpack
  ...[
    '2413',
    '2445',
    '3034',
    '3032',
    '3021',
    '3022',
    '3023b',
    '3710',
    '4871',
    '3005',
    '3062b',
    '3622',
    '3701',
    '3747b',
    '3794a',
    '3039',
    '4287a',
  ],
  ...['41767', '41768', '41769a', '41770a', '43337', '30010', '2340', '4150', '2555', '4079', '3829c01', '4266', '4185a', '3705'],
  ...['30157a', '42610', '51011', '2655', '3464b'], // Lord Sinister's biplane, put together in biplane.js
];
// Parts that are seen large get LDraw's finer curves (48 sides instead of 16) wherever the library has them.
const library = new Library(lib, { mine: [path.join(here, 'my-parts')], fine: ['6141'] }),
  pack = new Pack(),
  index = {};
for (const name of PARTS) {
  const { pieces, missing } = library.part(name);
  if (missing.length) console.warn('missing', missing.join(', '));
  index[name] = pieces.map((e) => {
    if (e.n > 65535) throw Error(name + ' is too detailed');
    const main = e.c === 'main',
      col = library.colour(e.c);
    return {
      c: main ? null : col.c,
      m: main ? 0 : col.m,
      n: e.n,
      i: e.idx.length,
      po: pack.put(Int16Array.from(e.pos)),
      no: pack.put(Int8Array.from(e.nor)),
      io: pack.put(Uint16Array.from(e.idx)),
    };
  });
  const tris = pieces.reduce((n, e) => n + e.tris, 0);
  console.log(name.padEnd(10), String(tris).padStart(6), 'triangles ', library.lines(name)?.[0]?.slice(2));
}
const credits = [...library.credits].sort();
const art = path.join(here, '../public/art');
fs.writeFileSync(path.join(art, 'ldraw.bin'), pack.end());
fs.writeFileSync(path.join(art, 'ldraw.json'), JSON.stringify({ credits, license: 'LDraw.org Parts Library, CC BY 4.0', parts: index }));
console.log('Saved', Math.round(pack.size / 1024), 'KB. Authors:', credits.join(', '));
