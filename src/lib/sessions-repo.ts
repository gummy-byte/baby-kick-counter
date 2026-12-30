import { desc, eq, asc } from "drizzle-orm";
import { getDb, type AppDatabase } from "@/db";
import { kickEvents, kickSessions, settings, type KickSessionRow, type SettingsRow } from "@/db/schema";
import {
  classifyTimeOfDay,
  formatDurationHuman,
  type TimeOfDayBucket,
} from "./session-timer";
import type { SessionRecord } from "./trends";
import {
  calculateGestationalAge,
  getLocalPlainDateString,
  parsePlainDateUtcMs,
  type GestationalAgeInfo,
} from "./gestational";

export interface KickEventInput {
  id?: string;
  sequenceNumber: number;
  recordedAtMs: number;
  elapsedMs: number;
}

export interface CreateSessionInput {
  id?: string;
  startedAtMs: number;
  endedAtMs: number;
  durationMs: number;
  totalPausedMs: number;
  targetKicks?: number;
  kicks: KickEventInput[];
  tags?: string[];
  notes?: string | null;
}

export interface UpdateSettingsInput {
  dueDate?: string | null;
  babyName?: string | null;
  themePreference?: "system" | "light" | "dark";
  hapticsEnabled?: boolean;
  targetKicks?: number;
}

function parseTags(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is string => typeof item === "string");
    }
    return [];
  } catch {
    return [];
  }
}

function sanitizeTags(tags: unknown): string[] {
  if (!Array.isArray(tags)) {
    return [];
  }
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const tag of tags) {
    if (typeof tag === "string") {
      const trimmed = tag.trim().slice(0, 40);
      if (trimmed && !seen.has(trimmed)) {
        seen.add(trimmed);
        cleaned.push(trimmed);
      }
    }
  }
  return cleaned.slice(0, 12);
}

function sanitizeNotes(notes: unknown): string | null {
  if (typeof notes !== "string") {
    return null;
  }
  const trimmed = notes.trim().slice(0, 1000);
  return trimmed.length > 0 ? trimmed : null;
}

function mapSessionRow(row: KickSessionRow): SessionRecord {
  const validBuckets = new Set<TimeOfDayBucket>(["morning", "afternoon", "evening", "night"]);
  const bucket = validBuckets.has(row.timeOfDay as TimeOfDayBucket)
    ? (row.timeOfDay as TimeOfDayBucket)
    : "morning";

  return {
    id: row.id,
    startedAt: row.startedAt,
    endedAt: row.endedAt,
    durationMs: row.durationMs,
    totalPausedMs: row.totalPausedMs,
    kickCount: row.kickCount,
    targetKicks: row.targetKicks,
    completedTarget: Boolean(row.completedTarget),
    reachedTwoHours: Boolean(row.reachedTwoHours),
    timeOfDay: bucket,
    tags: parseTags(row.tags),
    notes: row.notes,
  };
}

/**
 * Lists stored kick sessions in reverse chronological order.
 */
export function listSessions(limit?: number, db: AppDatabase = getDb()): SessionRecord[] {
  const query = db.select().from(kickSessions).orderBy(desc(kickSessions.startedAt));
  const rows = typeof limit === "number" && limit > 0 ? query.limit(limit).all() : query.all();
  return rows.map(mapSessionRow);
}

/**
 * Retrieves a single session and its individual kick timestamps by ID.
 */
export function getSessionWithEvents(id: string, db: AppDatabase = getDb()) {
  const row = db.select().from(kickSessions).where(eq(kickSessions.id, id)).get();
  if (!row) {
    return null;
  }
  const events = db
    .select()
    .from(kickEvents)
    .where(eq(kickEvents.sessionId, id))
    .orderBy(asc(kickEvents.sequenceNumber))
    .all();

  return {
    ...mapSessionRow(row),
    kicks: events,
  };
}

/**
 * Validates and persists a completed or early-finished Count-to-10 session with its kicks.
 */
