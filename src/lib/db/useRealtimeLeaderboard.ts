"use client";
/**
 * Classement en temps réel.
 *
 * Une seule souscription : la table team_scores, filtrée sur la compétition. Chaque
 * changement (points, défi terminé, équipe modifiée) y touche exactement une ligne ;
 * le hook relit alors la vue leaderboard (rangs calculés par la base) après un court
 * anti-rebond, pour qu'une rafale de notes ne déclenche qu'une seule requête.
 *
 * Accessibilité (WCAG 4.1.3) : `announcement` décrit les changements de rang, à placer
 * dans une région <div aria-live="polite"> ; ne pas réordonner visuellement sans annonce.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { getPublicClient, type PodiumClient } from "./client";
import { getLeaderboard, type LeaderboardRow } from "./queries";

export type RealtimeStatus = "connecting" | "live" | "reconnecting" | "error";

export interface UseRealtimeLeaderboardOptions {
  /** Client injecté (tests) ; par défaut le client public. */
  client?: PodiumClient;
  /** Lignes rendues côté serveur, pour un premier affichage sans attente. */
  initialRows?: LeaderboardRow[];
  /** Anti-rebond des rafraîchissements, en ms (défaut 250). */
  debounceMs?: number;
  /** Rafraîchissement de secours tant que le temps réel n'est pas connecté, en ms (défaut 15 000 ; 0 = désactivé). */
  fallbackPollMs?: number;
}

export interface UseRealtimeLeaderboardResult {
  rows: LeaderboardRow[];
  /** État de la connexion temps réel (indépendant de la fraîcheur des données). */
  status: RealtimeStatus;
  /** Échec de la dernière lecture du classement (null si elle a réussi). */
  error: Error | null;
  lastUpdatedAt: Date | null;
  /** Texte à annoncer aux lecteurs d'écran (vide si rien n'a changé). */
  announcement: string;
  refresh: () => Promise<void>;
}

const ordinal = (n: number) => `${n}${n === 1 ? "re" : "e"}`;

function describeRankChanges(prev: LeaderboardRow[], next: LeaderboardRow[]): string {
  if (prev.length === 0) return "";
  const before = new Map(prev.map((r) => [r.team_id, r]));
  const messages: string[] = [];
  for (const row of next) {
    const old = before.get(row.team_id);
    if (!old || row.rank === null || old.rank === null || row.rank === old.rank) continue;
    if (row.rank < old.rank) {
      messages.push(`${row.name} passe de la ${ordinal(old.rank)} à la ${ordinal(row.rank)} place avec ${row.total_points} points.`);
    }
  }
  // Limite pour ne pas saturer la synthèse vocale
  return messages.slice(0, 3).join(" ");
}

export function useRealtimeLeaderboard(
  competitionId: string,
  { client, initialRows, debounceMs = 250, fallbackPollMs = 15_000 }: UseRealtimeLeaderboardOptions = {},
): UseRealtimeLeaderboardResult {
  const [rows, setRows] = useState<LeaderboardRow[]>(initialRows ?? []);
  const [status, setStatus] = useState<RealtimeStatus>("connecting");
  const [error, setError] = useState<Error | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(initialRows ? new Date() : null);
  const [announcement, setAnnouncement] = useState("");

  const rowsRef = useRef<LeaderboardRow[]>(initialRows ?? []);
  const requestSeq = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const refresh = useCallback(async () => {
    const db = client ?? getPublicClient();
    const seq = ++requestSeq.current;
    try {
      const next = await getLeaderboard(db, competitionId);
      if (seq !== requestSeq.current) return; // réponse périmée : une requête plus récente est partie
      setAnnouncement(describeRankChanges(rowsRef.current, next));
      rowsRef.current = next;
      setRows(next);
      setError(null);
      setLastUpdatedAt(new Date());
    } catch (err) {
      if (seq !== requestSeq.current) return;
      setError(err instanceof Error ? err : new Error(String(err)));
    }
  }, [client, competitionId]);

  useEffect(() => {
    const db = client ?? getPublicClient();
    const schedule = () => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void refresh(), debounceMs);
    };

    setStatus("connecting");
    void refresh();

    const channel = db
      .channel(`leaderboard:${competitionId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "team_scores", filter: `competition_id=eq.${competitionId}` },
        schedule,
      )
      .subscribe((state) => {
        if (state === "SUBSCRIBED") {
          setStatus("live");
          schedule(); // resynchronise après une (re)connexion : des événements ont pu être manqués
        } else if (state === "CHANNEL_ERROR" || state === "TIMED_OUT") {
          // supabase-js retente automatiquement ; le rafraîchissement de secours prend le relais.
          setStatus("reconnecting");
        } else if (state === "CLOSED") {
          setStatus("error");
        }
      });

    // Onglet redevenu visible ou réseau retrouvé : on se resynchronise.
    const onVisible = () => {
      if (document.visibilityState === "visible") schedule();
    };
    window.addEventListener("online", schedule);
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      clearTimeout(timer.current);
      window.removeEventListener("online", schedule);
      document.removeEventListener("visibilitychange", onVisible);
      void db.removeChannel(channel);
    };
  }, [client, competitionId, debounceMs, refresh]);

  // Secours : sans temps réel, on relit périodiquement (onglet visible uniquement).
  useEffect(() => {
    if (status === "live" || fallbackPollMs <= 0) return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, fallbackPollMs);
    return () => clearInterval(id);
  }, [status, fallbackPollMs, refresh]);

  return { rows, status, error, lastUpdatedAt, announcement, refresh };
}
