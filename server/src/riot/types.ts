// Minimal subset of the Riot API DTOs we actually use.

export type Tier =
  | 'IRON' | 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM' | 'EMERALD' | 'DIAMOND'
  | 'MASTER' | 'GRANDMASTER' | 'CHALLENGER';

export const DIVISION_TIERS: Tier[] = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND'];
export const APEX_TIERS: Tier[] = ['MASTER', 'GRANDMASTER', 'CHALLENGER'];
export const ALL_TIERS: Tier[] = [...DIVISION_TIERS, ...APEX_TIERS];
export const DIVISIONS = ['I', 'II', 'III', 'IV'] as const;

export interface LeagueEntryDto {
  puuid: string;
  tier?: Tier;
  rank?: string;
}

export interface LeagueListDto {
  tier: Tier;
  entries: LeagueEntryDto[];
}

export interface ParticipantDto {
  puuid: string;
  teamId: number;
  kills: number;
  deaths: number;
  assists: number;
  goldEarned: number;
  timePlayed: number;
  totalDamageDealtToChampions: number;
  totalMinionsKilled: number;
  gameEndedInSurrender: boolean;
  gameEndedInEarlySurrender: boolean;
  win: boolean;
  champLevel: number;
  goldSpent: number;
  neutralMinionsKilled?: number;
  // Item slots at the end of the game (0 = empty); item6 is the trinket.
  item0: number;
  item1: number;
  item2: number;
  item3: number;
  item4: number;
  item5: number;
  // Ping counters (see metrics/extract.ts for how we use them).
  enemyMissingPings?: number;
  baitPings?: number;
  allInPings?: number;
  assistMePings?: number;
  commandPings?: number;
  dangerPings?: number;
  enemyVisionPings?: number;
  getBackPings?: number;
  holdPings?: number;
  needVisionPings?: number;
  onMyWayPings?: number;
  pushPings?: number;
  visionClearedPings?: number;
  retreatPings?: number;
  basicPings?: number;
}

export interface MatchDto {
  metadata: { matchId: string };
  info: {
    gameStartTimestamp: number;
    gameEndTimestamp: number;
    gameDuration: number; // seconds
    queueId: number;
    participants: ParticipantDto[];
  };
}
