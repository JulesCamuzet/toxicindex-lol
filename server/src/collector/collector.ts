import { config } from '../config.js';
import { countMatchesByTierSince, matchExists } from '../db/matchRepository.js';
import { countPlayers, markActive, markPolled, nextPlayerToPoll, prunePlayers } from '../db/playerRepository.js';
import { pruneParticipations } from '../db/participationRepository.js';
import { pruneRawMatches } from '../db/rawRepository.js';
import { RiotApiError, type RiotClient } from '../riot/riotClient.js';
import { ALL_TIERS } from '../riot/types.js';
import { sleep } from '../utils.js';
import { Backfill } from './backfill.js';
import { fetchMatchIds } from './fetchMatchIds.js';
import { recordHistory } from './history.js';
import { resetPlayersIfKeyChanged } from './keyChange.js';
import { refreshPlayerPool } from './playerPool.js';
import { storeMatch } from './storeMatch.js';

export interface CollectorStats {
  running: boolean;
  startedAt: number | null;
  matchesCollected: number;
  playersPolled: number;
  lastMatchAt: number | null;
}

/**
 * Endless loop. First fills 48h of history per tier (backfill), then polls players for
 * new games, always picking the tier with the fewest recent games to keep tiers balanced.
 * Throughput is bounded by the rate limiter only.
 */
export class Collector {
  readonly stats: CollectorStats = {
    running: false,
    startedAt: null,
    matchesCollected: 0,
    playersPolled: 0,
    lastMatchAt: null,
  };
  readonly backfill: Backfill;
  private lastPoolRefresh = 0;
  private lastMaintenance = 0;

  constructor(
    private readonly riot: RiotClient,
    apiKey: string,
  ) {
    this.backfill = new Backfill(riot);
    resetPlayersIfKeyChanged(apiKey);
  }

  start() {
    if (this.stats.running) return;
    this.stats.running = true;
    this.stats.startedAt = Date.now();
    void this.loop();
  }

  stop() {
    this.stats.running = false;
  }

  private async loop() {
    while (this.stats.running) {
      try {
        await this.tick();
      } catch (err) {
        if (err instanceof RiotApiError && (err.status === 401 || err.status === 403)) {
          console.error('[collector] API key rejected (expired?). Stopping. Update RIOT_API_KEY and restart.');
          this.stop();
          return;
        }
        console.warn('[collector]', (err as Error).message);
        await sleep(config.collector.idleDelayMs);
      }
    }
  }

  private async tick() {
    if (Date.now() - this.lastPoolRefresh > config.collector.poolRefreshMs || countPlayers() === 0) {
      console.log('[collector] refreshing player pool');
      await refreshPlayerPool(this.riot);
      this.backfill.resetExhausted();
      this.lastPoolRefresh = Date.now();
    }

    if (Date.now() - this.lastMaintenance > config.collector.maintenanceMs) {
      this.prunePool();
      this.lastMaintenance = Date.now();
    }

    if (!this.backfill.progress().done) {
      await this.backfill.step();
      return;
    }
    await this.pollLive();
  }

  /** Drop players who stopped playing so the pool keeps renewing itself over time. */
  private prunePool() {
    const now = Date.now();
    // Win/loss rows only serve runs of losses inside the baseline window: a week is plenty.
    pruneParticipations(now - 7 * 24 * 3_600_000);
    pruneRawMatches(now - config.collector.rawRetentionMs);
    const removed = prunePlayers({
      inactiveBeforeMs: now - config.collector.inactiveAfterMs,
      unpolledBeforeMs: now - config.collector.unpolledTtlMs,
      maxPerTier: config.collector.maxPlayersPerTier,
    });
    console.log(
      `[collector] pool pruned: ${removed.inactive} inactive, ${removed.stale} never polled, ` +
        `${removed.capped} over cap · ${countPlayers()} players left`,
    );
  }

  /** The tier with the fewest games in the live window (and someone to poll) goes next. */
  private pickPlayer() {
    const counts = countMatchesByTierSince(Date.now() - config.index.windowMs);
    const tiers = [...ALL_TIERS].sort((a, b) => (counts[a] ?? 0) - (counts[b] ?? 0));
    for (const tier of tiers) {
      const player = nextPlayerToPoll(tier, Date.now() - config.collector.inactiveAfterMs);
      if (player) return { tier, player };
    }
    return null;
  }

  private async pollLive() {
    const next = this.pickPlayer();
    if (!next) {
      await sleep(config.collector.idleDelayMs);
      return;
    }
    const { tier, player } = next;

    const now = Date.now();
    const since = player.lastPolledMs || now - config.collector.firstLookbackMs;
    const ids = await fetchMatchIds(this.riot, player, Math.floor(since / 1000), config.collector.matchesPerPoll);
    if (!ids) return;
    markPolled(player.puuid, now);
    if (ids.length > 0) markActive(player.puuid, now);
    this.stats.playersPolled++;

    for (const id of ids) {
      if (matchExists(id)) continue;
      const match = await this.riot.getMatch(id);
      if (match.info.queueId !== config.queueId) continue;
      storeMatch(match, tier);
      this.stats.matchesCollected++;
      this.stats.lastMatchAt = match.info.gameEndTimestamp;
    }

    recordHistory(player, since, ids, config.collector.matchesPerPoll);
    if (ids.length === 0) await sleep(250); // avoid a hot loop when nobody played
  }
}
