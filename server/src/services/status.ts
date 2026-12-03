import type { Collector } from '../collector/collector.js';
import { config } from '../config.js';
import { countMatches, countMatchesSince } from '../db/matchRepository.js';
import { countPlayers } from '../db/playerRepository.js';
import { rawStats } from '../db/rawRepository.js';
import { pendingPreview } from '../metrics/pendingPreview.js';
import type { RiotClient } from '../riot/riotClient.js';

/** Collector and database state, shown in the status strip and the backfill progress bar. */
export function buildStatus(collector: Collector | null, riot: RiotClient | null) {
  return {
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
  };
}
