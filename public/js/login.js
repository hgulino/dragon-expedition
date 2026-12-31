import { connect, $ } from './core.js';
// Shared PIN sign-in for the attendant and tuning pages.
export function signIn(on, ready) {
  let pin = null;
  try {
    pin = sessionStorage.getItem('pin');
  } catch {}
  let in_ = false;
  const net = connect('admin', {
    ...on,
    open: () => {
      if (pin) net.send({ t: 'auth', pin });
    },
    auth: (m) => {
      if (m.ok) {
        try {
          sessionStorage.setItem('pin', pin);
        } catch {}
        $('#login').style.display = 'none';
        $('#app').style.display = 'block';
        if (!in_) {
          in_ = true;
          ready?.(net);
        }
      } else {
        $('#login .err').textContent = m.wait ? 'Too many tries. Wait 30 seconds.' : 'That PIN did not match.';
        pin = null;
      }
    },
  });
  $('#login form').addEventListener('submit', (e) => {
    e.preventDefault();
    pin = $('#login input').value.trim();
    net.send({ t: 'auth', pin });
  });
  return net;
}
