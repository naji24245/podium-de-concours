/**
 * Types métier du frontend, indépendants de la source (Supabase ou mode démo).
 * Ils reprennent les colonnes du schéma backend/supabase/migrations en camelCase.
 */
export type TeamStatus = "active" | "inactive" | "disqualified";
export type ProgressStatus = "not_started" | "in_progress" | "completed";
export type ScoreKind = "challenge" | "badge" | "bonus" | "penalty" | "correction";

export interface Competition {
  id: string;
  name: string;
  slug: string;
  startsAt: string;
  endsAt: string;
  isFrozen: boolean;
}

export interface Team {
  id: string;
  competitionId: string;
  name: string;
  slug: string;
  color: string;
  status: TeamStatus;
}

export interface Member {
  id: string;
  teamId: string;
  displayName: string;
  isCaptain: boolean;
}

export interface Challenge {
  id: string;
  position: number;
  title: string;
  description: string | null;
  maxPoints: number;
  opensAt: string;
  closesAt: string;
}

export interface Badge {
  id: string;
  code: string;
  name: string;
  description: string | null;
  iconAlt: string;
  bonusPoints: number;
}

export interface TeamBadge {
  teamId: string;
  badgeId: string;
  awardedAt: string;
  revokedAt: string | null;
  revokeReason: string | null;
}

/** Événement du journal append-only (score_events, colonnes publiques). */
export interface ScoreEvent {
  id: number;
  teamId: string;
  kind: ScoreKind;
  points: number;
  challengeId: string | null;
  badgeId: string | null;
  reversesEventId: number | null;
  reason: string | null;
  actor: string;
  createdAt: string;
}

export interface ProgressCell {
  teamId: string;
  challengeId: string;
  status: ProgressStatus;
  percent: number;
  bestScore: number;
  attempts: number;
  completedAt: string | null;
  updatedAt: string | null;
}

/** Ligne de la vue leaderboard : le rang vient de la base (null = équipe non active). */
export interface LeaderboardEntry {
  teamId: string;
  name: string;
  slug: string;
  color: string;
  status: TeamStatus;
  totalPoints: number;
  completedChallenges: number;
  lastPointsAt: string | null;
  badgeCount: number;
  rank: number | null;
}

/** Tout ce qu'il faut pour afficher une compétition (quelques centaines de lignes au plus). */
export interface CompetitionData {
  competition: Competition;
  teams: Team[];
  challenges: Challenge[];
  badges: Badge[];
  leaderboard: LeaderboardEntry[];
  progress: ProgressCell[];
  /** Journal complet, trié par id croissant. */
  events: ScoreEvent[];
  teamBadges: TeamBadge[];
}
