// What every part of the main screen works with: the canvas, the 3D stage, the reels, the effects layer, and what is going on right now (game).
import { $, asset } from './core.js';
import { Reels } from './reels.js';
import { FX } from './fx.js';

export const params = new URLSearchParams(location.search);
export const glc = $('#gl'),
  fxc = $('#fx'),
  g = fxc.getContext('2d');
export const reels = new Reels(),
  fx = new FX();
export const logo = new Image();
logo.src = asset('/art/logo.png');
fx.logo = logo;
export const lego = new Image();
lego.src = asset('/art/lego.svg');
fx.lego = lego;

export const game = {
  stage: undefined, // the 3D scene above the reels
  net: undefined, // the line to the server
  server: null, // the last state it sent
  L: {}, // the measures of the screen: W, H, u (1% of the short side) and top (where the reels begin)
  dpr: 1, // pixels per CSS pixel
  glDpr: 1, // how sharp the 3D scene is now, set by sharpness.js
  playing: null, // the round being played
  finished: null, // the number of the last round that was finished
  wonSoFar: 0,
  shownCredits: 0,
  handpay: false,
  idleSince: 0,
  cycle: 0, // goes up when the winning lines must stop taking turns
  busyLocal: false, // something that is not a round has the screen
  region: 0,
  waiting: false, // a round is waiting for the screen
  held: 0, // treasures found
  foe: true, // the card in play is the villain's; false while a monster is still hiding, see intro.js
  film: null, // a story is being shown as a film: where its picture is, { top, h }
  told: false, // the first half of the film on Mount Everest is over, and they are in the air: the second one is still to come
  words: 0, // how many comic sounds the boulder has made
  saverOn: false, // the Wager Saver is on the screen
};
