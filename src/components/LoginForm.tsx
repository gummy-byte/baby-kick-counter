"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, HeartHandshake, Lock } from "lucide-react";

interface LoginFormProps {
  supportsPasscode: boolean;
  supportsPassword: boolean;
}

/**
 * Private household login form supporting quick numeric passcode and/or username + password.
 */
export function LoginForm({ supportsPasscode, supportsPassword }: LoginFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"passcode" | "password">(
    supportsPasscode ? "passcode" : "password"
  );
  const [passcode, setPasscode] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showSecret, setShowSecret] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const payload =
        mode === "passcode"
          ? { passcode }
          : { username: username.trim(), password };

      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        setError(data.error ?? "Unable to sign in. Please check your credentials.");
        setSubmitting(false);
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-sm rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
      <div className="mb-6 flex flex-col items-center text-center">
        <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
          <HeartHandshake size={28} aria-hidden="true" />
        </div>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--text)]">
          Baby Kick Counter
        </h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Private household access
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === "passcode" ? (
          <div>
            <label
              htmlFor="household-passcode"
              className="mb-1.5 block text-sm font-medium text-[var(--text)]"
            >
              Household Passcode
            </label>
            <div className="relative">
              <input
                id="household-passcode"
                name="passcode"
                type={showSecret ? "text" : "password"}
                inputMode="numeric"
                autoComplete="current-password"
                enterKeyHint="done"
                required
                value={passcode}
                onChange={(e) => {
                  setPasscode(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Enter passcode"
                className="min-h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 pr-12 text-center text-lg tracking-[0.25em] text-[var(--text)] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]/30"
              />
              <button
                type="button"
                aria-pressed={showSecret}
                aria-label={showSecret ? "Hide passcode" : "Show passcode"}
                onClick={() => setShowSecret((prev) => !prev)}
                className="absolute inset-y-0 right-1 flex min-w-11 items-center justify-center rounded-xl text-[var(--muted)] hover:text-[var(--text)]"
              >
                {showSecret ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <label
                htmlFor="household-username"
                className="mb-1.5 block text-sm font-medium text-[var(--text)]"
              >
                Username
              </label>
              <input
                id="household-username"
                name="username"
                type="text"
                autoComplete="username"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="next"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="family"
                className="min-h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 text-[var(--text)] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]/30"
              />
            </div>

            <div>
              <label
                htmlFor="household-password"
                className="mb-1.5 block text-sm font-medium text-[var(--text)]"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="household-password"
                  name="password"
                  type={showSecret ? "text" : "password"}
                  autoComplete="current-password"
                  enterKeyHint="done"
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Enter password"
                  className="min-h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 pr-12 text-[var(--text)] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]/30"
                />
                <button
                  type="button"
                  aria-pressed={showSecret}
                  aria-label={showSecret ? "Hide password" : "Show password"}
                  onClick={() => setShowSecret((prev) => !prev)}
                  className="absolute inset-y-0 right-1 flex min-w-11 items-center justify-center rounded-xl text-[var(--muted)] hover:text-[var(--text)]"
                >
                  {showSecret ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
          </div>
        )}

        {error ? (
          <p
            role="alert"
            className="rounded-xl bg-[var(--accent-soft)] px-3 py-2 text-center text-sm text-[var(--accent)]"
          >
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={submitting}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-4 py-3 text-base font-semibold text-[var(--accent-text)] transition-opacity hover:opacity-95 disabled:opacity-60"
        >
          <Lock size={17} aria-hidden="true" />
          <span>{submitting ? "Signing in..." : "Unlock"}</span>
        </button>
      </form>

      {supportsPasscode && supportsPassword ? (
        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={() => {
              setMode((prev) => (prev === "passcode" ? "password" : "passcode"));
              setError(null);
            }}
            className="min-h-10 px-3 text-xs font-medium text-[var(--muted)] underline-offset-4 hover:text-[var(--text)] hover:underline"
          >
            {mode === "passcode"
              ? "Use username & password instead"
              : "Use household passcode instead"}
          </button>
        </div>
      ) : null}

      <p className="mt-5 text-center text-xs leading-relaxed text-[var(--muted)]">
        Stays signed in on this device for gentle daily tracking.
      </p>
    </div>
  );
}
