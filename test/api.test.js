import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { createApp } from '../server/app.js';
import { openStore } from '../server/store.js';

let dir, file, server, base;
before(async () => {
  dir = await mkdtemp(join(tmpdir(), 'garden-'));
  file = join(dir, 'garden.json');
  server = createApp(await openStore(file)).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => {
  server.closeAllConnections();
  server.close();
  await rm(dir, { recursive: true, force: true });
});

const plant = (body) =>
  fetch(`${base}/flowers`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const good = { kind: 'lily', size: 'tiny', x: 1, z: 2 };

test('a new garden starts with both kinds of flower', async () => {
  const { flowers } = await (await fetch(`${base}/garden`)).json();
  assert.equal(flowers.length, 41);
  assert.deepEqual(new Set(flowers.map((f) => f.kind)), new Set(['lily', 'lisianthus']));
});

test('planted flowers survive a restart, dug-up ones stay gone', async () => {
  const res = await plant(good);
  assert.equal(res.status, 201);
  const flower = await res.json();
  assert.ok((await openStore(file)).all().some((f) => f.id === flower.id));

  assert.equal((await fetch(`${base}/flowers/${flower.id}`, { method: 'DELETE' })).status, 204);
  assert.equal((await fetch(`${base}/flowers/${flower.id}`, { method: 'DELETE' })).status, 404);
  assert.ok(!(await openStore(file)).all().some((f) => f.id === flower.id));
});

test('bad flowers are refused', async () => {
  for (const bad of [{ kind: 'rose' }, { size: 'huge' }, { x: 'a' }, { x: 99 }, { seed: -1 }])
    assert.equal((await plant({ ...good, ...bad })).status, 400, JSON.stringify(bad));
});

test('the garden can be cleared, stays clear after a restart, and can be refilled', async () => {
  const put = (flowers) =>
    fetch(`${base}/garden`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ flowers }) });
  const { flowers: before } = await (await fetch(`${base}/garden`)).json();

  assert.equal((await put([])).status, 200);
  assert.deepEqual((await openStore(file)).all(), []);

  for (const bad of [undefined, 'all', [null], [{ ...good, kind: 'rose' }], Array(151).fill(good)])
    assert.equal((await put(bad)).status, 400);
  assert.deepEqual((await openStore(file)).all(), []);

  const { flowers: after } = await (await put(before)).json();
  const shape = ({ id, ...rest }) => rest;
  assert.deepEqual(after.map(shape), before.map(shape));
});

test('planting many at once loses none, and stops at the limit', async () => {
  const statuses = (await Promise.all(Array.from({ length: 120 }, () => plant(good)))).map((r) => r.status);
  assert.equal(statuses.filter((s) => s === 201).length, 109);
  assert.equal(statuses.filter((s) => s === 409).length, 11);
  assert.equal(JSON.parse(await readFile(file, 'utf8')).flowers.length, 150);
});

test('an unreadable garden file is kept, not overwritten', async () => {
  const broken = join(dir, 'broken.json');
  await writeFile(broken, '{oops');
  await openStore(broken);
  const kept = (await readdir(dir)).find((n) => n.startsWith('broken.json.unreadable-'));
  assert.equal(await readFile(join(dir, kept), 'utf8'), '{oops');
});
