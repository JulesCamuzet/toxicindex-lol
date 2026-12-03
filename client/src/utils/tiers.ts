import type { TierFilter } from '../api/types';

/** Accent color of each tier emblem (identity only; the name is always shown next to it). */
export const TIER_COLORS: Record<TierFilter, string> = {
  ALL: '#c8aa6e',
  IRON: '#7a6a62',
  BRONZE: '#a8714f',
  SILVER: '#9aa8b1',
  GOLD: '#d4a640',
  PLATINUM: '#46b1a8',
  EMERALD: '#2fae6e',
  DIAMOND: '#6f8ef0',
  MASTER: '#a865dc',
  GRANDMASTER: '#d9534b',
  CHALLENGER: '#f2d27a',
};

const SHORT: Partial<Record<TierFilter, string>> = { GRANDMASTER: 'GM', PLATINUM: 'Plat' };

export const tierLabel = (tier: TierFilter) =>
  tier === 'ALL' ? 'All tiers' : tier.charAt(0) + tier.slice(1).toLowerCase();

export const tierShortLabel = (tier: TierFilter) => SHORT[tier] ?? tierLabel(tier);

const TINY: Partial<Record<TierFilter, string>> = {
  ALL: 'All',
  EMERALD: 'Emer',
  DIAMOND: 'Diam',
  CHALLENGER: 'Chall',
};

/** Label short enough for a phone-width grid cell. */
export const tierTinyLabel = (tier: TierFilter) => TINY[tier] ?? tierShortLabel(tier);
