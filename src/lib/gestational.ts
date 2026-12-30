/**
 * Location-agnostic gestational age calculation utilities based on Estimated Due Date (EDD).
 */

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const FULL_TERM_DAYS = 280; // 40 weeks 0 days.

export interface GestationalAgeInfo {
  weeks: number;
  days: number;
  totalDays: number;
  daysUntilDue: number;
  trimester: 1 | 2 | 3;
  progressPercent: number;
  label: string;
  isDueSoon: boolean;
  isPastDue: boolean;
}

/**
 * Parses a strict YYYY-MM-DD calendar string into UTC epoch milliseconds at 00:00:00Z.
 */
export function parsePlainDateUtcMs(dateStr: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const utcMs = Date.UTC(year, month - 1, day);
  const check = new Date(utcMs);

  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  return utcMs;
}

/**
 * Formats a Date object into a local YYYY-MM-DD string without UTC day-shift bugs.
 */
export function getLocalPlainDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Computes gestational week, day, trimester, and countdown from an EDD (YYYY-MM-DD).
 */
export function calculateGestationalAge(
  dueDateStr: string | null | undefined,
  referenceDateStr: string = getLocalPlainDateString()
): GestationalAgeInfo | null {
  if (!dueDateStr) {
    return null;
  }

  const dueUtc = parsePlainDateUtcMs(dueDateStr);
  const refUtc = parsePlainDateUtcMs(referenceDateStr);
  if (dueUtc === null || refUtc === null) {
    return null;
  }

  const daysUntilDue = Math.round((dueUtc - refUtc) / MS_PER_DAY);
  const totalDays = FULL_TERM_DAYS - daysUntilDue;

  // Guard against implausible dates outside a normal pregnancy span.
  if (totalDays < 0 || totalDays > 315) {
    return null;
  }

  const weeks = Math.floor(totalDays / 7);
  const days = totalDays % 7;

  let trimester: 1 | 2 | 3 = 1;
  if (weeks >= 28) {
    trimester = 3;
  } else if (weeks >= 14) {
    trimester = 2;
  }

  const progressPercent = Math.min(100, Math.max(0, Math.round((totalDays / FULL_TERM_DAYS) * 100)));

  return {
    weeks,
    days,
    totalDays,
    daysUntilDue,
    trimester,
    progressPercent,
    label: `${weeks}w ${days}d`,
    isDueSoon: daysUntilDue >= 0 && daysUntilDue <= 14,
    isPastDue: daysUntilDue < 0,
  };
}
