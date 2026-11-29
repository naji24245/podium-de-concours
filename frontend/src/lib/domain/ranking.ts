/**
 * Classement : reproduction fidèle de la vue SQL `leaderboard`
 *   rank() over (order by total_points desc, completed_challenges desc, last_points_at asc nulls last)
 * pour les équipes actives uniquement (les autres ont rank = null).
 *
 * Sert au mode démo (où il n'y a pas de base) et à la reconstitution de l'historique
 * (variation de rang sur une fenêtre, exploit « Remontada »). En mode Supabase, le rang
 * affiché reste TOUJOURS celui de la vue : on ne fait que comparer deux reconstitutions.
 */
import type { ProgressCell, ScoreEvent, Team, TeamStatus } from "./types";

export interface RankInput {
  teamId: string;
  status: TeamStatus;
  totalPoints: number;
  completedChallenges: number;
  lastPointsAt: string | null;
}

function compare(a: RankInput, b: RankInput): number {
  if (a.totalPoints !== b.totalPoints) return b.totalPoints - a.totalPoints;
  if (a.completedChallenges !== b.completedChallenges) return b.completedChallenges - a.completedChallenges;
  if (a.lastPointsAt === b.lastPointsAt) return 0;
  if (a.lastPointsAt === null) return 1; // nulls last
  if (b.lastPointsAt === null) return -1;
  return Date.parse(a.lastPointsAt) - Date.parse(b.lastPointsAt);
}

/** Rang SQL RANK() : des lignes identiques sur les trois critères partagent le rang. */
export function rankTeams(entries: RankInput[]): Map<string, number | null> {
  const ranks = new Map<string, number | null>();
  const active = entries.filter((e) => e.status === "active").sort(compare);
  active.forEach((entry, index) => {
    const previous = active[index - 1];
    const rank = previous && compare(previous, entry) === 0 ? (ranks.get(previous.teamId) ?? index + 1) : index + 1;
    ranks.set(entry.teamId, rank);
  });
  for (const e of entries) if (e.status !== "active") ranks.set(e.teamId, null);
  return ranks;
}

/** État du classement à l'instant `at`, reconstitué depuis le journal et les dates de complétion. */
export function rankAt(teams: Team[], events: ScoreEvent[], progress: ProgressCell[], at: number): Map<string, number | null> {
  const totals = new Map<string, { points: number; last: string | null }>();
  for (const e of events) {
    if (Date.parse(e.createdAt) > at) continue;
    const t = totals.get(e.teamId) ?? { points: 0, last: null };
    t.points += e.points;
    if (t.last === null || Date.parse(e.createdAt) > Date.parse(t.last)) t.last = e.createdAt;
    totals.set(e.teamId, t);
  }
  const completed = new Map<string, number>();
  for (const p of progress) {
    if (p.status === "completed" && p.completedAt && Date.parse(p.completedAt) <= at) {
      completed.set(p.teamId, (completed.get(p.teamId) ?? 0) + 1);
    }
  }
  return rankTeams(
    teams.map((t) => ({
      teamId: t.id,
      status: t.status,
      totalPoints: totals.get(t.id)?.points ?? 0,
      completedChallenges: completed.get(t.id) ?? 0,
      lastPointsAt: totals.get(t.id)?.last ?? null,
    })),
  );
}

/** Fenêtre de comparaison des flèches ▲▼. */
export const RANK_WINDOW_MS = 60 * 60 * 1000;

/**
 * Variation de rang sur la fenêtre (positif = places gagnées).
 * null : pas assez d'historique (compétition commencée depuis moins longtemps que la
 * fenêtre, ou équipe sans aucun point à l'époque : elle est « nouvelle » au classement).
 */
export function rankDeltas(
  teams: Team[],
  events: ScoreEvent[],
  progress: ProgressCell[],
  now: number,
  windowMs = RANK_WINDOW_MS,
): Map<string, number | "new" | null> {
  const then = now - windowMs;
  const result = new Map<string, number | "new" | null>();
  const anyHistory = events.some((e) => Date.parse(e.createdAt) <= then);
  if (!anyHistory) {
    for (const t of teams) result.set(t.id, null);
    return result;
  }
  const before = rankAt(teams, events, progress, then);
  const after = rankAt(teams, events, progress, now);
  const scoredBefore = new Set(events.filter((e) => Date.parse(e.createdAt) <= then).map((e) => e.teamId));
  for (const t of teams) {
    const a = after.get(t.id);
    const b = before.get(t.id);
    if (a == null) result.set(t.id, null);
    else if (!scoredBefore.has(t.id) || b == null) result.set(t.id, "new");
    else result.set(t.id, b - a);
  }
  return result;
}
