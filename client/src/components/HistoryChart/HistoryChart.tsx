import { useState } from 'react';
import type { HistoryPoint } from '../../api/types';
import { useElementWidth } from '../../hooks/useElementWidth';
import { formatDay, formatTime, LEVELS, levelFor, parisHour } from '../../utils/levels';
import ChartTooltip from '../ChartTooltip/ChartTooltip';
import './HistoryChart.css';

interface Props {
  points: HistoryPoint[];
}

const HEIGHT = 240;
const M = { top: 10, right: 12, bottom: 26, left: 32 };

/** Split the series where data is missing so the line shows gaps instead of lying. */
function segments(points: { x: number; y: number | null }[]) {
  const out: { x: number; y: number }[][] = [];
  let current: { x: number; y: number }[] = [];
  for (const p of points) {
    if (p.y === null) {
      if (current.length) out.push(current);
      current = [];
    } else current.push({ x: p.x, y: p.y });
  }
  if (current.length) out.push(current);
  return out;
}

export default function HistoryChart({ points }: Props) {
  const { ref, width } = useElementWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);

  if (points.length < 2) return <div className="hchart hchart--empty">Not enough history yet.</div>;

  const innerW = width - M.left - M.right;
  const innerH = HEIGHT - M.top - M.bottom;
  const t0 = points[0].t;
  const t1 = points[points.length - 1].t;
  const x = (t: number) => M.left + ((t - t0) / (t1 - t0)) * innerW;
  const y = (s: number) => M.top + (1 - s / 100) * innerH;

  const mapped = points.map((p) => ({ x: x(p.t), y: p.score === null ? null : y(p.score) }));
  const lines = segments(mapped);
  // Hour labels in server time (Europe/Paris), spaced so they never crowd: roughly one per 80px.
  const hoursSpan = (t1 - t0) / 3_600_000;
  const every = [3, 4, 6, 12, 24].find((h) => (hoursSpan / h) * 80 <= innerW) ?? 24;
  const xTicks = points.filter((p) => new Date(p.t).getMinutes() === 0 && parisHour(p.t) % every === 0);
  // Midnight shows the day instead of "00:00", so a 48h window stays readable.
  const tickLabel = (t: number) => (parisHour(t) === 0 ? formatDay(t) : formatTime(t));

  // Pointer events cover mouse and touch; on touch the tooltip stays until the next tap.
  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left + M.left;
    const idx = Math.round(((px - M.left) / innerW) * (points.length - 1));
    setHover(Math.max(0, Math.min(points.length - 1, idx)));
  };

  const hovered = hover === null ? null : points[hover];

  return (
    <div className="hchart" ref={ref}>
      <svg width={width} height={HEIGHT} role="img" aria-label="Toxicity index over the last 24 hours">
        {LEVELS.map((l) => (
          <rect
            key={l.name}
            x={M.left}
            width={innerW}
            y={y(l.max)}
            height={y(l.min) - y(l.max)}
            fill={l.color}
            opacity={0.05}
          />
        ))}
        {[0, 20, 40, 60, 80, 100].map((v) => (
          <g key={v}>
            <line className="hchart__grid" x1={M.left} x2={M.left + innerW} y1={y(v)} y2={y(v)} />
            <text className="hchart__axis" x={M.left - 8} y={y(v)} textAnchor="end" dominantBaseline="middle">
              {v}
            </text>
          </g>
        ))}
        {xTicks
          .filter((p) => parisHour(p.t) === 0)
          .map((p) => (
            <line key={`day-${p.t}`} className="hchart__day" x1={x(p.t)} x2={x(p.t)} y1={M.top} y2={M.top + innerH} />
          ))}
        {xTicks.map((p) => (
          <text
            key={p.t}
            className={`hchart__axis ${parisHour(p.t) === 0 ? 'hchart__axis--day' : ''}`}
            x={x(p.t)}
            y={HEIGHT - 6}
            textAnchor="middle"
          >
            {tickLabel(p.t)}
          </text>
        ))}

        <defs>
          <linearGradient id="hchart-area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--gold-2)" stopOpacity={0.28} />
            <stop offset="100%" stopColor="var(--gold-2)" stopOpacity={0} />
          </linearGradient>
        </defs>
        {lines.map((seg, i) => {
          const d = seg.map((p, j) => `${j ? 'L' : 'M'} ${p.x} ${p.y}`).join(' ');
          const area = `${d} L ${seg[seg.length - 1].x} ${y(0)} L ${seg[0].x} ${y(0)} Z`;
          return (
            <g key={i}>
              <path d={area} fill="url(#hchart-area)" />
              <path className="hchart__line" d={d} />
            </g>
          );
        })}

        {hovered && (
          <g>
            <line className="hchart__cross" x1={x(hovered.t)} x2={x(hovered.t)} y1={M.top} y2={M.top + innerH} />
            {hovered.score !== null && (
              <circle className="hchart__marker" cx={x(hovered.t)} cy={y(hovered.score)} r={5} />
            )}
          </g>
        )}
        <rect
          x={M.left}
          y={M.top}
          width={innerW}
          height={innerH}
          fill="transparent"
          style={{ touchAction: 'pan-y' }}
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setHover(null)}
        />
      </svg>

      {hovered && (
        <ChartTooltip containerWidth={width} x={x(hovered.t)} y={hovered.score === null ? M.top + innerH / 2 : y(hovered.score)}>
          <div>
            {formatDay(hovered.t)} {formatTime(hovered.t)}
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
