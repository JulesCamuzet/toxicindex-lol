import { db } from './database.js';

export interface PlayerRecord {
  puuid: string;
  tier: string;
  lastPolledMs: number;
}

export function upsertPlayers(puuids: string[], tier: string) {
  const stmt = db.prepare(
    'INSERT INTO players (puuid, tier, added_ms) VALUES (?, ?, ?) ON CONFLICT(puuid) DO UPDATE SET tier = excluded.tier',
  );
  const now = Date.now();
  for (const puuid of puuids) stmt.run(puuid, tier, now);
}

/**
 * Add players found in a match (they just played, so they are active). Existing players keep their tier.
 * Matchmaking puts them roughly at the same level, so they inherit the tier of the player who led to the match.
 */
export function addPlayersIfMissing(puuids: string[], tier: string) {
  const stmt = db.prepare('INSERT OR IGNORE INTO players (puuid, tier, added_ms) VALUES (?, ?, ?)');
  const now = Date.now();
  for (const puuid of puuids) stmt.run(puuid, tier, now);
}

/** Keep only the `keep` most recently added players of a tier. */
export function trimTier(tier: string, keep: number) {
  db.prepare(
    `DELETE FROM players WHERE tier = ? AND puuid NOT IN (
       SELECT puuid FROM players WHERE tier = ? ORDER BY added_ms DESC LIMIT ?)`,
  ).run(tier, tier, keep);
}

/** The player of a tier that has waited the longest since its last poll. */
export function nextPlayerToPoll(tier: string): PlayerRecord | undefined {
  const row = db
    .prepare('SELECT puuid, tier, last_polled_ms FROM players WHERE tier = ? ORDER BY last_polled_ms ASC LIMIT 1')
    .get(tier) as { puuid: string; tier: string; last_polled_ms: number } | undefined;
  return row && { puuid: row.puuid, tier: row.tier, lastPolledMs: row.last_polled_ms };
}

export function markPolled(puuid: string, atMs: number) {
  db.prepare('UPDATE players SET last_polled_ms = ? WHERE puuid = ?').run(atMs, puuid);
}

export function countPlayers(): number {
  return Number((db.prepare('SELECT COUNT(*) AS n FROM players').get() as { n: number }).n);
}

/**
 * A player of the tier whose recent history has not been fetched yet.
 * Most recently added first: players found in fresh matches are active, ladder ones often are not.
 */
export function nextPlayerToBackfill(tier: string): PlayerRecord | undefined {
  const row = db
    .prepare(
      'SELECT puuid, tier, last_polled_ms FROM players WHERE tier = ? AND backfilled = 0 ORDER BY added_ms DESC LIMIT 1',
    )
    .get(tier) as { puuid: string; tier: string; last_polled_ms: number } | undefined;
  return row && { puuid: row.puuid, tier: row.tier, lastPolledMs: row.last_polled_ms };
}

export function markBackfilled(puuid: string) {
  db.prepare('UPDATE players SET backfilled = 1 WHERE puuid = ?').run(puuid);
}

export function deletePlayer(puuid: string) {
  db.prepare('DELETE FROM players WHERE puuid = ?').run(puuid);
}

export function deleteAllPlayers() {
  db.prepare('DELETE FROM players').run();
}
