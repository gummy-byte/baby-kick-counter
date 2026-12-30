import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey(),
  dueDate: text("due_date"),
  babyName: text("baby_name"),
  themePreference: text("theme_preference").notNull().default("system"),
  hapticsEnabled: integer("haptics_enabled", { mode: "boolean" }).notNull().default(true),
  targetKicks: integer("target_kicks").notNull().default(10),
  widgetToken: text("widget_token"),
  updatedAt: text("updated_at").notNull(),
});

export const kickSessions = sqliteTable("kick_sessions", {
  id: text("id").primaryKey(),
  startedAt: text("started_at").notNull(),
  endedAt: text("ended_at").notNull(),
  durationMs: integer("duration_ms").notNull(),
  totalPausedMs: integer("total_paused_ms").notNull().default(0),
  kickCount: integer("kick_count").notNull(),
  targetKicks: integer("target_kicks").notNull().default(10),
  completedTarget: integer("completed_target", { mode: "boolean" }).notNull().default(true),
  reachedTwoHours: integer("reached_two_hours", { mode: "boolean" }).notNull().default(false),
  timeOfDay: text("time_of_day").notNull(),
  tags: text("tags").notNull().default("[]"),
  notes: text("notes"),
  createdAt: text("created_at").notNull(),
});

export const kickEvents = sqliteTable("kick_events", {
  id: text("id").primaryKey(),
  sessionId: text("session_id")
    .notNull()
    .references(() => kickSessions.id, { onDelete: "cascade" }),
  sequenceNumber: integer("sequence_number").notNull(),
  recordedAt: text("recorded_at").notNull(),
  elapsedMs: integer("elapsed_ms").notNull(),
});

export const activeSession = sqliteTable("active_session", {
  id: integer("id").primaryKey(),
  sessionId: text("session_id").notNull(),
  startedAtMs: integer("started_at_ms").notNull(),
  pausedAtMs: integer("paused_at_ms"),
  totalPausedMs: integer("total_paused_ms").notNull().default(0),
  targetKicks: integer("target_kicks").notNull().default(10),
  kicksJson: text("kicks_json").notNull().default("[]"),
  updatedAt: text("updated_at").notNull(),
});

export type SettingsRow = typeof settings.$inferSelect;
export type KickSessionRow = typeof kickSessions.$inferSelect;
export type KickEventRow = typeof kickEvents.$inferSelect;
export type ActiveSessionRow = typeof activeSession.$inferSelect;
