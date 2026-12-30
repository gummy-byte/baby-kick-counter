import Database from "better-sqlite3";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createDatabase } from "@/db";
import { generateScriptableWidgetScript } from "@/lib/widget-script";

describe("widget script and DB migration", () => {
  it("generates a syntactically valid interactive Scriptable 1.8+ widget script", () => {
    const script = generateScriptableWidgetScript(
      "https://kicks.example.com/",
      "abc123token"
    );
    expect(script).toContain('const APP_URL = "https://kicks.example.com";');
    expect(script).toContain('const WIDGET_TOKEN = "abc123token";');
    expect(script).toContain("Authorization: `Bearer ${WIDGET_TOKEN}`");
    expect(script).toContain("accessoryRectangular");
    expect(script).toContain("args.widgetAction");
    expect(script).toContain("addButton");
    expect(script).toContain("applyTimerStyle");
    expect(script).toContain("FileManager.local()");
    expect(script).toContain("/api/widget/action");

    // Verify the generated script has valid async JS syntax (no top-level return errors).
    const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor as new (
      body: string
    ) => unknown;
    expect(() => new AsyncFunction(script)).not.toThrow();
  });

  it("adds widget_token column and active_session table automatically to pre-existing SQLite databases", () => {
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

      const tables = upgraded.sqlite
        .prepare("SELECT name FROM sqlite_master WHERE type='table'")
        .all() as Array<{ name: string }>;
      expect(tables.some((t) => t.name === "active_session")).toBe(true);

      upgraded.sqlite.close();
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
