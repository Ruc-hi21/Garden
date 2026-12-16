import * as server from './api.js';
import * as browser from './browserGarden.js';

// Static hosts such as Vercel have no garden server, so that build saves in the browser.
export const { loadGarden, plantFlower, digUpFlower, replaceGarden } = import.meta.env.MODE === 'static' ? browser : server;
