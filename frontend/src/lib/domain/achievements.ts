/**
 * Exploits : récompenses CALCULÉES côté frontend à partir des données publiques.
 * Ils ne rapportent aucun point (à la différence des badges officiels attribués par le
 * jury, qui vivent en base). Règles documentées dans frontend/DESIGN.md.
 */
import { displayRanks, rankTeams } from "./ranking";
import type { CompetitionData } from "./types";

export type AchievementId = "coup-d-envoi" | "serie-de-3" | "remontada" | "completiste";

export interface AchievementDef {
  id: AchievementId;
  name: string;
  /** Règle, formulée pour le public. */
  rule: string;
}

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: "coup-d-envoi", name: "Coup d'envoi", rule: "Première équipe à marquer des points sur un défi." },
  { id: "serie-de-3", name: "Série de 3", rule: "Marquer trois fois de suite sans qu'une autre équipe marque entre-temps." },
  { id: "remontada", name: "Remontada", rule: "Gagner au moins trois places par rapport à son plus mauvais classement." },
  { id: "completiste", name: "Complétiste", rule: "Terminer tous les défis ouverts (deux au minimum)." },
];

export function achievementDef(id: AchievementId): AchievementDef {
  return ACHIEVEMENTS.find((a) => a.id === id)!;
}

export function computeAchievements(data: CompetitionData, now: number): Map<string, AchievementId[]> {
  const result = new Map<string, AchievementId[]>(data.teams.map((t) => [t.id, []]));
  const give = (teamId: string, id: AchievementId) => {
    const list = result.get(teamId);
    if (list && !list.includes(id)) list.push(id);
  };
  const events = [...data.events].sort((a, b) => a.id - b.id);

  // Coup d'envoi
  const first = events.find((e) => e.kind === "challenge" && e.points > 0);
  if (first) give(first.teamId, "coup-d-envoi");

  // Série de 3 : gains consécutifs dans le journal de la compétition
  let streakTeam: string | null = null;
  let streak = 0;
  for (const e of events) {
    if (e.points <= 0) continue;
    streak = e.teamId === streakTeam ? streak + 1 : 1;
    streakTeam = e.teamId;
    if (streak >= 3) give(e.teamId, "serie-de-3");
  }

  // Remontada : on rejoue le journal événement par événement
  const status = new Map(data.teams.map((t) => [t.id, t.status]));
  const state = new Map(data.teams.map((t) => [t.id, { points: 0, last: null as string | null }]));
  const completions = data.progress
    .filter((p) => p.status === "completed" && p.completedAt)
    .map((p) => ({ teamId: p.teamId, at: Date.parse(p.completedAt!) }));
  const worst = new Map<string, number>();
  for (const e of events) {
    const s = state.get(e.teamId);
    if (!s) continue;
    s.points += e.points;
    s.last = e.createdAt;
    const at = Date.parse(e.createdAt);
    const raw = rankTeams(
      data.teams.map((t) => ({
        teamId: t.id,
        status: status.get(t.id) ?? "inactive",
        totalPoints: state.get(t.id)!.points,
        completedChallenges: completions.filter((c) => c.teamId === t.id && c.at <= at).length,
        lastPointsAt: state.get(t.id)!.last,
      })),
    );
    const ranks = displayRanks(raw, new Set([...state].filter(([, v]) => v.last !== null).map(([id]) => id)));
    for (const [teamId, rank] of ranks) {
      if (rank == null || state.get(teamId)!.last === null) continue; // pas encore de points : pas de « pire rang »
      const w = worst.get(teamId);
      if (w === undefined || rank > w) worst.set(teamId, rank);
      else if (w - rank >= 3) give(teamId, "remontada");
    }
  }

  // Complétiste
  const open = data.challenges.filter((c) => Date.parse(c.opensAt) <= now);
  if (open.length >= 2) {
    for (const t of data.teams) {
      const done = open.every((c) =>
        data.progress.some((p) => p.teamId === t.id && p.challengeId === c.id && p.status === "completed"),
      );
      if (done) give(t.id, "completiste");
    }
  }
  return result;
}
