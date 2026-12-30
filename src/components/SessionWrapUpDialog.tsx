"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Sparkles, Trash2, X } from "lucide-react";
import {
  computeElapsedMs,
  formatDurationHuman,
  type ActiveSessionState,
} from "@/lib/session-timer";

const QUICK_TAGS = [
  "After meal",
  "Morning",
  "Afternoon",
  "Bedtime",
  "Cold drink",
  "Resting on side",
] as const;

interface SessionWrapUpDialogProps {
  open: boolean;
  session: ActiveSessionState | null;
  endedAtMs: number;
  isEarlyFinish: boolean;
  onClose: () => void;
  onSave: (details: { tags: string[]; notes: string }) => Promise<void>;
  onDiscard: () => void;
}

/**
 * Native modal sheet for tagging and saving (or discarding) a finished kick counting session.
 */
export function SessionWrapUpDialog({
  open,
  session,
  endedAtMs,
  isEarlyFinish,
  onClose,
  onSave,
  onDiscard,
}: SessionWrapUpDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    if (open && !dialog.open) {
      setSelectedTags([]);
      setNotes("");
      setConfirmDiscard(false);
      setError(null);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function toggleTag(tag: string) {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  }

  async function handleSave() {
    if (!session) return;
    setSaving(true);
    setError(null);
    try {
      await onSave({ tags: selectedTags, notes });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save session.");
      setSaving(false);
      return;
    }
    setSaving(false);
  }

  const kickCount = session?.kicks.length ?? 0;
  const targetKicks = session?.targetKicks ?? 10;
  const durationMs = session ? computeElapsedMs(session, endedAtMs) : 0;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="wrapup-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!saving) {
          onClose();
        }
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-3xl p-6 shadow-xl"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--sage-soft)] text-[var(--sage)]">
            <Sparkles size={20} aria-hidden="true" />
          </div>
          <div>
            <h1
              id="wrapup-dialog-title"
              className="text-lg font-semibold text-[var(--text)]"
            >
              {isEarlyFinish ? "Wrap Up Session" : "10 Movements Recorded"}
            </h1>
            <p className="text-xs text-[var(--muted)]">
              {kickCount}/{targetKicks} kicks • {formatDurationHuman(durationMs)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          disabled={saving}
          aria-label="Return to counter"
          className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--text)]"
        >
          <X size={18} />
        </button>
      </div>

      <div className="mt-5 space-y-4">
        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
            Optional Context
          </p>
          <div className="flex flex-wrap gap-2">
            {QUICK_TAGS.map((tag) => {
              const active = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleTag(tag)}
                  className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--surface-soft)]"
                  }`}
                >
                  {active ? <Check size={14} aria-hidden="true" /> : null}
                  <span>{tag}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label
            htmlFor="session-notes"
            className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[var(--muted)]"
          >
            Short Note (Optional)
          </label>
          <textarea
            id="session-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={500}
            placeholder="e.g., Strong rolls after dinner"
            className="w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text)] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]/30"
          />
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-xl bg-[var(--accent-soft)] px-3 py-2 text-sm text-[var(--accent)]"
          >
            {error}
          </p>
        ) : null}

        <div className="flex flex-col gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            autoFocus
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-4 py-3 text-base font-semibold text-[var(--accent-text)] transition-opacity hover:opacity-95 disabled:opacity-60"
          >
            <Check size={18} aria-hidden="true" />
            <span>{saving ? "Saving..." : "Save Session"}</span>
          </button>

          {!confirmDiscard ? (
            <button
              type="button"
              onClick={() => setConfirmDiscard(true)}
              disabled={saving}
              className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-2xl border border-[var(--border)] bg-transparent px-4 py-2 text-sm font-medium text-[var(--muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--text)]"
            >
              <Trash2 size={15} aria-hidden="true" />
              <span>Discard without saving</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] p-2">
              <button
                type="button"
                onClick={() => setConfirmDiscard(false)}
                className="min-h-10 flex-1 rounded-xl bg-[var(--surface)] px-3 text-sm font-medium text-[var(--text)]"
              >
                Keep
              </button>
              <button
                type="button"
                onClick={onDiscard}
                className="min-h-10 flex-1 rounded-xl bg-[var(--accent)] px-3 text-sm font-semibold text-[var(--accent-text)]"
              >
                Yes, Discard
              </button>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
