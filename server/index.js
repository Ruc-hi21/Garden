import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createApp } from './app.js';
import { openStore } from './store.js';

const path = (p) => fileURLToPath(new URL(p, import.meta.url));
// The dev script passes --port so a PORT meant for the web page can't move the API.
const { values } = parseArgs({ options: { port: { type: 'string' } } });
const port = Number(values.port ?? process.env.PORT) || 3001;
const host = process.env.HOST || '127.0.0.1';

const store = await openStore(process.env.GARDEN_FILE || path('../data/garden.json'));
createApp(store, path('../dist')).listen(port, host, (err) => {
  if (err) throw err;
  console.log(`Garden server on http://${host}:${port}`);
});
