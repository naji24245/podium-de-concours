/**
 * Instantané du classement en direct, calculé côté serveur et envoyé tel quel au
 * navigateur (rendu initial puis /api/live/[competitionId]).
 */
import { computeAchievements, type AchievementId } from "./achievements";
import { displayRanks, rankDeltas, type PastRank } from "./ranking";
import type { CompetitionData, Competition, LeaderboardEntry, ScoreKind } from "./types";

export interface LiveRow extends LeaderboardEntry {
  /** Places gagnées (positif) ou perdues sur la dernière heure ; "new" = entrée au classement. */
  rankDelta: number | "new" | null;
  /** Avancement global : moyenne des pourcentages sur tous les défis (0 à 100). */
  progressPercent: number;
  achievements: AchievementId[];
}

export interface FeedItem {
  id: number;
  createdAt: string;
  kind: ScoreKind;
  points: number;
  teamId: string;
  teamName: string;
  challengeTitle: string | null;
  badgeName: string | null;
  reason: string | null;
  isReversal: boolean;
}

export interface LiveSnapshot {
  competition: Competition;
  generatedAt: string;
  challengeCount: number;
  /** Équipes classées (rang de la base) ayant déjà marqué ou perdu des points. */
  ranked: LiveRow[];
  /** Équipes sans aucun point ou non actives : section « En attente de premiers points ». */
  waiting: LiveRow[];
  feed: FeedItem[];
}

export const FEED_LIMIT = 15;

/**
 * @param past classement d'il y a une heure (leaderboard_at), pour les flèches ▲▼ ;
 *             null si indisponible (les flèches affichent alors « — »).
 */
export function buildSnapshot(data: CompetitionData, now = Date.now(), past: PastRank[] | null = null): LiveSnapshot {
  const achievements = computeAchievements(data, now);
  const n = data.challenges.length;

  const rows: LiveRow[] = data.leaderboard.map((entry) => {
    const cells = data.progress.filter((p) => p.teamId === entry.teamId);
    const sum = cells.reduce((acc, p) => acc + p.percent, 0);
    return {
      ...entry,
      rankDelta: null,
      progressPercent: n > 0 ? Math.round(sum / n) : 0,
      achievements: achievements.get(entry.teamId) ?? [],
    };
  });

  const isWaiting = (r: LiveRow) => r.rank === null || r.lastPointsAt === null;
  // Rangs consécutifs parmi les équipes affichées (ordre de la vue conservé).
  const shown = displayRanks(new Map(rows.map((r) => [r.teamId, r.rank])), new Set(rows.filter((r) => !isWaiting(r)).map((r) => r.teamId)));
  const deltas = rankDeltas(past, shown);
  const feed = toFeedItems(data, [...data.events].sort((a, b) => b.id - a.id).slice(0, FEED_LIMIT));

  return {
    competition: data.competition,
    generatedAt: new Date(now).toISOString(),
    challengeCount: n,
    ranked: rows.filter((r) => !isWaiting(r)).map((r) => ({ ...r, rank: shown.get(r.teamId) ?? null, rankDelta: deltas.get(r.teamId) ?? null })),
    waiting: rows
      .filter(isWaiting)
      .map((r) => ({ ...r, rank: null }))
      .sort((a, b) => a.name.localeCompare(b.name, "fr")),
    feed,
  };
}

/** Événements du journal mis en forme pour un fil (ordre conservé). */
export function toFeedItems(data: CompetitionData, events: CompetitionData["events"]): FeedItem[] {
  const teamName = new Map(data.teams.map((t) => [t.id, t.name]));
  const challengeTitle = new Map(data.challenges.map((c) => [c.id, c.title]));
  const badgeName = new Map(data.badges.map((b) => [b.id, b.name]));
  return events.map((e) => ({
    id: e.id,
    createdAt: e.createdAt,
    kind: e.kind,
    points: e.points,
    teamId: e.teamId,
    teamName: teamName.get(e.teamId) ?? "Équipe supprimée",
    challengeTitle: e.challengeId ? (challengeTitle.get(e.challengeId) ?? null) : null,
    badgeName: e.badgeId ? (badgeName.get(e.badgeId) ?? null) : null,
    reason: e.reason,
    isReversal: e.reversesEventId !== null,
  }));
}
