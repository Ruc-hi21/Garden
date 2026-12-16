const LUNAR_MONTH = 29.530588853;
const KNOWN_NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);
const NAMES = ['new moon', 'waxing crescent moon', 'first quarter moon', 'waxing gibbous moon', 'full moon', 'waning gibbous moon', 'last quarter moon', 'waning crescent moon'];

// Where the real moon is in its cycle. 0 = new, 0.5 = full.
export function moonPhase(date = new Date()) {
  const days = (date.getTime() - KNOWN_NEW_MOON) / 86400000;
  const cycle = (((days / LUNAR_MONTH) % 1) + 1) % 1;
  return { cycle, name: NAMES[Math.round(cycle * 8) % 8] };
}
