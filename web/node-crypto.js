// What the rules of the game need of Node's own "crypto", for a browser
export const randomInt = (a, b) => {
  const [lo, hi] = b === undefined ? [0, a] : [a, b];
  return lo + Math.floor((crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32) * (hi - lo));
};
