import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from '../config.js';

mkdirSync(dirname(config.dbPath), { recursive: true });

export const db = new DatabaseSync(config.dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS players (
    puuid TEXT PRIMARY KEY,
    tier TEXT NOT NULL,
    last_polled_ms INTEGER NOT NULL DEFAULT 0,
    added_ms INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS matches (
    match_id TEXT PRIMARY KEY,
    tier TEXT NOT NULL,
    game_start_ms INTEGER NOT NULL,
    game_end_ms INTEGER NOT NULL,
    duration_s INTEGER NOT NULL,
    remake INTEGER NOT NULL,
    early_surrender INTEGER NOT NULL,
    afk_players INTEGER NOT NULL,
    feeders INTEGER NOT NULL,
    deaths_per_min REAL NOT NULL,
    flame_pings_per_min REAL NOT NULL,
    stomp REAL NOT NULL,
    is_demo INTEGER NOT NULL DEFAULT 0
  );

  CREATE INDEX IF NOT EXISTS idx_matches_end ON matches (game_end_ms);

  CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

// Migration: players gained a `backfilled` flag (their last 48h were already fetched).
try {
  db.exec('ALTER TABLE players ADD COLUMN backfilled INTEGER NOT NULL DEFAULT 0');
} catch {
  // Column already exists.
}

// Migration: signals added later. NULL = game stored before they existed (see metrics/componentStatus.ts).
for (const column of [
  'leavers INTEGER', // players who left or stayed AFK (level far behind, gold left unspent)
  'item_sellers INTEGER', // players who ended a 20+ min game with 5+ empty item slots
  'max_pings_per_min REAL', // legacy (most spammy player only), replaced by pings_per_min
  'pings_per_min REAL', // pings per minute of all 10 players together, "?" pings excluded
  'streak_known INTEGER', // tracked players in this game whose 3 previous games are known
  'streak_tilted INTEGER', // ...of whom queued again after 3 losses in a row
]) {
  try {
    db.exec(`ALTER TABLE matches ADD COLUMN ${column}`);
  } catch {
    // Column already exists.
  }
}

// One row per player per game: who won, used to follow each player's run of wins and losses.
db.exec(`
  CREATE TABLE IF NOT EXISTS participations (
    match_id TEXT NOT NULL,
    puuid TEXT NOT NULL,
    game_start_ms INTEGER NOT NULL,
    game_end_ms INTEGER NOT NULL,
    win INTEGER NOT NULL,
    PRIMARY KEY (puuid, match_id)
  );
  CREATE INDEX IF NOT EXISTS idx_participations_end ON participations (game_end_ms);

  CREATE TABLE IF NOT EXISTS streaks (
    puuid TEXT NOT NULL,
    match_id TEXT NOT NULL,
    losses_before INTEGER NOT NULL,
    PRIMARY KEY (puuid, match_id)
  );
`);
// Games before this date have no participation rows, so no history can reach further back.
db.prepare("INSERT OR IGNORE INTO meta (key, value) VALUES ('participations_since', ?)").run(String(Date.now()));

// Migration: start of the period over which a player's game list is known without gaps.
try {
  db.exec('ALTER TABLE players ADD COLUMN history_since_ms INTEGER NOT NULL DEFAULT 0');
} catch {
  // Column already exists.
}

// Migration: date of the player's most recent known game, used to renew the pool over time.
try {
  db.exec('ALTER TABLE players ADD COLUMN last_active_ms INTEGER NOT NULL DEFAULT 0');
} catch {
  // Column already exists.
}
