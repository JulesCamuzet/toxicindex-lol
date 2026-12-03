import { LEVELS } from '../../utils/levels';
import './Gauge.css';

interface Props {
  score: number | null;
  /** Optional marker showing the typical score at this time of day. */
  reference?: number | null;
}

const CX = 160;
const CY = 165;
const R = 130;
const GAP = 0.8; // score units left empty between two segments

/** Point on the arc for a score in [0, 100] (0 = left, 100 = right). */
function polar(score: number, radius = R) {
  const angle = Math.PI - (score / 100) * Math.PI;
  return { x: CX + radius * Math.cos(angle), y: CY - radius * Math.sin(angle) };
}

function arcPath(from: number, to: number) {
  const a = polar(from);
  const b = polar(to);
  return `M ${a.x} ${a.y} A ${R} ${R} 0 0 1 ${b.x} ${b.y}`;
}

/** Fear & Greed style half-circle gauge. */
export default function Gauge({ score, reference }: Props) {
  const needleDeg = ((score ?? 0) / 100) * 180;

  return (
    <svg className="gauge" viewBox="0 0 320 190" role="img" aria-label={`Toxicity index ${score ?? 'unknown'} out of 100`}>
      <path className="gauge__track" d={arcPath(0, 100)} />
      {LEVELS.map((l) => (
        <path
          key={l.name}
          className="gauge__segment"
          d={arcPath(l.min + (l.min ? GAP : 0), l.max - (l.max < 100 ? GAP : 0))}
          style={{ stroke: l.color }}
        />
      ))}

      {[0, 20, 40, 60, 80, 100].map((t) => {
        const p = polar(t, R - 30);
        return (
          <text key={t} className="gauge__tick" x={p.x} y={p.y} textAnchor="middle" dominantBaseline="middle">
            {t}
          </text>
        );
      })}

      {reference != null && (
        <g className="gauge__reference">
          <title>{`Usual at this hour: ${Math.round(reference)}`}</title>
          <circle cx={polar(reference, R + 16).x} cy={polar(reference, R + 16).y} r={4} />
        </g>
      )}

      {score !== null && (
        <g className="gauge__needle" style={{ transform: `rotate(${needleDeg}deg)`, transformOrigin: `${CX}px ${CY}px` }}>
          <polygon points={`${CX - R + 22},${CY} ${CX},${CY - 5} ${CX},${CY + 5}`} />
        </g>
      )}
      <circle className="gauge__hub" cx={CX} cy={CY} r={9} />
    </svg>
  );
}
