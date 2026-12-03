import { db } from './database.js';

export interface Participation {
  matchId: string;
  puuid: string;
  gameStartMs: number;
  gameEndMs: number;
  win: boolean;
}

const insertStmt = db.prepare(
  'INSERT OR IGNORE INTO participations (match_id, puuid, game_start_ms, game_end_ms, win) VALUES (?, ?, ?, ?, ?)',
);

export function insertParticipations(rows: Participation[]) {
  for (const r of rows) insertStmt.run(r.matchId, r.puuid, r.gameStartMs, r.gameEndMs, Number(r.win));
}

/** This player's game in a given match, if stored. */
export function getParticipation(puuid: string, matchId: string): Participation | undefined {
  const r = db
    .prepare('SELECT * FROM participations WHERE puuid = ? AND match_id = ?')
    .get(puuid, matchId) as Record<string, number | string> | undefined;
  return (
    r && {
      matchId: String(r.match_id),
      puuid: String(r.puuid),
      gameStartMs: Number(r.game_start_ms),
      gameEndMs: Number(r.game_end_ms),
      win: r.win === 1,
    }
  );
}

/** Results of the player's games that ended before `beforeMs` and started after `sinceMs`, newest first. */
export function previousResults(puuid: string, beforeMs: number, sinceMs: number, limit: number): boolean[] {
  const rows = db
    .prepare(
      `SELECT win FROM participations WHERE puuid = ? AND game_end_ms <= ? AND game_start_ms >= ?
       ORDER BY game_end_ms DESC LIMIT ?`,
    )
    .all(puuid, beforeMs, sinceMs, limit) as { win: number }[];
  return rows.map((r) => r.win === 1);
}

/** Record the run of losses before a player's game; false if it was already recorded. */
export function insertStreak(puuid: string, matchId: string, lossesBefore: number): boolean {
  const res = db
    .prepare('INSERT OR IGNORE INTO streaks (puuid, match_id, losses_before) VALUES (?, ?, ?)')
    .run(puuid, matchId, lossesBefore);
  return Number(res.changes) > 0;
}

/** Drop rows too old to matter for any baseline. */
export function pruneParticipations(beforeMs: number) {
  db.prepare('DELETE FROM streaks WHERE match_id IN (SELECT match_id FROM participations WHERE game_end_ms < ?)').run(
    beforeMs,
  );
  db.prepare('DELETE FROM participations WHERE game_end_ms < ?').run(beforeMs);
}
