import { db } from '../db/database.js';
import { upsertMatch } from '../db/matchRepository.js';
import { getMeta, setMeta } from '../db/metaRepository.js';
import { insertParticipations } from '../db/participationRepository.js';
import { forEachRawMatch } from '../db/rawRepository.js';
import { extractMatch, extractParticipations } from '../metrics/extract.js';

/**
 * Bump when the signals extracted from a game change (a new column, a new detection rule). At the next
 * start, every game is recomputed from its stored raw copy; games without one are deleted and the backfill
 * downloads the last 48h again. Either way, new signals are scored right away.
 * Only called when a Riot key is set (otherwise nothing could refill deleted games).
 */
// 3: sold items need 5+ empty slots instead of 3; ping spam counts every player, not only the top one;
//    aggressive pings = "?" + ward pings (ping spam takes the other types).
const DATA_VERSION = 3;

export function upgradeStoredData() {
  const current = Number(getMeta('data_version') ?? 1);
  if (current >= DATA_VERSION) return;

  let recomputed = 0;
  forEachRawMatch((match, tier) => {
    upsertMatch(extractMatch(match, tier));
    insertParticipations(extractParticipations(match));
    recomputed++;
  });

  const missing = `SELECT match_id FROM matches WHERE is_demo = 0 AND match_id NOT IN (SELECT match_id FROM match_raw)`;
  const deleted = Number((db.prepare(`SELECT COUNT(*) AS n FROM (${missing})`).get() as { n: number }).n);
  if (deleted > 0) {
    db.exec(`
      DELETE FROM streaks WHERE match_id IN (${missing});
      DELETE FROM participations WHERE match_id IN (${missing});
      DELETE FROM matches WHERE match_id IN (${missing});
      UPDATE players SET backfilled = 0, history_since_ms = 0;
    `);
    // Every remaining game has win/loss rows, so player histories may reach back to the start.
    setMeta('participations_since', '0');
  }
  console.log(
    `[data] version ${current} -> ${DATA_VERSION}: ${recomputed} games recomputed from raw data,` +
      ` ${deleted} without raw data deleted${deleted > 0 ? ' (the backfill fetches them again)' : ''}`,
  );
  setMeta('data_version', String(DATA_VERSION));
}
