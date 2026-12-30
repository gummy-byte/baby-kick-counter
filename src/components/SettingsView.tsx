"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CalendarHeart, Check, LogOut, Monitor, Moon, Sun } from "lucide-react";
import { calculateGestationalAge } from "@/lib/gestational";
import { applyThemePreference, type ThemePreference } from "./ThemeSync";
import { WidgetSetupCard } from "./WidgetSetupCard";

interface SettingsViewProps {
  initialDueDate: string | null;
  initialBabyName: string | null;
  initialTheme: ThemePreference;
  initialHaptics: boolean;
  initialTargetKicks: number;
  initialWidgetToken: string | null;
}

/**
 * Household settings screen for Estimated Due Date (EDD), theme, counter goal, and sign-out.
 */
export function SettingsView({
  initialDueDate,
  initialBabyName,
  initialTheme,
  initialHaptics,
  initialTargetKicks,
  initialWidgetToken,
}: SettingsViewProps) {
  const router = useRouter();
  const [dueDate, setDueDate] = useState(initialDueDate ?? "");
  const [babyName, setBabyName] = useState(initialBabyName ?? "");
  const [themePreference, setThemePreference] = useState<ThemePreference>(initialTheme);
  const [hapticsEnabled, setHapticsEnabled] = useState(initialHaptics);
  const [targetKicks, setTargetKicks] = useState(initialTargetKicks);
  const [systemScheme, setSystemScheme] = useState<"light" | "dark">("light");
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemScheme(mq.matches ? "dark" : "light");
    const onChange = (event: MediaQueryListEvent) => {
      setSystemScheme(event.matches ? "dark" : "light");
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const gestational = calculateGestationalAge(dueDate || null);

  function handleThemeChange(next: ThemePreference) {
    setThemePreference(next);
    applyThemePreference(next);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setStatusMessage(null);
    setError(null);

    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dueDate: dueDate.trim() || null,
          babyName: babyName.trim() || null,
          themePreference,
          hapticsEnabled,
          targetKicks,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Unable to save settings.");
        setSaving(false);
        return;
      }

      setStatusMessage("Settings saved.");
      router.refresh();
    } catch {
      setError("Network error while saving settings.");
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="mx-auto w-full max-w-md space-y-5 px-5 pt-2 safe-pb-nav">
      <form onSubmit={handleSave} className="space-y-5">
        {/* Pregnancy Context Card */}
        <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <CalendarHeart size={18} className="text-[var(--accent)]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[var(--text)]">
              Pregnancy Details
            </h2>
          </div>

          <div>
            <label
              htmlFor="edd-input"
              className="mb-1.5 block text-sm font-medium text-[var(--text)]"
            >
              Estimated Due Date (EDD)
            </label>
            <input
              id="edd-input"
              name="dueDate"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="min-h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 text-[var(--text)] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]/30"
            />
            {gestational ? (
              <div className="mt-2.5 rounded-2xl bg-[var(--surface-soft)] p-3">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span className="text-[var(--text)]">
                    Week {gestational.weeks}, Day {gestational.days} • Trimester{" "}
                    {gestational.trimester}
                  </span>
                  <span className="text-[var(--muted)]">
                    {gestational.daysUntilDue >= 0
                      ? `${gestational.daysUntilDue}d to go`
                      : `${Math.abs(gestational.daysUntilDue)}d past EDD`}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--border)]">
                  <div
                    className="h-full rounded-full bg-[var(--accent)] transition-all"
                    style={{ width: `${gestational.progressPercent}%` }}
                  />
                </div>
              </div>
            ) : (
              <p className="mt-1.5 text-xs text-[var(--muted)]">
                Optional — shows your gestational week in the top header.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="baby-name-input"
              className="mb-1.5 block text-sm font-medium text-[var(--text)]"
            >
              Baby Nickname (Optional)
            </label>
            <input
              id="baby-name-input"
              name="babyName"
              type="text"
              maxLength={40}
              value={babyName}
              onChange={(e) => setBabyName(e.target.value)}
              placeholder="e.g., Little Bean"
              className="min-h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 text-[var(--text)] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]/30"
            />
          </div>
        </section>

        {/* Counter & Theme Preferences */}
        <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
          <h2 className="text-base font-semibold text-[var(--text)]">
            Preferences
          </h2>

          <fieldset>
            <legend className="mb-2 text-sm font-medium text-[var(--text)]">
              Appearance
            </legend>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  {
                    value: "system",
                    label: `System (${systemScheme === "dark" ? "Dark" : "Light"})`,
                    short: "System",
                    icon: Monitor,
                  },
                  { value: "light", label: "Light", short: "Light", icon: Sun },
                  { value: "dark", label: "Dark", short: "Dark", icon: Moon },
                ] as const
              ).map(({ value, label, short, icon: Icon }) => {
                const selected = themePreference === value;
                return (
                  <label
                    key={value}
                    title={label}
                    className={`flex min-h-12 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2 text-xs font-medium transition-colors ${
                      selected
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--surface-soft)]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="themePreference"
                      value={value}
                      checked={selected}
                      onChange={() => handleThemeChange(value)}
                      className="sr-only"
                    />
                    <Icon size={16} aria-hidden="true" />
                    <span>{short}</span>
                  </label>
                );
              })}
            </div>
            <p className="mt-1.5 text-xs text-[var(--muted)]">
              System currently resolves to {systemScheme} mode.
            </p>
          </fieldset>

          <div>
            <label
              htmlFor="target-kicks-select"
              className="mb-1.5 block text-sm font-medium text-[var(--text)]"
            >
              Session Target Kicks
            </label>
            <select
              id="target-kicks-select"
              name="targetKicks"
              value={targetKicks}
              onChange={(e) => setTargetKicks(Number(e.target.value))}
              className="min-h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 text-[var(--text)] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]/30"
            >
              <option value={10}>10 movements (Standard Count-to-10)</option>
              <option value={6}>6 movements</option>
              <option value={12}>12 movements</option>
            </select>
          </div>

          <label className="flex min-h-11 cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              name="hapticsEnabled"
              checked={hapticsEnabled}
              onChange={(e) => setHapticsEnabled(e.target.checked)}
              className="h-5 w-5 rounded border-[var(--border)]"
            />
            <span className="text-sm text-[var(--text)]">
              Gentle vibration on tap (where supported)
            </span>
          </label>
        </section>

        {error ? (
          <p
            role="alert"
            className="rounded-2xl bg-[var(--accent-soft)] px-4 py-3 text-sm text-[var(--accent)]"
          >
            {error}
          </p>
        ) : null}

        {statusMessage ? (
          <p
            role="status"
            className="flex items-center gap-2 rounded-2xl bg-[var(--sage-soft)] px-4 py-3 text-sm font-medium text-[var(--sage)]"
          >
            <Check size={16} aria-hidden="true" />
            <span>{statusMessage}</span>
          </p>
        ) : null}

        <button
          type="submit"
          disabled={saving}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-4 py-3 text-base font-semibold text-[var(--accent-text)] transition-opacity hover:opacity-95 disabled:opacity-60"
        >
          <Check size={18} aria-hidden="true" />
          <span>{saving ? "Saving..." : "Save Settings"}</span>
        </button>
      </form>

      <WidgetSetupCard
        initialWidgetToken={initialWidgetToken}
        babyName={babyName.trim() || null}
        gestationalLabel={gestational?.label ?? null}
        trimester={gestational?.trimester ?? null}
        targetKicks={targetKicks}
      />

      {/* Sign out card */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <h2 className="text-sm font-semibold text-[var(--text)]">
          Device Session
        </h2>
        <p className="mt-1 text-xs text-[var(--muted)]">
          Sign out on this browser if you are using a shared device.
        </p>
        <button
          type="button"
          onClick={handleLogout}
          className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-soft)]"
        >
          <LogOut size={16} aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </section>
    </div>
  );
}
