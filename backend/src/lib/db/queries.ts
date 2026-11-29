/**
 * Lectures publiques (clé anon suffisante). Le client est injecté pour pouvoir servir
 * aussi bien un Server Component (rendu initial) qu'un composant client (temps réel).
 */
import type { Tables } from "@/types/database";
import type { PodiumClient } from "./client";
import { toPodiumError } from "./errors";

export type Competition = Tables<"competitions">;
export type LeaderboardRow = Tables<"leaderboard">;
export type ProgressCell = Tables<"progress_matrix">;
export type ActivityItem = Tables<"activity_feed">;

/** Compétitions, de la plus récente à la plus ancienne. */
export async function listCompetitions(client: PodiumClient): Promise<Competition[]> {
  const { data, error } = await client.from("competitions").select("*").order("starts_at", { ascending: false });
  if (error) throw toPodiumError(error);
  return data;
}

/** Compétition par slug, ou null si elle n'existe pas. */
export async function getCompetitionBySlug(client: PodiumClient, slug: string): Promise<Competition | null> {
  const { data, error } = await client.from("competitions").select("*").eq("slug", slug).maybeSingle();
  if (error) throw toPodiumError(error);
  return data;
}

/** Classement : équipes classées d'abord (rang croissant), puis non classées. */
export async function getLeaderboard(client: PodiumClient, competitionId: string): Promise<LeaderboardRow[]> {
  const { data, error } = await client
    .from("leaderboard")
    .select("*")
    .eq("competition_id", competitionId)
    .order("rank", { ascending: true, nullsFirst: false })
    .order("name", { ascending: true });
  if (error) throw toPodiumError(error);
  return data;
}

/** Matrice équipe × défi, triée par équipe puis par ordre des défis. */
export async function getProgressMatrix(client: PodiumClient, competitionId: string): Promise<ProgressCell[]> {
  const { data, error } = await client
    .from("progress_matrix")
    .select("*")
    .eq("competition_id", competitionId)
    .order("team_name", { ascending: true })
    .order("challenge_position", { ascending: true });
  if (error) throw toPodiumError(error);
  return data;
}

/** Fil d'activité, du plus récent au plus ancien ; pagination par curseur (beforeId). */
export async function getActivityFeed(
  client: PodiumClient,
  competitionId: string,
  { limit = 20, beforeId }: { limit?: number; beforeId?: number } = {},
): Promise<ActivityItem[]> {
  let query = client
    .from("activity_feed")
    .select("*")
    .eq("competition_id", competitionId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(Math.min(Math.max(limit, 1), 100));
  if (beforeId !== undefined) query = query.lt("id", beforeId);
  const { data, error } = await query;
  if (error) throw toPodiumError(error);
  return data;
}

/** Regroupe la matrice par équipe (pratique pour un tableau accessible <table>). */
export function groupProgressByTeam(cells: ProgressCell[]): Map<string, ProgressCell[]> {
  const byTeam = new Map<string, ProgressCell[]>();
  for (const cell of cells) {
    if (!cell.team_id) continue;
    const list = byTeam.get(cell.team_id) ?? [];
    list.push(cell);
    byTeam.set(cell.team_id, list);
  }
  return byTeam;
}
