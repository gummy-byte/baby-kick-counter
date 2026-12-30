"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, BarChart3, FileText, Settings } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Count", icon: Activity },
  { href: "/history", label: "History", icon: BarChart3 },
  { href: "/report", label: "Doctor", icon: FileText },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

/**
 * Fixed mobile-first bottom navigation bar with safe-area padding for iOS Safari PWA.
 */
export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary navigation"
      className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-md safe-pb"
    >
      <div className="mx-auto grid max-w-md grid-cols-4 px-2 pt-1.5">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const isActive = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              aria-current={isActive ? "page" : undefined}
              className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 text-xs font-medium transition-colors ${
                isActive
                  ? "text-[var(--accent)]"
                  : "text-[var(--muted)] hover:text-[var(--text)]"
              }`}
            >
              <Icon
                size={21}
                strokeWidth={isActive ? 2.25 : 1.75}
                aria-hidden="true"
              />
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
