import type { LiveIndex, Status } from '../../api/types';
import { formatTime } from '../../utils/levels';
import './TopBar.css';

interface Props {
  index: LiveIndex | null;
  status: Status | null;
}

function connectionState(index: LiveIndex | null, status: Status | null) {
  if (!status) return { text: 'Connecting…', tone: 'idle' };
  if (status.lastError && !status.collector?.running) return { text: 'API key rejected', tone: 'error' };
  if (index?.demo) return { text: 'Demo data', tone: 'warn' };
  if (status.collector?.running) return { text: 'Live', tone: 'live' };
  return { text: 'Offline', tone: 'idle' };
}

export default function TopBar({ index, status }: Props) {
  const state = connectionState(index, status);

  return (
    <header className="topbar">
      <div className="topbar__inner">
        <div className="topbar__brand">
          <svg className="topbar__emblem" viewBox="0 0 40 40" aria-hidden>
            <polygon points="20,2 36,11 36,29 20,38 4,29 4,11" />
            <polygon points="20,9 30,14.5 30,25.5 20,31 10,25.5 10,14.5" />
          </svg>
          <div>
            <div className="topbar__title">Toxic Index</div>
            <div className="topbar__tagline">How healthy is solo queue right now?</div>
          </div>
        </div>

        <nav className="topbar__nav">
          <span className="topbar__tab topbar__tab--active">Overview</span>
        </nav>

        <div className="topbar__meta">
          <span className="topbar__region">{status?.region ?? 'EUW'}</span>
          <span className={`topbar__state topbar__state--${state.tone}`}>
            <span className="topbar__dot" />
            {state.text}
          </span>
          {index && <span className="topbar__updated">Last game {formatTime(index.updatedAt)}</span>}
        </div>
      </div>
    </header>
  );
}
