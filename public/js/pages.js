// The pages that open over the game: the menu and the joke Gaming Commission.
import { $, PHONE, openPage, heard } from './core.js';
import { sfx } from './audio.js';
import { WARNINGS } from './warnings.js';
import { game } from './shared.js';
import { stopAttract } from './attract.js';

export let closeCommission = () => {};
{
  const a = $('#joke'),
    box = $('#commission');
  let n = 0,
    shut = 0;
  const next = () => {
    a.style.opacity = 0;
    setTimeout(() => {
      a.innerHTML =
        n % 3 === 0
          ? 'Regulated by the <u>LEGO Vegas Gaming Commission</u>. Tap here to complain.'
          : 'WARNING: ' + WARNINGS[(n - Math.ceil(n / 3)) % WARNINGS.length];
      n++;
      a.style.opacity = 1;
    }, 400);
  };
  next();
  setInterval(next, 7000);
  const close = () => {
    clearTimeout(shut);
    box.style.display = 'none';
    openPage(box.firstElementChild);
    game.idleSince = performance.now();
  };
  a.onclick = (e) => {
    e.preventDefault();
    openPage(box.firstElementChild, '/commission.html?in');
    box.style.display = 'flex';
    shut = setTimeout(close, 60000);
  };
  box.lastElementChild.onclick = close;
  closeCommission = close;
}
// ---------- the menu: rules, payouts and the story so far ----------
export let closeMenu = () => {};
{
  const box = $('#menubox'),
    page = box.firstElementChild;
  let shut = 0;
  const stay = () => {
    clearTimeout(shut);
    shut = setTimeout(closeMenu, 90000);
  };
  closeMenu = () => {
    if (box.style.display !== 'flex') return;
    clearTimeout(shut);
    box.style.display = 'none';
    openPage(page);
    if (!game.playing) game.idleSince = performance.now();
  };
  $('#menu').onclick = () => {
    if (game.playing || game.handpay) return;
    stopAttract();
    game.idleSince = Infinity;
    sfx('paper');
    openPage(page, '/menu.html' + (PHONE ? '?phone' : ''));
    box.style.display = 'flex';
    stay();
  };
  box.lastElementChild.onclick = () => closeMenu();
  addEventListener('message', (e) => {
    if (heard(e, 'menu-alive') && box.style.display === 'flex') stay();
  });
}
