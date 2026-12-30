import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";
import { getEnvConfig } from "@/lib/env";

export type AppDatabase = BetterSQLite3Database<typeof schema>;

interface DatabaseHolder {
  sqlite: Database.Database;
  db: AppDatabase;
  dbPath: string;
}

const globalForDb = globalThis as unknown as {
  __babyKickDb?: DatabaseHolder;
};

const SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY,
    due_date TEXT,
    baby_name TEXT,
    theme_preference TEXT NOT NULL DEFAULT 'system',
    haptics_enabled INTEGER NOT NULL DEFAULT 1,
    target_kicks INTEGER NOT NULL DEFAULT 10,
    widget_token TEXT,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS kick_sessions (
    id TEXT PRIMARY KEY,
    started_at TEXT NOT NULL,
    ended_at TEXT NOT NULL,
    duration_ms INTEGER NOT NULL,
    total_paused_ms INTEGER NOT NULL DEFAULT 0,
    kick_count INTEGER NOT NULL,
    target_kicks INTEGER NOT NULL DEFAULT 10,
    completed_target INTEGER NOT NULL DEFAULT 1,
    reached_two_hours INTEGER NOT NULL DEFAULT 0,
    time_of_day TEXT NOT NULL,
    tags TEXT NOT NULL DEFAULT '[]',
    notes TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS kick_events (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL REFERENCES kick_sessions(id) ON DELETE CASCADE,
    sequence_number INTEGER NOT NULL,
    recorded_at TEXT NOT NULL,
    elapsed_ms INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS active_session (
    id INTEGER PRIMARY KEY,
    session_id TEXT NOT NULL,
    started_at_ms INTEGER NOT NULL,
    paused_at_ms INTEGER,
    total_paused_ms INTEGER NOT NULL DEFAULT 0,
    target_kicks INTEGER NOT NULL DEFAULT 10,
    kicks_json TEXT NOT NULL DEFAULT '[]',
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_kick_sessions_started_at ON kick_sessions(started_at DESC);
  CREATE INDEX IF NOT EXISTS idx_kick_events_session_id ON kick_events(session_id, sequence_number);
`;

/**
 * Opens or creates a SQLite database at the given path and initializes tables idempotently.
 */
export function createDatabase(dbPath: string): DatabaseHolder {
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const sqlite = new Database(dbPath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.exec(SCHEMA_SQL);

  // Ensure new columns exist when upgrading an existing SQLite database volume.
  const settingsCols = sqlite
    .prepare("PRAGMA table_info(settings)")
    .all() as Array<{ name: string }>;
  if (!settingsCols.some((col) => col.name === "widget_token")) {
    sqlite.exec("ALTER TABLE settings ADD COLUMN widget_token TEXT");
  }

  const now = new Date().toISOString();
  sqlite
    .prepare(
      `INSERT OR IGNORE INTO settings (id, theme_preference, haptics_enabled, target_kicks, updated_at)
       VALUES (1, 'system', 1, 10, ?)`
    )
    .run(now);

  const db = drizzle(sqlite, { schema });
  return { sqlite, db, dbPath };
}

/**
 * Returns the shared application Drizzle database instance, lazily initializing it on first call.
 */
export function getDb(customPath?: string): AppDatabase {
  const targetPath = customPath ?? getEnvConfig().databasePath;

  if (globalForDb.__babyKickDb && globalForDb.__babyKickDb.dbPath === targetPath) {
    return globalForDb.__babyKickDb.db;
  }

  if (globalForDb.__babyKickDb) {
    globalForDb.__babyKickDb.sqlite.close();
  }

  const holder = createDatabase(targetPath);
  globalForDb.__babyKickDb = holder;
  return holder.db;
}

/**
 * Closes and clears the cached database instance (useful in tests).
 */
export function resetDbCache(): void {
  if (globalForDb.__babyKickDb) {
    globalForDb.__babyKickDb.sqlite.close();
    globalForDb.__babyKickDb = undefined;
  }
}
