export interface Level {
  name: string;
  min: number;
  max: number;
  color: string;
  tagline: string;
}

// Same thresholds as server/src/metrics/score.ts. 50 = the usual level of the last 48h.
export const LEVELS: Level[] = [
  { name: 'Zen', min: 0, max: 20, color: 'var(--level-zen)', tagline: 'Way calmer than usual. Go queue up.' },
  { name: 'Calm', min: 20, max: 40, color: 'var(--level-healthy)', tagline: 'A bit healthier than usual.' },
  { name: 'Normal', min: 40, max: 60, color: 'var(--level-tense)', tagline: 'Business as usual on the Rift.' },
  { name: 'Tilted', min: 60, max: 80, color: 'var(--level-tilted)', tagline: 'Worse than usual. Mute early.' },
  { name: 'Zoo', min: 80, max: 100, color: 'var(--level-zoo)', tagline: 'Absolute zoo. Close the client and go to bed.' },
];

export const levelFor = (score: number): Level =>
  LEVELS.find((l) => score < l.max) ?? LEVELS[LEVELS.length - 1];

export const formatScore = (score: number | null) => (score === null ? '—' : Math.round(score).toString());

/** Short weekday in server time, e.g. "Wed". */
export const formatDay = (ms: number) =>
  new Date(ms).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'Europe/Paris' });

/** Hour of day (0-23) in server time. */
export const parisHour = (ms: number) =>
  Number(new Date(ms).toLocaleString('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Europe/Paris' }));

export const formatTime = (ms: number) =>
  new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });

export const formatDuration = (seconds: number) => {
  if (seconds < 60) return 'less than a minute';
  const min = Math.round(seconds / 60);
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)}h ${(min % 60).toString().padStart(2, '0')}`;
};
