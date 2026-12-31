// What each place sounds like. Everything is played by audio.js; edit freely and reload the main screen.
// ----- background -----
// wind: [tone in Hz, not used, loudness, whistle 0..1]; its strength follows the gusts seen on screen.
// bed: a steady layer (rain, fire). life: [sound, shortest gap, longest gap in seconds, loudness]; the sounds are in sounds.js.
// No bells, bowls, horns or drums: they clash with the background music.
export const PLACES = {
  jungle: {
    wind: [420, 0.7, 0.05, 0],
    bed: ['rain'],
    life: [
      ['monkey', 6, 14, 0.5],
      ['elephant', 16, 34, 0.28],
      ['scarab', 5, 11, 0.3],
      ['drip', 7, 15, 0.35],
      ['cobra', 14, 28, 0.35],
      ['tiger', 18, 38, 0.4],
    ],
  },
  palace: {
    wind: [620, 0.8, 0.085, 0.25],
    bed: [],
    life: [
      ['elephant', 9, 20, 0.4],
      ['monkey', 8, 17, 0.45],
      ['hen', 9, 20, 0.35],
      ['scarab', 5, 12, 0.25],
      ['cobra', 16, 32, 0.35],
    ],
  },
  yeti: {
    wind: [460, 1.6, 0.17, 0.8],
    bed: [],
    life: [
      ['ice', 7, 16, 0.4],
      ['moan', 14, 30, 0.4],
      ['crunch', 11, 24, 0.35],
    ],
  },
  everest: {
    wind: [360, 1.3, 0.1, 0.6],
    bed: [],
    life: [
      ['eagle', 13, 28, 0.35],
      ['flag', 6, 13, 0.4],
    ],
  },
  junchi: {
    wind: [520, 0.7, 0.055, 0.1],
    bed: [],
    life: [
      ['horse', 8, 18, 0.5],
      ['bamboo', 5, 12, 0.5],
      ['hen', 12, 25, 0.35],
      ['camel', 18, 38, 0.4],
      ['scarab', 7, 15, 0.2],
    ],
  },
  // Night watch at the fortress: braziers, banners, patrols and the watchman's clapper.
  fortress: {
    wind: [400, 0.9, 0.06, 0.15],
    bed: ['fire'],
    life: [
      ['clapper', 12, 24, 0.5],
      ['march', 16, 32, 0.5],
      ['banner', 5, 11, 0.45],
      ['shout', 22, 42, 0.45],
    ],
  },
};
