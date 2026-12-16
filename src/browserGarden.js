import { KINDS, MAX_FLOWERS, SIZES } from '../shared/garden.js';
import { starterGarden } from '../shared/starterGarden.js';

// Same functions as api.js, for hosts with no server: each visitor's garden stays in their browser.
const KEY = 'garden-flowers';
let memory = null; // used when the browser blocks storage, so the visit still works

const isFlower = (f) =>
  f && typeof f.id === 'string' && KINDS.includes(f.kind) && SIZES.includes(f.size) && [f.x, f.z, f.seed].every(Number.isFinite);

function read() {
  if (memory) return memory;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(saved)) return saved.filter(isFlower);
  } catch { /* blocked or unreadable: start from the starter garden */ }
  const flowers = starterGarden();
  write(flowers);
  return flowers;
}

function write(flowers) {
  try {
    localStorage.setItem(KEY, JSON.stringify(flowers));
    memory = null;
  } catch {
    memory = flowers;
  }
}

export const loadGarden = async () => read();

// Reads afresh before each change, so two open tabs don't undo each other's planting.
export async function plantFlower({ kind, size, x, z, seed = Math.floor(Math.random() * 2 ** 32) }) {
  const flowers = read();
  if (flowers.length >= MAX_FLOWERS) throw new Error('The garden is full. Dig up a flower to make room.');
  const flower = { id: crypto.randomUUID(), kind, size, x, z, seed };
  write([...flowers, flower]);
  return flower;
}

export async function replaceGarden(flowers) {
  const fresh = flowers.map((f) => ({ ...f, id: crypto.randomUUID() }));
  write(fresh);
  return fresh;
}

export async function digUpFlower(id) {
  write(read().filter((f) => f.id !== id));
}
