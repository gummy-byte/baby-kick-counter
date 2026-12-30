"use client";

import { Download, Printer } from "lucide-react";
import { calculateGestationalAge } from "@/lib/gestational";
import { formatDurationHuman } from "@/lib/session-timer";
import { computeTrendSummary, type SessionRecord } from "@/lib/trends";

interface DoctorReportViewProps {
  sessions: SessionRecord[];
  dueDate: string | null;
  babyName: string | null;
  generatedDate: string;
}

/**
 * Printable OB-GYN summary report and CSV export controls.
 */
export function DoctorReportView({
  sessions,
  dueDate,
  babyName,
  generatedDate,
}: DoctorReportViewProps) {
  const summary = computeTrendSummary(sessions);
  const gestational = calculateGestationalAge(dueDate, generatedDate);
  const twoHourCount = sessions.filter((s) => s.reachedTwoHours).length;

  return (
    <div className="mx-auto w-full max-w-2xl space-y-5 px-5 pt-2 safe-pb-nav">
      {/* Export Actions (hidden in print) */}
      <div className="no-print flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={() => window.print()}
          className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-text)]"
        >
          <Printer size={17} aria-hidden="true" />
          <span>Print / Save as PDF</span>
        </button>

        <a
          href="/api/export/csv"
          download
          className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-soft)]"
        >
          <Download size={17} aria-hidden="true" />
          <span>Download CSV</span>
        </a>
      </div>

      {/* Printable Clinical Summary Sheet */}
      <article className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6">
        <div className="border-b border-[var(--border)] pb-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
            Fetal Movement Log (Count-to-10 Method)
          </p>
          <h2 className="mt-1 text-xl font-bold text-[var(--text)]">
            {babyName ? `${babyName} — Prenatal Kick Summary` : "Prenatal Kick Movement Summary"}
          </h2>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-[var(--muted)]">
            <span>Generated: {generatedDate}</span>
            {dueDate ? <span>Estimated Due Date: {dueDate}</span> : null}
            {gestational ? (
              <span>
                Gestational Age: {gestational.label} (Trimester {gestational.trimester})
              </span>
            ) : null}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl bg-[var(--surface-soft)] p-3">
            <p className="text-xs text-[var(--muted)]">Sessions Logged</p>
            <p className="mt-0.5 text-lg font-bold tabular-nums text-[var(--text)]">
              {summary.totalSessions}
            </p>
          </div>
          <div className="rounded-2xl bg-[var(--surface-soft)] p-3">
            <p className="text-xs text-[var(--muted)]">Avg. Time to 10</p>
            <p className="mt-0.5 text-lg font-bold tabular-nums text-[var(--text)]">
              {summary.averageDurationMs !== null
                ? formatDurationHuman(summary.averageDurationMs)
                : "—"}
            </p>
          </div>
          <div className="rounded-2xl bg-[var(--surface-soft)] p-3">
            <p className="text-xs text-[var(--muted)]">Median Time</p>
            <p className="mt-0.5 text-lg font-bold tabular-nums text-[var(--text)]">
              {summary.medianDurationMs !== null
                ? formatDurationHuman(summary.medianDurationMs)
                : "—"}
            </p>
          </div>
          <div className="rounded-2xl bg-[var(--surface-soft)] p-3">
            <p className="text-xs text-[var(--muted)]">2h+ Check-Ins</p>
            <p className="mt-0.5 text-lg font-bold tabular-nums text-[var(--text)]">
              {twoHourCount}
            </p>
          </div>
        </div>

        {sessions.length === 0 ? (
          <p className="mt-6 text-sm text-[var(--muted)]">
            No kick sessions recorded yet.
          </p>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                  <th className="py-2 pr-3 font-semibold">Date & Time</th>
                  <th className="py-2 pr-3 font-semibold">Kicks</th>
                  <th className="py-2 pr-3 font-semibold">Duration</th>
                  <th className="py-2 pr-3 font-semibold">Window</th>
                  <th className="py-2 font-semibold">Context & Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {sessions.map((item) => {
                  const dt = new Date(item.startedAt);
                  const dateLabel = dt.toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  });
                  const timeLabel = dt.toLocaleTimeString(undefined, {
                    hour: "numeric",
                    minute: "2-digit",
                  });
                  const contextParts = [
                    ...item.tags,
                    ...(item.notes ? [item.notes] : []),
                  ];
                  return (
                    <tr key={item.id} className="print-break-inside-avoid">
                      <td className="py-2.5 pr-3 whitespace-nowrap text-[var(--text)]">
                        <div className="font-medium">{dateLabel}</div>
                        <div className="text-[var(--muted)]">{timeLabel}</div>
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap tabular-nums text-[var(--text)]">
                        {item.kickCount}/{item.targetKicks}
                        {!item.completedTarget ? " (early)" : ""}
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap tabular-nums text-[var(--text)]">
                        {formatDurationHuman(item.durationMs)}
                      </td>
                      <td className="py-2.5 pr-3 capitalize text-[var(--muted)]">
                        {item.timeOfDay}
                      </td>
                      <td className="py-2.5 text-[var(--muted)]">
                        {contextParts.length > 0 ? contextParts.join(" • ") : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </article>
    </div>
  );
}
