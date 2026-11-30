"use client";
/**
 * Classement en direct côté navigateur.
 *  - Mode Supabase : une souscription Realtime sur team_scores (la seule table publiée).
 *    Chaque notification déclenche, après un anti-rebond, la relecture de l'instantané.
 *    Si le temps réel tombe, un rafraîchissement de secours a lieu toutes les 15 s.
 *  - Mode démo : relecture toutes les 5 s (onglet visible uniquement).
 * Le hook compare chaque instantané au précédent et signale les changements
 * importants (nouveau leader, entrée dans le top 3) pour les annonces et la célébration.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { isDemoMode } from "@/lib/env";
import type { AchievementId } from "@/lib/domain/achievements";
import type { LiveRow, LiveSnapshot } from "@/lib/domain/snapshot";
import { getPublicClient } from "@/lib/supabase/public";

export type LiveStatus = "connecting" | "live" | "reconnecting" | "offline" | "demo";

export interface LiveChanges {
  /** Nouvelle équipe en tête. */
  newLeader: LiveRow | null;
  /** Équipes entrées dans le top 3 (hors nouveau leader). */
  enteredTop3: LiveRow[];
  /** Équipes dont le total a changé (surlignage bref). */
  updatedTeamIds: string[];
  /** Exploits débloqués depuis l'instantané précédent. */
  newAchievements: { row: LiveRow; id: AchievementId }[];
}

const DEMO_POLL_MS = 5_000;
const FALLBACK_POLL_MS = 15_000;
const DEBOUNCE_MS = 300;

export function diffSnapshots(prev: LiveSnapshot, next: LiveSnapshot): LiveChanges {
  const leaderBefore = prev.ranked[0]?.teamId ?? null;
  const leader = next.ranked[0] ?? null;
  const newLeader = leader && leader.teamId !== leaderBefore ? leader : null;
  const top3Before = new Set(prev.ranked.slice(0, 3).map((r) => r.teamId));
  const enteredTop3 = next.ranked
    .slice(0, 3)
    .filter((r) => !top3Before.has(r.teamId) && r.teamId !== newLeader?.teamId);
  const pointsBefore = new Map([...prev.ranked, ...prev.waiting].map((r) => [r.teamId, r.totalPoints]));
  const updatedTeamIds = [...next.ranked, ...next.waiting]
    .filter((r) => pointsBefore.has(r.teamId) && pointsBefore.get(r.teamId) !== r.totalPoints)
    .map((r) => r.teamId);
  const achievementsBefore = new Map([...prev.ranked, ...prev.waiting].map((r) => [r.teamId, new Set(r.achievements)]));
  const newAchievements = [...next.ranked, ...next.waiting].flatMap((row) => {
    const had = achievementsBefore.get(row.teamId);
    return had ? row.achievements.filter((id) => !had.has(id)).map((id) => ({ row, id })) : [];
  });
  return { newLeader, enteredTop3, updatedTeamIds, newAchievements };
}

export function useLiveSnapshot(initial: LiveSnapshot, onChanges?: (changes: LiveChanges) => void, paused = false) {
  const [snapshot, setSnapshot] = useState(initial);
  const [status, setStatus] = useState<LiveStatus>(isDemoMode ? "demo" : "connecting");
  const [error, setError] = useState<string | null>(null);
  const current = useRef(initial);
  const seq = useRef(0);
  const onChangesRef = useRef(onChanges);
  const pausedRef = useRef(paused);
  const refreshRef = useRef<(() => Promise<void>) | null>(null);
  useEffect(() => {
    onChangesRef.current = onChanges;
  }, [onChanges]);
  // Pause (WCAG 2.2.2) : plus aucune mise à jour affichée ; à la reprise, relecture immédiate.
  useEffect(() => {
    const wasPaused = pausedRef.current;
    pausedRef.current = paused;
    if (wasPaused && !paused) void refreshRef.current?.();
  }, [paused]);

  const competitionId = initial.competition.id;

  const refresh = useCallback(async () => {
    if (pausedRef.current) return;
    const mine = ++seq.current;
    try {
      const res = await fetch(`/api/live/${competitionId}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const next = (await res.json()) as LiveSnapshot;
      if (mine !== seq.current) return; // réponse périmée
      const changes = diffSnapshots(current.current, next);
      current.current = next;
      setSnapshot(next);
      setError(null);
      onChangesRef.current?.(changes);
    } catch {
      if (mine === seq.current) setError("Impossible d'actualiser le classement.");
    }
  }, [competitionId]);
  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  // Mode démo : relecture périodique.
  useEffect(() => {
    if (!isDemoMode) return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, DEMO_POLL_MS);
    return () => clearInterval(id);
  }, [refresh]);

  // Mode Supabase : temps réel.
  useEffect(() => {
    if (isDemoMode) return;
    const db = getPublicClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void refresh(), DEBOUNCE_MS);
    };
    const channel = db
      .channel(`live:${competitionId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "team_scores", filter: `competition_id=eq.${competitionId}` },
        schedule,
      )
      .subscribe((state) => {
        if (state === "SUBSCRIBED") {
          setStatus("live");
          schedule(); // resynchronisation : des événements ont pu être manqués
        } else if (state === "CHANNEL_ERROR" || state === "TIMED_OUT") {
          setStatus("reconnecting");
        } else if (state === "CLOSED") {
          setStatus("offline");
        }
      });
    const onVisible = () => {
      if (document.visibilityState === "visible") schedule();
    };
    window.addEventListener("online", schedule);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("online", schedule);
      document.removeEventListener("visibilitychange", onVisible);
      void db.removeChannel(channel);
    };
  }, [competitionId, refresh]);

  // Secours sans temps réel.
  useEffect(() => {
    if (isDemoMode || status === "live") return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, FALLBACK_POLL_MS);
    return () => clearInterval(id);
  }, [status, refresh]);

  return { snapshot, status, error, refresh };
}
