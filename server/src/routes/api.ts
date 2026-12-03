import { Router } from 'express';
import type { Collector } from '../collector/collector.js';
import { config } from '../config.js';
import { countMatches, countMatchesSince } from '../db/matchRepository.js';
import { countPlayers } from '../db/playerRepository.js';
import { rawStats } from '../db/rawRepository.js';
import { pendingPreview } from '../metrics/pendingPreview.js';
import type { RiotClient } from '../riot/riotClient.js';
import { ALL_TIERS } from '../riot/types.js';
import { getHistory, getHourlyProfile, getLiveIndex, getTierSummaries } from '../services/indexService.js';

/** `?tier=GOLD` -> 'GOLD'; missing, "ALL" or unknown -> undefined (all tiers). */
function parseTier(value: unknown): string | undefined {
  const tier = String(value ?? '').toUpperCase();
  return (ALL_TIERS as string[]).includes(tier) ? tier : undefined;
}

export function createApiRouter(collector: Collector | null, riot: RiotClient | null) {
  const router = Router();

  router.get('/index', (req, res) => {
    res.json(getLiveIndex(parseTier(req.query.tier)));
  });

  router.get('/tiers', (_req, res) => {
    res.json(getTierSummaries());
  });

  router.get('/history', (req, res) => {
    const hours = Math.min(Number(req.query.hours ?? 24) || 24, 24 * 7);
    res.json(getHistory(hours, hours > 48 ? 120 : 30, parseTier(req.query.tier)));
  });

  router.get('/hourly', (req, res) => {
    res.json(getHourlyProfile(parseTier(req.query.tier)));
  });

  router.get('/status', (_req, res) => {
    res.json({
      region: 'EUW',
      keyConfigured: Boolean(config.riotApiKey),
      collector: collector?.stats ?? null,
      backfill: collector?.backfill.progress() ?? null,
      requestCount: riot?.requestCount ?? 0,
      lastError: riot?.lastError ?? null,
      playersTracked: countPlayers(),
      matchesTotal: countMatches(),
      matchesLastHour: countMatchesSince(Date.now() - 3600_000),
      rawMatches: rawStats(), // full Riot matches kept for future signals (count and compressed size)
      pendingSignals: pendingPreview(), // raw values of signals not scored yet, to check their detection early
    });
  });

  return router;
}
