import { db } from './database.js';

export interface PlayerRecord {
  puuid: string;
  tier: string;
  lastPolledMs: number;
  historySinceMs: number; // 0 = unknown
}

type PlayerRow = { puuid: string; tier: string; last_polled_ms: number; history_since_ms: number };
const toRecord = (row: PlayerRow | undefined): PlayerRecord | undefined =>
  row && { puuid: row.puuid, tier: row.tier, lastPolledMs: row.last_polled_ms, historySinceMs: row.history_since_ms };

/** Players sampled from the ladder. Their activity is unknown until they are polled. */
export function upsertPlayers(puuids: string[], tier: string) {
  const stmt = db.prepare(
    'INSERT INTO players (puuid, tier, added_ms) VALUES (?, ?, ?) ON CONFLICT(puuid) DO UPDATE SET tier = excluded.tier',
  );
  const now = Date.now();
  for (const puuid of puuids) stmt.run(puuid, tier, now);
}

/**
 * Players seen in a match that ended at `activeAtMs`: added if new (inheriting the tier of the player
 * who led to the match, since matchmaking keeps levels close), and their last activity is refreshed.
 * Existing players keep their tier.
 */
export function touchPlayers(puuids: string[], tier: string, activeAtMs: number) {
  const stmt = db.prepare(
    `INSERT INTO players (puuid, tier, added_ms, last_active_ms) VALUES (?, ?, ?, ?)
     ON CONFLICT(puuid) DO UPDATE SET last_active_ms = MAX(last_active_ms, excluded.last_active_ms)`,
  );
  const now = Date.now();
  for (const puuid of puuids) stmt.run(puuid, tier, now, activeAtMs);
}

/** The player just showed new games: they are active now. */
export function markActive(puuid: string, atMs: number) {
  db.prepare('UPDATE players SET last_active_ms = MAX(last_active_ms, ?) WHERE puuid = ?').run(atMs, puuid);
}

export function markPolled(puuid: string, atMs: number) {
  db.prepare('UPDATE players SET last_polled_ms = ? WHERE puuid = ?').run(atMs, puuid);
}

export function markBackfilled(puuid: string) {
  db.prepare('UPDATE players SET backfilled = 1 WHERE puuid = ?').run(puuid);
}

/**
 * Next player to poll for new games: recently active players first (they are the ones who
 * produce games), then whoever has waited the longest since their last poll.
 */
export function nextPlayerToPoll(tier: string, activeSinceMs: number): PlayerRecord | undefined {
  const row = db
    .prepare(
      `SELECT puuid, tier, last_polled_ms, history_since_ms FROM players WHERE tier = ?
       ORDER BY CASE WHEN last_active_ms > ? THEN 0 ELSE 1 END, last_polled_ms ASC LIMIT 1`,
    )
    .get(tier, activeSinceMs) as PlayerRow | undefined;
  return toRecord(row);
}

/** A player whose 48h history has not been fetched yet, most recently active (then added) first. */
export function nextPlayerToBackfill(tier: string): PlayerRecord | undefined {
  const row = db
    .prepare(
      `SELECT puuid, tier, last_polled_ms, history_since_ms FROM players WHERE tier = ? AND backfilled = 0
       ORDER BY last_active_ms DESC, added_ms DESC LIMIT 1`,
    )
    .get(tier) as PlayerRow | undefined;
  return toRecord(row);
}

export interface PruneOptions {
  inactiveBeforeMs: number; // polled players with no game since then are dropped
  unpolledBeforeMs: number; // never-polled players added before then are dropped
  maxPerTier: number;
}

/** Renew the pool: drop inactive players, then cap each tier keeping the most recently active. */
export function prunePlayers(o: PruneOptions): { inactive: number; stale: number; capped: number } {
  const inactive = db
    .prepare('DELETE FROM players WHERE last_polled_ms > 0 AND last_active_ms < ?')
    .run(o.inactiveBeforeMs).changes;
  const stale = db
    .prepare('DELETE FROM players WHERE last_polled_ms = 0 AND last_active_ms = 0 AND added_ms < ?')
    .run(o.unpolledBeforeMs).changes;
  const capped = db
    .prepare(
      `DELETE FROM players WHERE puuid IN (
         SELECT puuid FROM (
           SELECT puuid, ROW_NUMBER() OVER (PARTITION BY tier ORDER BY last_active_ms DESC, added_ms DESC) AS rank
           FROM players
         ) WHERE rank > ?
       )`,
    )
    .run(o.maxPerTier).changes;
  return { inactive: Number(inactive), stale: Number(stale), capped: Number(capped) };
}

export function countPlayers(): number {
  return Number((db.prepare('SELECT COUNT(*) AS n FROM players').get() as { n: number }).n);
}

export function deletePlayer(puuid: string) {
  db.prepare('DELETE FROM players WHERE puuid = ?').run(puuid);
}

export function deleteAllPlayers() {
  db.prepare('DELETE FROM players').run();
}

export function setHistorySince(puuid: string, sinceMs: number) {
  db.prepare('UPDATE players SET history_since_ms = ? WHERE puuid = ?').run(sinceMs, puuid);
}