export function createSession(
  input: CreateSessionInput,
  db: AppDatabase = getDb()
): SessionRecord {
  if (!Number.isFinite(input.startedAtMs) || !Number.isFinite(input.endedAtMs)) {
    throw new Error("Invalid session timestamps.");
  }
  if (!Array.isArray(input.kicks) || input.kicks.length === 0) {
    throw new Error("A session must contain at least one kick.");
  }

  const sessionId =
    typeof input.id === "string" && input.id.trim().length > 0
      ? input.id.trim().slice(0, 100)
      : globalThis.crypto.randomUUID();

  const existing = db.select().from(kickSessions).where(eq(kickSessions.id, sessionId)).get();
  if (existing) {
    return mapSessionRow(existing);
  }

  const targetKicks = Math.max(1, Math.min(50, Math.round(input.targetKicks ?? 10)));
  const kickCount = input.kicks.length;
  const durationMs = Math.max(0, Math.round(input.durationMs));
  const totalPausedMs = Math.max(0, Math.round(input.totalPausedMs || 0));
  const completedTarget = kickCount >= targetKicks;
  const reachedTwoHours = durationMs >= 2 * 60 * 60 * 1000 && !completedTarget;
  const timeOfDay = classifyTimeOfDay(input.startedAtMs);
  const tags = sanitizeTags(input.tags);
  const notes = sanitizeNotes(input.notes);
  const nowIso = new Date().toISOString();

  db.transaction((tx) => {
    tx.insert(kickSessions)
      .values({
        id: sessionId,
        startedAt: new Date(input.startedAtMs).toISOString(),
        endedAt: new Date(input.endedAtMs).toISOString(),
        durationMs,
        totalPausedMs,
        kickCount,
        targetKicks,
        completedTarget,
        reachedTwoHours,
        timeOfDay,
        tags: JSON.stringify(tags),
        notes,
        createdAt: nowIso,
      })
      .run();

    for (let i = 0; i < input.kicks.length; i += 1) {
      const kick = input.kicks[i];
      tx.insert(kickEvents)
        .values({
          id:
            typeof kick.id === "string" && kick.id.trim().length > 0
              ? kick.id.trim().slice(0, 100)
              : globalThis.crypto.randomUUID(),
          sessionId,
          sequenceNumber: Number.isFinite(kick.sequenceNumber) ? kick.sequenceNumber : i + 1,
          recordedAt: new Date(kick.recordedAtMs).toISOString(),
          elapsedMs: Math.max(0, Math.round(kick.elapsedMs)),
        })
        .run();
    }
  });

  const saved = db.select().from(kickSessions).where(eq(kickSessions.id, sessionId)).get();
  if (!saved) {
    throw new Error("Failed to read back created session.");
  }
  return mapSessionRow(saved);
}

/**
 * Updates tags and/or notes on an existing kick session.
 */
export function updateSessionDetails(
  id: string,
  updates: { tags?: unknown; notes?: unknown },
  db: AppDatabase = getDb()
): SessionRecord | null {
  const existing = db.select().from(kickSessions).where(eq(kickSessions.id, id)).get();
  if (!existing) {
    return null;
  }

  const nextTags =
    updates.tags !== undefined ? JSON.stringify(sanitizeTags(updates.tags)) : existing.tags;
  const nextNotes =
    updates.notes !== undefined ? sanitizeNotes(updates.notes) : existing.notes;

  db.update(kickSessions)
    .set({
      tags: nextTags,
      notes: nextNotes,
    })
    .where(eq(kickSessions.id, id))
    .run();

  const updated = db.select().from(kickSessions).where(eq(kickSessions.id, id)).get();
  return updated ? mapSessionRow(updated) : null;
}

/**
 * Deletes a kick session and its child kick events by ID.
 */
export function deleteSessionById(id: string, db: AppDatabase = getDb()): boolean {
  const result = db.delete(kickSessions).where(eq(kickSessions.id, id)).run();
  return result.changes > 0;
}

/**
 * Reads the singleton household settings record, creating defaults if missing.
 */
export function getSettings(db: AppDatabase = getDb()): SettingsRow {
  const existing = db.select().from(settings).where(eq(settings.id, 1)).get();
  if (existing) {
    return existing;
  }

  const now = new Date().toISOString();
  db.insert(settings)
    .values({
      id: 1,
      dueDate: null,
      babyName: null,
      themePreference: "system",
      hapticsEnabled: true,
      targetKicks: 10,
      widgetToken: null,
      updatedAt: now,
    })
    .run();

  return db.select().from(settings).where(eq(settings.id, 1)).get()!;
}

/**
 * Generates and saves a new random bearer token for external iOS widgets.
 */
