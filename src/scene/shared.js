import { MathUtils } from 'three';

// One clock and one day/night value drive every shader and animation.
// uNight: 0 = full day, 1 = full night.
export const uniforms = { uTime: { value: 0 }, uNight: { value: 0 } };
export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

export function groundHeight(x, z) {
  const r = Math.hypot(x, z);
  const lawn = 0.22 * Math.sin(x * 0.35) * Math.cos(z * 0.3);
  const hills = MathUtils.smoothstep(r, 19, 52) * (4.2 + 2.6 * Math.sin(x * 0.11 + 1) * Math.cos(z * 0.09));
  return lawn + hills;
}

export const CHANGEOVER = 7; // seconds for day and night to trade places, and for the birds to fly home
export const TREE = [6.3, 0, -2.2];
