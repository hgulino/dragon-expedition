// The expedition trail. Every finished bonus moves one stop along it, then it starts over.
// skins: which picture stands in for each symbol. Pays and odds never change between regions.
// loot: what finishing a bonus there earns, and which card factor it adds 1 to while carried (0 luck, 1 speed, 2 strength). Stopping at place N means holding the first N pieces.
// weather: kind, how much, sideways wind, fall speed. card: name and Luck / Speed / Strength from the 2003 board game cards.
// gem: the BONUS symbol, the gem that leads the way to the nearest golden treasure: amber to the shield, green to the sword, red to the helmet.
// letters: colours of A, K, J, Q. dim: the one colour everything takes that is not part of a win.
// photo: the painted landscape behind the set, public/art/bg/<id>.webp: [width in studs, how far up the picture the ground line sits, sideways shift, and
// for a picture that closes on itself, how many of them go all the way round].
// surprise: a monster lives there that nobody sees until the story on the way into the bonus; the adventurer stands in front till then, and again when the story has ended.
// hero: the adventurer's own card, which is in play in such a place until the monster shows up.
// boulder: the great grey ball of set 7418 rolls along when luck arrives.
// What the scene editor can take out of a place, to make room for your own LEGO models
export const HIDE = {
  landmark: 'Landmark (temple, palace, gate)',
  props: 'Plants, rocks, pillars',
  movers: 'Things that move (elephant, balloon, plane)',
  lanterns: 'Hanging lanterns',
  pedestal: 'Step in the middle',
  plate: 'LEGO baseplate',
  nature: 'Grass, bamboo, ripples (Jun-Chi), loose stones (Everest)',
};
export const PARTY = {};
// Luck, Speed and Strength of the card in play at stop i. inside: in the bonus, where the monster's card has taken over
export const numbers = (i, inside) => ((!inside && REGIONS[i].hero) || REGIONS[i].card).stats;
const AMBER = 0xffa010,
  GREEN = 0x12b84a,
  RED = 0xe01028;
