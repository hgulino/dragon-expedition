// Every effect in the game, played from the recordings in public/audio/fx.
// p(file, loudness, { at, rate, vary, to, ms, fade, wet, out, pan }) plays one recording; give a list and it picks a different take each time.
//   at: seconds from now. rate: 1 = normal pitch, 0.5 = an octave down. vary: random pitch spread. to: glide to this rate.
//   ms: loop the recording for this long. fade: seconds of fade in and out while looping. wet: echo.
// To change a sound, edit its line (or drop a file named after it into public/audio, for example gong.wav).
import { rand } from './util.js';
const n = (name, ...k) => k.map((x) => name + x);
const ATTACH = n('lego_attach_large_0', 4, 6, 7, 8),
  SMALL = n('lego_attach_small_0', 1, 2, 3, 4),
  CRUSH = n('explo_rock_crush_0', 1, 2, 3, 4, 5),
  ROCKS = n('rocks_large_hit_0', 1, 2),
  BOOM = n('b_explo_lego_', 10, 11, 12, 13, 14, 15),
  WHIP = n('whip_crack_0', 1, 2, 3),
  THUNDER = n('thunder_0', 1, 2, 3),
  DIRT = ['fs_dirt_walk_01', 'fs_dirt_walk_04', 'fs_dirt_walk_05', 'fs_dirt_walk_07'],
  LION = n('lion_attack_0', 1, 2, 3, 4),
  ERUPT = n('lava_fire_erupt_0', 1, 2, 3, 4),
  MONKEY = n('monkey_chatter_0', 1, 2, 4),
  SCARAB = n('beetle_scarab_vox_0', 1, 2, 3),
  WOOD = n('wood_creak_0', 1, 2, 3, 4),
  FLAP = ['window_shutter_flap_02', 'window_shutter_flap_03', 'window_shutter_flap_05'],
  GRUNT = ['asian_grunt', 'deepvox_grunt', 'medvox_grunt', 'enemy_grunt'],
  GULL = n('seagull_squawk_0', 1, 2, 3, 4),
  HORSE = n('horse_idle_0', 1, 2, 3, 4);
// Every explorer's voice. panic: short frightened noises while they run, scream: long ones for when it is over.
const VOICE = {
  kilroy: { panic: n('phobia_indysdad_', 1, 2, 3), scream: ['maledeath2', 'british_death'] },
  johnny: { panic: [...n('phobia_indy_', 1, 2, 3), 'malepain2'], scream: ['ij_death', 'maledeath1'] },
  pippin: { panic: [...n('phobia_willie_', 1, 2, 3), 'woman_hurt_damagetaken_03'], scream: ['scream3a', 'scream3c', 'scream4b'] },
  jinglee: { panic: ['asian_hurt', 'asian_grunt'], scream: ['asian_death'] },
  sinister: { panic: ['deepvox_hurt', 'medvox_hurt'], scream: ['deepvox_hurt'] },
};
const voice = (who) => VOICE[who.replace(/Winter|Safari/, '')] || VOICE[who === 'nganpa' || who === 'strawGuard' ? 'jinglee' : 'johnny'];
const semi = (k) => 2 ** (k / 12),
  MAJOR = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24];

// ---------- studs ----------
// Silver, gold, blue and purple studs each have their own pick-up chime, at one fixed pitch, exactly as in the TT games.
const STUD = {
  stud10: ['coin1', 0.6, 1],
  stud100: ['coin2', 0.6, 1],
  stud1000: ['coinblue', 0.34, 1],
  stud10000: ['coinblue', 0.38, semi(2)],
};
let lastCount = 0,
  lastFall = 0,
  ticks = 0;
function pickup(p, coin) {
  const [f, v, rate] = STUD[coin] || STUD.stud10,
    big = f === 'coinblue';
  if (big && ticks++ % 4) p('coin2', 0.45, { vary: 0.01 });
  else p(f, v, { rate, vary: 0.01 });
}

