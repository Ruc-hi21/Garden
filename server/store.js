import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { starterGarden } from '../shared/starterGarden.js';

// Windows briefly locks files that antivirus or indexing is reading, so a rename can need a few tries.
async function replace(from, to) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await rename(from, to);
    } catch (err) {
      if (attempt === 8 || !['EPERM', 'EACCES', 'EBUSY'].includes(err.code)) throw err;
      await wait(attempt * 15);
    }
  }
}

// Keeps the garden in memory and mirrors every change to one JSON file.
export async function openStore(file) {
  let flowers;
  try {
    flowers = JSON.parse(await readFile(file, 'utf8')).flowers;
    if (!Array.isArray(flowers)) throw new SyntaxError('"flowers" is not a list');
  } catch (err) {
    if (err instanceof SyntaxError) {
      const kept = `${file}.unreadable-${Date.now()}`;
      await rename(file, kept);
      console.warn(`The garden file could not be read (${err.message}). It was kept at ${kept}.`);
    } else if (err.code !== 'ENOENT') {
      throw err;
    }
    flowers = starterGarden();
    await save(flowers);
  }

  async function save(next) {
    await mkdir(dirname(file), { recursive: true });
    const temp = `${file}.tmp`;
    await writeFile(temp, JSON.stringify({ flowers: next }, null, 2));
    await replace(temp, file); // never leaves a half-written garden behind
  }

  // Changes run one at a time, and memory only updates once the file is safely written.
  let queue = Promise.resolve();
  const change = (fn) => {
    const run = queue.then(async () => {
      const { next, result } = fn(flowers);
      if (next) {
        await save(next);
        flowers = next;
      }
      return result;
    });
    queue = run.catch(() => {});
    return run;
  };

  return { all: () => flowers, change };
}
