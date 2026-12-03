import type { HistoryPoint, HourlyPoint, LiveIndex, Status, TierFilter, TierSummary } from './types';

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`/api${path}`);
  if (!res.ok) throw new Error(`${res.status} on ${path}`);
  return res.json() as Promise<T>;
}

const tierQuery = (tier: TierFilter) => (tier === 'ALL' ? '' : `tier=${tier}`);

export const fetchIndex = (tier: TierFilter) => getJson<LiveIndex>(`/index?${tierQuery(tier)}`);
export const HISTORY_HOURS = 48;
export const fetchHistory = (tier: TierFilter) =>
  getJson<HistoryPoint[]>(`/history?hours=${HISTORY_HOURS}&${tierQuery(tier)}`);
export const fetchHourly = (tier: TierFilter) => getJson<HourlyPoint[]>(`/hourly?${tierQuery(tier)}`);
export const fetchTiers = () => getJson<TierSummary[]>('/tiers');
export const fetchStatus = () => getJson<Status>('/status');
