"use client";

import { Moon } from "lucide-react";
import { useSyncExternalStore } from "react";

type Theme = "light" | "dark";
const KEY = "podium-theme";
const listeners = new Set<() => void>();

/** Choix mémorisé. Le script du <head> l'applique avant l'affichage ; on le réapplique au montage,
 *  car React recrée <html> sans data-theme quand une page part en erreur côté serveur. */
function storedTheme(): Theme | null {
  try {
    const t = localStorage.getItem(KEY);
    return t === "light" || t === "dark" ? t : null;
  } catch {
    return null;
  }
}

function effectiveTheme(): Theme {
  const forced = document.documentElement.dataset.theme;
  if (forced === "light" || forced === "dark") return forced;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function subscribe(cb: () => void) {
  const stored = storedTheme();
  if (stored && document.documentElement.dataset.theme !== stored) {
    document.documentElement.dataset.theme = stored;
    queueMicrotask(cb);
  }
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
      className="btn btn--ghost theme-toggle"
      aria-pressed={theme === null ? undefined : theme === "dark"}
      onClick={toggle}
    >
      <Moon aria-hidden="true" focusable="false" />
      {/* Sur téléphone, l'icône seule ; le nom reste « Thème sombre » pour tous. */}
      <span className="theme-toggle__label">Thème sombre</span>
      {/* Interrupteur visuel : l'état se voit sans lire (aria-pressed le donne aux lecteurs d'écran). */}
      <span className="theme-toggle__switch" aria-hidden="true" />
    </button>
  );
}
