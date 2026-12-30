"use client";

import { useEffect } from "react";

export type ThemePreference = "system" | "light" | "dark";

/**
 * Applies a theme preference to the document color-scheme meta tag and localStorage.
 */
export function applyThemePreference(pref: ThemePreference): void {
  if (typeof document === "undefined") {
    return;
  }

  const meta = document.querySelector('meta[name="color-scheme"]');
  const metaContent = pref === "system" ? "light dark" : pref;
  if (meta) {
    meta.setAttribute("content", metaContent);
  }

  try {
    if (pref === "system") {
      window.localStorage.removeItem("color-scheme");
    } else {
      window.localStorage.setItem("color-scheme", pref);
    }
  } catch {
    // Ignore storage restriction errors.
  }
}

/**
 * Synchronizes color-scheme preference from server settings and cross-tab storage events.
 */
export function ThemeSync({ preference }: { preference: ThemePreference }) {
  useEffect(() => {
    applyThemePreference(preference);
  }, [preference]);

  useEffect(() => {
    function handleStorage(event: StorageEvent) {
      if (event.key === "color-scheme") {
        const next: ThemePreference =
          event.newValue === "light" || event.newValue === "dark"
            ? event.newValue
            : "system";
        const meta = document.querySelector('meta[name="color-scheme"]');
        if (meta) {
          meta.setAttribute("content", next === "system" ? "light dark" : next);
        }
      }
    }

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  return null;
}
