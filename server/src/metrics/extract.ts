import type { MatchRecord } from '../db/matchRepository.js';
import type { Participation } from '../db/participationRepository.js';
import type { MatchDto, ParticipantDto } from '../riot/types.js';

const FEEDER_DEATHS = 10;
const AFK_TIME_RATIO = 0.85; // left the game before 85% of its duration

/** A player who left early or barely played (no damage, no farm). */
function isAfk(p: ParticipantDto, durationS: number): boolean {
  if (p.timePlayed < durationS * AFK_TIME_RATIO) return true;
  return durationS > 15 * 60 && p.totalDamageDealtToChampions < 1000 && p.totalMinionsKilled < 20;
}

/**
 * A player who left or stayed AFK. Riot counts the whole game in `timePlayed` even for a leaver,
 * so we look at what an absent player cannot do: gain levels (XP comes from being near fights and
 * minions) and spend gold (gold keeps coming in passively, but nobody buys anything).
 */
function isLeaver(p: ParticipantDto, players: ParticipantDto[], durationS: number): boolean {
  if (durationS < 10 * 60) return false;
  const others = players.filter((o) => o !== p);
  const avgLevel = others.reduce((s, o) => s + o.champLevel, 0) / others.length;
  if (p.champLevel <= avgLevel - 5) return true;
  if (p.goldEarned > 3000 && p.goldSpent < p.goldEarned * 0.4) return true;
  return durationS > 15 * 60 && p.totalDamageDealtToChampions < 1000 && p.totalMinionsKilled < 20;
}

/**
 * Sold their items: 5+ of the 6 item slots empty at the end of a 20+ min game (trinket not counted).
 * Fewer is normal: a finished item costs ~3000 gold, so 3 items and 3 empty slots at 25 min is a
 * regular (often losing) build. Checked on real games: 3-4 empty slots were ordinary builds,
 * while 5-6 were players who had spent all their gold and ended with an empty inventory.
 */
function soldItems(p: ParticipantDto, durationS: number): boolean {
  if (durationS < 20 * 60) return false;
  const slots = [p.item0, p.item1, p.item2, p.item3, p.item4, p.item5];
  return slots.filter((item) => !item).length >= 5;
}

/**
 * Pings aimed at teammates more than at the game: on real games, losing teams use them more than winning
 * ones ("?" x1.12, ward ping x1.17), while communication pings are used evenly or more by winners.
 */
const AGGRESSIVE_PING_FIELDS = ['enemyMissingPings', 'enemyVisionPings'] as const;
// Every other ping type, for the ping spam signal (so no ping is counted by both signals).
const PING_FIELDS = [
  'allInPings', 'assistMePings', 'baitPings', 'basicPings', 'commandPings', 'dangerPings', 'getBackPings',
  'holdPings', 'needVisionPings', 'onMyWayPings', 'pushPings', 'retreatPings', 'visionClearedPings',
] as const;
const pingCount = (p: ParticipantDto) => PING_FIELDS.reduce((s, f) => s + (p[f] ?? 0), 0);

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
  // "?" (enemyMissing) and ward (enemyVision) pings, the passive-aggressive ones when aimed at a teammate.
  const flamePings = players.reduce((sum, p) => sum + AGGRESSIVE_PING_FIELDS.reduce((s, f) => s + (p[f] ?? 0), 0), 0);

  const leavers = remake ? [] : players.filter((p) => isLeaver(p, players, durationS));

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
    leavers: leavers.length,
    // A leaver's slots are empty because they never shopped, not because they sold anything.
    itemSellers: players.filter((p) => !leavers.includes(p) && soldItems(p, durationS)).length,
    // Every player counts: several players can tilt in the same game.
    pingsPerMin: players.reduce((s, p) => s + pingCount(p), 0) / durationMin,
    streakKnown: 0, // filled in later, once the players' previous games are known (collector/history.ts)
    streakTilted: 0,
  };
}

/** Who won, for each player: used to follow runs of losses. */
export function extractParticipations(match: MatchDto): Participation[] {
  const { info } = match;
  return info.participants
    .filter((p) => p.puuid)
    .map((p) => ({
      matchId: match.metadata.matchId,
      puuid: p.puuid,
      gameStartMs: info.gameStartTimestamp,
      gameEndMs: info.gameEndTimestamp,
      win: p.win,
    }));
}
