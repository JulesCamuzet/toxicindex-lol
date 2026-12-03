// Load server/.env if present (Node >= 21.7 has a built-in loader).
try {
  process.loadEnvFile('.env');
} catch {
  // No .env file: rely on the real environment.
}

export const config = {
  riotApiKey: process.env.RIOT_API_KEY ?? '',
  port: Number(process.env.PORT ?? 3001),
  // Behind a reverse proxy (Caddy) the app only needs to listen locally.
  host: process.env.HOST ?? '127.0.0.1',
  dbPath: process.env.DB_PATH ?? 'data/toxicindex.db',
  // LOG_REQUESTS=1 logs every Riot API call (status, duration, path).
  logRequests: process.env.LOG_REQUESTS === '1',

  // EUW routing: platform host for league-v4, regional host for match-v5.
  platformHost: 'euw1.api.riotgames.com',
  regionalHost: 'europe.api.riotgames.com',
  timeZone: 'Europe/Paris',

  // Ranked Solo/Duo only.
  queueId: 420,

  // Development key limits. Riot applies them per routing host,
  // so each host gets its own limiter.
  // The 1-per-1.25s window spreads requests evenly (same throughput, ~48/min) instead of
  // bursting 100 requests then waiting up to 2 minutes.
  rateLimits: [
    { max: 20, windowMs: 1_000 },
    { max: 100, windowMs: 120_000 },
    { max: 1, windowMs: 1_250 },
  ],

  collector: {
    playersPerTier: 60, // players sampled from the ladder per tier at each pool refresh
    maxPlayersPerTier: 400, // cap per tier, most recently active players are kept
    inactiveAfterMs: 72 * 3600_000, // no known game for this long -> dropped from the pool
    unpolledTtlMs: 24 * 3600_000, // ladder players never polled are dropped after this
    maintenanceMs: 30 * 60_000, // how often the pool is pruned
    poolRefreshMs: 6 * 3600_000, // refresh the player pool every 6h
    firstLookbackMs: 3 * 3600_000, // how far back we look for a never-polled player
    // One request either way: a long list rarely gets cut, which keeps each player's history without gaps.
    matchesPerPoll: 20,
    // Full Riot matches (~5-10 KB each compressed) are kept this long, to compute future signals from them.
    rawRetentionMs: 14 * 24 * 3_600_000,
    idleDelayMs: 5_000, // pause when there is nothing to do
  },

  // Initial fill so every tier has a 48h baseline before scores are shown.
  backfill: {
    lookbackMs: 48 * 3600_000,
    targetPerTier: 250, // games per tier over the last 48h
    matchesPerPlayer: 20,
  },

  // Scores compare the live window with the average of the last 48h, per tier.
  baseline: {
    lookbackMs: 48 * 3600_000,
    bucketMs: 2 * 3600_000, // same size as the live window, used to measure normal variation
    minGames: 100, // no score for a tier until its baseline has this many games
    zScale: 25, // score = 50 + zScale * z  ->  +2 standard deviations = 100
  },

  index: {
    windowMs: 2 * 3600_000, // matches used for the live score
    extendedWindowMs: 6 * 3600_000, // fallback when the sample is too small
    minSample: 30, // below this, widen the window to extendedWindowMs
    minScoreSample: 10, // below this, no score is shown at all
  },
};