export const REGIONS = [
  {
    id: 'jungle',
    name: "TYGURAH'S ROAR",
    land: 'India',
    set: 7411,
    loot: { name: 'AMBER GEM', gem: AMBER, adds: 0 },
    gem: AMBER,
    surprise: true,
    skins: { emperor: 'tygurah', explorer: 'kilroy', sword: 'scimitar', shield: 'torch', helmet: 'pistol' },
    card: { name: ['Tygurah'], stats: [3, 4, 6] },
    hero: { name: ['Doctor', 'Kilroy'], stats: [3, 1, 2] },
    letters: [0x2f9a3a, 0xd8661a, 0xc89a28, 0x7a3fb0],
    dim: '#4f9a4a',
    tile: ['#6f8a3a', '#1c2c12'],
    photo: [54, 0.38, 0],
    sky: { top: 0x24505a, mid: 0x6fae9a, low: 0xe4e2a0, sun: 0xfff3c4, key: 0xfff0c8, rim: 0xa8e07a, amb: 1.0 },
    fog: [0x8fb88a, 0.009],
    floor: 0x2f9a41,
    reel: ['#24401c', '#0a1606'],
    glow: '#9fe07a',
    weather: { kind: 'rain', n: 1, wind: 2.2, fall: 19 },
    sound: 'rain',
  },
  {
    id: 'palace',
    name: 'SCORPION PALACE',
    land: 'India',
    set: 7418,
    loot: { name: 'GOLDEN SHIELD', item: 'shield', adds: 2 },
    gem: AMBER,
    skins: { emperor: 'sinister', explorer: 'pippinSafari', sword: 'turbanGuard', shield: 'shield', helmet: 'scorpion' },
    card: { name: ['Lord', 'Sinister'], stats: [3, 3, 3] },
    letters: [0x1d4fc8, 0xc9562a, 0xb8860b, 0x1f8f6a],
    dim: '#3a6ad0',
    tile: ['#5f9a3c', '#173a16'],
    photo: [52, 0.42, 0],
    sky: { top: 0x3f86c0, mid: 0x9fd0c0, low: 0xdcecb0, sun: 0xfff6d0, key: 0xfff0c8, rim: 0xb8e070, amb: 1.05 },
    fog: [0xa8c890, 0.007],
    floor: 0x2f9a41,
    reel: ['#1d4a2a', '#07180c'],
    glow: '#ffe07a',
    weather: { kind: 'leaf', n: 0.55, wind: 2.4, fall: 1.4 },
    sound: 'wind',
    boulder: true,
  },
  {
    id: 'yeti',
    name: "YETI'S HIDEOUT",
    land: 'Himalayas',
    set: 7412,
    ice: true,
    loot: { name: 'GREEN GEM', gem: GREEN, adds: 1 },
    gem: GREEN,
    surprise: true,
    skins: { emperor: 'yeti', explorer: 'pippinWinter', sword: 'sherpa', shield: 'pick', helmet: 'balloon' },
    card: { name: ['Yeti'], stats: [3, 2, 6] },
    hero: { name: ['Miss Pippin', 'Reed'], stats: [2, 3, 1] },
    letters: [0x9fe0ff, 0x6fb8f0, 0xd8f4ff, 0x8a7af0],
    dim: '#4a9ae0',
    tile: ['#6fa8c8', '#16324e'],
    photo: [46, 0.34, 3],
    sky: { top: 0x3d6590, mid: 0x9cc0d8, low: 0xe8f2f8, sun: 0xd8e8f4, key: 0xe6f2ff, rim: 0x8fc8ff, amb: 1.15 },
    fog: [0xc4d8e6, 0.021],
    floor: 0xe6eef4,
    reel: ['#1c4a6a', '#061626'],
    glow: '#bfeaff',
    weather: { kind: 'snow', n: 1.6, wind: 12, fall: 5 },
    sound: 'blizzard',
  },
  {
    id: 'everest',
    name: 'TEMPLE OF MOUNT EVEREST',
    land: 'Himalayas',
    set: 7417,
    ice: true,
    loot: { name: 'GOLDEN SWORD', item: 'sword', adds: 2 },
    gem: GREEN,
    skins: { emperor: 'nganpa', explorer: 'johnnyWinter', sword: 'sword', shield: 'biplane', helmet: 'skull' },
    card: { name: ['Ngan Pa'], stats: [1, 2, 2] },
    letters: [0xffc860, 0x7fc4f0, 0xf6fbff, 0xc86ae0],
    dim: '#7a66e8',
    tile: ['#6a6ab0', '#1a1a44'],
    photo: [149.54, 0.1141, 0, 2], // painted by tools/everest-backdrop.mjs
    sky: { top: 0x2f9ed8, mid: 0x8fdcf2, low: 0xe8f8fd, sun: 0xffffff, key: 0xfff6e6, rim: 0xbfe6ff, amb: 1.0 },
    fog: [0xb8dcea, 0.005],
    floor: 0xe6eef4,
    reel: ['#23306c', '#070a22'],
    glow: '#c8d8ff',
    weather: { kind: 'snow', n: 0.5, wind: 2, fall: 2.2 },
    sound: 'wind',
  },
  {
    id: 'junchi',
    name: 'PASSAGE OF JUN-CHI',
    land: 'China',
    set: 7413,
    loot: { name: 'RED GEM', gem: RED, adds: 0 },
    gem: RED,
    surprise: true,
    skins: { emperor: 'junchi', explorer: 'johnny', sword: 'strawGuard', shield: 'lantern', helmet: 'passage' },
    card: { name: ['Jun-Chi'], stats: [4, 3, 4] },
    hero: { name: ['Johnny', 'Thunder'], stats: [1, 2, 3] },
    letters: [0xc4161c, 0xf2b32c, 0x2fae86, 0x2f6ad0],
    dim: '#d0502c',
    tile: ['#a34a24', '#34100a'],
    photo: [149.54, 0.1141, 0, 2], // painted by tools/passage-backdrop.mjs
    sky: { top: 0x2f9ad0, mid: 0x8fd8f0, low: 0xe4f6fb, sun: 0xffffff, key: 0xfff0d8, rim: 0xc8ecff, amb: 1.0 },
    fog: [0xb4d4de, 0.006],
    floor: 0x6a7a34,
    reel: ['#5a1712', '#1a0504'],
    glow: '#ffb060',
    weather: { kind: 'leaf', n: 1, wind: 5, fall: 1.8 },
    sound: 'wind',
  },
  {
    id: 'fortress',
    name: 'DRAGON FORTRESS',
    land: 'China',
    set: 7419,
    loot: { name: 'GOLDEN HELMET', item: 'helmet', adds: 1 },
    gem: RED,
    skins: { emperor: 'emperor', explorer: 'jinglee', sword: 'statue', shield: 'helmet', helmet: 'map' },
    card: { name: ['Chang', 'Wu'], stats: [4, 4, 4] },
    letters: [0xc4161c, 0x1261b5, 0x2fae86, 0xe0761a],
    dim: '#c0306a',
    tile: ['#a3171d', '#3d0509'],
    photo: [56, 0.44, 0],
    sky: { top: 0x3a0d2e, mid: 0xd8431f, low: 0xffb648, sun: 0xffe39a, key: 0xffdfb0, rim: 0xff6a2a, amb: 0.85 },
    fog: [0xc05a30, 0.008],
    floor: 0x7a4a30,
    reel: ['#4a0f1c', '#17040c'],
    glow: '#ff9a4a',
    weather: { kind: 'ember', n: 1, wind: 1.5, fall: -2.6, storm: true },
    sound: 'fire',
  },
];
// After the finale: the celebration outside the fortress, in daylight. The dragon is free, and Johnny stands in front instead of a villain.
{
  const F = REGIONS[5],
    C = REGIONS[4];
  Object.assign(PARTY, F, {
    party: true,
    paint: 'junchi',
    name: 'THE CELEBRATION',
    skins: { ...F.skins, emperor: 'johnny', explorer: 'pippin' },
    photo: C.photo,
    fog: [0xd8d8b8, 0.006],
    floor: 0x5f9a3a,
    reel: ['#8a4a0c', '#2a0e02'],
    glow: '#ffd76a',
    sky: { ...C.sky, top: 0x4f9ad8, mid: 0xa8d8f0, low: 0xfff0c0, key: 0xfff4d8, rim: 0xffd890, amb: 1.15 },
    weather: { kind: 'leaf', n: 0.5, wind: 2, fall: 1.2 },
  });
}
// The bonus on Mount Everest: Dr. Kilroy lifts everybody out with the Aero Nomad and flies while the reels turn (flight.js).
export const FLIGHT = {
  ...REGIONS[3],
  flight: true,
  name: 'THE AERO NOMAD',
  skins: { ...REGIONS[3].skins, emperor: 'kilroy' },
  card: { ...REGIONS[3].card, name: ['Dr.', 'Kilroy'] },
  tile: ['#4a8ac8', '#12305c'],
  sky: { top: 0x2c68b0, mid: 0x74b0e0, low: 0xd6eaf8, sun: 0xffffff, key: 0xfff4de, rim: 0x9fd0ff, amb: 1.25 },
  fog: [0xbcd8f0, 0.0],
  weather: { kind: 'snow', n: 0.3, wind: 7, fall: 1.2 },
};
// Stud colours and values follow the TT Games titles.
export const STUDS = [
  { v: 10, name: 'SILVER', css: '#c9d0d6', dark: '#6b737a', col: 0xb4bdc6, hi: 0xeaf0f4 },
  { v: 100, name: 'GOLD', css: '#ffc62e', dark: '#9a6208', col: 0xf2b32c, hi: 0xffcf3c },
  { v: 1000, name: 'BLUE', css: '#2f8dff', dark: '#0c3f94', col: 0x1f74f0, hi: 0x3f94ff },
  { v: 10000, name: 'PURPLE', css: '#b04dff', dark: '#54128c', col: 0x9a35ea, hi: 0xb050f6 },
];