export const SOUND = {
  count: (p, x, coin) => {
    const t = performance.now();
    if (t - lastCount < 95) return;
    lastCount = t;
    pickup(p, coin);
  },
  countEnd: (p, coin) => {
    p('coinsland', 0.65);
    if (coin === 'stud1000' || coin === 'stud10000') p('coinblue', 0.4);
  },
  studfall: (p, pan = 0) => {
    const t = performance.now();
    if (t - lastFall < 48) return;
    lastFall = t;
    p(['coindrops', 'coindropg', 'coindrops'], rand(0.1, 0.24), { rate: rand(0.92, 1.1), pan: pan * 0.8 });
  }, // a stud from the fountain landing
  collect: (p, k = 0, coin) => {
    p('coinblue', 0.5, { rate: semi(MAJOR[k % 8] - 3) });
    p(SMALL, 0.3);
  },
  // ---------- reels ----------
  tap: (p) => p('menuselect', 0.7),
  // an ordinary spin is only three things: the lever, a quiet whirr, and one click per reel (the last one firmest)
  spin: (p) => p('swlever', 0.5),
  stop: (p, i = 0, last = true) => p(ATTACH, last ? 0.75 : 0.45, { rate: 0.94 + 0.035 * (i % 5) }),
  brick: (p) => p(SMALL, 0.5, { vary: 0.12 }),
  pearl: (p, k = 0) => p(ATTACH, 0.7, { rate: 2 ** (Math.min(k, 14) / 18) }), // a chest clicks into place; each one a little higher
  gate: (p, k = 0) => {
    p(['gong_punch_01', 'gong_punch_03', 'gong_punch_04'][Math.min(k, 2)], 0.75 + 0.1 * Math.min(k, 2), { wet: 0.4 });
    p('puzzle_complete', 0.45, { at: 0.05, rate: semi(2 * k) });
  },
  tease: (p, ms = 1700) => {
    p('gong_roll_lp', 0.4, { ms, rate: 0.75, to: 1.45, fade: 0.3 });
    p('fuse_burn_lp', 0.3, { ms, fade: 0.12 });
  },
  win: (p, k = 3) => {
    if (k >= 5) p('victory1', 0.7);
    else p(k === 4 ? 'mk-pickup' : 'puzzle_complete', k === 4 ? 0.6 : 0.75);
  },
  line: (p, i = 0) => p('puzzle_simon_light', 0.28, { rate: semi([0, 2, 4, 7, 9][i % 5] - 5) }),
  reset: (p) => {
    p('legoclicks2', 0.6);
    p('env_padlight_on', 0.5, { at: 0.07 });
  },
  power: (p, i = 0) => {
    p('heart', 0.6, { rate: semi(2 * i) });
    p('mk-appear', 0.55, { at: 0.06, rate: semi(2 * i) });
  },
  big: (p) => {
    p('truejedi_100pc', 0.85);
    p('cymbal_hit_02', 0.45, { at: 0.1, wet: 0.3 });
    p('coinsland', 0.6, { at: 0.5 });
    p('coinsland', 0.5, { at: 0.95, rate: 0.95 });
  },
  // the total of a bonus: a crash and falling studs, no tune, because the map comes next
  award: (p) => {
    p(BOOM, 0.5);
    p('cymbal_hit_02', 0.5, { wet: 0.3 });
    p('coinsland', 0.6, { at: 0.35 });
    p('coinsland', 0.5, { at: 0.8, rate: 0.95 });
  },
  gong: (p) => p('gong_hit_01', 1, { rate: 0.85, wet: 0.5 }),
  bell: (p) => {
    for (let i = 0; i < 7; i++) p('bell_large_ring', 0.5, { at: i * 0.32, rate: 1.12 });
  },
  whoosh: (p) => p(['woosh1', 'woosh3'], 0.6, { vary: 0.06, wet: 0.15 }),

  // ---------- monsters ----------
  roar: (p) => {
    p(LION, 1, { rate: 0.52, wet: 0.5 });
    p('elephant_groan_02', 0.6, { rate: 0.55, wet: 0.4 });
    p(ERUPT, 0.6, { at: 0.12, wet: 0.3 });
  },
  growl: (p) => p(['lion_idle_02', 'lion_idle_03', 'lion_idle_04'], 0.9, { rate: 0.6, wet: 0.4 }),
  laugh: (p) => p('ij_laughmalesilly', 1, { rate: 0.86, wet: 0.4 }),
  patter: (p, x = 0) => p(DIRT, 0.35 * (1 - 0.6 * Math.abs(x)), { vary: 0.1, pan: x * 0.8 }),
  step: (p, k = 0) => {
    p('punch2', 0.5, { rate: 0.8 });
    p(ATTACH, 0.4);
    p('coindrops', 0.35, { at: 0.05 });
    p('coindropg', 0.3, { at: 0.1 });
  },
  smash: (p) => {
    p(BOOM, 1, { wet: 0.25 });
    p('fallapart01', 0.6, { at: 0.18 });
    p('fallapart04', 0.5, { at: 0.5 });
  },
  // the end of the game: Lord Sinister's revolver, Ngan Pa's scimitar, bare fists
  shot: (p) => p('pistolshot', 0.9, { wet: 0.3 }),
  slash: (p) => {
    p('sword_swing_02', 0.8);
    p('sword_impact1', 0.6, { at: 0.09 });
  },
  punch: (p) => p(['punch1', 'punch3'], 0.9, { vary: 0.08 }),
  // somebody is frightened out of their wits, or screams. who: as in cast.js, pan: -1 left to 1 right
  panic: (p, who, v = 0.8, pan = 0) => p(voice(who).panic, v, { vary: 0.05, pan, wet: 0.15 }),
  scream: (p, who, v = 1, pan = 0) => p(voice(who).scream, v, { vary: 0.04, pan, wet: 0.3 }),
  // an explorer falls to pieces: 0 = Dr. Kilroy, 1 = Johnny Thunder, 2 = Pippin Reed
  breakup: (p, i = 0, pan = 0) => {
    p(voice(['kilroy', 'johnny', 'pippin'][i]).scream, 1, { vary: 0.04, pan, wet: 0.3 });
    p(['fallapart01', 'fallapart04'][i % 2], 1);
    p('coinsland', 0.5, { at: 0.25 });
  },
  fire: (p) => {
    p('ij_fireignite', 0.7);
    p(ERUPT, 0.55, { wet: 0.2 });
  },

  // the temple in the Jungle (theft.js): feet on floorboards, a bush pushed aside, the frame under the floor sliding out, boards breaking off, and all of it coming down
  board: (p, run) => p(n(run ? 'fs_run_wood_' : 'fs_walk_wood_', 1, 2, 3, 4), run ? 0.7 : 0.55, { vary: 0.05 }),
  bush: (p) => p(['basketball_swish_02', 'basketball_swish_03', 'basketball_swish_06'], 0.6, { rate: 0.7, vary: 0.08 }),
  slide: (p) => p('door_wood_slide_open', 0.9, { wet: 0.15 }),
  crack: (p) => p('plank_break_off_03', 0.9, { wet: 0.15 }),
  floor: (p) => {
    p('plank_collapse_full', 1, { wet: 0.2 });
    p('plank_wood_fall', 0.7, { at: 0.35 });
  },
  // the Yeti's Hideout (hideout.js): feet and an ice axe in the snow, the drawer that lets go of the wall, the ice wall coming down, his feet, somebody sitting down hard in the snow,
  // and his back against the tower
  snow: (p) => p(n('fs_snow_walk_0', 1, 2, 4, 5), 0.6, { vary: 0.06 }),
  drawer: (p) => {
    p('lever_lego_02', 0.7);
    p('drawer_open', 0.9, { at: 0.08 });
  },
  icewall: (p) => {
    p('snow_drift_collapse', 1, { wet: 0.25 });
    p('rocks_large_hit_01', 0.9, { wet: 0.3 });
    p('glass_hit_02', 0.4, { at: 0.3 });
  },
  door: (p, k = 1) => p('stone_door_move_short', 0.9 * k, { rate: 0.85, wet: 0.2 }),
  stomp: (p) => p('fs_snow_land_01', 0.9, { rate: 0.75, vary: 0.06 }),
  flop: (p) => p('fs_snow_land_01', 0.8, { rate: 1.1 }),
  thud: (p) => {
    p('punch2', 0.9, { rate: 0.6 });
    p('rocks_large_hit_01', 0.6);
  },
  // the Passage of Jun-Chi (passage.js): the pedestal lets go, the stone table grinds round, slowly or faster and faster, the torch hits the pillar and comes off its hinge,
  // and a torch in Jun-Chi's belly
  click: (p) => {
    p('lever_lego_02', 0.9);
    p('lego_pad_depress', 0.9, { at: 0.06, wet: 0.2 });
  },
  table: (p, ms = 1500, rate = 0.8, to = rate) => {
    p('stone_block_slide_lp', 0.85, { ms, rate, to, fade: 0.2, wet: 0.15 });
    p('rumble_kali_worship', 0.4, { ms, fade: 0.3 });
  },
  gale: (p, ms = 2600) => p('wind_vortex_mono_lp', 0.7, { ms, rate: 0.9, to: 1.7, fade: 0.35 }),
  klang: (p) => {
    p('gong_hit_floor', 1, { rate: 1.25, wet: 0.3 });
    p('sword_impact1', 0.7);
    p('rocks_large_hit_01', 0.5, { wet: 0.2 });
  },
  ram: (p) => {
    p('punch2', 1, { rate: 0.75 });
    p('punch1', 0.6, { rate: 0.7 });
  },
  // the Temple of Mount Everest (summit.js): Lord Sinister's biplane coming down and running out of breath, the bar across the doors, the pin of the bridge, bit by bit
  // and then all at once, the bridge rolling over and a hand that gets hold of it, the axes, and the flap in the floor
  plane: (p, ms = 2300) => p('plane_trimotor_ext_lp_m', 0.6, { ms, fade: 0.35, rate: 1.4, to: 0.85 }),
  sputter: (p, ms = 1900) => p('plane_trimotor_ext_lp_m', 0.5, { ms, fade: 0.2, rate: 0.95, to: 0.35 }),
  bar: (p) => {
    p('stone_block_putdown_02', 0.9);
    p('lego_attach_large_07', 0.7, { at: 0.04 });
  },
  creak: (p) => p(WOOD, 0.8, { rate: 0.9, vary: 0.08 }),
  pin: (p) => p('lever_lego_02', 0.7, { rate: 1.15, vary: 0.04 }),
  unpin: (p) => {
    p('plank_break_off_03', 0.9);
    p('lego_attach_small_02', 0.6, { rate: 1.3 });
  },
  bridge: (p) => {
    p('plank_wood_fall', 0.9);
    p('winch_sacrifice_jangle', 0.8);
    p('woosh1', 0.5, { at: 0.12, rate: 0.8 });
  },
  grab: (p) => {
    p('punch2', 0.7, { rate: 0.9 });
    p(ATTACH, 0.9);
    p(WOOD, 0.8, { at: 0.15 });
  },
  axes: (p) => {
    p('sword_swing_02', 0.9, { rate: 0.65 });
    p('woosh3', 0.7, { rate: 0.75, wet: 0.2 });
  },
  svung: (p) => {
    p('lever_lego_02', 0.8);
    p('woosh1', 0.8, { at: 0.03 });
    p('punch2', 0.8, { at: 0.03, rate: 0.8 });
  },
  // the Aero Nomad: a burst of gas, longer the harder he pulls
  burner: (p, n = 1) => {
    p('ij_fireignite', 0.3 + 0.25 * Math.min(1, n), { vary: 0.06 });
    p('ij_fireroarloop', 0.2 + 0.25 * Math.min(1, n), { at: 0.06, ms: 700 + 700 * n, fade: 0.35, rate: 1.25, vary: 0.05 });
  },

  // ---------- temple ----------
  rumble: (p, ms = 2600) => {
    p('lego_pad_depress', 0.9, { wet: 0.3 });
    p('stone_door_move_short', 0.6, { at: 0.1 });
    p('rumble_kali_worship', 0.9, { at: 0.15, ms, fade: 0.35 });
    for (let s = 0.4; s < ms / 1000; s += rand(0.7, 1.1))
      p('rocks_large_fall_01', rand(0.2, 0.5), { at: s, vary: 0.15, pan: rand(-0.8, 0.8) });
  },
  boulder: (p, ms = 2600) => {
    p('stone_slab_drop_01', 0.8);
    p('boulder_roll_lp_01', 0.85, { ms, fade: 0.4, rate: 0.9 });
    p('rumble_kali_worship', 0.5, { ms, fade: 0.5 });
  },
  bounce: (p) => p(['boulder_hit_01', 'ij_boulderland'], 0.75, { vary: 0.08, wet: 0.2 }),
  rock: (p) => p(CRUSH, 0.6, { vary: 0.14, wet: 0.2, pan: rand(-0.7, 0.7) }),
  collapse: (p) => {
    p('stone_walkway_collapse', 1, { wet: 0.3 });
    p(ROCKS, 0.9);
    p(ROCKS, 0.6, { at: 0.5 });
    p('rocks_large_fall_01', 0.5, { at: 0.8 });
  },
  thunder: (p) => p(THUNDER, 0.9),
  lock: (p) => {
    p('lego_attach_large_07', 0.95);
  },
  // Pippin's camera, and one soft clap of plastic hands
  snap: (p, x = 0) => {
    p('legoclicks1', 0.55, { rate: 1.5, pan: x });
    p('legoclicks2', 0.4, { at: 0.07, rate: 1.7, pan: x });
  },
  clap: (p) => p(SMALL, 0.3, { rate: 0.72, vary: 0.1 }),
  wake: (p) => {
    p('ark_rise', 0.85, { wet: 0.3 });
    p('gong_hit_01', 0.8, { at: 1, rate: 0.8, wet: 0.5 });
  },
  loot: (p) => {
    p('woosh1', 0.5);
    p(ATTACH, 0.8, { at: 0.12 });
  },

  // ---------- travel ----------
  // nothing with a tune here (nor in loot, lock and stamp): the background music plays on underneath
  whip: (p) => {
    p(WHIP, 1, { at: 0.12, wet: 0.35 });
    p('whip_swish_03', 0.45);
  },
  paper: (p) => {
    p('book_pull_out', 0.5);
    p('book_page_turn_04', 0.8, { at: 0.15 });
  },
  trail: (p, ms = 2100) => p('plane_trimotor_ext_lp_m', 0.38, { ms, fade: 0.45, rate: 0.92, to: 1.04 }), // the propeller plane flying the red line
  buzz: (p) => p('plane_trimotor_ext_lp_m', 0.42, { ms: 3100, fade: 0.9, rate: 1.2, to: 0.86 }), // Lord Sinister's biplane passing the balloon
  stamp: (p) => {
    p('stone_slab_drop_01', 0.9);
  },
};
// The turning reels.
export const REEL = ['mech_spinner_turn_lp', 0.15, { rate: 1.15 }];

