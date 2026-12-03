import { useState } from 'react';
import type { HourlyPoint } from '../../api/types';
import { useElementWidth } from '../../hooks/useElementWidth';
import { levelFor } from '../../utils/levels';
import ChartTooltip from '../ChartTooltip/ChartTooltip';
import './TiltClock.css';

interface Props {
  points: HourlyPoint[];
}

const HEIGHT = 240;
const M = { top: 10, right: 4, bottom: 26, left: 4 };
const BAR_GAP = 2;

const pad = (h: number) => h.toString().padStart(2, '0');

function currentParisHour() {
  return Number(new Date().toLocaleString('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Europe/Paris' }));
}

/** 24 bars: the average index for each hour of the day. Shows when the Rift tilts. */
export default function TiltClock({ points }: Props) {
  const { ref, width } = useElementWidth<HTMLDivElement>(400);
  const [hover, setHover] = useState<number | null>(null);

  if (points.every((p) => p.score === null)) {
    return <div className="tclock tclock--empty">Needs a few days of data.</div>;
  }

  const innerW = width - M.left - M.right;
  const innerH = HEIGHT - M.top - M.bottom;
  const slot = innerW / 24;
  const now = currentParisHour();
  const hovered = hover === null ? null : points[hover];

  return (
    <div className="tclock" ref={ref}>
      <svg width={width} height={HEIGHT} role="img" aria-label="Average toxicity index by hour of day">
        {points.map((p) => {
          const x = M.left + p.hour * slot + BAR_GAP / 2;
          const h = p.score === null ? 0 : Math.max((p.score / 100) * innerH, 2);
          const y = M.top + innerH - h;
          const w = slot - BAR_GAP;
          const isNow = p.hour === now;
          return (
            <g
              key={p.hour}
              onPointerEnter={() => setHover(p.hour)}
              onPointerDown={() => setHover(p.hour)}
              onPointerLeave={(e) => e.pointerType === 'mouse' && setHover(null)}
            >
              {/* Full-height hit target, larger than the bar itself. */}
              <rect x={x} y={M.top} width={w} height={innerH} fill="transparent" />
              <path
                className={`tclock__bar ${hover === p.hour ? 'tclock__bar--hover' : ''}`}
                d={`M ${x} ${M.top + innerH} V ${y + 3} Q ${x} ${y} ${x + 3} ${y} H ${x + w - 3} Q ${x + w} ${y} ${x + w} ${y + 3} V ${M.top + innerH} Z`}
                fill={p.score === null ? 'var(--text-dim)' : levelFor(p.score).color}
              />
              {isNow && <rect className="tclock__now" x={x - 1} y={M.top} width={w + 2} height={innerH} />}
              {/* Hour labels every 3h, skipped next to "now" so they never overlap it. */}
              {(isNow || (p.hour % 3 === 0 && Math.abs(p.hour - now) > 1)) && (
                <text
                  className={`tclock__axis ${isNow ? 'tclock__axis--now' : ''}`}
                  x={x + w / 2}
                  y={HEIGHT - 6}
                  textAnchor="middle"
                >
                  {isNow ? 'now' : `${pad(p.hour)}h`}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {hovered && (
        <ChartTooltip
          containerWidth={width}
          x={M.left + (hovered.hour + 0.5) * slot}
          y={M.top + innerH - ((hovered.score ?? 0) / 100) * innerH}
        >
          <div>
            {pad(hovered.hour)}:00 – {pad((hovered.hour + 1) % 24)}:00
          </div>
          {hovered.score === null ? (
            <div>Not enough games</div>
          ) : (
            <div>
              <strong>{Math.round(hovered.score)}</strong> {levelFor(hovered.score).name} · {hovered.sampleSize} games
            </div>
          )}
        </ChartTooltip>
      )}
    </div>
  );
}
