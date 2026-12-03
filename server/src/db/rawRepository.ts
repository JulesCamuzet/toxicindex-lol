import { brotliCompressSync, brotliDecompressSync, constants } from 'node:zlib';
import type { MatchDto } from '../riot/types.js';
import { db } from './database.js';

/**
 * The full match as Riot returned it, compressed. Nothing is lost: a signal added later can be computed
 * from these games right away instead of waiting 48h or downloading them again.
 */
db.exec(`
  CREATE TABLE IF NOT EXISTS match_raw (
    match_id TEXT PRIMARY KEY,
    tier TEXT NOT NULL,
    game_end_ms INTEGER NOT NULL,
    data BLOB NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_match_raw_end ON match_raw (game_end_ms);
`);

const BROTLI = { params: { [constants.BROTLI_PARAM_QUALITY]: 6 } };

export function saveRawMatch(match: MatchDto, tier: string) {
  const data = brotliCompressSync(Buffer.from(JSON.stringify(match)), BROTLI);
  db.prepare('INSERT OR IGNORE INTO match_raw (match_id, tier, game_end_ms, data) VALUES (?, ?, ?, ?)').run(
    match.metadata.matchId,
    tier,
    match.info.gameEndTimestamp,
    data,
  );
}

/** Calls `fn` for every stored raw match, oldest first, without loading them all in memory. */
export function forEachRawMatch(fn: (match: MatchDto, tier: string) => void) {
  const rows = db.prepare('SELECT tier, data FROM match_raw ORDER BY game_end_ms').iterate() as Iterable<{
    tier: string;
    data: Uint8Array;
  }>;
  for (const row of rows) fn(JSON.parse(brotliDecompressSync(row.data).toString()), row.tier);
}

export function pruneRawMatches(beforeMs: number) {
  db.prepare('DELETE FROM match_raw WHERE game_end_ms < ?').run(beforeMs);
}

export function rawStats() {
  return db.prepare('SELECT COUNT(*) AS games, COALESCE(SUM(LENGTH(data)), 0) AS bytes FROM match_raw').get() as {
    games: number;
    bytes: number;
  };
}
