/** Contrat commun aux deux sources de données (Supabase et mode démo). */
import type { PastRank } from "@/lib/domain/ranking";
import type { Competition, CompetitionData, Member, TeamStatus } from "@/lib/domain/types";

export interface PodiumReader {
  listCompetitions(): Promise<Competition[]>;
  getCompetitionBySlug(slug: string): Promise<Competition | null>;
  getCompetitionData(competitionId: string): Promise<CompetitionData | null>;
  /** Compétition d'une équipe (pour /equipes/[id]). */
  getTeamCompetitionId(teamId: string): Promise<string | null>;
  getMembers(teamId: string): Promise<Member[]>;
  /** Classement à une date passée (fonction SQL leaderboard_at). */
  getRanksAt(competitionId: string, at: Date): Promise<PastRank[]>;
}

export interface WriteBase {
  idempotencyKey: string;
  actor: string;
}

export interface TeamInput {
  name: string;
  color: string;
  status: TeamStatus;
}

export interface WriteResult {
  replayed: boolean;
  pointsAwarded: number;
}

export interface PodiumWriter {
  createTeam(competitionId: string, input: TeamInput): Promise<{ id: string }>;
  updateTeam(teamId: string, input: TeamInput): Promise<void>;
  /** Suppression définitive, refusée si l'équipe a un historique de points ou de badges. */
  deleteTeam(teamId: string): Promise<void>;
  submitScore(input: WriteBase & { teamId: string; challengeId: string; score: number }): Promise<WriteResult>;
  updateProgress(
    input: WriteBase & { teamId: string; challengeId: string; status: "not_started" | "in_progress" | "completed"; percent: number },
  ): Promise<WriteResult>;
  addAdjustment(
    input: WriteBase & { teamId: string; kind: "bonus" | "penalty"; points: number; reason: string },
  ): Promise<WriteResult>;
}
