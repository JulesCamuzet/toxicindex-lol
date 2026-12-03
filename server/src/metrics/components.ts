import { oldestMatchWithNewSignals, type MatchRecord } from '../db/matchRepository.js';
import { mean } from '../utils.js';

/**
 * One ingredient of the index. `measure` reduces a set of matches to a single raw value,
 * which is then compared with the same measure over the tier's last 48h (see metrics/score.ts).
 */
export interface ComponentDef {
  key: string;
  label: string;
  description: string;
  unit: string;
  weight: number;
  measure: (matches: MatchRecord[]) => number;
  /** Games that carry this signal (default: all). Used for the per-game spread and sample sizes. */
  available?: (m: MatchRecord) => boolean;
  /**
   * For a signal added after launch: end time of the oldest game that has its data. The signal stays
   * out of every score until its data covers the whole baseline window (see metrics/componentStatus.ts).
   */
  dataSince?: () => number | null;
}

// Remakes are too short to say anything about deaths, pings or gold.
const played = (matches: MatchRecord[]) => matches.filter((m) => !m.remake);
const share = (matches: MatchRecord[], pred: (m: MatchRecord) => boolean) =>
  matches.length === 0 ? 0 : matches.filter(pred).length / matches.length;

// Signals added after launch are only measured on games collected since.
const hasNewSignals = (m: MatchRecord) => m.leavers !== null;
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

export const COMPONENTS: ComponentDef[] = [
  {
    key: 'flamePings',
    label: '"?" pings',
    description: 'Question-mark pings per game minute',
    unit: '/min',
    weight: 0.25,
    measure: (m) => mean(played(m).map((x) => x.flamePingsPerMin)),
  },
  {
    key: 'surrenders',
    label: 'Early surrenders',
    description: 'Games surrendered before 25 min',
    unit: '%',
    weight: 0.25,
    // Remakes are not a choice to give up (someone never showed up): they count as AFK instead.
    measure: (m) => share(played(m), (x) => x.earlySurrender),
  },
  {
    key: 'lossStreaks',
    label: 'Tilt queues',
    description: 'Games started right after 3 losses in a row',
    unit: '%',
    weight: 0.2,
    measure: (m) => {
      const known = m.filter((x) => (x.streakKnown ?? 0) > 0);
      const total = sum(known.map((x) => x.streakKnown!));
      return total === 0 ? 0 : sum(known.map((x) => x.streakTilted ?? 0)) / total;
    },
    available: (m) => (m.streakKnown ?? 0) > 0,
    dataSince: oldestMatchWithNewSignals,
  },
  {
    key: 'afk',
    label: 'AFK & leavers',
    description: 'Games with a remake or a player who left',
    unit: '%',
    weight: 0.1,
    measure: (m) => share(m.filter(hasNewSignals), (x) => x.remake || x.leavers! > 0),
    available: hasNewSignals,
    dataSince: oldestMatchWithNewSignals,
  },
  {
    key: 'pingSpam',
    label: 'Ping spam',
    description: 'Pings per minute of the most spammy player ("?" excluded)',
    unit: '/min',
    weight: 0.1,
    measure: (m) => mean(played(m).filter(hasNewSignals).map((x) => x.maxPingsPerMin!)),
    available: (m) => hasNewSignals(m) && !m.remake,
    dataSince: oldestMatchWithNewSignals,
  },
  {
    key: 'itemSellers',
    label: 'Sold items',
    description: 'Games where a player ended a long game with 3+ empty item slots',
    unit: '%',
    weight: 0.1,
    measure: (m) => share(played(m).filter(hasNewSignals), (x) => x.itemSellers! > 0),
    available: (m) => hasNewSignals(m) && !m.remake,
    dataSince: oldestMatchWithNewSignals,
  },
];
