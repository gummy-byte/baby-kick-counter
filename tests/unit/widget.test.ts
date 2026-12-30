import Database from "better-sqlite3";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createDatabase } from "@/db";
import { generateScriptableWidgetScript } from "@/lib/widget-script";

describe("widget script and DB migration", () => {
  it("generates a valid Scriptable widget script with normalized origin and token", () => {
    const script = generateScriptableWidgetScript(
      "https://kicks.example.com/",
      "abc123token"
    );
    expect(script).toContain('const APP_URL = "https://kicks.example.com";');
    expect(script).toContain('const WIDGET_TOKEN = "abc123token";');
    expect(script).toContain("Authorization: `Bearer ${WIDGET_TOKEN}`");
    expect(script).toContain("accessoryRectangular");
  });

  it("adds widget_token column automatically to pre-existing SQLite databases", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "bkc-upgrade-"));
    const dbFile = path.join(tmpDir, "legacy.db");

    try {
      const legacy = new Database(dbFile);
      legacy.exec(`
        CREATE TABLE settings (
          id INTEGER PRIMARY KEY,
          due_date TEXT,
          baby_name TEXT,
          theme_preference TEXT NOT NULL DEFAULT 'system',
          haptics_enabled INTEGER NOT NULL DEFAULT 1,
          target_kicks INTEGER NOT NULL DEFAULT 10,
          updated_at TEXT NOT NULL
        );
        INSERT INTO settings (id, updated_at) VALUES (1, '2026-12-30T00:00:00.000Z');
      `);
      legacy.close();

      const upgraded = createDatabase(dbFile);
      const cols = upgraded.sqlite
        .prepare("PRAGMA table_info(settings)")
        .all() as Array<{ name: string }>;
      expect(cols.some((c) => c.name === "widget_token")).toBe(true);
      upgraded.sqlite.close();
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