export function rotateWidgetToken(db: AppDatabase = getDb()): SettingsRow {
  getSettings(db);
  const bytes = new Uint8Array(24);
  globalThis.crypto.getRandomValues(bytes);
  const token = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

  db.update(settings)
    .set({
      widgetToken: token,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(settings.id, 1))
    .run();

  return getSettings(db);
}

/**
 * Disables external widget access by clearing the stored widget token.
 */
export function clearWidgetToken(db: AppDatabase = getDb()): SettingsRow {
  getSettings(db);
  db.update(settings)
    .set({
      widgetToken: null,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(settings.id, 1))
    .run();

  return getSettings(db);
}

export interface WidgetSummaryResponse {
  babyName: string | null;
  dueDate: string | null;
  targetKicks: number;
  gestational: GestationalAgeInfo | null;
  today: {
    date: string;
    sessionCount: number;
    completedCount: number;
    averageDurationMs: number | null;
    averageDurationLabel: string | null;
  };
  lastSession: {
    id: string;
    startedAt: string;
    kickCount: number;
    targetKicks: number;
    completedTarget: boolean;
    durationMs: number;
    durationLabel: string;
    timeOfDay: TimeOfDayBucket;
  } | null;
  updatedAt: string;
}

function toOffsetPlainDate(isoTimestamp: string, tzOffsetMinutes: number): string {
  const utcMs = new Date(isoTimestamp).getTime();
  const localShifted = new Date(utcMs - tzOffsetMinutes * 60_000);
  const year = localShifted.getUTCFullYear();
  const month = String(localShifted.getUTCMonth() + 1).padStart(2, "0");
  const day = String(localShifted.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Builds a compact summary payload for iOS Scriptable / Shortcuts widgets.
 */
export function getWidgetSummary(
  options: { referenceDate?: string; tzOffsetMinutes?: number } = {},
  db: AppDatabase = getDb()
): WidgetSummaryResponse {
  const currentSettings = getSettings(db);
  const tzOffsetMinutes = Number.isFinite(options.tzOffsetMinutes)
    ? (options.tzOffsetMinutes as number)
    : 0;
  const referenceDate =
    options.referenceDate && parsePlainDateUtcMs(options.referenceDate) !== null
      ? options.referenceDate
      : getLocalPlainDateString();

  const allSessions = listSessions(undefined, db);
  const todaySessions = allSessions.filter(
    (item) => toOffsetPlainDate(item.startedAt, tzOffsetMinutes) === referenceDate
  );
  const completedToday = todaySessions.filter((item) => item.completedTarget);
  const avgMs =
    completedToday.length > 0
      ? Math.round(
          completedToday.reduce((sum, item) => sum + item.durationMs, 0) /
            completedToday.length
        )
      : null;

  const latest = allSessions[0] ?? null;

  return {
    babyName: currentSettings.babyName,
    dueDate: currentSettings.dueDate,
    targetKicks: currentSettings.targetKicks,
    gestational: calculateGestationalAge(currentSettings.dueDate, referenceDate),
    today: {
      date: referenceDate,
      sessionCount: todaySessions.length,
      completedCount: completedToday.length,
      averageDurationMs: avgMs,
      averageDurationLabel: avgMs !== null ? formatDurationHuman(avgMs) : null,
    },
    lastSession: latest
      ? {
          id: latest.id,
          startedAt: latest.startedAt,
          kickCount: latest.kickCount,
          targetKicks: latest.targetKicks,
          completedTarget: latest.completedTarget,
          durationMs: latest.durationMs,
          durationLabel: formatDurationHuman(latest.durationMs),
          timeOfDay: latest.timeOfDay,
        }
      : null,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Validates and updates the singleton household settings record.
 */
export function updateSettings(
  input: UpdateSettingsInput,
  db: AppDatabase = getDb()
): SettingsRow {
  const current = getSettings(db);

  let nextDueDate = current.dueDate;
  if (input.dueDate !== undefined) {
    if (input.dueDate === null || input.dueDate.trim() === "") {
      nextDueDate = null;
    } else {
      const trimmed = input.dueDate.trim();
      if (parsePlainDateUtcMs(trimmed) === null) {
        throw new Error("Invalid due date format. Expected YYYY-MM-DD.");
      }
      nextDueDate = trimmed;
    }
  }

  let nextBabyName = current.babyName;
  if (input.babyName !== undefined) {
    if (input.babyName === null || input.babyName.trim() === "") {
      nextBabyName = null;
    } else {
      nextBabyName = input.babyName.trim().slice(0, 40);
    }
  }

  let nextTheme = current.themePreference;
  if (input.themePreference !== undefined) {
    if (!["system", "light", "dark"].includes(input.themePreference)) {
      throw new Error("Invalid theme preference.");
    }
    nextTheme = input.themePreference;
  }

  const nextHaptics =
    input.hapticsEnabled !== undefined ? Boolean(input.hapticsEnabled) : current.hapticsEnabled;

  let nextTargetKicks = current.targetKicks;
  if (input.targetKicks !== undefined) {
    const parsed = Math.round(input.targetKicks);
    if (!Number.isFinite(parsed) || parsed < 5 || parsed > 20) {
      throw new Error("Target kicks must be between 5 and 20.");
    }
    nextTargetKicks = parsed;
  }

  db.update(settings)
    .set({
      dueDate: nextDueDate,
      babyName: nextBabyName,
      themePreference: nextTheme,
      hapticsEnabled: nextHaptics,
      targetKicks: nextTargetKicks,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(settings.id, 1))
    .run();

  return getSettings(db);
}
