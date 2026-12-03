import './App.css';
import { useCallback } from 'react';
import { fetchHistory, fetchHourly, fetchIndex, fetchStatus, fetchTiers, HISTORY_HOURS } from './api/api';
import BackfillProgress from './components/BackfillProgress/BackfillProgress';
import Breakdown from './components/Breakdown/Breakdown';
import DemoBanner from './components/DemoBanner/DemoBanner';
import Footer from './components/Footer/Footer';
import HistoryChart from './components/HistoryChart/HistoryChart';
import IndexHero from './components/IndexHero/IndexHero';
import Panel from './components/Panel/Panel';
import StatusStrip from './components/StatusStrip/StatusStrip';
import TierSelector from './components/TierSelector/TierSelector';
import TiltClock from './components/TiltClock/TiltClock';
import TopBar from './components/TopBar/TopBar';
import { usePolling } from './hooks/usePolling';
import { useTierParam } from './hooks/useTierParam';
import { tierLabel } from './utils/tiers';

const MINUTE = 60_000;

export default function App() {
  const [tier, setTier] = useTierParam();

  // New fetchers when the tier changes, so polling restarts immediately for that tier.
  const index = usePolling(useCallback(() => fetchIndex(tier), [tier]), MINUTE);
  const history = usePolling(useCallback(() => fetchHistory(tier), [tier]), 5 * MINUTE);
  const hourly = usePolling(useCallback(() => fetchHourly(tier), [tier]), 15 * MINUTE);
  const tiers = usePolling(fetchTiers, MINUTE);
  // Faster refresh while the backfill runs, so the progress bar moves.
  const status = usePolling(fetchStatus, 5_000);
  const scope = tierLabel(tier);

  return (
    <>
      <TopBar index={index} status={status} />
      <main className="app">
        {index?.demo && <DemoBanner />}
        {status?.backfill && !status.backfill.done && <BackfillProgress progress={status.backfill} />}
        <TierSelector value={tier} onChange={setTier} summaries={tiers ?? []} />
        <div className="app__grid">
          <Panel title="Toxicity index" subtitle={`Live · Ranked Solo/Duo · ${scope}`}>
            <IndexHero index={index} />
          </Panel>
          <Panel title="Breakdown" subtitle="What drives the score">
            <Breakdown components={index?.components ?? []} pending={index?.pendingComponents} />
          </Panel>
          <div className="app__charts">
            <Panel title={`Last ${HISTORY_HOURS} hours`} subtitle={`Sliding 2h window · ${scope}`}>
              <HistoryChart points={history ?? []} />
            </Panel>
            <Panel title="Tilt clock" subtitle={`By hour of day · last 30 days · ${scope}`}>
              <TiltClock points={hourly ?? []} />
            </Panel>
          </div>
          <div className="app__wide">
            <StatusStrip status={status} />
          </div>
        </div>
        <Footer />
      </main>
    </>
  );
}
