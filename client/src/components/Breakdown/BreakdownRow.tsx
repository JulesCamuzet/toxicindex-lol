import type { ComponentScore } from '../../api/types';
import { levelFor } from '../../utils/levels';
import './BreakdownRow.css';

interface Props {
  component: ComponentScore;
}

function formatValue(value: number, unit: string) {
  if (unit !== '%') return `${value.toFixed(2)} ${unit}`;
  const pct = value * 100;
  // Rare events (a few % of games) need a decimal to show any movement.
  return pct < 10 ? `${pct.toFixed(1)}%` : `${Math.round(pct)}%`;
}

/** One signal: name, raw measurement and its 0-100 contribution bar. */
export default function BreakdownRow({ component: c }: Props) {
  const level = levelFor(c.score);

  return (
    <div className="brow">
      <div className="brow__name">
        <span className="brow__label">{c.label}</span>
        <span className="brow__desc">
          {c.description} · weight {Math.round(c.weight * 100)}%
        </span>
      </div>
      <div className="brow__value">
        {formatValue(c.value, c.unit)}
        <span className="brow__baseline">avg {formatValue(c.baseline, c.unit)}</span>
      </div>
      <div className="brow__score">
        <div className="brow__bar" title={`${level.name}: ${Math.round(c.score)} / 100`}>
          <div className="brow__fill" style={{ width: `${Math.max(c.score, 1)}%`, background: level.color }} />
        </div>
        <span className="brow__number">{Math.round(c.score)}</span>
      </div>
    </div>
  );
}
