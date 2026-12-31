import Database from "better-sqlite3";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createDatabase } from "@/db";
import {
  generateScriptableWidgetScript,
  WIDGET_LAYOUT_OPTIONS,
} from "@/lib/widget-script";

describe("widget script and DB migration", () => {
  it("generates syntactically valid interactive Scriptable 1.8+ scripts for all 4 layout styles", () => {
    const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor as new (
      body: string
    ) => unknown;

    for (const option of WIDGET_LAYOUT_OPTIONS) {
      const script = generateScriptableWidgetScript(
        "https://kicks.example.com/",
        "abc123token",
        option.id
      );
      expect(script).toContain('const APP_URL = "https://kicks.example.com";');
      expect(script).toContain('const WIDGET_TOKEN = "abc123token";');
      expect(script).toContain(`const WIDGET_STYLE = "${option.id}";`);
      expect(script).toContain("Authorization: `Bearer ${WIDGET_TOKEN}`");
      expect(script).toContain("accessoryRectangular");
      expect(script).toContain("args.widgetAction");
      expect(script).toContain("addButton");
      expect(script).toContain("applyTimerStyle");
      expect(script).toContain("FileManager.local()");
      expect(script).toContain("/api/widget/action");
      expect(script).toContain("sentIds");
      expect(script).toContain("applyOpToSummary");

      if (option.id === "ring") {
        expect(script).toContain('style: "circular"');
        expect(script).toContain("presentMedium()");
      } else if (option.id === "bar") {
        expect(script).toContain('style: "linear"');
        expect(script).toContain("presentMedium()");
      } else if (option.id === "minimal") {
        expect(script).toContain("presentSmall()");
      } else if (option.id === "dashboard") {
        expect(script).toContain('todayCard.addText("Today")');
        expect(script).toContain("presentMedium()");
      }

      // Verify the generated script has valid async JS syntax (no top-level return errors).
      expect(() => new AsyncFunction(script)).not.toThrow();
    }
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
