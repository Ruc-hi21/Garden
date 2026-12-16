import { randomUUID } from 'node:crypto';
import { seededRandom } from '../shared/garden.js';

// The giants are placed by hand so the opening view is composed; the rest scatter around them.
const GIANTS = [
  ['lily', -3.4, -1.6, 21],
  ['lisianthus', -7.2, -3.6, 8],
  ['lisianthus', 0.4, -4.2, 14],
  ['lily', 3.0, -6.4, 33],
  ['lily', -5.2, -7.6, 40],
];

export function starterGarden() {
  const random = seededRandom(2024);
  const flowers = GIANTS.map(([kind, x, z, seed]) => ({ id: randomUUID(), kind, size: 'towering', x, z, seed }));

  const scatter = (count, size, spacing) => {
    for (let placed = 0, tries = 0; placed < count && tries < 3000; tries++) {
      const angle = random() * Math.PI * 2;
      const r = Math.sqrt(random()) * 8.4;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      if (z > 5 || Math.hypot(x - 6.4, z + 2) < 1.4) continue; // camera's doorstep, tree trunk
      if (size === 'tall' && x > 1 && x < 6.6 && z > -2.5) continue; // keeps the nests in view
      if (flowers.some((f) => Math.hypot(f.x - x, f.z - z) < spacing)) continue;
      flowers.push({
        id: randomUUID(),
        kind: placed % 2 ? 'lily' : 'lisianthus',
        size,
        x: +x.toFixed(3),
        z: +z.toFixed(3),
        seed: Math.floor(random() * 1e9),
      });
      placed++;
    }
  };
  scatter(16, 'tall', 1.5);
  scatter(20, 'tiny', 0.75);
  return flowers;
}
