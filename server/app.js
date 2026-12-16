import { randomInt, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import express from 'express';
import { GARDEN_RADIUS, KINDS, MAX_FLOWERS, SIZES } from '../shared/garden.js';

function problemWith({ kind, size, x, z, seed }) {
  if (!KINDS.includes(kind)) return `kind must be one of: ${KINDS.join(', ')}`;
  if (!SIZES.includes(size)) return `size must be one of: ${SIZES.join(', ')}`;
  if (!Number.isFinite(x) || !Number.isFinite(z)) return 'x and z must be numbers';
  if (Math.hypot(x, z) > GARDEN_RADIUS) return 'that spot is outside the garden';
  if (seed !== undefined && !(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32)) return 'seed must be a whole number';
  return null;
}

export function createApp(store, distDir) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/garden', (_req, res) => res.json({ flowers: store.all() }));

  // Swaps the whole garden at once: an empty list clears it, a full one resets or restores it.
  app.put('/api/garden', async (req, res) => {
    const wanted = req.body?.flowers;
    if (!Array.isArray(wanted)) return res.status(400).json({ error: 'flowers must be a list' });
    if (wanted.length > MAX_FLOWERS) return res.status(400).json({ error: `a garden holds at most ${MAX_FLOWERS} flowers` });
    const problem = wanted.map((f) => problemWith(f ?? {})).find(Boolean);
    if (problem) return res.status(400).json({ error: problem });

    const flowers = wanted.map(({ kind, size, x, z, seed = randomInt(2 ** 32) }) => ({ id: randomUUID(), kind, size, x, z, seed }));
    await store.change(() => ({ next: flowers }));
    res.json({ flowers });
  });

  app.post('/api/flowers', async (req, res) => {
    const body = req.body ?? {};
    const problem = problemWith(body);
    if (problem) return res.status(400).json({ error: problem });

    const { kind, size, x, z, seed = randomInt(2 ** 32) } = body;
    const flower = { id: randomUUID(), kind, size, x, z, seed };
    const planted = await store.change((flowers) =>
      flowers.length >= MAX_FLOWERS ? { result: false } : { next: [...flowers, flower], result: true },
    );
    if (!planted) return res.status(409).json({ error: 'The garden is full. Dig up a flower to make room.' });
    res.status(201).json(flower);
  });

  app.delete('/api/flowers/:id', async (req, res) => {
    const found = await store.change((flowers) => {
      const next = flowers.filter((f) => f.id !== req.params.id);
      return next.length === flowers.length ? { result: false } : { next, result: true };
    });
    if (!found) return res.status(404).json({ error: 'That flower is already gone.' });
    res.status(204).end();
  });

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));
  if (distDir && existsSync(join(distDir, 'index.html'))) app.use(express.static(distDir));

  app.use((err, _req, res, _next) => {
    const status = err.status ?? 500;
    if (status >= 500) console.error(err);
    res.status(status).json({ error: status >= 500 ? 'The garden could not be saved.' : 'Bad request' });
  });
  return app;
}
