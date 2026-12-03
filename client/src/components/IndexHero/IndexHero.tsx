import type { LiveIndex } from '../../api/types';
import { formatScore, levelFor } from '../../utils/levels';
import Gauge from '../Gauge/Gauge';
import './IndexHero.css';

interface Props {
  index: LiveIndex | null;
}

/** Gauge + headline number + comparison with the usual value at this hour. */
export default function IndexHero({ index }: Props) {
  if (!index) return <div className="hero hero--loading">Summoning data…</div>;
  if (index.score === null) {
    let message = `Only ${index.sampleSize} games in the last ${index.windowHours}h for this sample. Waiting for more…`;
    if (!index.baselineReady) message = `Building the 48h baseline for this elo (${index.baselineSize} games so far)…`;
    else if (index.sampleSize === 0) message = 'No recent games for this sample yet.';
    return <div className="hero hero--loading">{message}</div>;
  }

  const level = levelFor(index.score);
  const delta = index.usualForThisHour === null ? null : index.score - index.usualForThisHour;

  return (
    <div className="hero">
      <Gauge score={index.score} reference={index.usualForThisHour} />

      <div className="hero__readout">
        <div className="hero__score">{formatScore(index.score)}</div>
        <div className="hero__level" style={{ color: level.color }}>
          {level.name}
        </div>
        <p className="hero__tagline">{level.tagline}</p>
      </div>

      <dl className="hero__facts">
        <div>
          <dt>Usual at this hour</dt>
          <dd>
            {index.usualForThisHour !== null && <span className="hero__dot" />} {formatScore(index.usualForThisHour)}
            {delta !== null && (
              <span className={`hero__delta ${delta > 0 ? 'hero__delta--up' : 'hero__delta--down'}`}>
                {delta > 0 ? '▲' : '▼'} {Math.abs(Math.round(delta))}
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt>Sample</dt>
          <dd>
            {index.sampleSize} games · last {index.windowHours}h
          </dd>
        </div>
      </dl>

      <p className="hero__note">
        Compared with the last 48h of this elo ({index.baselineSize} games) · 50 = usual level
      </p>
    </div>
  );
}
