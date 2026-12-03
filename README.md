# Toxic Index (EUW)

A "Fear & Greed"-style index for League of Legends solo queue: how chaotic are ranked games right now?

## Run

```bash
npm install
cp server/.env.example server/.env   # put your RIOT_API_KEY in it
npm run dev                          # server on :3001, client on :5173
```

Without a key: `npm run seed:demo` fills 30 days of fake games (remove them with `npm run clear:demo`).

## How it works

- `server/src/collector`: samples players from every tier (league-v4), polls their new ranked games (match-v5).
- `server/src/metrics`: turns each game into a few signals (aggressive "?" and ward pings, early surrenders, tilt queues after 3 losses, AFKs, ping spam, sold items). Signals added later stay out of the score until 48h of data exist
  and combines them into a 0-100 score.
- `server/src/services/baseline.ts`: scores are relative. Each signal is compared with its average over the last 48h
  **for the same tier**, in standard deviations: 50 = usual, 100 = two deviations worse, 0 = two deviations better.
- `server/src/collector/backfill.ts`: on first start, fetches the last 48h of games for every tier (target in
  `config.ts`), shown as a progress bar in the UI. Afterwards, live polling favours the tiers with the fewest recent games.
- `client/`: React dashboard (one folder per component, `.tsx` + `.css`).

Dev keys expire every 24h: the collector stops on 401/403, update the key and restart.

## Production

See [deploy/DEPLOY.md](deploy/DEPLOY.md): one command (`deploy/deploy.sh <ip>`) makes the server pull `main` from GitHub, then installs
and updates the app on a Debian/Ubuntu VPS, behind Caddy with automatic HTTPS.
