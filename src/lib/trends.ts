import type { TimeOfDayBucket } from "./session-timer";

export interface SessionRecord {
  id: string;
  startedAt: string;
  endedAt: string;
  durationMs: number;
  totalPausedMs: number;
  kickCount: number;
  targetKicks: number;
  completedTarget: boolean;
  reachedTwoHours: boolean;
  timeOfDay: TimeOfDayBucket;
  tags: string[];
  notes: string | null;
}

export interface TimeOfDayStats {
  bucket: TimeOfDayBucket;
  label: string;
  sessionCount: number;
  completedCount: number;
  averageDurationMs: number | null;
}

export interface TrendChartPoint {
  id: string;
  startedAt: string;
  shortDate: string;
  durationMinutes: number;
  kickCount: number;
  targetKicks: number;
  completedTarget: boolean;
  timeOfDay: TimeOfDayBucket;
}

export interface TrendSummary {
  totalSessions: number;
  completedSessions: number;
  averageDurationMs: number | null;
  medianDurationMs: number | null;
  fastestDurationMs: number | null;
  bestTimeOfDay: TimeOfDayStats | null;
  timeOfDayBreakdown: TimeOfDayStats[];
  chartPoints: TrendChartPoint[];
}

const TIME_OF_DAY_LABELS: Record<TimeOfDayBucket, string> = {
  morning: "Morning",
  afternoon: "Afternoon",
  evening: "Evening",
  night: "Night",
};

const BUCKETS: TimeOfDayBucket[] = ["morning", "afternoon", "evening", "night"];

/**
 * Computes summary statistics, time-of-day averages, and chart series from stored sessions.
 */
export function computeTrendSummary(sessions: SessionRecord[]): TrendSummary {
  const completed = sessions.filter((s) => s.completedTarget);
  const completedDurations = completed
    .map((s) => s.durationMs)
    .sort((a, b) => a - b);

  let averageDurationMs: number | null = null;
  let medianDurationMs: number | null = null;
  let fastestDurationMs: number | null = null;

  if (completedDurations.length > 0) {
    const sum = completedDurations.reduce((acc, d) => acc + d, 0);
    averageDurationMs = Math.round(sum / completedDurations.length);
    fastestDurationMs = completedDurations[0];

    const mid = Math.floor(completedDurations.length / 2);
    medianDurationMs =
      completedDurations.length % 2 === 1
        ? completedDurations[mid]
        : Math.round((completedDurations[mid - 1] + completedDurations[mid]) / 2);
  }

  const timeOfDayBreakdown: TimeOfDayStats[] = BUCKETS.map((bucket) => {
    const matching = sessions.filter((s) => s.timeOfDay === bucket);
    const matchingCompleted = matching.filter((s) => s.completedTarget);
    const avg =
      matchingCompleted.length > 0
        ? Math.round(
            matchingCompleted.reduce((acc, s) => acc + s.durationMs, 0) /
              matchingCompleted.length
          )
        : null;

    return {
      bucket,
      label: TIME_OF_DAY_LABELS[bucket],
      sessionCount: matching.length,
      completedCount: matchingCompleted.length,
      averageDurationMs: avg,
    };
  });

  const bestTimeOfDay =
    timeOfDayBreakdown
      .filter((item) => item.completedCount > 0 && item.averageDurationMs !== null)
      .sort((a, b) => (a.averageDurationMs ?? Infinity) - (b.averageDurationMs ?? Infinity))[0] ??
    null;

  const chronological = [...sessions]
    .sort((a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime())
    .slice(-14);

  const chartPoints: TrendChartPoint[] = chronological.map((s) => {
    const dt = new Date(s.startedAt);
    const shortDate = `${dt.getMonth() + 1}/${dt.getDate()}`;
    return {
      id: s.id,
      startedAt: s.startedAt,
      shortDate,
      durationMinutes: Number((s.durationMs / 60000).toFixed(1)),
      kickCount: s.kickCount,
      targetKicks: s.targetKicks,
      completedTarget: s.completedTarget,
      timeOfDay: s.timeOfDay,
    };
  });

  return {
    totalSessions: sessions.length,
    completedSessions: completed.length,
    averageDurationMs,
    medianDurationMs,
    fastestDurationMs,
    bestTimeOfDay,
    timeOfDayBreakdown,
    chartPoints,
  };
}

/**
 * Escapes a single CSV field and mitigates spreadsheet formula injection.
 */
export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Serializes kick sessions into an OB-GYN friendly CSV document.
 */
export function sessionsToCsv(sessions: SessionRecord[]): string {
  const headers = [
    "Session ID",
    "Started At (ISO)",
    "Ended At (ISO)",
    "Duration (Minutes)",
    "Kicks Recorded",
    "Target Kicks",
    "Completed Target",
    "Reached 2 Hours",
    "Time of Day",
    "Tags",
    "Notes",
  ];

  const rows = sessions.map((s) => [
    s.id,
    s.startedAt,
    s.endedAt,
    (s.durationMs / 60000).toFixed(1),
    s.kickCount,
    s.targetKicks,
    s.completedTarget ? "Yes" : "No",
    s.reachedTwoHours ? "Yes" : "No",
    TIME_OF_DAY_LABELS[s.timeOfDay] ?? s.timeOfDay,
    s.tags.join("; "),
    s.notes ?? "",
  ]);

  return [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(","))
    .join("\r\n");
}
