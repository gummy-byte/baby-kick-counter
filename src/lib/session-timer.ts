/**
 * Timestamp-based Count-to-10 session engine designed to survive phone locks and tab suspension.
 */

export const ACTIVE_SESSION_STORAGE_KEY = "baby_kick_counter_active_session_v1";
export const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
export const DEFAULT_TARGET_KICKS = 10;

export type TimeOfDayBucket = "morning" | "afternoon" | "evening" | "night";

export interface ActiveKick {
  id: string;
  sequenceNumber: number;
  recordedAtMs: number;
  elapsedMs: number;
}

export interface ActiveSessionState {
  id: string;
  startedAtMs: number;
  pausedAtMs: number | null;
  totalPausedMs: number;
  targetKicks: number;
  kicks: ActiveKick[];
}

function generateId(): string {
  if (typeof globalThis.crypto !== "undefined" && typeof globalThis.crypto.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `kick_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Computes active elapsed milliseconds from timestamps, excluding all paused intervals.
 */
export function computeElapsedMs(
  state: ActiveSessionState,
  nowMs: number = Date.now()
): number {
  const effectiveEndMs = state.pausedAtMs !== null ? state.pausedAtMs : nowMs;
  return Math.max(0, effectiveEndMs - state.startedAtMs - state.totalPausedMs);
}

/**
 * Creates a new session immediately on the first kick tap.
 */
export function startSessionWithFirstKick(
  nowMs: number = Date.now(),
  targetKicks: number = DEFAULT_TARGET_KICKS
): ActiveSessionState {
  const safeTarget = Math.max(1, Math.min(50, Math.round(targetKicks)));
  return {
    id: generateId(),
    startedAtMs: nowMs,
    pausedAtMs: null,
    totalPausedMs: 0,
    targetKicks: safeTarget,
    kicks: [
      {
        id: generateId(),
        sequenceNumber: 1,
        recordedAtMs: nowMs,
        elapsedMs: 0,
      },
    ],
  };
}

/**
 * Records a kick in an existing session or starts a new session if none is active.
 * Auto-resumes a paused session so a tap is never silently dropped.
 */
export function recordKick(
  state: ActiveSessionState | null,
  nowMs: number = Date.now(),
  targetKicks: number = DEFAULT_TARGET_KICKS
): ActiveSessionState {
  if (!state) {
    return startSessionWithFirstKick(nowMs, targetKicks);
  }

  let workingState = state;
  if (workingState.pausedAtMs !== null) {
    workingState = resumeSession(workingState, nowMs);
  }

  if (workingState.kicks.length >= workingState.targetKicks) {
    return workingState;
  }

  const elapsedMs = computeElapsedMs(workingState, nowMs);
  const nextKick: ActiveKick = {
    id: generateId(),
    sequenceNumber: workingState.kicks.length + 1,
    recordedAtMs: nowMs,
    elapsedMs,
  };

  return {
    ...workingState,
    kicks: [...workingState.kicks, nextKick],
  };
}

/**
 * Removes the most recent kick, or clears the active session when only one kick existed.
 */
export function undoLastKick(state: ActiveSessionState | null): ActiveSessionState | null {
  if (!state || state.kicks.length <= 1) {
    return null;
  }

  return {
    ...state,
    kicks: state.kicks.slice(0, -1),
  };
}

/**
 * Pauses the active session timer at nowMs.
 */
export function pauseSession(
  state: ActiveSessionState,
  nowMs: number = Date.now()
): ActiveSessionState {
  if (state.pausedAtMs !== null) {
    return state;
  }

  return {
    ...state,
    pausedAtMs: nowMs,
  };
}

/**
 * Resumes a paused session and adds the paused interval to totalPausedMs.
 */
export function resumeSession(
  state: ActiveSessionState,
  nowMs: number = Date.now()
): ActiveSessionState {
  if (state.pausedAtMs === null) {
    return state;
  }

  const pausedDuration = Math.max(0, nowMs - state.pausedAtMs);
  return {
    ...state,
    pausedAtMs: null,
    totalPausedMs: state.totalPausedMs + pausedDuration,
  };
}

/**
 * Returns true once active elapsed time reaches or exceeds two hours.
 */
export function hasReachedTwoHours(
  state: ActiveSessionState | null,
  nowMs: number = Date.now()
): boolean {
  if (!state) {
    return false;
  }
  return computeElapsedMs(state, nowMs) >= TWO_HOURS_MS;
}

/**
 * Formats millisecond duration into MM:SS or H:MM:SS for display.
 */
export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }

  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/**
 * Formats millisecond duration into concise human prose (e.g., "14 min" or "1h 12m").
 */
export function formatDurationHuman(ms: number): string {
  const totalMinutes = Math.max(0, Math.round(ms / 60000));
  if (totalMinutes < 1) {
    const seconds = Math.max(1, Math.round(ms / 1000));
    return `${seconds} sec`;
  }
  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
}

/**
 * Classifies a local timestamp into morning, afternoon, evening, or night.
 */
export function classifyTimeOfDay(timestampMs: number): TimeOfDayBucket {
  const hour = new Date(timestampMs).getHours();
  if (hour >= 5 && hour < 12) {
    return "morning";
  }
  if (hour >= 12 && hour < 17) {
    return "afternoon";
  }
  if (hour >= 17 && hour < 21) {
    return "evening";
  }
  return "night";
}

/**
 * Safely persists active session state to localStorage.
 */
export function saveActiveSession(state: ActiveSessionState): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private browsing errors gracefully.
  }
}

/**
 * Safely loads and validates active session state from localStorage.
 */
export function loadActiveSession(): ActiveSessionState | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<ActiveSessionState>;
    if (
      typeof parsed.id !== "string" ||
      typeof parsed.startedAtMs !== "number" ||
      typeof parsed.totalPausedMs !== "number" ||
      typeof parsed.targetKicks !== "number" ||
      !Array.isArray(parsed.kicks)
    ) {
      return null;
    }
    return {
      id: parsed.id,
      startedAtMs: parsed.startedAtMs,
      pausedAtMs: typeof parsed.pausedAtMs === "number" ? parsed.pausedAtMs : null,
      totalPausedMs: parsed.totalPausedMs,
      targetKicks: parsed.targetKicks,
      kicks: parsed.kicks,
    };
  } catch {
    return null;
  }
}

/**
 * Removes active session state from localStorage.
 */
export function clearActiveSession(): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage access errors gracefully.
  }
}
