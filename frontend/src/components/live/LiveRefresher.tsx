"use client";
/**
 * Garde une page serveur à jour : notification temps réel (Supabase) ou relecture
 * périodique (démo), puis router.refresh() — le serveur renvoie la page à jour sans
 * rechargement ni perte du focus clavier.
 */
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { isDemoMode } from "@/lib/env";
import { getPublicClient } from "@/lib/supabase/public";

export function LiveRefresher({ competitionId }: { competitionId: string }) {
  const router = useRouter();
  useEffect(() => {
    if (isDemoMode) {
      const id = setInterval(() => {
        if (document.visibilityState === "visible") router.refresh();
      }, 10_000);
      return () => clearInterval(id);
    }
    const db = getPublicClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const channel = db
      .channel(`refresh:${competitionId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "team_scores", filter: `competition_id=eq.${competitionId}` },
        () => {
          clearTimeout(timer);
          timer = setTimeout(() => router.refresh(), 500);
        },
      )
      .subscribe();
    return () => {
      clearTimeout(timer);
      void db.removeChannel(channel);
    };
  }, [competitionId, router]);
  return null;
}
