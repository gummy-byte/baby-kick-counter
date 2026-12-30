"use client";

import { useEffect, useState } from "react";
import { Check, Clock, Copy, RefreshCw, Smartphone, Trash2 } from "lucide-react";
import {
  generateScriptableWidgetScript,
  WIDGET_LAYOUT_OPTIONS,
  type WidgetLayoutStyle,
} from "@/lib/widget-script";

interface WidgetSetupCardProps {
  initialWidgetToken: string | null;
  babyName?: string | null;
  gestationalLabel?: string | null;
  trimester?: number | null;
  targetKicks?: number;
}

interface WidgetPreviewProps {
  style: WidgetLayoutStyle;
  titleName: string;
  weekLabel: string;
  trimesterLabel: string | null;
  targetKicks: number;
}

/**
 * Renders a live visual preview of the chosen iPhone Scriptable widget style.
 */
function WidgetPreview({
  style,
  titleName,
  weekLabel,
  trimesterLabel,
  targetKicks,
}: WidgetPreviewProps) {
  const sampleKicks = Math.min(3, targetKicks);
  const progressPct = Math.round((sampleKicks / Math.max(1, targetKicks)) * 100);
  const ringRadius = 23;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc * (1 - progressPct / 100);

  if (style === "ring") {
    return (
      <div className="mx-auto w-full max-w-[320px] rounded-[24px] border border-[var(--border)] bg-[var(--bg)] p-4 shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
            <svg viewBox="0 0 56 56" className="h-14 w-14 -rotate-90" aria-hidden="true">
              <circle
                cx="28"
                cy="28"
                r={ringRadius}
                fill="none"
                stroke="var(--accent-soft)"
                strokeWidth="5.5"
              />
              <circle
                cx="28"
                cy="28"
                r={ringRadius}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="5.5"
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset}
              />
            </svg>
            <span className="absolute text-xs font-bold tabular-nums text-[var(--text)]">
              {sampleKicks}/{targetKicks}
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-bold text-[var(--text)]">
                {titleName}
              </span>
              <span className="shrink-0 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent)]">
                {weekLabel}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-1 text-xs text-[var(--muted)]">
              <Clock size={12} aria-hidden="true" />
              <span className="font-semibold tabular-nums text-[var(--accent)]">
                02:14
              </span>
              <span>• Synced</span>
            </div>
          </div>
        </div>

        <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
          <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--text)]">
            Undo
          </span>
          <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--text)]">
            Done
          </span>
          <span className="rounded-full bg-[var(--accent)] px-3.5 py-1 text-[11px] font-semibold text-[var(--accent-text)]">
            +1 Kick
          </span>
        </div>
      </div>
    );
  }

  if (style === "bar") {
    return (
      <div className="mx-auto w-full max-w-[320px] rounded-[24px] border border-[var(--border)] bg-[var(--bg)] p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-sm font-bold text-[var(--text)]">
            {titleName}
          </span>
          <span className="shrink-0 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent)]">
            {weekLabel}
          </span>
        </div>

        <div className="mt-2 flex items-baseline justify-between">
          <span className="text-2xl font-bold tabular-nums text-[var(--text)]">
            {sampleKicks} / {targetKicks}
          </span>
          <span className="text-sm font-semibold tabular-nums text-[var(--accent)]">
            02:14
          </span>
        </div>

        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--accent-soft)]">
          <div
            className="h-full rounded-full bg-[var(--accent)]"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="mt-3.5 flex items-center justify-between gap-2">
          <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--text)]">
            Undo
          </span>
          <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--text)]">
            Done
          </span>
          <span className="rounded-full bg-[var(--accent)] px-3.5 py-1 text-[11px] font-semibold text-[var(--accent-text)]">
            +1 Kick
          </span>
        </div>
      </div>
    );
  }

  if (style === "minimal") {
    return (
      <div className="mx-auto flex h-[156px] w-[156px] flex-col justify-between rounded-[24px] border border-[var(--border)] bg-[var(--bg)] p-3.5 shadow-sm">
        <div className="flex items-center justify-between gap-1">
          <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent)]">
            {weekLabel}
          </span>
          <span className="text-[11px] font-semibold tabular-nums text-[var(--accent)]">
            02:14
          </span>
        </div>

        <div className="text-center">
          <div className="text-2xl font-bold tabular-nums text-[var(--text)]">
            {sampleKicks} / {targetKicks}
          </div>
          <div className="text-[10px] text-[var(--muted)]">Counting</div>
        </div>

        <div className="flex items-center justify-between gap-1.5">
          <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[10px] font-semibold text-[var(--text)]">
            Undo
          </span>
          <span className="rounded-full bg-[var(--accent)] px-3 py-1 text-[10px] font-semibold text-[var(--accent-text)]">
            +1
          </span>
        </div>
      </div>
    );
  }

  // "dashboard" preview
  return (
    <div className="mx-auto w-full max-w-[320px] rounded-[24px] border border-[var(--border)] bg-[var(--bg)] p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent)]">
          {trimesterLabel ? `${weekLabel} • ${trimesterLabel}` : weekLabel}
        </span>
        <span className="text-xs font-semibold tabular-nums text-[var(--accent)]">
          02:14
        </span>
      </div>

      <div className="mt-2.5 grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-[var(--accent-soft)]/70 px-2.5 py-2">
          <div className="text-[10px] text-[var(--muted)]">Today</div>
          <div className="mt-0.5 truncate text-[11px] font-semibold text-[var(--text)]">
            2 sessions • 11m
          </div>
        </div>
        <div className="rounded-xl bg-[var(--accent-soft)]/70 px-2.5 py-2">
          <div className="text-[10px] text-[var(--muted)]">Last</div>
          <div className="mt-0.5 truncate text-[11px] font-semibold text-[var(--text)]">
            {targetKicks}/{targetKicks} in 9 min
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="text-lg font-bold tabular-nums text-[var(--text)]">
          {sampleKicks}/{targetKicks}
        </span>
        <div className="flex items-center gap-1.5">
          <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--text)]">
            Undo
          </span>
          <span className="rounded-full bg-[var(--accent)] px-3 py-1 text-[11px] font-semibold text-[var(--accent-text)]">
            +1 Kick
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * Manages the iPhone Scriptable widget bearer token, layout style picker with live preview,
 * and one-tap copyable script generator.
 */
