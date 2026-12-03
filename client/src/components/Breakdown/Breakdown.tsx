import type { ComponentScore } from '../../api/types';
import BreakdownRow from './BreakdownRow';
import './Breakdown.css';

interface Props {
  components: ComponentScore[];
}

export default function Breakdown({ components }: Props) {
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
    </div>
  );
}
