import type { BackfillProgress as Progress } from '../../api/types';
import { formatDuration } from '../../utils/levels';
import { TIER_COLORS, tierShortLabel, tierTinyLabel } from '../../utils/tiers';
import './BackfillProgress.css';

interface Props {
  progress: Progress;
}

/** Shown while the collector fills the last 48h of games needed for the baselines. */
export default function BackfillProgress({ progress }: Props) {
  const percent = Math.min(100, progress.percent);

  return (
    <section className="backfill" aria-live="polite">
      <div className="backfill__head">
        <div>
          <span className="backfill__title">Building the 48h baseline</span>
          <span className="backfill__sub">
            Fetching the last two days of ranked games for every elo · {progress.have.toLocaleString('en-US')} /{' '}
            {progress.target.toLocaleString('en-US')} games
          </span>
        </div>
        <div className="backfill__numbers">
          <span className="backfill__percent">{Math.floor(percent)}%</span>
          <span className="backfill__eta">
            {progress.etaSeconds === null ? 'Estimating…' : `~${formatDuration(progress.etaSeconds)} left`}
          </span>
        </div>
      </div>

      <div
        className="backfill__bar"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percent)}
      >
        <div className="backfill__fill" style={{ width: `${percent}%` }} />
      </div>

      <div className="backfill__tiers">
        {progress.tiers.map((t) => {
          const ratio = t.exhausted ? 1 : t.have / t.target;
          return (
            <div
              key={t.tier}
              className="backfill__tier"
              title={`${t.tier}: ${t.have}/${t.target} games${t.exhausted ? ' (no more players to fetch)' : ''}`}
            >
              <span className="backfill__tier-name">
                <span className="label-wide">{tierShortLabel(t.tier)}</span>
                <span className="label-narrow">{tierTinyLabel(t.tier)}</span>
              </span>
              <div className="backfill__tier-bar">
                <div
                  className="backfill__tier-fill"
                  style={{ width: `${ratio * 100}%`, background: TIER_COLORS[t.tier] }}
                />
              </div>
              <span className="backfill__tier-count">{t.exhausted && t.have < t.target ? `${t.have}*` : t.have}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
