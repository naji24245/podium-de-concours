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

/**
 * Rang affiché : on garde l'ordre (et les égalités éventuelles) de la vue, mais on
 * renumérote avec RANK() parmi les seules équipes affichées au classement. Sans cela,
 * une équipe à total négatif, classée par la base derrière les équipes encore à 0
 * (mises à part dans « En attente de premiers points »), ferait sauter des numéros.
 * rang affiché = 1 + nombre d'équipes affichées strictement devant.
 */
export function displayRanks(ranks: Map<string, number | null>, shown: Set<string>): Map<string, number | null> {
  const kept = [...ranks].filter(([id, r]) => shown.has(id) && r !== null) as [string, number][];
  const result = new Map<string, number | null>();
  for (const [id] of ranks) result.set(id, null);
  for (const [id, r] of kept) result.set(id, 1 + kept.filter(([, other]) => other < r).length);
  return result;
}

/** Ligne de leaderboard_at(competition, at) : classement reconstitué à une date passée. */
export interface PastRank {
  teamId: string;
  totalPoints: number;
  lastPointsAt: string | null;
  rank: number | null;
}

/**
 * Équivalent TypeScript de la fonction SQL leaderboard_at (migration
 * 20261130120000_frontend_requests.sql), utilisé par le mode démo uniquement.
 */
export function leaderboardAt(teams: Team[], events: ScoreEvent[], progress: ProgressCell[], at: number): PastRank[] {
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
  const ranks = rankTeams(
    teams.map((t) => ({
      teamId: t.id,
      status: t.status,
      totalPoints: totals.get(t.id)?.points ?? 0,
      completedChallenges: completed.get(t.id) ?? 0,
      lastPointsAt: totals.get(t.id)?.last ?? null,
    })),
  );
  return teams.map((t) => ({
    teamId: t.id,
    totalPoints: totals.get(t.id)?.points ?? 0,
    lastPointsAt: totals.get(t.id)?.last ?? null,
    rank: ranks.get(t.id) ?? null,
  }));
}

/** Fenêtre de comparaison des flèches ▲▼. */
export const RANK_WINDOW_MS = 60 * 60 * 1000;

/**
 * Variation de rang (positif = places gagnées) entre le classement passé (leaderboard_at,
 * renuméroté comme à l'écran parmi les équipes qui avaient déjà des points) et le rang
 * affiché maintenant.
 *  - null : pas d'historique à cette date (aucune équipe n'avait marqué), ou équipe non classée ;
 *  - "new" : l'équipe n'avait encore aucun point à cette date.
 */
export function rankDeltas(past: PastRank[] | null, current: Map<string, number | null>): Map<string, number | "new" | null> {
  const result = new Map<string, number | "new" | null>();
  if (!past || !past.some((p) => p.lastPointsAt !== null)) {
    for (const id of current.keys()) result.set(id, null);
    return result;
  }
  const before = displayRanks(
    new Map(past.map((p) => [p.teamId, p.rank])),
    new Set(past.filter((p) => p.lastPointsAt !== null).map((p) => p.teamId)),
  );
  for (const [id, now] of current) {
    const then = before.get(id);
    if (now == null) result.set(id, null);
    else if (then == null) result.set(id, "new");
    else result.set(id, then - now);
  }
  return result;
}
