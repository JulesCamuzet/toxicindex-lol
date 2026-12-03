import { TIERS, type TierFilter, type TierSummary } from '../../api/types';
import { formatScore, levelFor } from '../../utils/levels';
import { TIER_COLORS, tierLabel, tierShortLabel, tierTinyLabel } from '../../utils/tiers';
import './TierSelector.css';

interface Props {
  value: TierFilter;
  onChange: (tier: TierFilter) => void;
  summaries: TierSummary[];
}

const OPTIONS: TierFilter[] = ['ALL', ...TIERS];

/** Row of hextech-style buttons to restrict the index to one elo, each showing its live score. */
export default function TierSelector({ value, onChange, summaries }: Props) {
  return (
    <div className="tiers" role="radiogroup" aria-label="Elo sample">
      <span className="tiers__caption">Elo</span>
      <div className="tiers__list">
        {OPTIONS.map((tier) => {
          const summary = summaries.find((s) => s.tier === tier);
          const score = summary?.score ?? null;
          const active = tier === value;
          return (
            <button
              key={tier}
              type="button"
              role="radio"
              aria-checked={active}
              className={`tiers__item ${active ? 'tiers__item--active' : ''}`}
              style={{ '--tier-color': TIER_COLORS[tier] } as React.CSSProperties}
              onClick={() => onChange(tier)}
              title={
                tier === 'ALL'
                  ? 'All tiers'
                  : `${tierLabel(tier)}: ${score === null ? 'not enough games' : `${Math.round(score)} · ${levelFor(score).name}`} (${summary?.sampleSize ?? 0} games, last 6h)`
              }
            >
              <span className="tiers__gem" />
              <span className="tiers__name">
                <span className="label-wide">{tierShortLabel(tier)}</span>
                <span className="label-narrow">{tierTinyLabel(tier)}</span>
              </span>
              {tier !== 'ALL' && (
                <span className="tiers__score">
                  {formatScore(score)}
                  <span
                    className="tiers__level"
                    style={{ background: score === null ? 'var(--text-dim)' : levelFor(score).color }}
                  />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
