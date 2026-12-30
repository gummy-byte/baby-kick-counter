import { describe, expect, it } from "vitest";
import {
  calculateGestationalAge,
  getLocalPlainDateString,
  parsePlainDateUtcMs,
} from "@/lib/gestational";

describe("gestational age calculations", () => {
  it("parses valid YYYY-MM-DD dates and rejects invalid calendar dates", () => {
    expect(parsePlainDateUtcMs("2026-02-28")).not.toBeNull();
    expect(parsePlainDateUtcMs("2024-02-29")).not.toBeNull(); // Leap year.
    expect(parsePlainDateUtcMs("2026-02-29")).toBeNull(); // Non-leap year.
    expect(parsePlainDateUtcMs("2026-13-01")).toBeNull();
    expect(parsePlainDateUtcMs("not-a-date")).toBeNull();
  });

  it("calculates exact gestational week, day, and trimester", () => {
    // 280 days before 2027-02-15: let's test exact day offsets.
    const dueDate = "2027-02-15";

    // On due date => 40w 0d.
    const onDue = calculateGestationalAge(dueDate, "2027-02-15");
    expect(onDue).toMatchObject({
      weeks: 40,
      days: 0,
      totalDays: 280,
      daysUntilDue: 0,
      trimester: 3,
      progressPercent: 100,
      label: "40w 0d",
      isDueSoon: true,
      isPastDue: false,
    });

    // 53 days before due date => 280 - 53 = 227 days => 32w 3d.
    const ref53 = calculateGestationalAge(dueDate, "2026-12-24");
    expect(ref53).toMatchObject({
      weeks: 32,
      days: 3,
      totalDays: 227,
      daysUntilDue: 53,
      trimester: 3,
      label: "32w 3d",
      isDueSoon: false,
      isPastDue: false,
    });

    // 3 days past due date => 40w 3d.
    const pastDue = calculateGestationalAge(dueDate, "2027-02-18");
    expect(pastDue).toMatchObject({
      weeks: 40,
      days: 3,
      isPastDue: true,
      daysUntilDue: -3,
    });
  });

  it("returns null for missing or implausible pregnancy spans", () => {
    expect(calculateGestationalAge(null, "2026-12-30")).toBeNull();
    expect(calculateGestationalAge("2029-01-01", "2026-12-30")).toBeNull();
    expect(calculateGestationalAge("2025-01-01", "2026-12-30")).toBeNull();
  });

  it("formats local calendar dates consistently", () => {
    const sample = new Date(2026, 11, 30, 23, 55, 0);
    expect(getLocalPlainDateString(sample)).toBe("2026-12-30");
  });
});
