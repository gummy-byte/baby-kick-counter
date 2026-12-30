import { describe, expect, it } from "vitest";
import {
  ACTIVE_SESSION_STORAGE_KEY,
  classifyTimeOfDay,
  clearActiveSession,
  computeElapsedMs,
  formatDuration,
  formatDurationHuman,
  hasReachedTwoHours,
  loadActiveSession,
  pauseSession,
  recordKick,
  resumeSession,
  saveActiveSession,
  startSessionWithFirstKick,
  TWO_HOURS_MS,
  undoLastKick,
} from "@/lib/session-timer";

describe("session-timer", () => {
  it("starts a session with first kick and records subsequent kicks accurately", () => {
    const t0 = 1_700_000_000_000;
    const s1 = startSessionWithFirstKick(t0, 10);
    expect(s1.kicks).toHaveLength(1);
    expect(s1.kicks[0].sequenceNumber).toBe(1);
    expect(s1.kicks[0].elapsedMs).toBe(0);

    const s2 = recordKick(s1, t0 + 45_000, 10);
    expect(s2.kicks).toHaveLength(2);
    expect(s2.kicks[1].elapsedMs).toBe(45_000);

    // Also auto-starts when null is passed to recordKick.
    const fresh = recordKick(null, t0 + 1000, 10);
    expect(fresh.kicks).toHaveLength(1);
  });

  it("does not exceed targetKicks once target is reached", () => {
    let session = startSessionWithFirstKick(1000, 3);
    session = recordKick(session, 2000, 3);
    session = recordKick(session, 3000, 3);
    expect(session.kicks).toHaveLength(3);

    const extra = recordKick(session, 4000, 3);
    expect(extra.kicks).toHaveLength(3);
  });

  it("undoes kicks and returns null when undoing the only kick", () => {
    const s1 = startSessionWithFirstKick(1000, 10);
    const s2 = recordKick(s1, 5000, 10);
    const afterUndo = undoLastKick(s2);
    expect(afterUndo?.kicks).toHaveLength(1);

    const cleared = undoLastKick(afterUndo);
    expect(cleared).toBeNull();
    expect(undoLastKick(null)).toBeNull();
  });

  it("computes elapsed time accurately across phone lock and pause/resume intervals", () => {
    const t0 = 1_000_000;
    let state = startSessionWithFirstKick(t0);

    // Active for 60s.
    expect(computeElapsedMs(state, t0 + 60_000)).toBe(60_000);

    // Paused at +60s for 120s.
    state = pauseSession(state, t0 + 60_000);
    expect(pauseSession(state, t0 + 70_000).pausedAtMs).toBe(t0 + 60_000);
    expect(computeElapsedMs(state, t0 + 150_000)).toBe(60_000);

    // Resumed at +180s.
    state = resumeSession(state, t0 + 180_000);
    expect(resumeSession(state, t0 + 185_000).pausedAtMs).toBeNull();
    expect(state.totalPausedMs).toBe(120_000);

    // At +210s, total active time is 60s + 30s = 90s.
    expect(computeElapsedMs(state, t0 + 210_000)).toBe(90_000);

    // Tapping a kick while paused auto-resumes cleanly.
    const pausedAgain = pauseSession(state, t0 + 210_000);
    const tappedWhilePaused = recordKick(pausedAgain, t0 + 250_000);
    expect(tappedWhilePaused.pausedAtMs).toBeNull();
    expect(tappedWhilePaused.kicks).toHaveLength(2);
    expect(tappedWhilePaused.kicks[1].elapsedMs).toBe(90_000);
  });

  it("detects 2-hour check-in threshold", () => {
    const t0 = 1_000_000;
    const state = startSessionWithFirstKick(t0);
    expect(hasReachedTwoHours(null, t0)).toBe(false);
    expect(hasReachedTwoHours(state, t0 + TWO_HOURS_MS - 1)).toBe(false);
    expect(hasReachedTwoHours(state, t0 + TWO_HOURS_MS)).toBe(true);
  });

  it("formats durations and classifies time of day", () => {
    expect(formatDuration(0)).toBe("00:00");
    expect(formatDuration(75_000)).toBe("01:15");
    expect(formatDuration(3_725_000)).toBe("1:02:05");

    expect(formatDurationHuman(12_000)).toBe("12 sec");
    expect(formatDurationHuman(14 * 60_000)).toBe("14 min");
    expect(formatDurationHuman(75 * 60_000)).toBe("1h 15m");
    expect(formatDurationHuman(120 * 60_000)).toBe("2h");

    expect(classifyTimeOfDay(new Date(2026, 0, 1, 8, 30).getTime())).toBe("morning");
    expect(classifyTimeOfDay(new Date(2026, 0, 1, 14, 0).getTime())).toBe("afternoon");
    expect(classifyTimeOfDay(new Date(2026, 0, 1, 19, 15).getTime())).toBe("evening");
    expect(classifyTimeOfDay(new Date(2026, 0, 1, 23, 0).getTime())).toBe("night");
    expect(classifyTimeOfDay(new Date(2026, 0, 1, 3, 0).getTime())).toBe("night");
  });

  it("saves, loads, and clears active session in localStorage", () => {
    const store = new Map<string, string>();
    const mockWindow = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, v),
        removeItem: (k: string) => void store.delete(k),
      },
    };
    (globalThis as unknown as { window?: typeof mockWindow }).window = mockWindow;

    const session = startSessionWithFirstKick(5_000_000, 10);
    saveActiveSession(session);
    expect(store.has(ACTIVE_SESSION_STORAGE_KEY)).toBe(true);

    const loaded = loadActiveSession();
    expect(loaded?.id).toBe(session.id);
    expect(loaded?.kicks).toHaveLength(1);

    // Invalid JSON in storage returns null safely.
    store.set(ACTIVE_SESSION_STORAGE_KEY, "{not-json");
    expect(loadActiveSession()).toBeNull();

    store.set(ACTIVE_SESSION_STORAGE_KEY, JSON.stringify({ id: 123 }));
    expect(loadActiveSession()).toBeNull();

    clearActiveSession();
    expect(store.has(ACTIVE_SESSION_STORAGE_KEY)).toBe(false);
    delete (globalThis as unknown as { window?: typeof mockWindow }).window;
  });
});