export function WidgetSetupCard({
  initialWidgetToken,
  babyName = null,
  gestationalLabel = null,
  trimester = null,
  targetKicks = 10,
}: WidgetSetupCardProps) {
  const [widgetToken, setWidgetToken] = useState<string | null>(initialWidgetToken);
  const [selectedStyle, setSelectedStyle] = useState<WidgetLayoutStyle>("ring");
  const [appOrigin, setAppOrigin] = useState("https://your-domain.com");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setAppOrigin(window.location.origin);
  }, []);

  const selectedOption =
    WIDGET_LAYOUT_OPTIONS.find((item) => item.id === selectedStyle) ??
    WIDGET_LAYOUT_OPTIONS[0];

  const previewTitle = babyName ? `${babyName}'s Kicks` : "Kick Counter";
  const previewWeek = gestationalLabel ?? "33w 2d";
  const previewTrimester = trimester ? `Tri ${trimester}` : "Tri 3";

  async function handleGenerateToken() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/widget/token", { method: "POST" });
      if (!response.ok) {
        setError("Could not generate widget token.");
        return;
      }
      const data = (await response.json()) as { widgetToken: string };
      setWidgetToken(data.widgetToken);
      setCopied(false);
    } catch {
      setError("Network error while updating widget token.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDisableWidget() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/widget/token", { method: "DELETE" });
      if (!response.ok) {
        setError("Could not disable widget.");
        return;
      }
      setWidgetToken(null);
      setCopied(false);
    } catch {
      setError("Network error while disabling widget.");
    } finally {
      setBusy(false);
    }
  }

  const scriptText = widgetToken
    ? generateScriptableWidgetScript(appOrigin, widgetToken, selectedStyle)
    : "";

  async function handleCopyScript() {
    if (!scriptText) return;
    try {
      await navigator.clipboard.writeText(scriptText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setError("Clipboard blocked. Expand the script below to copy manually.");
    }
  }

  return (
    <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
      <div className="flex items-center gap-2">
        <Smartphone size={18} className="text-[var(--accent)]" aria-hidden="true" />
        <h2 className="text-base font-semibold text-[var(--text)]">
          iPhone Widget (Scriptable)
        </h2>
      </div>

      <p className="text-xs leading-relaxed text-[var(--muted)]">
        Choose a widget layout below, preview it, and copy the ready-to-paste{" "}
        <strong className="font-semibold text-[var(--text)]">
          Scriptable 1.8+
        </strong>{" "}
        script (iOS 17+). Want more than one widget? Copy a second style into a
        separate Scriptable script—they stay synced automatically.
      </p>

      {/* Style selector */}
      <div
        role="radiogroup"
        aria-label="Choose iPhone widget layout"
        className="grid grid-cols-2 gap-2"
      >
        {WIDGET_LAYOUT_OPTIONS.map((option) => {
          const active = option.id === selectedStyle;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => {
                setSelectedStyle(option.id);
                setCopied(false);
              }}
              className={`flex flex-col items-start rounded-2xl border px-3 py-2.5 text-left transition-colors ${
                active
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--surface-soft)]"
              }`}
            >
              <div className="flex w-full items-center justify-between gap-1">
                <span className="text-xs font-semibold">{option.name}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                    active
                      ? "bg-[var(--surface)]/80 text-[var(--accent)]"
                      : "bg-[var(--surface-soft)] text-[var(--muted)]"
                  }`}
                >
                  {option.recommendedSize}
                </span>
              </div>
              <span className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[var(--muted)]">
                {option.description}
              </span>
            </button>
          );
        })}
      </div>

      {/* Live Visual Preview */}
      <div className="rounded-2xl bg-[var(--surface-soft)] p-3.5">
        <div className="mb-2.5 flex items-center justify-between text-[11px] text-[var(--muted)]">
          <span className="font-medium text-[var(--text)]">
            Preview — {selectedOption.name}
          </span>
          <span>Recommended: {selectedOption.recommendedSize} widget</span>
        </div>
        <WidgetPreview
          style={selectedStyle}
          titleName={previewTitle}
          weekLabel={previewWeek}
          trimesterLabel={previewTrimester}
          targetKicks={targetKicks}
        />
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-xl bg-[var(--accent-soft)] px-3 py-2 text-xs text-[var(--accent)]"
        >
          {error}
        </p>
      ) : null}

      {!widgetToken ? (
        <button
          type="button"
          onClick={handleGenerateToken}
          disabled={busy}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-soft)] disabled:opacity-60"
        >
          <Smartphone size={16} aria-hidden="true" />
          <span>{busy ? "Generating..." : "Enable iPhone Widget"}</span>
        </button>
      ) : (
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleCopyScript}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent-soft)] px-4 text-sm font-semibold text-[var(--accent)] transition-opacity hover:opacity-90"
          >
            {copied ? (
              <Check size={16} aria-hidden="true" />
            ) : (
              <Copy size={16} aria-hidden="true" />
            )}
            <span>
              {copied
                ? `${selectedOption.name} Script Copied!`
                : `Copy ${selectedOption.name} Script`}
            </span>
          </button>

          <ol className="list-decimal space-y-1 pl-4 text-xs leading-relaxed text-[var(--muted)]">
            <li>Install or update to Scriptable 1.8+ from the iOS App Store.</li>
            <li>Open Scriptable, tap +, paste the copied script, and tap Done.</li>
            <li>
              Long-press iPhone Home Screen → + → Scriptable (
              <strong>{selectedOption.recommendedSize}</strong>) → select this script.
            </li>
            <li>
              Tap <strong>+1 Kick</strong> directly on the widget to count, or tap outside buttons to open the full app.
            </li>
          </ol>

          <details className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3">
            <summary className="cursor-pointer text-xs font-medium text-[var(--text)]">
              View or manually copy script ({selectedOption.name})
            </summary>
            <textarea
              readOnly
              rows={8}
              value={scriptText}
              aria-label="Generated Scriptable widget script"
              onFocus={(e) => e.currentTarget.select()}
              className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 font-mono text-xs text-[var(--text)]"
            />
          </details>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleGenerateToken}
              disabled={busy}
              className="flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-soft)] disabled:opacity-60"
            >
              <RefreshCw size={14} aria-hidden="true" />
              <span>Rotate Token</span>
            </button>
            <button
              type="button"
              onClick={handleDisableWidget}
              disabled={busy}
              className="flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium text-[var(--muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--accent)] disabled:opacity-60"
            >
              <Trash2 size={14} aria-hidden="true" />
              <span>Disable</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
