import type { MatchRecord } from '../db/matchRepository.js';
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
}

// Remakes are too short to say anything about deaths, pings or gold.
const played = (matches: MatchRecord[]) => matches.filter((m) => !m.remake);
const share = (matches: MatchRecord[], pred: (m: MatchRecord) => boolean) =>
  matches.length === 0 ? 0 : matches.filter(pred).length / matches.length;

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
    description: 'Games ending in a remake or a surrender before 25 min',
    unit: '%',
    weight: 0.2,
    measure: (m) => share(m, (x) => x.remake || x.earlySurrender),
  },
  {
    key: 'afk',
    label: 'AFK & leavers',
    description: 'Games with at least one player who left or did not play',
    unit: '%',
    weight: 0.15,
    measure: (m) => share(m, (x) => x.afkPlayers > 0),
  },
  {
    key: 'feeders',
    label: 'Inting',
    description: 'Games with at least one player at 10+ deaths',
    unit: '%',
    weight: 0.15,
    measure: (m) => share(played(m), (x) => x.feeders > 0),
  },
  {
    key: 'deaths',
    label: 'Bloodbath',
    description: 'Total deaths per game minute',
    unit: '/min',
    weight: 0.15,
    measure: (m) => mean(played(m).map((x) => x.deathsPerMin)),
  },
  {
    key: 'stomp',
    label: 'Stomps',
    description: 'Average end-game gold gap between teams',
    unit: '%',
    weight: 0.1,
    measure: (m) => mean(played(m).map((x) => x.stomp)),
  },
];
