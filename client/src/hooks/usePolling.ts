import { useEffect, useState } from 'react';

/** Calls `fetcher` now and every `intervalMs`; keeps the last successful result. */
export function usePolling<T>(fetcher: () => Promise<T>, intervalMs: number): T | null {
  const [data, setData] = useState<T | null>(null);

  useEffect(() => {
    let cancelled = false;
    const run = () =>
      fetcher()
        .then((d) => !cancelled && setData(d))
        .catch((err) => console.warn('[polling]', err));
    run();
    const id = setInterval(run, intervalMs);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [fetcher, intervalMs]);

  return data;
}
