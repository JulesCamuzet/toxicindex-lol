import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Collector } from './collector/collector.js';
import { upgradeStoredData } from './collector/dataVersion.js';
import { config } from './config.js';
import { RiotClient } from './riot/riotClient.js';
import { LiveHub } from './live/liveHub.js';
import { createApiRouter } from './routes/api.js';

const riot = config.riotApiKey ? new RiotClient(config.riotApiKey) : null;
if (riot) upgradeStoredData();
const collector = riot ? new Collector(riot, config.riotApiKey) : null;

const app = express();
app.use('/api', createApiRouter(collector, riot));
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// In production the built client (client/dist) is served by this same process.
// Same relative depth from src/ (dev) and dist/ (build).
const clientDist = fileURLToPath(new URL('../../client/dist', import.meta.url));
if (existsSync(clientDist)) {
  app.use(express.static(clientDist, { maxAge: '1h', index: false }));
  // Single-page app: every non-API GET returns index.html.
  app.get('/{*path}', (_req, res) => res.sendFile(`${clientDist}/index.html`));
  console.log(`[server] serving client from ${clientDist}`);
}

const server = app.listen(config.port, config.host, () => {
  console.log(`[server] listening on http://${config.host}:${config.port}`);
  if (collector) {
    collector.start();
    console.log('[collector] started on EUW');
  } else {
    console.warn('[collector] no RIOT_API_KEY set: serving stored data only (try `npm run seed:demo`).');
  }
});

// Pages receive their data over a WebSocket (/api/live) instead of polling the REST routes.
new LiveHub(server, collector, riot);
