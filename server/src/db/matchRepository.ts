import { db } from './database.js';

/** One analysed match, as stored in the database. */
export interface MatchRecord {
  matchId: string;
  tier: string;
  gameStartMs: number;
  gameEndMs: number;
  durationS: number;
  remake: boolean;
  earlySurrender: boolean; // surrendered before 25 minutes (FF15 / FF20)
  afkPlayers: number;
  feeders: number; // legacy, no longer scored
  deathsPerMin: number;
  flamePingsPerMin: number; // aggressive pings ("?" and ward) per minute, all players
  stomp: number; // |gold diff| / total gold, 0 = even game
  isDemo: boolean;
  // Signals added later: null for games stored before they existed.
  leavers: number | null;
  itemSellers: number | null;
  pingsPerMin: number | null; // all players together, "?" pings excluded
  streakKnown: number | null;
  streakTilted: number | null;
}

const insertStmt = db.prepare(`
  INSERT OR IGNORE INTO matches (match_id, tier, game_start_ms, game_end_ms, duration_s, remake, early_surrender,
    afk_players, feeders, deaths_per_min, flame_pings_per_min, stomp, is_demo,
    leavers, item_sellers, pings_per_min, streak_known, streak_tilted)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const upsertStmt = db.prepare(`
  INSERT INTO matches (match_id, tier, game_start_ms, game_end_ms, duration_s, remake, early_surrender,
    afk_players, feeders, deaths_per_min, flame_pings_per_min, stomp, is_demo,
    leavers, item_sellers, pings_per_min, streak_known, streak_tilted)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0)
  ON CONFLICT(match_id) DO UPDATE SET
    remake = excluded.remake, early_surrender = excluded.early_surrender, afk_players = excluded.afk_players,
    feeders = excluded.feeders, deaths_per_min = excluded.deaths_per_min,
    flame_pings_per_min = excluded.flame_pings_per_min, stomp = excluded.stomp, leavers = excluded.leavers,
    item_sellers = excluded.item_sellers, pings_per_min = excluded.pings_per_min,
    streak_known = COALESCE(streak_known, 0), streak_tilted = COALESCE(streak_tilted, 0)
`);

/** Insert, or recompute the signals of an existing game (its run-of-losses counters are kept). */
export function upsertMatch(m: MatchRecord) {
  upsertStmt.run(
    m.matchId, m.tier, m.gameStartMs, m.gameEndMs, m.durationS, Number(m.remake), Number(m.earlySurrender),
    m.afkPlayers, m.feeders, m.deathsPerMin, m.flamePingsPerMin, m.stomp, Number(m.isDemo),
    m.leavers, m.itemSellers, m.pingsPerMin,
  );
}

export function insertMatch(m: MatchRecord) {
  insertStmt.run(
    m.matchId, m.tier, m.gameStartMs, m.gameEndMs, m.durationS, Number(m.remake), Number(m.earlySurrender),
    m.afkPlayers, m.feeders, m.deathsPerMin, m.flamePingsPerMin, m.stomp, Number(m.isDemo),
    m.leavers, m.itemSellers, m.pingsPerMin, m.streakKnown, m.streakTilted,
  );
}

const existsStmt = db.prepare('SELECT 1 FROM matches WHERE match_id = ?');
export const matchExists = (matchId: string) => existsStmt.get(matchId) !== undefined;

type Row = Record<string, number | string | null>;
const nullable = (v: number | string | null | undefined) => (v === null || v === undefined ? null : Number(v));

const toRecord = (r: Row): MatchRecord => ({
  matchId: String(r.match_id),
  tier: String(r.tier),
  gameStartMs: Number(r.game_start_ms),
  gameEndMs: Number(r.game_end_ms),
  durationS: Number(r.duration_s),
  remake: r.remake === 1,
  earlySurrender: r.early_surrender === 1,
  afkPlayers: Number(r.afk_players),
  feeders: Number(r.feeders),
  deathsPerMin: Number(r.deaths_per_min),
  flamePingsPerMin: Number(r.flame_pings_per_min),
  stomp: Number(r.stomp),
  isDemo: r.is_demo === 1,
  leavers: nullable(r.leavers),
  itemSellers: nullable(r.item_sellers),
  pingsPerMin: nullable(r.pings_per_min),
  streakKnown: nullable(r.streak_known),
  streakTilted: nullable(r.streak_tilted),
});

const rangeStmt = db.prepare('SELECT * FROM matches WHERE game_end_ms > ? AND game_end_ms <= ? ORDER BY game_end_ms');
const rangeTierStmt = db.prepare(
  'SELECT * FROM matches WHERE game_end_ms > ? AND game_end_ms <= ? AND tier = ? ORDER BY game_end_ms',
);

/** Matches that ended in (fromMs, toMs], optionally restricted to one tier. */
export function getMatchesBetween(fromMs: number, toMs: number, tier?: string): MatchRecord[] {
  const rows = tier ? rangeTierStmt.all(fromMs, toMs, tier) : rangeStmt.all(fromMs, toMs);
  return (rows as Row[]).map(toRecord);
}

export function countMatchesSince(fromMs: number): number {
  const row = db.prepare('SELECT COUNT(*) AS n FROM matches WHERE game_end_ms > ?').get(fromMs) as Row;
  return Number(row.n);
}

/** Number of matches per tier that ended after `fromMs`. */
export function countMatchesByTierSince(fromMs: number): Record<string, number> {
  const rows = db
    .prepare('SELECT tier, COUNT(*) AS n FROM matches WHERE game_end_ms > ? GROUP BY tier')
    .all(fromMs) as { tier: string; n: number }[];
  return Object.fromEntries(rows.map((r) => [r.tier, Number(r.n)]));
}

/** End time of the oldest game that carries the signals added later (they all arrived together), or null. */
export function oldestMatchWithNewSignals(): number | null {
  const row = db.prepare('SELECT MIN(game_end_ms) AS t FROM matches WHERE leavers IS NOT NULL').get() as Row;
  return nullable(row.t);
}

/** Count one more known run of games in a match, and whether it followed 3 losses in a row. */
export function addStreakToMatch(matchId: string, tilted: boolean) {
  db.prepare(
    `UPDATE matches SET streak_known = COALESCE(streak_known, 0) + 1,
       streak_tilted = COALESCE(streak_tilted, 0) + ? WHERE match_id = ?`,
  ).run(Number(tilted), matchId);
}

export function countMatches(): number {
  return Number((db.prepare('SELECT COUNT(*) AS n FROM matches').get() as Row).n);
}

export function deleteDemoMatches() {
  db.prepare('DELETE FROM matches WHERE is_demo = 1').run();
}
