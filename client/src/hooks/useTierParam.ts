import { useCallback, useState } from 'react';
import { TIERS, type TierFilter } from '../api/types';

function readTier(): TierFilter {
  const value = new URLSearchParams(window.location.search).get('tier')?.toUpperCase();
  return (TIERS as readonly string[]).includes(value ?? '') ? (value as TierFilter) : 'ALL';
}

/** Selected tier, mirrored in the URL (?tier=GOLD) so a view can be shared. */
export function useTierParam() {
  const [tier, setTierState] = useState<TierFilter>(readTier);

  const setTier = useCallback((next: TierFilter) => {
    const url = new URL(window.location.href);
    if (next === 'ALL') url.searchParams.delete('tier');
    else url.searchParams.set('tier', next.toLowerCase());
    window.history.replaceState(null, '', url);
    setTierState(next);
  }, []);

  return [tier, setTier] as const;
}
