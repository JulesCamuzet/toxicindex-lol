export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));

export const mean = (values: number[]) =>
  values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length;

/** Linear-interpolated percentile, p in [0, 1]. */
export function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

/** Hour of day (0-23) of a timestamp in the given IANA time zone. */
export function hourInZone(ms: number, timeZone: string): number {
  const h = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone }).format(ms);
  return Number(h);
}
