import { config } from '../config.js';
import type { MatchRecord } from '../db/matchRepository.js';
import { clamp } from '../utils.js';
import { componentStatus } from './componentStatus.js';

/** What "normal" looks like for one signal: its 48h average and usual variation. */
export interface Baseline {
  mean: number;
  std: number; // variation between 2h windows
  gameStd: number; // variation between single games
}

/**
 * The spread we compare against. A window of n games naturally wobbles by gameStd / sqrt(n),
 * so a small sample (or a rare event like AFKs) never turns pure noise into an extreme score.
 */
function effectiveStd(b: Baseline, sampleSize: number) {
  const noise = b.gameStd / Math.sqrt(Math.max(sampleSize, 1));
  return Math.max(b.std, noise, Math.abs(b.mean) * 0.05, 1e-3);
}
export type BaselineMap = Record<string, Baseline>;

export interface ComponentScore {
  key: string;
  label: string;
  description: string;
  unit: string;
  weight: number;
  value: number;
  baseline: number; // 48h average for the same tier
  score: number; // 0-100, 50 = normal
}

export interface ScoreResult {
  score: number;
  label: string;
  components: ComponentScore[];
}

const LEVELS: [number, string][] = [
  [20, 'Zen'],
  [40, 'Calm'],
  [60, 'Normal'],
  [80, 'Tilted'],
  [Infinity, 'Zoo'],
];

export const labelFor = (score: number) => LEVELS.find(([max]) => score < max)![1];

/**
 * Each signal is scored by how far it is from its 48h average, in standard deviations:
 * 50 = exactly normal, 100 = two deviations worse than usual, 0 = two deviations better.
 */
export function scoreMatches(matches: MatchRecord[], baselines: BaselineMap): ScoreResult {
  // Pending signals (not enough history yet) are left out; weights are normalised below.
  const components = componentStatus().active.map((c) => {
    const value = c.measure(matches);
    const { mean } = baselines[c.key];
    const sampleSize = c.available ? matches.filter(c.available).length : matches.length;
    const z = (value - mean) / effectiveStd(baselines[c.key], sampleSize);
    const score = clamp(50 + config.baseline.zScale * z, 0, 100);
    return {
      key: c.key,
      label: c.label,
      description: c.description,
      unit: c.unit,
      weight: c.weight,
      value,
      baseline: mean,
      score,
    };
  });
  // Weights are normalised so they always sum to 1, whatever signals exist; the UI shows these values.
  const totalWeight = components.reduce((s, c) => s + c.weight, 0);
  for (const c of components) c.weight /= totalWeight;
  const score = components.reduce((s, c) => s + c.score * c.weight, 0);
  return { score, label: labelFor(score), components };
}
