"use client";
/**
 * Annonces pour les lecteurs d'écran (WCAG 4.1.3), sans saturer la synthèse vocale :
 * les messages sont regroupés et une annonce part au plus toutes les 5 secondes.
 */
import { useCallback, useEffect, useRef, useState } from "react";

const MIN_INTERVAL_MS = 5_000;
const MAX_MESSAGES = 3;

export function useAnnouncer(enabled: boolean) {
  const [text, setText] = useState("");
  const queue = useRef<string[]>([]);
  const lastAt = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const flush = useCallback(() => {
    timer.current = undefined;
    const messages = queue.current.splice(0);
    if (messages.length === 0) return;
    const shown = messages.slice(0, MAX_MESSAGES);
    const rest = messages.length - shown.length;
    lastAt.current = Date.now();
    setText(shown.join(" ") + (rest > 0 ? ` Et ${rest} autre${rest > 1 ? "s" : ""} changement${rest > 1 ? "s" : ""}.` : ""));
  }, []);

  const announce = useCallback(
    (messages: string[]) => {
      if (!enabled || messages.length === 0) return;
      queue.current.push(...messages);
      if (timer.current) return;
      const wait = Math.max(0, MIN_INTERVAL_MS - (Date.now() - lastAt.current));
      timer.current = setTimeout(flush, wait);
    },
    [enabled, flush],
  );

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!enabled) {
      queue.current = [];
      clearTimeout(timer.current);
      timer.current = undefined;
    }
  }, [enabled]);

  return { text, announce };
}
