// Small helpers that every part of the game uses.
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = (list) => list[Math.floor(Math.random() * list.length)];
// Random numbers that come out the same every time, for artwork that must not change from one visit to the next.
export const rng = (a) => () => (a = (a * 16807) % 2147483647) / 2147483647;
export function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}
