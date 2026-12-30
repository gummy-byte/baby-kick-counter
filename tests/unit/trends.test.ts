import { describe, expect, it } from "vitest";
import { computeTrendSummary, escapeCsvCell, sessionsToCsv, type SessionRecord } from "@/lib/trends";

const SAMPLE_SESSIONS: SessionRecord[] = [
  {
    id: "s1",
    startedAt: "2026-12-28T08:00:00.000Z",
    endedAt: "2026-12-28T08:12:00.000Z",
    durationMs: 12 * 60_000,
    totalPausedMs: 0,
    kickCount: 10,
    targetKicks: 10,
    completedTarget: true,
    reachedTwoHours: false,
    timeOfDay: "morning",
    tags: ["After meal"],
    notes: "Steady kicks",
  },
  {
    id: "s2",
    startedAt: "2026-12-29T19:00:00.000Z",
    endedAt: "2026-12-29T19:08:00.000Z",
    durationMs: 8 * 60_000,
    totalPausedMs: 0,
    kickCount: 10,
    targetKicks: 10,
    completedTarget: true,
    reachedTwoHours: false,
    timeOfDay: "evening",
    tags: ["Bedtime", "Cold drink"],
    notes: null,
  },
  {
    id: "s3",
    startedAt: "2026-12-30T14:00:00.000Z",
    endedAt: "2026-12-30T14:20:00.000Z",
    durationMs: 20 * 60_000,
    totalPausedMs: 60_000,
    kickCount: 6,
    targetKicks: 10,
    completedTarget: false,
    reachedTwoHours: false,
    timeOfDay: "afternoon",
    tags: [],
    notes: "=SUM(A1:A2)",
  },
];

describe("trends and CSV export", () => {
  it("computes averages, medians, fastest duration, and best time of day", () => {
    const summary = computeTrendSummary(SAMPLE_SESSIONS);

    expect(summary.totalSessions).toBe(3);
    expect(summary.completedSessions).toBe(2);
    expect(summary.averageDurationMs).toBe(10 * 60_000);
    expect(summary.medianDurationMs).toBe(10 * 60_000);
    expect(summary.fastestDurationMs).toBe(8 * 60_000);
    expect(summary.bestTimeOfDay?.bucket).toBe("evening");
    expect(summary.chartPoints).toHaveLength(3);
    expect(summary.chartPoints[0].id).toBe("s1");
  });

  it("handles empty session lists cleanly", () => {
    const empty = computeTrendSummary([]);
    expect(empty.totalSessions).toBe(0);
    expect(empty.averageDurationMs).toBeNull();
    expect(empty.bestTimeOfDay).toBeNull();
    expect(empty.chartPoints).toEqual([]);
  });

  it("escapes CSV cells and prevents spreadsheet formula injection", () => {
    expect(escapeCsvCell("=CMD()")).toBe("'=CMD()");
    expect(escapeCsvCell("+123")).toBe("'+123");
    expect(escapeCsvCell('hello, "world"')).toBe('"hello, ""world"""');

    const csv = sessionsToCsv(SAMPLE_SESSIONS);
    const lines = csv.split("\r\n");
    expect(lines).toHaveLength(4);
    expect(lines[0]).toContain("Session ID,Started At (ISO)");
    expect(lines[2]).toContain("Bedtime; Cold drink");
    expect(lines[3]).toContain("'=SUM(A1:A2)");
  });
});
