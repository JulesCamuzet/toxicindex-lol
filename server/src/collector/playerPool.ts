import { config } from '../config.js';
import { trimTier, upsertPlayers } from '../db/playerRepository.js';
import { RiotApiError, type RiotClient } from '../riot/riotClient.js';
import { ALL_TIERS, APEX_TIERS, DIVISIONS, type Tier } from '../riot/types.js';

const pick = <T>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)];

function sample<T>(items: T[], n: number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
}

/**
 * Refresh the set of players we follow: a random slice of each tier, so the index
 * reflects the whole ladder and not only high elo. One request per tier.
 */
export async function refreshPlayerPool(riot: RiotClient) {
  for (const tier of ALL_TIERS) {
    try {
      const puuids = await fetchTierPuuids(riot, tier);
      upsertPlayers(sample(puuids, config.collector.playersPerTier), tier);
      trimTier(tier, config.collector.maxPlayersPerTier);
    } catch (err) {
      // A rejected key will fail for every tier: let the collector stop instead of retrying forever.
      if (err instanceof RiotApiError && (err.status === 401 || err.status === 403)) throw err;
      console.warn(`[pool] could not refresh ${tier}:`, (err as Error).message);
    }
  }
}

async function fetchTierPuuids(riot: RiotClient, tier: Tier): Promise<string[]> {
  if (APEX_TIERS.includes(tier)) {
    const league = await riot.getApexLeague(tier);
    return league.entries.map((e) => e.puuid).filter(Boolean);
  }
  // Pages beyond the first one are a cheap way to avoid always sampling the same players.
  const entries = await riot.getLeagueEntries(tier, pick(DIVISIONS), 1 + Math.floor(Math.random() * 3));
  return entries.map((e) => e.puuid).filter(Boolean);
}
