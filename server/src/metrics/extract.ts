import type { MatchRecord } from '../db/matchRepository.js';
import type { MatchDto, ParticipantDto } from '../riot/types.js';

const FEEDER_DEATHS = 10;
const AFK_TIME_RATIO = 0.85; // left the game before 85% of its duration

/** A player who left early or barely played (no damage, no farm). */
function isAfk(p: ParticipantDto, durationS: number): boolean {
  if (p.timePlayed < durationS * AFK_TIME_RATIO) return true;
  return durationS > 15 * 60 && p.totalDamageDealtToChampions < 1000 && p.totalMinionsKilled < 20;
}

/** Death count high enough to look like inting, scaled down for short games. */
function isFeeder(p: ParticipantDto, durationMin: number): boolean {
  return p.deaths >= FEEDER_DEATHS || (p.deaths >= 7 && p.deaths / durationMin >= 0.4);
}

/** Turn a raw Riot match into the handful of numbers the index needs. */
export function extractMatch(match: MatchDto, tier: string): MatchRecord {
  const { info } = match;
  const players = info.participants;
  const durationS = info.gameDuration;
  const durationMin = Math.max(durationS / 60, 1);

  const remake = players.some((p) => p.gameEndedInEarlySurrender);
  const surrendered = players.some((p) => p.gameEndedInSurrender);

  const totalDeaths = players.reduce((sum, p) => sum + p.deaths, 0);
  // "enemyMissingPings" is the "?" ping, the classic passive-aggressive one when aimed at a teammate.
  const flamePings = players.reduce((sum, p) => sum + (p.enemyMissingPings ?? 0), 0);

  const goldByTeam = new Map<number, number>();
  for (const p of players) goldByTeam.set(p.teamId, (goldByTeam.get(p.teamId) ?? 0) + p.goldEarned);
  const [goldA = 0, goldB = 0] = [...goldByTeam.values()];
  const stomp = goldA + goldB > 0 ? Math.abs(goldA - goldB) / (goldA + goldB) : 0;

  return {
    matchId: match.metadata.matchId,
    tier,
    gameStartMs: info.gameStartTimestamp,
    gameEndMs: info.gameEndTimestamp,
    durationS,
    remake,
    earlySurrender: !remake && surrendered && durationS < 25 * 60,
    afkPlayers: players.filter((p) => isAfk(p, durationS)).length,
    feeders: players.filter((p) => isFeeder(p, durationMin)).length,
    deathsPerMin: totalDeaths / durationMin,
    flamePingsPerMin: flamePings / durationMin,
    stomp,
    isDemo: false,
  };
}
