import type { Status } from '../../api/types';
import './StatusStrip.css';

interface Props {
  status: Status | null;
}

const fmt = (n: number) => n.toLocaleString('en-US');

/** Collector health: how much data feeds the index. */
export default function StatusStrip({ status }: Props) {
  if (!status) return null;

  const items = [
    { label: 'Players followed', value: fmt(status.playersTracked) },
    { label: 'Games analysed', value: fmt(status.matchesTotal) },
    { label: 'Games last hour', value: fmt(status.matchesLastHour) },
    { label: 'API requests (session)', value: fmt(status.requestCount) },
  ];

  return (
    <div className="sstrip">
      {items.map((i) => (
        <div key={i.label} className="sstrip__item">
          <span className="sstrip__value">{i.value}</span>
          <span className="sstrip__label">{i.label}</span>
        </div>
      ))}
      {!status.keyConfigured && <div className="sstrip__warn">No Riot API key configured: collector is off.</div>}
      {status.lastError && <div className="sstrip__warn">{status.lastError}</div>}
    </div>
  );
}