// ---------- background ----------
// Life of each place (which of these are heard where is set in places.js).
export const LIFE = {
  elephant: (p) => {
    if (Math.random() < 0.65) p(['elephant_trumpet_01', 'elephant_trumpet_02', 'elephant_trumpet_03'], 0.9);
    else p(['elephant_groan_01', 'elephant_groan_03'], 0.7);
  },
  monkey: (p) => {
    const k = 3 + Math.floor(rand(0, 4));
    for (let i = 0; i < k; i++) p(MONKEY, rand(0.5, 0.9), { at: i * rand(0.22, 0.34), vary: 0.08 });
    if (Math.random() < 0.25) p('monkey_scream_04', 0.45, { at: k * 0.3 });
  },
  scarab: (p) => {
    for (let i = 0; i < 3; i++) p(SCARAB, 0.5, { at: i * rand(0.4, 0.7), vary: 0.1 });
  },
  cobra: (p) => p(['snake_hiss_01', 'snake_hiss_02', 'snake_hiss_04'], 0.45),
  hen: (p) => {
    for (let i = 0; i < 2 + rand(0, 2); i++) p(['chicken_clucks_01', 'chicken_clucks_03', 'chicken_clucks_04'], 0.7, { at: i * 0.7 });
  },
  tiger: (p) => p(['lion_idle_02', 'lion_idle_03', 'lion_idle_04'], 0.8, { rate: 0.95 }),
  drip: (p) => {
    p('water_trickle_culvert_lp', 0.5, { ms: 2600, fade: 0.8 });
  },
  ice: (p) => {
    p(CRUSH, 0.6, { rate: 1.5 });
    p('rocks_large_fall_01', 0.4, { at: 0.2, rate: 1.4 });
  },
  moan: (p) => p('elephant_groan_02', 0.6, { rate: 0.6 }),
  crunch: (p) => {
    for (let i = 0; i < 6; i++)
      p(['fs_snow_walk_01', 'fs_snow_walk_02', 'fs_snow_walk_04', 'fs_snow_walk_05'], 0.6 * Math.sin(((i + 1) / 7) * Math.PI), {
        at: i * 0.62,
        vary: 0.05,
      });
  },
  longhorn: (p) => p('ship_large_horn_01', 0.7, { rate: 0.55 }),
  eagle: (p) => p(GULL, 0.6, { rate: 0.72 }),
  flag: (p) => {
    for (let i = 0; i < 4; i++) p(FLAP, rand(0.3, 0.7), { at: i * rand(0.25, 0.45), vary: 0.12 });
  },
  horse: (p) => p(HORSE, 0.8),
  bamboo: (p) => {
    for (let i = 0; i < 2 + rand(0, 2); i++) p(WOOD, rand(0.4, 0.8), { at: i * rand(0.35, 0.7), rate: rand(0.85, 1.2) });
  },
  wardrums: (p) =>
    [0, 0.55, 1.1, 1.38, 1.65, 2.2, 2.75, 3.03, 3.3].forEach((s, i) =>
      p('ij_boulderland', i % 5 ? 0.55 : 0.85, { at: s, rate: i % 5 ? 1.15 : 0.95 }),
    ),
  clapper: (p) => {
    for (const s of [0, 0.5, 0.72]) p('legoclicks1', 0.7, { at: s, rate: 0.6 });
  },
  march: (p) => {
    const side = rand(-0.8, 0.8);
    for (let i = 0; i < 10; i++)
      for (let k = 0; k < 2; k++)
        p(DIRT, 0.7 * Math.sin(((i + 1) / 11) * Math.PI), {
          at: i * 0.5 + rand(0, 0.05),
          rate: 0.85,
          vary: 0.1,
          pan: side * (1 - i / 4.5),
        });
  },
  shout: (p) => {
    for (const s of Math.random() < 0.5 ? [0] : [0, 0.9])
      for (let i = 0; i < 3; i++) p(GRUNT[i], 0.5, { at: s + rand(0, 0.05), vary: 0.08 });
  },
};
LIFE.banner = LIFE.flag;
// Steady layers under a place, and the wind.
export const BED = { rain: ['waterfall_small_lp_m', 0.16, { rate: 1.1 }] };
export const WIND = 'wind_vortex_mono_lp';
