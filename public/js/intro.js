// A monster has just turned up in the middle of a film: its playing card flips over on top of the picture. Until then only the adventurer's card
// was on the table; from now on the monster's is the one in play.
import { $, T, tween, wait, skip } from './core.js';
import { SPR } from './sprites.js';
import { REGIONS } from './regions.js';
import { game, logo } from './shared.js';
import { sfx, cry, duck } from './audio.js';
import { cardBack } from './cards.js';
import { dealCard, showPower } from './hud.js';
import { drawTrail } from './layout.js';

// From now on the monster's card is the one in play, with its numbers.
export function unmask(foe = true) {
  game.foe = foe || !REGIONS[game.region].hero;
  dealCard();
  drawTrail();
  if (game.server) showPower(game.server.power);
}

// Where it lies: in the black bar under the picture if there is room, so that it covers nothing, otherwise on the left side of the picture
function lay(pair) {
  const { W, H } = game.L,
    { top, h } = game.film || { top: 0, h: H },
    under = H - top - h,
    low = under > h * 0.55,
    high = low ? Math.min(under * 0.92, W * 0.9) : h * 0.84;
  pair.style.height = high + 'px';
  pair.style.left = (low ? (W - high * 0.65) / 2 : W * 0.045) + 'px';
  pair.style.top = (low ? top + h + (under - high) * 0.3 : top + (h - high) / 2) + 'px';
}
export async function introduce() {
  if (game.foe || skip.active || T('intro.ms') <= 0) return unmask();
  const box = $('#intro'),
    pair = box.firstElementChild,
    card = pair.firstElementChild,
    [front, back] = card.children;
  for (const [c, src] of [
    [front, SPR.card],
    [back, (SPR.cardBack ||= cardBack(logo))],
  ]) {
    c.width = src.width;
    c.height = src.height;
    c.getContext('2d').drawImage(src, 0, 0);
  }
  const set = (s) => (card.style.transform = s),
    hear = (...a) => skip.active || sfx(...a);
  lay(pair);
  set('translateX(-120vw)');
  box.style.display = 'block';
  duck(0.35, T('intro.ms') + 900);
  hear('whoosh');
  let hit = false;
  await tween(
    620,
    (t) => {
      set(`translateX(${-110 * (1 - t)}vw) rotateZ(${-24 * (1 - t)}deg) rotateY(${540 * (1 - Math.min(1, t))}deg)`);
      if (hit || t < 0.97) return;
      hit = true;
      hear('stamp');
      if (!skip.active && !cry('idle')) sfx('growl');
    },
    [0.2, 0.9, 0.3, 1.2],
    true,
  );
  await wait(T('intro.ms'), true);
  hear('whoosh');
  await tween(300, (t) => set(`translateX(${-120 * t}vw) rotateZ(${-18 * t}deg)`), [0.6, 0, 0.9, 0.5], true);
  box.style.display = 'none';
  unmask();
}
