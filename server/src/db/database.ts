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

// Migration: date of the player's most recent known game, used to renew the pool over time.
try {
  db.exec('ALTER TABLE players ADD COLUMN last_active_ms INTEGER NOT NULL DEFAULT 0');
} catch {
  // Column already exists.
}
