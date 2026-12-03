import { ALL_TIERS } from '../riot/types.js';

/** `?tier=GOLD` -> 'GOLD'; missing, "ALL" or unknown -> undefined (all tiers). */
export function parseTier(value: unknown): string | undefined {
  const tier = String(value ?? '').toUpperCase();
  return (ALL_TIERS as string[]).includes(tier) ? tier : undefined;
}
