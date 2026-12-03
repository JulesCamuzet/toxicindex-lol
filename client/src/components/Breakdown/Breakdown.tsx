import type { ComponentScore, PendingComponent } from '../../api/types';
import BreakdownRow from './BreakdownRow';
import './Breakdown.css';

interface Props {
  components: ComponentScore[];
  pending?: PendingComponent[];
}

function readyIn(readyAt: number | null) {
  if (readyAt === null) return 'waiting for its first games';
  const hours = Math.max(1, Math.ceil((readyAt - Date.now()) / 3_600_000));
  return `counted in ~${hours}h`;
}

export default function Breakdown({ components, pending = [] }: Props) {
  if (components.length === 0) return <p className="breakdown__empty">No data yet.</p>;

  return (
    <div className="breakdown">
      <div className="breakdown__head">
        <span>Signal</span>
        <span>Measured</span>
        <span>Score</span>
      </div>
      {components.map((c) => (
        <BreakdownRow key={c.key} component={c} />
      ))}
      {pending.length > 0 && (
        <div className="breakdown__pending">
          <span className="breakdown__pending-title">Collecting 48h of history</span>
          {pending.map((p) => (
            <span key={p.key}>
              <strong>{p.label}</strong> · {readyIn(p.readyAt)}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
