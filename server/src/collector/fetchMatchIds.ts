import { deletePlayer, type PlayerRecord } from '../db/playerRepository.js';
import { RiotApiError, type RiotClient } from '../riot/riotClient.js';

/**
 * Match list of a player, or null when Riot rejects this PUUID (400/404: unknown or encrypted
 * for another app). The player is then dropped, so the collector never loops on it.
 */
export async function fetchMatchIds(
  riot: RiotClient,
  player: PlayerRecord,
  sinceSec: number,
  count: number,
): Promise<string[] | null> {
  try {
    return await riot.getMatchIds(player.puuid, sinceSec, count);
  } catch (err) {
    if (err instanceof RiotApiError && (err.status === 400 || err.status === 404)) {
      deletePlayer(player.puuid);
      console.warn(`[collector] dropped player ${player.puuid.slice(0, 8)}… (Riot ${err.status})`);
      return null;
    }
    throw err;
  }
}
