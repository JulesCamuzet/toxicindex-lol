import './DemoBanner.css';

/** Shown while the index is computed from synthetic games (npm run seed:demo). */
export default function DemoBanner() {
  return (
    <div className="demo-banner" role="status">
      <strong>Demo data</strong>
      <span>
        These numbers come from generated games, not from Riot. Add your API key and run <code>npm run clear:demo</code>.
      </span>
    </div>
  );
}
