import { insertMatch } from '../db/matchRepository.js';
import { insertParticipations } from '../db/participationRepository.js';
import { saveRawMatch } from '../db/rawRepository.js';
import { touchPlayers } from '../db/playerRepository.js';
import { notifyDataChanged } from '../live/dataEvents.js';
import { extractMatch, extractParticipations } from '../metrics/extract.js';
import type { MatchDto } from '../riot/types.js';

/**
 * Store a match and refresh its participants in the player pool. Players from the ladder are often
 * inactive (a request for zero games); players found in a fresh match are active by definition.
 */
export function storeMatch(match: MatchDto, tier: string) {
  saveRawMatch(match, tier);
  insertMatch(extractMatch(match, tier));
  insertParticipations(extractParticipations(match));
  touchPlayers(
    match.info.participants.map((p) => p.puuid).filter(Boolean),
    tier,
    match.info.gameEndTimestamp,
  );
  notifyDataChanged();
}
