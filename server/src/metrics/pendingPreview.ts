import { getMatchesBetween } from '../db/matchRepository.js';
import { COMPONENTS } from './components.js';
import { componentStatus } from './componentStatus.js';

const WINDOW_MS = 24 * 3_600_000;

/**
 * Raw values of the signals still collecting history, over the last 24h (all tiers).
 * Not scored: only a way to check early that their detection looks sane.
 */
export function pendingPreview() {
  const pending = componentStatus().pending;
  if (pending.length === 0) return [];
  const now = Date.now();
  const matches = getMatchesBetween(now - WINDOW_MS, now);
  return pending.map((p) => {
    const c = COMPONENTS.find((x) => x.key === p.key)!;
    const games = c.available ? matches.filter(c.available) : matches;
    return { key: c.key, unit: c.unit, value: games.length ? c.measure(games) : null, games: games.length, readyAt: p.readyAt };
  });
}
