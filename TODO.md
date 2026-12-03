# TODO

- [ ] **Measure live throughput once the 48h backfill is done** (production).
      Count games per hour, overall and per tier, over a few hours of live polling.
      Estimate before measuring: ~500-750 games/h in total, ~50-75 per tier, limited by the pool size
      rather than the API rate limit (~48 requests/min).
- [ ] **Raise `maxPlayersPerTier`** (`server/src/config.ts`, currently 400) if the measure confirms the pool is the
      bottleneck: ~1000 per tier should get close to the key's ceiling (~2000-2500 games/h).
- [ ] Optional: weight the "All tiers" view by the real number of players per tier (today every tier counts the same).
- [ ] Ask Riot for a Production API key (higher rate limits).
