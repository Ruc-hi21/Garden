// Rules both the server and the browser rely on.
export const KINDS = ['lily', 'lisianthus'];
export const SIZES = ['tiny', 'tall', 'towering'];
export const GARDEN_RADIUS = 10;
export const MAX_FLOWERS = 150;

// Small seeded random generator: the same seed always grows the same flower.
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
