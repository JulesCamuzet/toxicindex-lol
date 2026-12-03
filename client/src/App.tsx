import './App.css';
import { HISTORY_HOURS } from './api/api';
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
import { useLiveData } from './hooks/useLiveData';
import { useTierParam } from './hooks/useTierParam';
import { tierLabel } from './utils/tiers';

export default function App() {
  const [tier, setTier] = useTierParam();

  // Pushed by the server: no polling.
  const { index, history, hourly, tiers, status } = useLiveData(tier);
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
