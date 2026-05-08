import "server-only";

import Database from "better-sqlite3";
import { existsSync, mkdirSync } from "fs";
import { dirname, join } from "path";

/**
 * SQLite client + schema bootstrap.
 *
 * One file at `data/revenue-os.db`. Schema is created on first access
 * via `ensureSchema()` so deploying the app is a single file copy, no
 * migration tool required. Re-running ensureSchema is idempotent (all
 * statements use IF NOT EXISTS).
 *
 * Tables:
 *   • connection     — every platform linked through @withone/auth
 *   • relay          — webhook subscriptions wired against a connection
 *   • mission        — webhook + voice-driven runs (the timeline rows)
 *   • mission_step   — fine-grained per-tool steps inside a mission
 *
 * MUST be imported only from server code. The `server-only` guard above
 * fails the build if a client component reaches in.
 */

const DB_PATH = join(process.cwd(), "data", "revenue-os.db");

let cached: Database.Database | null = null;

export function getDb(): Database.Database {
  if (cached) return cached;
  const dir = dirname(DB_PATH);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });

  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  ensureSchema(db);
  cached = db;
  return db;
}

function ensureSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS connection (
      platform        TEXT PRIMARY KEY,
      connection_key  TEXT NOT NULL,
      connection_id   TEXT,
      display_name    TEXT,
      active          INTEGER NOT NULL DEFAULT 1,
      created_at      INTEGER NOT NULL DEFAULT (unixepoch()),
      updated_at      INTEGER NOT NULL DEFAULT (unixepoch())
    );

    CREATE TABLE IF NOT EXISTS relay (
      id              TEXT PRIMARY KEY,
      platform        TEXT NOT NULL,
      connection_key  TEXT NOT NULL,
      webhook_secret  TEXT,
      delivery_secret TEXT,
      event_filters   TEXT,
      active          INTEGER NOT NULL DEFAULT 1,
      created_at      INTEGER NOT NULL DEFAULT (unixepoch()),
      FOREIGN KEY (platform) REFERENCES connection(platform) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS relay_platform_idx ON relay(platform);

    CREATE TABLE IF NOT EXISTS mission (
      id              TEXT PRIMARY KEY,
      trigger         TEXT NOT NULL,
      trigger_label   TEXT NOT NULL,
      title           TEXT NOT NULL,
      customer_name   TEXT,
      amount_cents    INTEGER,
      final_text      TEXT,
      audio_url       TEXT,
      in_flight       INTEGER NOT NULL DEFAULT 1,
      created_at      INTEGER NOT NULL DEFAULT (unixepoch()),
      payload         TEXT
    );

    CREATE INDEX IF NOT EXISTS mission_created_idx ON mission(created_at DESC);

    CREATE TABLE IF NOT EXISTS mission_step (
      id              TEXT PRIMARY KEY,
      mission_id      TEXT NOT NULL,
      ord             INTEGER NOT NULL,
      tool            TEXT NOT NULL,
      label           TEXT NOT NULL,
      result          TEXT,
      error           TEXT,
      status          TEXT NOT NULL,
      integration_id  TEXT,
      started_at      INTEGER NOT NULL,
      ended_at        INTEGER,
      FOREIGN KEY (mission_id) REFERENCES mission(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS mission_step_mission_idx
      ON mission_step(mission_id, ord);
  `);
}
