import { config } from '../config.js';
import { getMatchesBetween, type MatchRecord } from '../db/matchRepository.js';
import { componentStatus, type PendingComponent } from '../metrics/componentStatus.js';
import { scoreMatches, type ComponentScore } from '../metrics/score.js';
import { ALL_TIERS } from '../riot/types.js';
import { hourInZone } from '../utils.js';
import { getBaseline } from './baseline.js';

const HOUR = 3600_000;

// Every function takes an optional tier: scores are always relative to that tier's own 48h baseline.

export interface LiveIndex {
  score: number | null;
  label: string | null;
  components: ComponentScore[];
  sampleSize: number;
  windowHours: number;
  usualForThisHour: number | null; // typical score at this hour of day
  baselineReady: boolean;
  baselineSize: number; // games in the 48h baseline
  pendingComponents: PendingComponent[]; // signals still collecting history, not in the score yet
  demo: boolean;
  updatedAt: number;
}

export function getLiveIndex(tier?: string): LiveIndex {
  const now = Date.now();
  const baseline = getBaseline(tier);

  let windowMs = config.index.windowMs;
  let matches = getMatchesBetween(now - windowMs, now, tier);
  if (matches.length < config.index.minSample) {
    windowMs = config.index.extendedWindowMs;
    matches = getMatchesBetween(now - windowMs, now, tier);
  }

  const usual = getHourlyProfile(tier).find((h) => h.hour === hourInZone(now, config.timeZone));
  const base = {
    sampleSize: matches.length,
    windowHours: windowMs / HOUR,
    usualForThisHour: usual?.score ?? null,
    baselineReady: baseline.ready,
    baselineSize: baseline.sampleSize,
    pendingComponents: componentStatus().pending,
    demo: matches.some((m) => m.isDemo),
    updatedAt: matches.at(-1)?.gameEndMs ?? now,
  };

  if (!baseline.ready || matches.length < config.index.minScoreSample) {
    return { ...base, score: null, label: null, components: [] };
  }
  return { ...base, ...scoreMatches(matches, baseline.baselines) };
}

export interface HistoryPoint {
  t: number;
  score: number | null;
  sampleSize: number;
}

/** Score over a sliding window, sampled every `stepMin` minutes. */
export function getHistory(hours = 24, stepMin = 30, tier?: string): HistoryPoint[] {
  const baseline = getBaseline(tier);
  const step = stepMin * 60_000;
  const end = Math.floor(Date.now() / step) * step;
  const start = end - hours * HOUR;
  const all = getMatchesBetween(start - config.index.windowMs, end, tier);

  const points: HistoryPoint[] = [];
  for (let t = start; t <= end; t += step) {
    const slice = all.filter((m) => m.gameEndMs > t - config.index.windowMs && m.gameEndMs <= t);
    const enough = baseline.ready && slice.length >= config.index.minScoreSample;
    points.push({ t, score: enough ? scoreMatches(slice, baseline.baselines).score : null, sampleSize: slice.length });
  }
  return points;
}

export interface HourlyPoint {
  hour: number;
  score: number | null;
  sampleSize: number;
}

const profileCache = new Map<string, { at: number; data: HourlyPoint[] }>();

/** Average score per hour of day (server time zone), based on when games started. */
export function getHourlyProfile(tier?: string, days = 30): HourlyPoint[] {
  const cacheKey = tier ?? 'ALL';
  const cached = profileCache.get(cacheKey);
  if (cached && Date.now() - cached.at < 10 * 60_000) return cached.data;

  const baseline = getBaseline(tier);
  const now = Date.now();
  const byHour: MatchRecord[][] = Array.from({ length: 24 }, () => []);
  for (const m of getMatchesBetween(now - days * 24 * HOUR, now, tier)) {
    byHour[hourInZone(m.gameStartMs, config.timeZone)].push(m);
  }

  const data = byHour.map((slice, hour) => ({
    hour,
    score: baseline.ready && slice.length >= 20 ? scoreMatches(slice, baseline.baselines).score : null,
    sampleSize: slice.length,
  }));
  profileCache.set(cacheKey, { at: now, data });
  return data;
}

export interface TierSummary {
  tier: string;
  score: number | null;
  sampleSize: number;
}

/** Live score of every tier (each against its own baseline), for the tier selector. */
export function getTierSummaries(): TierSummary[] {
  const now = Date.now();
  const matches = getMatchesBetween(now - config.index.extendedWindowMs, now);
  return ALL_TIERS.map((tier) => {
    const slice = matches.filter((m) => m.tier === tier);
    const baseline = getBaseline(tier);
    const enough = baseline.ready && slice.length >= config.index.minScoreSample;
    return { tier, score: enough ? scoreMatches(slice, baseline.baselines).score : null, sampleSize: slice.length };
  });
}
