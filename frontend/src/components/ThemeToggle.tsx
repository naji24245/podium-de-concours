"use client";

import { useSyncExternalStore } from "react";

type Theme = "light" | "dark";
const KEY = "podium-theme";
const listeners = new Set<() => void>();

function effectiveTheme(): Theme {
  const forced = document.documentElement.dataset.theme;
  if (forced === "light" || forced === "dark") return forced;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", cb);
  return () => {
    listeners.delete(cb);
    mq.removeEventListener("change", cb);
  };
}

/** Bouton bascule : son état (aria-pressed) dit si le thème sombre est actif. */
export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, effectiveTheme, () => null);

  const toggle = () => {
    const next: Theme = effectiveTheme() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // stockage indisponible (navigation privée) : le choix vaut pour cette page
    }
    listeners.forEach((l) => l());
  };

  return (
    <button
      type="button"
      className="btn btn--ghost"
      aria-pressed={theme === null ? undefined : theme === "dark"}
      onClick={toggle}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" fill="currentColor" />
      </svg>
      Thème sombre
    </button>
  );
}
