"use client";

import { useEffect, useState } from "react";
import { Check, Copy, RefreshCw, Smartphone, Trash2 } from "lucide-react";
import { generateScriptableWidgetScript } from "@/lib/widget-script";

interface WidgetSetupCardProps {
  initialWidgetToken: string | null;
}

/**
 * Manages the iPhone Scriptable widget bearer token and provides a one-tap copyable script.
 */
export function WidgetSetupCard({ initialWidgetToken }: WidgetSetupCardProps) {
  const [widgetToken, setWidgetToken] = useState<string | null>(initialWidgetToken);
  const [appOrigin, setAppOrigin] = useState("https://your-domain.com");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setAppOrigin(window.location.origin);
  }, []);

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
    ? generateScriptableWidgetScript(appOrigin, widgetToken)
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
    <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
      <div className="flex items-center gap-2">
        <Smartphone size={18} className="text-[var(--accent)]" aria-hidden="true" />
        <h2 className="text-base font-semibold text-[var(--text)]">
          iPhone Widget (Scriptable)
        </h2>
      </div>

      <p className="text-xs leading-relaxed text-[var(--muted)]">
        Count kicks straight from her iPhone Home Screen (without opening the
        app) using the free{" "}
        <strong className="font-semibold text-[var(--text)]">
          Scriptable 1.8+
        </strong>{" "}
        app on iOS 17+. Taps save locally first for offline resilience, show a
        live elapsed timer, and sync automatically with the web app.
      </p>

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
            {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
            <span>{copied ? "Script Copied!" : "Copy Scriptable Code"}</span>
          </button>

          <ol className="list-decimal space-y-1 pl-4 text-xs leading-relaxed text-[var(--muted)]">
            <li>Install or update to Scriptable 1.8+ from the iOS App Store.</li>
            <li>Open Scriptable, tap +, paste the copied script, and tap Done.</li>
            <li>Long-press iPhone Home Screen → + → Scriptable (Medium or Small) → select this script.</li>
            <li>Tap <strong>+1 Kick</strong> directly on the widget to count, or tap the left side to open the full app.</li>
          </ol>

          <details className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3">
            <summary className="cursor-pointer text-xs font-medium text-[var(--text)]">
              View or manually copy script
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
