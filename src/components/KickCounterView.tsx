"use client";

import { useEffect, useState } from "react";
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
}

interface Ripple {
  id: number;
}

/**
 * Primary Count-to-10 kick counter screen with timestamp-safe background persistence.
 */
export function KickCounterView({
  targetKicks,
  hapticsEnabled,
  latestSession: initialLatestSession,
}: KickCounterViewProps) {
  const [activeSession, setActiveSession] = useState<ActiveSessionState | null>(null);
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

  // Restore active session from localStorage after mount so locking or switching apps never loses state.
  useEffect(() => {
    const stored = loadActiveSession();
    if (stored) {
      setActiveSession(stored);
      setNowMs(Date.now());
      if (stored.kicks.length >= stored.targetKicks) {
        setIsEarlyFinish(false);
        setWrapUpEndMs(
          stored.kicks[stored.kicks.length - 1]?.recordedAtMs ?? Date.now()
        );
        setWrapUpOpen(true);
      }
    }
    setHydrated(true);
  }, []);

  // Re-sync wall clock immediately whenever Safari wakes from background or screen lock.
  useEffect(() => {
    function syncNow() {
      if (document.visibilityState === "visible") {
        setNowMs(Date.now());
      }
    }
    document.addEventListener("visibilitychange", syncNow);
    window.addEventListener("focus", syncNow);
    return () => {
      document.removeEventListener("visibilitychange", syncNow);
      window.removeEventListener("focus", syncNow);
    };
  }, []);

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

  function updateSession(next: ActiveSessionState | null) {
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
    updateSession(updated);

    if (updated.kicks.length >= updated.targetKicks) {
      setIsEarlyFinish(false);
      setWrapUpEndMs(tapTime);
      setWrapUpOpen(true);
    }
  }

  function handleUndo() {
    const updated = undoLastKick(activeSession);
    updateSession(updated);
    setNowMs(Date.now());
  }

  function handlePauseResume() {
    if (!activeSession) return;
    const now = Date.now();
    setNowMs(now);
    if (activeSession.pausedAtMs !== null) {
      updateSession(resumeSession(activeSession, now));
    } else {
      updateSession(pauseSession(activeSession, now));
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
    updateSession(null);
    setWrapUpOpen(false);
    setSavedBanner(
      `Saved ${data.session.kickCount} movements in ${formatDurationHuman(data.session.durationMs)}.`
    );
  }

  function handleDiscardSession() {
    updateSession(null);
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
