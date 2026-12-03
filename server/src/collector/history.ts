import { addStreakToMatch } from '../db/matchRepository.js';
import { getMeta } from '../db/metaRepository.js';
import { getParticipation, insertStreak, previousResults } from '../db/participationRepository.js';
import { setHistorySince, type PlayerRecord } from '../db/playerRepository.js';

/** Queuing again after this many losses in a row counts as a tilted queue. */
export const STREAK_LENGTH = 3;

/**
 * Called once a player's game list has been fetched and stored (`player` as it was before that fetch).
 * 1. Tracks since when all of the player's games are known: a run of losses can only be read without gaps.
 * 2. For each of these games, records whether the player had just lost 3 games in a row.
 */
export function recordHistory(player: PlayerRecord, sinceMs: number, ids: string[], count: number) {
  // Games stored before participations existed have no win/loss rows: history cannot reach past that.
  const floor = Number(getMeta('participations_since') ?? Date.now());

  // The list is complete from `sinceMs`, unless Riot cut it at `count` games: then from the oldest returned.
  let coveredFrom = sinceMs;
  if (ids.length >= count) coveredFrom = getParticipation(player.puuid, ids[ids.length - 1])?.gameStartMs ?? Date.now();

  // It extends what we already knew if it starts no later than the previous fetch.
  const continuous = player.historySinceMs > 0 && player.lastPolledMs > 0 && coveredFrom <= player.lastPolledMs;
  const historySince = Math.max(floor, continuous ? Math.min(player.historySinceMs, coveredFrom) : coveredFrom);
  setHistorySince(player.puuid, historySince);

  for (const id of ids) {
    const game = getParticipation(player.puuid, id);
    if (!game || game.gameStartMs < historySince) continue;
    const previous = previousResults(player.puuid, game.gameStartMs, historySince, STREAK_LENGTH);
    if (previous.length < STREAK_LENGTH) continue; // not enough known games before this one
    const firstWin = previous.indexOf(true);
    const lossesBefore = firstWin === -1 ? STREAK_LENGTH : firstWin;
    if (insertStreak(player.puuid, id, lossesBefore)) addStreakToMatch(id, lossesBefore >= STREAK_LENGTH);
  }
}
