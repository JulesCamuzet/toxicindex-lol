// Mirrors the server responses (server/src/services/indexService.ts and routes/api.ts).

export interface ComponentScore {
  key: string;
  label: string;
  description: string;
  unit: string;
  weight: number;
  value: number;
  baseline: number; // 48h average for the same tier
  score: number; // 50 = normal
}

export interface LiveIndex {
  score: number | null;
  label: string | null;
  components: ComponentScore[];
  sampleSize: number;
  windowHours: number;
  usualForThisHour: number | null;
  baselineReady: boolean;
  baselineSize: number;
  pendingComponents: PendingComponent[];
  demo: boolean;
  updatedAt: number;
}

/** A signal still collecting history: left out of the score until `readyAt`. */
export interface PendingComponent {
  key: string;
  label: string;
  readyAt: number | null;
}

export interface HistoryPoint {
  t: number;
  score: number | null;
  sampleSize: number;
}

export interface HourlyPoint {
  hour: number;
  score: number | null;
  sampleSize: number;
}

export interface Status {
  region: string;
  keyConfigured: boolean;
  collector: {
    running: boolean;
    startedAt: number | null;
    matchesCollected: number;
    playersPolled: number;
    lastMatchAt: number | null;
  } | null;
  backfill: BackfillProgress | null;
  requestCount: number;
  lastError: string | null;
  playersTracked: number;
  matchesTotal: number;
  matchesLastHour: number;
}

export const TIERS = [
  'IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND', 'MASTER', 'GRANDMASTER', 'CHALLENGER',
] as const;
export type Tier = (typeof TIERS)[number];
/** 'ALL' means no tier filter. */
export type TierFilter = Tier | 'ALL';

export interface TierSummary {
  tier: Tier;
  score: number | null;
  sampleSize: number;
}

export interface BackfillProgress {
  done: boolean;
  percent: number;
  have: number;
  target: number;
  etaSeconds: number | null;
  tiers: { tier: Tier; have: number; target: number; exhausted: boolean }[];
}
