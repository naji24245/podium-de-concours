"use client";

import { useEffect, useRef } from "react";
import { formatNumber } from "@/lib/domain/format";

const DURATION_MS = 750;
/** Équivalent JS de --ease-out (cubic-bezier(0.23, 1, 0.32, 1)) : départ vif, arrivée douce. */
const easeOut = (t: number) => 1 - Math.pow(1 - t, 4);

/**
 * Nombre qui « monte » jusqu'à sa nouvelle valeur (compteur de points).
 *  - Le chiffre animé est décoratif (aria-hidden) : le texte masqué donne toujours la valeur finale.
 *  - `countUp` : au premier affichage, part de 0 (réservé au podium, moment rare).
 *  - Mouvement réduit : la valeur change instantanément.
 *  - Le DOM est écrit directement (pas d'état React) : aucun rendu par image.
 */
export function AnimatedNumber({ value, unit, countUp = false, className }: { value: number; unit?: string; countUp?: boolean; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef<number | null>(countUp ? 0 : value);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = shown.current ?? value;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (from === value || reduce) {
      shown.current = value;
      el.textContent = formatNumber(value);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / DURATION_MS);
      const current = Math.round(from + (value - from) * easeOut(t));
      shown.current = current;
      el.textContent = formatNumber(current);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return (
    <>
      <span ref={ref} className={className} aria-hidden="true">
        {formatNumber(value)}
      </span>
      <span className="sr-only">
        {value < 0 ? "moins " : ""}
        {formatNumber(Math.abs(value))}
        {unit ? ` ${unit}` : ""}
      </span>
    </>
  );
}
