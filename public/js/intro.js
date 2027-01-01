// "And this is ...": the film stops dead, and the monster who has just turned up is introduced with a big entrance of their own: cut out of the picture,
// in front of a burst of rays, with their playing card beside them and their name in big letters. Until then only the adventurer's card was on the table.
import { $, T, tween, wait, skip } from './core.js';
import { SPR } from './sprites.js';
import { REGIONS } from './regions.js';
import { game, fx, logo } from './shared.js';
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

const KICK = [0.2, 0.9, 0.3, 1.25],
  AWAY = [0.6, 0, 0.9, 0.5];
export async function introduce() {
  const R = REGIONS[game.region],
    S = game.stage;
  if (game.foe || skip.active || T('intro.ms') <= 0) return unmask();
  const box = $('#intro'),
    [, who, pair, text] = box.children,
    card = pair.firstElementChild,
    [front, back] = card.children,
    [name, line] = text.children;
  S.still = true; // nothing moves in the film
  const pic = S.play?.portrait();
  who.replaceChildren(...(pic ? [pic] : []));
  for (const [c, src] of [
    [front, SPR.card],
    [back, (SPR.cardBack ||= cardBack(logo))],
  ]) {
    c.width = src.width;
    c.height = src.height;
    c.getContext('2d').drawImage(src, 0, 0);
  }
  name.replaceChildren(
    ...[0, 1].map(() => {
      const e = document.createElement('i');
      e.textContent = R.card.name.join(' ');
      return e;
    }),
  );
  line.textContent = R.card.line;
  const set = (e, s) => (e.style.transform = s);
  set(who, 'scale(1.5)');
  set(card, 'translateX(-160vw)');
  set(name, 'translateX(120vw)');
  set(line, 'translateX(130vw)');
  box.style.opacity = 1;
  box.style.display = 'block';
  duck(0.35, T('intro.ms') + 1600);
  sfx('smash');
  fx.bang('255,255,255', 0.5);
  const slow = T('intro.ms') + 900;
  tween(slow, (t) => set(who.firstElementChild || who, `scale(${1 + 0.07 * t})`), undefined, true); // and even the camera holds its breath
  await tween(240, (t) => set(who, `scale(${1.5 - 0.5 * t})`), [0.2, 0.9, 0.3, 1], true);
  await wait(130, true);
  if (!skip.active) sfx('whoosh');
  let hit = false;
  await tween(
    620,
    (t) => {
      set(card, `translateX(${-120 * (1 - t)}vw) rotateZ(${-26 * (1 - t)}deg) rotateY(${540 * (1 - Math.min(1, t))}deg)`);
      if (!hit && t > 0.97) {
        hit = true;
        if (!skip.active) {
          sfx('stamp');
          if (!cry('roar')) sfx('roar');
        }
        box.classList.add('hit');
      }
    },
    KICK,
    true,
  );
  await tween(300, (t) => set(name, `translateX(${100 * (1 - t)}vw)`), KICK, true);
  if (!skip.active) sfx('stamp');
  await tween(260, (t) => set(line, `translateX(${110 * (1 - t)}vw)`), KICK, true);
  await wait(T('intro.ms'), true);
  if (!skip.active) sfx('whoosh');
  await tween(
    280,
    (t) => {
      set(card, `translateX(${-130 * t}vw) rotateZ(${-20 * t}deg)`);
      set(text, `translateX(${130 * t}vw)`);
      set(who, `scale(${1 + 0.5 * t})`);
      box.style.opacity = 1 - Math.max(0, t * 2 - 1);
    },
    AWAY,
    true,
  );
  box.style.display = 'none';
  box.classList.remove('hit');
  set(text, '');
  S.still = false;
  unmask();
}
