import { config } from '../config.js';
import { getMatchesBetween, type MatchRecord } from '../db/matchRepository.js';
import { COMPONENTS } from '../metrics/components.js';
import type { BaselineMap } from '../metrics/score.js';
import { mean } from '../utils.js';

export interface TierBaseline {
  baselines: BaselineMap;
  sampleSize: number;
  ready: boolean;
}

const CACHE_MS = 5 * 60_000;
const MIN_BUCKETS = 4;
const cache = new Map<string, { at: number; value: TierBaseline }>();

/**
 * "Normal" for a tier: the average of each signal over the last 48h, and how much it
 * usually varies from one 2h window to the next (standard deviation across buckets).
 */
export function getBaseline(tier?: string): TierBaseline {
  const key = tier ?? 'ALL';
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.value;

  const now = Date.now();
  const matches = getMatchesBetween(now - config.baseline.lookbackMs, now, tier);
  const buckets = new Map<number, MatchRecord[]>();
  for (const m of matches) {
    const b = Math.floor(m.gameEndMs / config.baseline.bucketMs);
    buckets.set(b, [...(buckets.get(b) ?? []), m]);
  }
  const usable = [...buckets.values()].filter((b) => b.length >= config.index.minScoreSample);

  const stdOf = (values: number[]) => {
    const m = mean(values);
    return Math.sqrt(mean(values.map((v) => (v - m) ** 2)));
  };

  const baselines: BaselineMap = {};
  for (const c of COMPONENTS) {
    const avg = c.measure(matches);
    // Variation between 2h windows; 0 until enough buckets exist (the noise floor takes over).
    const std = usable.length >= MIN_BUCKETS ? stdOf(usable.map((b) => c.measure(b))) : 0;
    // Spread of the signal from one game to the next, used for the sample-size noise floor.
    const carrying = c.available ? matches.filter(c.available) : matches;
    const gameStd = stdOf(carrying.map((m) => c.measure([m])));
    baselines[c.key] = { mean: avg, std, gameStd };
  }

  const value = { baselines, sampleSize: matches.length, ready: matches.length >= config.baseline.minGames };
  cache.set(key, { at: now, value });
  return value;
}
