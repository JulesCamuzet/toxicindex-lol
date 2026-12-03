import { config } from '../config.js';
import { countMatchesByTierSince, matchExists } from '../db/matchRepository.js';
import { markActive, markBackfilled, markPolled, nextPlayerToBackfill } from '../db/playerRepository.js';
import type { RiotClient } from '../riot/riotClient.js';
import { ALL_TIERS } from '../riot/types.js';
import { fetchMatchIds } from './fetchMatchIds.js';
import { storeMatch } from './storeMatch.js';
import { recordHistory } from './history.js';

export interface TierProgress {
  tier: string;
  have: number;
  target: number;
  exhausted: boolean; // no player left to fetch history from
}

export interface BackfillProgress {
  done: boolean;
  percent: number;
  have: number;
  target: number;
  etaSeconds: number | null;
  tiers: TierProgress[];
}

/**
 * Fills the last 48h of games for every tier, so baselines exist from the start.
 * Already-stored games count, so a restart resumes where it stopped.
 */
export class Backfill {
  private exhausted = new Set<string>();
  private startedAt: number | null = null;
  private fetched = 0;

  constructor(private readonly riot: RiotClient) {}

  /** New players arrived (pool refresh): exhausted tiers may have history to fetch again. */
  resetExhausted() {
    this.exhausted.clear();
  }

  progress(): BackfillProgress {
    const counts = countMatchesByTierSince(Date.now() - config.backfill.lookbackMs);
    const target = config.backfill.targetPerTier;
    const tiers = ALL_TIERS.map((tier) => ({
      tier,
      have: Math.min(counts[tier] ?? 0, target),
      target,
      exhausted: this.exhausted.has(tier),
    }));
    // An exhausted tier counts as complete: we cannot do better with the current pool.
    const effective = tiers.map((t) => (t.exhausted ? t.target : t.have));
    const have = effective.reduce((a, b) => a + b, 0);
    const total = tiers.length * target;
    const remaining = total - have;

    let etaSeconds: number | null = null;
    if (this.startedAt && this.fetched > 0) {
      const perMatchMs = (Date.now() - this.startedAt) / this.fetched;
      etaSeconds = Math.round((remaining * perMatchMs) / 1000);
    }

    return { done: remaining <= 0, percent: (have / total) * 100, have, target: total, etaSeconds, tiers };
  }

  /** Fetch the 48h history of one player from the least filled tier. */
  async step() {
    this.startedAt ??= Date.now();
    const next = this.progress()
      .tiers.filter((t) => !t.exhausted && t.have < t.target)
      .sort((a, b) => a.have - b.have)[0];
    if (!next) return;

    const player = nextPlayerToBackfill(next.tier);
    if (!player) {
      this.exhausted.add(next.tier);
      console.log(`[backfill] ${next.tier}: no more players, stopping at ${next.have} games`);
      return;
    }

    const now = Date.now();
    const since = Math.floor((now - config.backfill.lookbackMs) / 1000);
    const ids = await fetchMatchIds(this.riot, player, since, config.backfill.matchesPerPlayer);
    if (!ids) return;
    markBackfilled(player.puuid);
    markPolled(player.puuid, now); // live polling continues from here
    if (ids.length > 0) markActive(player.puuid, now);

    let added = 0;
    for (const id of ids) {
      if (matchExists(id)) continue;
      const match = await this.riot.getMatch(id);
      if (match.info.queueId !== config.queueId) continue;
      storeMatch(match, next.tier);
      this.fetched++;
      added++;
    }
    recordHistory(player, since * 1000, ids, config.backfill.matchesPerPlayer);
    console.log(
      `[backfill] ${next.tier}: player ${player.puuid.slice(0, 8)}… had ${ids.length} games in 48h, ${added} new` +
        ` (tier ${next.have + added}/${next.target})`,
    );
  }
}
