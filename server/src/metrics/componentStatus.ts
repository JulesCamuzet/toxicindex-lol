import { config } from '../config.js';
import { COMPONENTS, type ComponentDef } from './components.js';

export interface PendingComponent {
  key: string;
  label: string;
  readyAt: number | null; // when its data will cover the baseline window; null = no data yet
}

const CACHE_MS = 5 * 60_000;
let cache: { at: number; active: ComponentDef[]; pending: PendingComponent[] } | null = null;

/**
 * Splits signals into active ones (used in every score) and pending ones: signals added after launch
 * whose data does not cover the 48h baseline window yet. Pending signals switch on by themselves.
 */
export function componentStatus() {
  const now = Date.now();
  if (cache && now - cache.at < CACHE_MS) return cache;

  const active: ComponentDef[] = [];
  const pending: PendingComponent[] = [];
  for (const c of COMPONENTS) {
    const since = c.dataSince ? c.dataSince() : 0;
    const readyAt = since === null ? null : since + config.baseline.lookbackMs;
    if (!c.dataSince || (readyAt !== null && readyAt <= now)) active.push(c);
    else pending.push({ key: c.key, label: c.label, readyAt });
  }

  cache = { at: now, active, pending };
  return cache;
}
