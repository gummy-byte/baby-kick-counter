"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Clock, Sparkles, Sun, Trash2 } from "lucide-react";
import { formatDurationHuman } from "@/lib/session-timer";
import { computeTrendSummary, type SessionRecord } from "@/lib/trends";

interface HistoryViewProps {
  initialSessions: SessionRecord[];
}

function formatSessionDateTime(iso: string): { date: string; time: string } {
  const dt = new Date(iso);
  return {
    date: dt.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
    }),
    time: dt.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    }),
  };
}

/**
 * Displays session history, time-to-10 trend chart, and time-of-day movement insights.
 */
export function HistoryView({ initialSessions }: HistoryViewProps) {
  const [sessions, setSessions] = useState<SessionRecord[]>(initialSessions);
  const [deleteTarget, setDeleteTarget] = useState<SessionRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const deleteDialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = deleteDialogRef.current;
    if (!dialog) return;
    if (deleteTarget && !dialog.open) {
      dialog.showModal();
    } else if (!deleteTarget && dialog.open) {
      dialog.close();
    }
  }, [deleteTarget]);

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/sessions/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (response.ok) {
        setSessions((prev) => prev.filter((item) => item.id !== deleteTarget.id));
        setDeleteTarget(null);
      }
    } finally {
      setDeleting(false);
    }
  }

  const summary = computeTrendSummary(sessions);
  const maxMinutes = Math.max(
    10,
    ...summary.chartPoints.map((point) => point.durationMinutes)
  );

  if (sessions.length === 0) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-5 text-center safe-pb-nav">
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-8 shadow-xs">
          <Sparkles
            size={32}
            className="mx-auto text-[var(--accent)]"
            aria-hidden="true"
          />
          <h2 className="mt-3 text-lg font-semibold text-[var(--text)]">
            No sessions recorded yet
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--muted)]">
            Once you complete a Count-to-10 session, your trends and daily
            movement patterns will appear here.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex min-h-11 items-center justify-center rounded-2xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-text)]"
          >
            Start Counting
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-md space-y-5 px-5 pt-2 safe-pb-nav">
      {/* Top Metric Cards */}
      <section aria-label="Summary metrics" className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="text-xs font-medium text-[var(--muted)]">
            Avg. Time to 10
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--text)]">
            {summary.averageDurationMs !== null
              ? formatDurationHuman(summary.averageDurationMs)
              : "—"}
          </p>
          <p className="mt-0.5 text-xs text-[var(--muted)]">
            {summary.completedSessions} of {summary.totalSessions} completed
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="text-xs font-medium text-[var(--muted)]">
            Most Active Window
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-2xl font-bold text-[var(--text)]">
            <Sun size={18} className="text-[var(--accent)]" aria-hidden="true" />
            <span>{summary.bestTimeOfDay?.label ?? "—"}</span>
          </p>
          <p className="mt-0.5 text-xs text-[var(--muted)]">
            {summary.bestTimeOfDay?.averageDurationMs
              ? `Avg ${formatDurationHuman(summary.bestTimeOfDay.averageDurationMs)}`
              : "Need 1 completed session"}
          </p>
        </div>
      </section>

      {/* Time-to-10 Trend Chart */}
      <section
        aria-label="Time to 10 kicks trend"
        className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4"
      >
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text)]">
              Time-to-10 Trend
            </h2>
            <p className="text-xs text-[var(--muted)]">
              Minutes per session (last {summary.chartPoints.length})
            </p>
          </div>
          {summary.fastestDurationMs !== null ? (
            <span className="rounded-full bg-[var(--sage-soft)] px-2.5 py-1 text-xs font-medium text-[var(--sage)]">
              Fastest: {formatDurationHuman(summary.fastestDurationMs)}
            </span>
          ) : null}
        </div>

        <div className="w-full">
          <svg
            viewBox="0 0 320 130"
            className="h-36 w-full"
            role="img"
            aria-label="Bar chart showing minutes taken per recent kick session"
          >
            <line
              x1="8"
              y1="102"
              x2="312"
              y2="102"
              stroke="var(--border)"
              strokeWidth="1"
            />
            {summary.chartPoints.map((point, idx) => {
              const count = summary.chartPoints.length;
              const slotWidth = 304 / Math.max(count, 1);
              const barWidth = Math.min(22, Math.max(10, slotWidth * 0.58));
              const x = 8 + idx * slotWidth + (slotWidth - barWidth) / 2;
              const barHeight = Math.max(
                6,
                Math.round((point.durationMinutes / maxMinutes) * 78)
              );
              const y = 102 - barHeight;
              return (
                <g key={point.id}>
                  <rect
                    x={x}
                    y={y}
                    width={barWidth}
                    height={barHeight}
                    rx="5"
                    fill={
                      point.completedTarget ? "var(--accent)" : "var(--amber)"
                    }
                    opacity={point.completedTarget ? 0.9 : 0.75}
                  >
                    <title>{`${point.shortDate}: ${point.durationMinutes} min (${point.kickCount}/${point.targetKicks})`}</title>
                  </rect>
                  <text
                    x={x + barWidth / 2}
                    y="118"
                    textAnchor="middle"
                    fontSize="9"
                    fill="var(--muted)"
                  >
                    {point.shortDate}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </section>

      {/* Time-of-Day Pattern Summary */}
      <section
        aria-label="Time of day patterns"
        className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4"
      >
        <h2 className="text-sm font-semibold text-[var(--text)]">
          Time-of-Day Patterns
        </h2>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {summary.timeOfDayBreakdown.map((bucket) => (
            <div
              key={bucket.bucket}
              className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text)]">
                  {bucket.label}
                </span>
                <span className="text-xs text-[var(--muted)]">
                  {bucket.sessionCount}x
                </span>
              </div>
              <p className="mt-1 text-sm font-medium tabular-nums text-[var(--muted)]">
                {bucket.averageDurationMs !== null
                  ? `~${formatDurationHuman(bucket.averageDurationMs)}`
                  : "No data"}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Chronological Log */}
      <section aria-label="Session log" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--text)]">
            Recent Sessions
          </h2>
          <Link
            href="/report"
            className="text-xs font-semibold text-[var(--accent)] hover:underline"
          >
            Doctor Report →
          </Link>
        </div>

        <ul className="space-y-3">
          {sessions.map((item) => {
            const { date, time } = formatSessionDateTime(item.startedAt);
            return (
              <li
                key={item.id}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[var(--text)]">
                      {date} • {time}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 font-medium ${
                          item.completedTarget
                            ? "bg-[var(--sage-soft)] text-[var(--sage)]"
                            : "bg-[var(--amber-soft)] text-[var(--amber)]"
                        }`}
                      >
                        {item.kickCount}/{item.targetKicks} kicks
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock size={12} aria-hidden="true" />
                        {formatDurationHuman(item.durationMs)}
                      </span>
                      <span className="capitalize">{item.timeOfDay}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    aria-label={`Delete session from ${date} at ${time}`}
                    onClick={() => setDeleteTarget(item)}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--accent)]"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>

                {item.tags.length > 0 ? (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {item.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-[var(--surface-soft)] px-2.5 py-0.5 text-xs text-[var(--text)]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                ) : null}

                {item.notes ? (
                  <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
                    “{item.notes}”
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>

      <dialog
        ref={deleteDialogRef}
        aria-labelledby="delete-session-title"
        onCancel={(e) => {
          e.preventDefault();
          if (!deleting) setDeleteTarget(null);
        }}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-3xl p-6 shadow-xl"
      >
        <h1
          id="delete-session-title"
          className="text-base font-semibold text-[var(--text)]"
        >
          Remove this session?
        </h1>
        <p className="mt-1.5 text-sm text-[var(--muted)]">
          This permanently deletes the recorded kick session from your history.
        </p>
        <div className="mt-5 flex gap-2.5">
          <button
            type="button"
            autoFocus
            disabled={deleting}
            onClick={() => setDeleteTarget(null)}
            className="min-h-11 flex-1 rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 text-sm font-medium text-[var(--text)]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={confirmDelete}
            className="min-h-11 flex-1 rounded-2xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)]"
          >
            {deleting ? "Deleting..." : "Delete"}
          </button>
        </div>
      </dialog>
    </div>
  );
}
