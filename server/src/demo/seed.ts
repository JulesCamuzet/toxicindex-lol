/**
 * Fills the database with synthetic matches so the UI can be developed without an API key.
 * Rows are flagged `is_demo` and the UI shows a banner while they are in use.
 *   npm run seed:demo          -> 30 days of fake games
 *   npm run clear:demo         -> remove them
 */
import { config } from '../config.js';
import { deleteDemoMatches, insertMatch } from '../db/matchRepository.js';
import { ALL_TIERS } from '../riot/types.js';
import { hourInZone } from '../utils.js';

const DAYS = 30;
const GAMES_PER_HOUR = 30;
const HOUR = 3600_000;

if (process.argv.includes('--clear')) {
  deleteDemoMatches();
  console.log('Demo matches removed.');
  process.exit(0);
}

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const chance = (p: number) => Math.random() < p;

/** 0 = calm, 1 = chaotic. Peaks around 3am, lowest late morning, a bit worse on weekends. */
function tiltFactor(ms: number, drift: number) {
  const hour = hourInZone(ms, config.timeZone);
  const night = (Math.cos(((hour - 3) / 24) * 2 * Math.PI) + 1) / 2;
  const day = new Date(ms).getUTCDay();
  const weekend = day === 0 || day === 6 ? 0.1 : 0;
  return Math.min(1, Math.max(0, 0.15 + night * 0.6 + weekend + drift));
}

deleteDemoMatches();
const now = Date.now();
let drift = 0;
let n = 0;

for (let hourStart = now - DAYS * 24 * HOUR; hourStart < now; hourStart += HOUR) {
  drift = Math.max(-0.15, Math.min(0.15, drift + rand(-0.04, 0.04)));
  const games = Math.round(GAMES_PER_HOUR * rand(0.6, 1.2));
  for (let i = 0; i < games; i++) {
    const start = hourStart + rand(0, HOUR);
    const f = tiltFactor(start, drift);
    const remake = chance(0.01 + f * 0.04);
    const durationS = remake ? Math.round(rand(180, 240)) : Math.round(rand(16, 38) * 60 - f * 300);
    const end = start + durationS * 1000;
    if (end > now) continue;
    insertMatch({
      matchId: `DEMO_${n++}`,
      tier: ALL_TIERS[Math.floor(Math.random() * ALL_TIERS.length)],
      gameStartMs: start,
      gameEndMs: end,
      durationS,
      remake,
      earlySurrender: !remake && durationS < 25 * 60 && chance(0.25 + f * 0.4),
      afkPlayers: remake || chance(0.02 + f * 0.12) ? 1 : 0,
      feeders: chance(0.25 + f * 0.45) ? 1 + Math.floor(rand(0, 1 + f * 2)) : 0,
      deathsPerMin: rand(1.4, 1.9) + f * 0.6,
      flamePingsPerMin: rand(0.8, 1.8) + f * 2,
      stomp: rand(0.02, 0.12) + f * 0.06,
      isDemo: true,
      leavers: remake ? 0 : chance(0.03 + f * 0.1) ? 1 : 0,
      itemSellers: chance(0.01 + f * 0.04) ? 1 : 0,
      maxPingsPerMin: rand(2, 4) + f * 3,
      streakKnown: 2,
      streakTilted: (chance(0.12 + f * 0.1) ? 1 : 0) + (chance(0.12 + f * 0.1) ? 1 : 0),
    });
  }
}
console.log(`Inserted ${n} demo matches over ${DAYS} days.`);
