"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CalendarHeart } from "lucide-react";
import { calculateGestationalAge, type GestationalAgeInfo } from "@/lib/gestational";

interface AppHeaderProps {
  dueDate: string | null;
  babyName: string | null;
  subtitle?: string;
}

/**
 * Calm top header displaying baby greeting and live gestational week/day badge.
 */
export function AppHeader({ dueDate, babyName, subtitle }: AppHeaderProps) {
  const [gestational, setGestational] = useState<GestationalAgeInfo | null>(() =>
    calculateGestationalAge(dueDate)
  );

  useEffect(() => {
    setGestational(calculateGestationalAge(dueDate));
  }, [dueDate]);

  const title = babyName ? `${babyName}'s Kicks` : "Baby Kick Counter";

  return (
    <header className="no-print mx-auto flex w-full max-w-md items-center justify-between gap-3 px-5 pb-2 safe-pt">
      <div className="min-w-0">
        <h1 className="truncate text-lg font-semibold tracking-tight text-[var(--text)]">
          {title}
        </h1>
        {subtitle ? (
          <p className="text-xs text-[var(--muted)]">{subtitle}</p>
        ) : null}
      </div>

      {gestational ? (
        <Link
          href="/settings"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text)] shadow-xs transition-colors hover:bg-[var(--surface-soft)]"
          title={`Trimester ${gestational.trimester} • ${
            gestational.daysUntilDue >= 0
              ? `${gestational.daysUntilDue} days until due date`
              : `${Math.abs(gestational.daysUntilDue)} days past due date`
          }`}
        >
          <CalendarHeart size={14} className="text-[var(--accent)]" aria-hidden="true" />
          <span>{gestational.label}</span>
        </Link>
      ) : (
        <Link
          href="/settings"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-dashed border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--muted)] transition-colors hover:text-[var(--text)]"
        >
          <CalendarHeart size={14} aria-hidden="true" />
          <span>Set due date</span>
        </Link>
      )}
    </header>
  );
}
