"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Flag,
  HeartPulse,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import {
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
  undoLastKick,
  type ActiveSessionState,
} from "@/lib/session-timer";
import type { SessionRecord } from "@/lib/trends";
import { SessionWrapUpDialog } from "./SessionWrapUpDialog";

interface KickCounterViewProps {
  targetKicks: number;
  hapticsEnabled: boolean;
  latestSession: SessionRecord | null;
  initialActiveSession?: ActiveSessionState | null;
}

interface Ripple {
  id: number;
}

/**
 * Fires a keepalive PUT sync for offline catch-up without clobbering newer widget taps.
 */
function syncActiveSessionToServer(
  next: ActiveSessionState | null,
  force = false
): void {
  void fetch("/api/active-session", {
    method: "PUT",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ activeSession: next, force }),
  }).catch(() => {
    // Offline or transient network error; localStorage remains intact until reconnect.
  });
}

/**
 * Primary Count-to-10 kick counter screen with timestamp-safe background persistence
 * and atomic two-way sync with the iPhone Home Screen widget.
 */
export function KickCounterView({
  targetKicks,
  hapticsEnabled,
  latestSession: initialLatestSession,
  initialActiveSession = null,
}: KickCounterViewProps) {
  const [activeSession, setActiveSession] = useState<ActiveSessionState | null>(
    initialActiveSession
  );
  const [hydrated, setHydrated] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const [wrapUpOpen, setWrapUpOpen] = useState(false);
  const [wrapUpEndMs, setWrapUpEndMs] = useState<number>(() => Date.now());
  const [isEarlyFinish, setIsEarlyFinish] = useState(false);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [latestSession, setLatestSession] = useState<SessionRecord | null>(
    initialLatestSession
  );

  // Monotonic mutation sequence prevents older in-flight responses from overwriting newer local taps.
  const mutationSeqRef = useRef(0);
  const wrapUpOpenRef = useRef(false);

  useEffect(() => {
    wrapUpOpenRef.current = wrapUpOpen;
  }, [wrapUpOpen]);

  const applyServerSnapshot = useCallback(
    (
      serverActive: ActiveSessionState | null,
      serverLatest: SessionRecord | null,
      seqAtStart: number
    ) => {
      if (seqAtStart !== mutationSeqRef.current) {
        return;
      }

      if (serverLatest) {
        setLatestSession(serverLatest);
      }

      if (serverActive) {
        setActiveSession(serverActive);
        saveActiveSession(serverActive);
        setNowMs(Date.now());
        if (
          serverActive.kicks.length >= serverActive.targetKicks &&
          !wrapUpOpenRef.current
        ) {
          setIsEarlyFinish(false);
          setWrapUpEndMs(
            serverActive.kicks[serverActive.kicks.length - 1]?.recordedAtMs ?? Date.now()
          );
          setWrapUpOpen(true);
        }
      } else {
        const currentLocal = loadActiveSession();
        if (
          currentLocal &&
          serverLatest &&
          serverLatest.id === currentLocal.id
        ) {
          setActiveSession(null);
          clearActiveSession();
          setWrapUpOpen(false);
        } else if (currentLocal) {
          // Local session started while offline; keep it and push once server has no active session.
          setActiveSession(currentLocal);
          syncActiveSessionToServer(currentLocal);
        } else {
          setActiveSession(null);
        }
      }
    },
    []
  );

  const pullFromServer = useCallback(async () => {
    const seqAtStart = mutationSeqRef.current;
    try {
      const res = await fetch("/api/active-session", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        activeSession: ActiveSessionState | null;
        latestSession: SessionRecord | null;
      };
      applyServerSnapshot(data.activeSession, data.latestSession, seqAtStart);
    } catch {
      // Offline resume: keep localStorage active session untouched.
    }
  }, [applyServerSnapshot]);

  const sendAtomicOp = useCallback(
    (op: { action: "tap" | "undo" | "pause" | "resume" | "discard"; id?: string; ts?: number }) => {
      const seqAtSend = mutationSeqRef.current;
      void fetch("/api/active-session", {
        method: "POST",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(op),
      })
        .then(async (res) => {
          if (!res.ok) return;
          const data = (await res.json()) as {
            activeSession: ActiveSessionState | null;
            latestSession: SessionRecord | null;
          };
          if (seqAtSend !== mutationSeqRef.current) {
            return;
          }
          if (data.latestSession) {
            setLatestSession(data.latestSession);
          }
          if (data.activeSession) {
            setActiveSession(data.activeSession);
            saveActiveSession(data.activeSession);
            if (
              data.activeSession.kicks.length >= data.activeSession.targetKicks &&
              !wrapUpOpenRef.current
            ) {
              setIsEarlyFinish(false);
              setWrapUpEndMs(
                data.activeSession.kicks[data.activeSession.kicks.length - 1]?.recordedAtMs ??
                  Date.now()
              );
              setWrapUpOpen(true);
            }
          } else {
            setActiveSession(null);
            clearActiveSession();
          }
        })
        .catch(() => {
          // Offline tap: localStorage already holds the optimistic state.
        });
    },
    []
  );

  // Reconcile server active session with localStorage on mount and pull fresh live state immediately.
  useEffect(() => {
    const stored = loadActiveSession();
    let chosen: ActiveSessionState | null = initialActiveSession;

    if (stored && initialActiveSession) {
      if (
        stored.id === initialActiveSession.id &&
        stored.kicks.length > initialActiveSession.kicks.length
      ) {
        chosen = stored;
        syncActiveSessionToServer(stored);
      } else {
        chosen = initialActiveSession;
        saveActiveSession(initialActiveSession);
      }
    } else if (stored && !initialActiveSession) {
      if (initialLatestSession && initialLatestSession.id === stored.id) {
        clearActiveSession();
        chosen = null;
      } else {
        chosen = stored;
        syncActiveSessionToServer(stored);
      }
    } else if (!stored && initialActiveSession) {
      saveActiveSession(initialActiveSession);
    }

    if (chosen) {
      setActiveSession(chosen);
      setNowMs(Date.now());
      if (chosen.kicks.length >= chosen.targetKicks) {
        setIsEarlyFinish(false);
        setWrapUpEndMs(
          chosen.kicks[chosen.kicks.length - 1]?.recordedAtMs ?? Date.now()
        );
        setWrapUpOpen(true);
      }
    }
    setHydrated(true);

    // Always pull live server state on mount to bypass Next.js client router or BFCache staleness.
    void pullFromServer();
  }, [initialActiveSession, initialLatestSession, pullFromServer]);

  // Re-sync wall clock and pull widget taps on wake (visibilitychange, focus, pageshow) and every 5s.
  useEffect(() => {
    let retryTimer: number | null = null;

    function triggerWakeSync() {
      if (document.visibilityState !== "visible") {
        return;
      }
      setNowMs(Date.now());
      void pullFromServer();
      // iOS sometimes wakes JS before Wi-Fi/cellular resumes; retry once shortly after wake.
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
      }
      retryTimer = window.setTimeout(() => {
        if (document.visibilityState === "visible") {
          void pullFromServer();
        }
      }, 900);
    }

    document.addEventListener("visibilitychange", triggerWakeSync);
    window.addEventListener("focus", triggerWakeSync);
    window.addEventListener("pageshow", triggerWakeSync);

    const pollInterval = window.setInterval(() => {
      if (document.visibilityState === "visible" && !wrapUpOpenRef.current) {
        void pullFromServer();
      }
    }, 5000);

    return () => {
      document.removeEventListener("visibilitychange", triggerWakeSync);
      window.removeEventListener("focus", triggerWakeSync);
      window.removeEventListener("pageshow", triggerWakeSync);
      window.clearInterval(pollInterval);
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
      }
    };
  }, [pullFromServer]);

  // Update visible timer every 250ms while an active session is running.
  useEffect(() => {
    if (!activeSession || activeSession.pausedAtMs !== null || wrapUpOpen) {
      return;
    }
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 250);
    return () => window.clearInterval(timer);
  }, [activeSession, wrapUpOpen]);

  function triggerRipple() {
    const id = Date.now() + Math.random();
    setRipples((prev) => [...prev.slice(-3), { id }]);
    window.setTimeout(() => {
      setRipples((prev) => prev.filter((item) => item.id !== id));
    }, 700);
  }

  function updateLocalSession(next: ActiveSessionState | null) {
    mutationSeqRef.current += 1;
    setActiveSession(next);
    if (next) {
      saveActiveSession(next);
    } else {
      clearActiveSession();
    }
  }

  function handleTapKick() {
    const tapTime = Date.now();
    setNowMs(tapTime);
    setSavedBanner(null);
    triggerRipple();

    if (hapticsEnabled && typeof navigator !== "undefined" && "vibrate" in navigator) {
      try {
        navigator.vibrate(15);
      } catch {
        // Ignore unsupported browsers.
      }
    }

    const updated = recordKick(activeSession, tapTime, targetKicks);
    const latestKick = updated.kicks[updated.kicks.length - 1];
    updateLocalSession(updated);
    sendAtomicOp({ action: "tap", id: latestKick?.id, ts: tapTime });

    if (updated.kicks.length >= updated.targetKicks) {
      setIsEarlyFinish(false);
      setWrapUpEndMs(tapTime);
      setWrapUpOpen(true);
    }
  }

  function handleUndo() {
    const updated = undoLastKick(activeSession);
    updateLocalSession(updated);
    sendAtomicOp({ action: "undo" });
    setNowMs(Date.now());
  }

  function handlePauseResume() {
    if (!activeSession) return;
    const now = Date.now();
    setNowMs(now);
    if (activeSession.pausedAtMs !== null) {
      updateLocalSession(resumeSession(activeSession, now));
      sendAtomicOp({ action: "resume", ts: now });
    } else {
      updateLocalSession(pauseSession(activeSession, now));
      sendAtomicOp({ action: "pause", ts: now });
    }
  }

  function handleOpenFinishEarly() {
    if (!activeSession) return;
    const now = Date.now();
    setNowMs(now);
    setIsEarlyFinish(activeSession.kicks.length < activeSession.targetKicks);
    setWrapUpEndMs(now);
    setWrapUpOpen(true);
  }

  async function handleSaveSession({
    tags,
    notes,
  }: {
    tags: string[];
    notes: string;
  }) {
    if (!activeSession) return;
    const durationMs = computeElapsedMs(activeSession, wrapUpEndMs);

    const response = await fetch("/api/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: activeSession.id,
        startedAtMs: activeSession.startedAtMs,
        endedAtMs: wrapUpEndMs,
        durationMs,
        totalPausedMs: activeSession.totalPausedMs,
        targetKicks: activeSession.targetKicks,
        kicks: activeSession.kicks,
        tags,
        notes,
      }),
    });

    if (!response.ok) {
      const errData = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      throw new Error(errData.error ?? "Failed to save session.");
    }

    const data = (await response.json()) as { session: SessionRecord };
    setLatestSession(data.session);
    updateLocalSession(null);
    setWrapUpOpen(false);
    setSavedBanner(
      `Saved ${data.session.kickCount} movements in ${formatDurationHuman(data.session.durationMs)}.`
    );
  }

  function handleDiscardSession() {
    updateLocalSession(null);
    sendAtomicOp({ action: "discard" });
    setWrapUpOpen(false);
  }

  const effectiveTarget = activeSession?.targetKicks ?? targetKicks;
  const kickCount = activeSession?.kicks.length ?? 0;
  const elapsedMs = activeSession ? computeElapsedMs(activeSession, nowMs) : 0;
  const isPaused = activeSession?.pausedAtMs !== null && activeSession !== null;
  const showTwoHourCheckIn =
    activeSession !== null &&
    kickCount < effectiveTarget &&
    hasReachedTwoHours(activeSession, nowMs);

  const progressRatio = Math.min(1, kickCount / effectiveTarget);
  const ringRadius = 112;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const strokeOffset = ringCircumference * (1 - progressRatio);

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-between px-5 pt-2 safe-pb-nav">
      {/* Status / reassurance banner */}
      <div className="w-full space-y-2.5">
        {savedBanner ? (
          <div
            role="status"
            className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--sage)]/30 bg-[var(--sage-soft)] px-4 py-3 text-sm text-[var(--sage)]"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 size={18} aria-hidden="true" />
              <span className="font-medium">{savedBanner}</span>
            </div>
            <Link
              href="/history"
              className="shrink-0 text-xs font-semibold underline underline-offset-2"
            >
              View
            </Link>
          </div>
        ) : null}

        {showTwoHourCheckIn ? (
          <div
            role="status"
            className="rounded-2xl border border-[var(--amber)]/35 bg-[var(--amber-soft)] p-4 text-sm text-[var(--text)]"
          >
            <p className="font-semibold text-[var(--amber)]">
              2-hour gentle check-in
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
              It has been 2 hours since this session began. Take a quiet moment,
              sip cool water, or rest on your side. If movements continue to feel
              unusually quiet, consider contacting your OB-GYN or midwife.
            </p>
            <button
              type="button"
              onClick={handleOpenFinishEarly}
              className="mt-2.5 inline-flex min-h-9 items-center rounded-xl bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] shadow-xs"
            >
              Log session & wrap up
            </button>
          </div>
        ) : null}
      </div>

      {/* Center Giant Count-to-10 Tap Area */}
      <div className="my-4 flex flex-col items-center">
        <div className="mb-4 text-center">
          <div className="inline-flex items-baseline gap-1.5">
            <span className="text-5xl font-bold tabular-nums tracking-tight text-[var(--text)]">
              {kickCount}
            </span>
            <span className="text-xl font-medium text-[var(--muted)]">
              / {effectiveTarget}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-center gap-1.5 text-sm font-medium text-[var(--muted)]">
            <Clock size={15} aria-hidden="true" />
            <span className="tabular-nums">
              {hydrated && activeSession ? formatDuration(elapsedMs) : "00:00"}
            </span>
            {isPaused ? (
              <span className="rounded-full bg-[var(--amber-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--amber)]">
                Paused
              </span>
            ) : null}
          </div>
        </div>

        <div className="relative flex items-center justify-center">
          {/* Animated tap ripples */}
          {ripples.map((ripple) => (
            <span
              key={ripple.id}
              aria-hidden="true"
              className="animate-kick-ripple pointer-events-none absolute h-56 w-56 rounded-full border-2 border-[var(--accent)] sm:h-64 sm:w-64"
            />
          ))}

          {/* Circular progress ring */}
          <svg
            viewBox="0 0 256 256"
            className="pointer-events-none h-64 w-64 -rotate-90 sm:h-72 sm:w-72"
            aria-hidden="true"
          >
            <circle
              cx="128"
              cy="128"
              r={ringRadius}
              fill="none"
              stroke="var(--border)"
              strokeWidth="10"
            />
            <circle
              cx="128"
              cy="128"
              r={ringRadius}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={strokeOffset}
              className="transition-[stroke-dashoffset] duration-300 ease-out"
            />
          </svg>

          {/* Single Giant Tap Target */}
          <button
            type="button"
            onClick={handleTapKick}
            aria-label={
              activeSession
                ? `Record baby movement ${kickCount + 1} of ${effectiveTarget}`
                : "Tap to record first baby movement and start session"
            }
            className="absolute flex h-48 w-48 flex-col items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-text)] shadow-lg transition-transform duration-100 active:scale-95 sm:h-54 sm:w-54"
          >
            <HeartPulse size={36} strokeWidth={1.75} aria-hidden="true" />
            <span className="mt-2 text-lg font-semibold tracking-tight">
              {activeSession ? "Tap Kick" : "Tap First Kick"}
            </span>
            <span className="mt-0.5 text-xs opacity-85">
              {activeSession ? "Count-to-10 active" : "Starts timer automatically"}
            </span>
          </button>
        </div>

        <p className="mt-4 max-w-xs text-center text-xs leading-relaxed text-[var(--muted)]">
          {activeSession
            ? "Count kicks, rolls, jabs, or flutters. You can lock your phone anytime — the timer keeps running safely."
            : latestSession
              ? `Last session: ${latestSession.kickCount}/${latestSession.targetKicks} kicks in ${formatDurationHuman(latestSession.durationMs)}`
              : "Tap once when you feel baby move to begin your daily Count-to-10 session."}
        </p>
      </div>

      {/* Active Session Controls */}
      <div className="w-full">
        {activeSession ? (
          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={handleUndo}
              className="flex min-h-12 items-center justify-center gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-soft)]"
            >
              <RotateCcw size={16} aria-hidden="true" />
              <span>Undo</span>
            </button>

            <button
              type="button"
              onClick={handlePauseResume}
              className="flex min-h-12 items-center justify-center gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-soft)]"
            >
              {isPaused ? (
                <>
                  <Play size={16} aria-hidden="true" />
                  <span>Resume</span>
                </>
              ) : (
                <>
                  <Pause size={16} aria-hidden="true" />
                  <span>Pause</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleOpenFinishEarly}
              className="flex min-h-12 items-center justify-center gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-soft)]"
            >
              <Flag size={16} aria-hidden="true" />
              <span>Finish</span>
            </button>
          </div>
        ) : (
          <div className="h-12" aria-hidden="true" />
        )}
      </div>

      <SessionWrapUpDialog
        open={wrapUpOpen}
        session={activeSession}
        endedAtMs={wrapUpEndMs}
        isEarlyFinish={isEarlyFinish}
        onClose={() => setWrapUpOpen(false)}
        onSave={handleSaveSession}
        onDiscard={handleDiscardSession}
      />
    </div>
  );
}
