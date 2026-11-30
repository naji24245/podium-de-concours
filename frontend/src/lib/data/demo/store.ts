/**
 * Moteur du mode démo : une copie en mémoire des règles de la base
 * (backend/supabase/migrations), pour que l'interface se comporte comme en production.
 *   - score_events append-only, cache des totaux recalculé depuis le journal ;
 *   - seule l'amélioration du meilleur score rapporte des points ;
 *   - idempotence : même clé + mêmes paramètres = rejeu sans effet, autres paramètres = conflit ;
 *   - refus si compétition gelée, équipe non active ou défi fermé.
 */
import { PodiumError } from "@/lib/errors";
import { leaderboardAt, rankTeams, type PastRank } from "@/lib/domain/ranking";
import type {
  Badge,
  Challenge,
  Competition,
  CompetitionData,
  LeaderboardEntry,
  Member,
  ProgressCell,
  ProgressStatus,
  ScoreEvent,
  Team,
  TeamBadge,
} from "@/lib/domain/types";

export interface DemoState {
  competition: Competition;
  teams: Team[];
  members: Member[];
  challenges: Challenge[];
  badges: Badge[];
  progress: ProgressCell[];
  events: ScoreEvent[];
  teamBadges: TeamBadge[];
}

type Response = { replayed: boolean; pointsAwarded: number };

export class DemoStore {
  private nextEventId = 1;
  private idempotency = new Map<string, { hash: string; response: Response }>();
  /** Horloge injectable : le scénario initial est daté dans le passé. */
  now: () => number = () => Date.now();

  constructor(readonly state: DemoState) {}

  // --- utilitaires -----------------------------------------------------------
  private iso(): string {
    return new Date(this.now()).toISOString();
  }

  private idem(key: string, op: string, params: unknown, run: () => Response): Response {
    if (typeof key !== "string" || key.length < 8 || key.length > 200) {
      throw new PodiumError("INVALID_INPUT", "Clé d'idempotence obligatoire (8 à 200 caractères).");
    }
    const hash = `${op}|${JSON.stringify(params)}`;
    const known = this.idempotency.get(key);
    if (known) {
      if (known.hash !== hash) {
        throw new PodiumError("IDEMPOTENCY_CONFLICT", `Clé d'idempotence « ${key} » déjà utilisée pour une autre requête.`);
      }
      return { replayed: true, pointsAwarded: 0 };
    }
    const response = run(); // une exception n'enregistre pas la clé (comme un ROLLBACK)
    this.idempotency.set(key, { hash, response });
    return response;
  }

  private team(teamId: string): Team {
    const team = this.state.teams.find((t) => t.id === teamId);
    if (!team) throw new PodiumError("NOT_FOUND", "Équipe introuvable.");
    return team;
  }

  private challenge(challengeId: string): Challenge {
    const ch = this.state.challenges.find((c) => c.id === challengeId);
    if (!ch) throw new PodiumError("NOT_FOUND", "Défi introuvable.");
    return ch;
  }

  private guardScoring(teamId: string, allowInactive: boolean): Team {
    if (this.state.competition.isFrozen) {
      throw new PodiumError("COMPETITION_FROZEN", "Compétition gelée : aucun point ne peut être ajouté.");
    }
    const team = this.team(teamId);
    if (!allowInactive && team.status !== "active") {
      throw new PodiumError("TEAM_NOT_ACTIVE", `Équipe non active (${team.status}) : opération refusée.`);
    }
    return team;
  }

  private cell(teamId: string, challengeId: string): ProgressCell {
    let cell = this.state.progress.find((p) => p.teamId === teamId && p.challengeId === challengeId);
    if (!cell) {
      cell = {
        teamId,
        challengeId,
        status: "not_started",
        percent: 0,
        bestScore: 0,
        attempts: 0,
        completedAt: null,
        updatedAt: null,
      };
      this.state.progress.push(cell);
    }
    return cell;
  }

  private addEvent(e: Omit<ScoreEvent, "id" | "createdAt">): ScoreEvent {
    const event: ScoreEvent = { ...e, id: this.nextEventId++, createdAt: this.iso() };
    this.state.events.push(event);
    return event;
  }

  // --- fonctions métier (mêmes règles que la base) ------------------------------
  submitScore(key: string, teamId: string, challengeId: string, score: number, actor: string, percent?: number): Response {
    const ch = this.challenge(challengeId);
    if (!Number.isInteger(score) || score < 0 || score > ch.maxPoints) {
      throw new PodiumError("INVALID_INPUT", `Score hors bornes : ${score} (attendu entre 0 et ${ch.maxPoints}).`);
    }
    return this.idem(key, "submit_challenge_score", { teamId, challengeId, score, actor, percent }, () => {
      this.guardScoring(teamId, false);
      const now = this.now();
      if (now < Date.parse(ch.opensAt) || now > Date.parse(ch.closesAt)) {
        throw new PodiumError("CHALLENGE_CLOSED", `Défi « ${ch.title} » fermé en ce moment.`);
      }
      const cell = this.cell(teamId, challengeId);
      const best = Math.max(cell.bestScore, score);
      const delta = best - cell.bestScore;
      const pct = Math.max(cell.percent, percent ?? Math.floor((100 * best) / ch.maxPoints));
      cell.attempts += 1;
      cell.bestScore = best;
      cell.percent = pct;
      cell.status = pct === 100 ? "completed" : "in_progress";
      cell.completedAt = pct === 100 ? (cell.completedAt ?? this.iso()) : null;
      cell.updatedAt = this.iso();
      if (delta > 0) {
        this.addEvent({ teamId, kind: "challenge", points: delta, challengeId, badgeId: null, reversesEventId: null, reason: null, actor });
      }
      return { replayed: false, pointsAwarded: delta };
    });
  }

  updateProgress(key: string, teamId: string, challengeId: string, status: ProgressStatus, percent: number, actor: string): Response {
    this.challenge(challengeId);
    if (!Number.isInteger(percent) || percent < 0 || percent > 100) {
      throw new PodiumError("INVALID_INPUT", "Statut et pourcentage (0 à 100) obligatoires.");
    }
    return this.idem(key, "update_progress", { teamId, challengeId, status, percent, actor }, () => {
      this.guardScoring(teamId, false);
      const cell = this.cell(teamId, challengeId);
      const pct = status === "completed" ? 100 : status === "not_started" ? 0 : percent;
      if (status === "not_started" && cell.bestScore > 0) {
        throw new PodiumError("INVALID_INPUT", "Impossible de repasser à « Pas commencé » un défi qui a déjà un score.");
      }
      cell.status = status;
      cell.percent = pct;
      cell.completedAt = status === "completed" ? (cell.completedAt ?? this.iso()) : null;
      cell.updatedAt = this.iso();
      return { replayed: false, pointsAwarded: 0 };
    });
  }

  addAdjustment(
    key: string,
    teamId: string,
    kind: "bonus" | "penalty" | "correction",
    points: number,
    reason: string,
    actor: string,
    reversesEventId: number | null = null,
  ): Response {
    if (reason.trim().length < 3) throw new PodiumError("INVALID_INPUT", "Justification obligatoire (3 caractères minimum).");
    let pts = points;
    if (reversesEventId !== null) {
      const orig = this.state.events.find((e) => e.id === reversesEventId && e.teamId === teamId);
      if (!orig) throw new PodiumError("NOT_FOUND", "Événement introuvable pour cette équipe.");
      pts = -orig.points;
    }
    if (pts === 0 || (kind === "bonus" && pts < 0) || (kind === "penalty" && pts > 0)) {
      throw new PodiumError("INVALID_INPUT", "Points invalides (bonus > 0, pénalité < 0).");
    }
    return this.idem(key, "add_score_adjustment", { teamId, kind, pts, reason, actor, reversesEventId }, () => {
      this.guardScoring(teamId, kind === "correction");
      if (reversesEventId !== null && this.state.events.some((e) => e.reversesEventId === reversesEventId)) {
        throw new PodiumError("INVALID_INPUT", "Cet événement a déjà été annulé.");
      }
      this.addEvent({ teamId, kind, points: pts, challengeId: null, badgeId: null, reversesEventId, reason: reason.trim(), actor });
      return { replayed: false, pointsAwarded: pts };
    });
  }

  correctChallengeScore(key: string, teamId: string, challengeId: string, newBest: number, reason: string, actor: string): Response {
    const ch = this.challenge(challengeId);
    if (newBest < 0 || newBest > ch.maxPoints) throw new PodiumError("INVALID_INPUT", "Score hors bornes.");
    return this.idem(key, "correct_challenge_score", { teamId, challengeId, newBest, reason, actor }, () => {
      this.guardScoring(teamId, true);
      const cell = this.cell(teamId, challengeId);
      const delta = newBest - cell.bestScore;
      if (delta !== 0) {
        cell.bestScore = newBest;
        if (newBest > 0 && cell.status === "not_started") cell.status = "in_progress";
        cell.updatedAt = this.iso();
        this.addEvent({ teamId, kind: "correction", points: delta, challengeId, badgeId: null, reversesEventId: null, reason, actor });
      }
      return { replayed: false, pointsAwarded: delta };
    });
  }

  awardBadge(key: string, teamId: string, badgeId: string, actor: string): Response {
    const badge = this.state.badges.find((b) => b.id === badgeId);
    if (!badge) throw new PodiumError("NOT_FOUND", "Badge introuvable.");
    return this.idem(key, "award_badge", { teamId, badgeId, actor }, () => {
      this.guardScoring(teamId, false);
      if (this.state.teamBadges.some((b) => b.teamId === teamId && b.badgeId === badgeId && !b.revokedAt)) {
        return { replayed: false, pointsAwarded: 0 };
      }
      if (badge.bonusPoints > 0) {
        this.addEvent({ teamId, kind: "badge", points: badge.bonusPoints, challengeId: null, badgeId, reversesEventId: null, reason: null, actor });
      }
      this.state.teamBadges.push({ teamId, badgeId, awardedAt: this.iso(), revokedAt: null, revokeReason: null });
      return { replayed: false, pointsAwarded: badge.bonusPoints };
    });
  }

  revokeBadge(key: string, teamId: string, badgeId: string, reason: string, actor: string): Response {
    const badge = this.state.badges.find((b) => b.id === badgeId);
    if (!badge) throw new PodiumError("NOT_FOUND", "Badge introuvable.");
    return this.idem(key, "revoke_badge", { teamId, badgeId, reason, actor }, () => {
      this.guardScoring(teamId, true);
      const tb = this.state.teamBadges.find((b) => b.teamId === teamId && b.badgeId === badgeId && !b.revokedAt);
      if (!tb) throw new PodiumError("NOT_FOUND", "Aucun badge actif pour cette équipe.");
      const award = this.state.events.find((e) => e.kind === "badge" && e.teamId === teamId && e.badgeId === badgeId && !this.state.events.some((r) => r.reversesEventId === e.id));
      if (award) {
        this.addEvent({
          teamId,
          kind: "correction",
          points: -award.points,
          challengeId: null,
          badgeId,
          reversesEventId: award.id,
          reason: `Retrait du badge « ${badge.name} » : ${reason}`,
          actor,
        });
      }
      tb.revokedAt = this.iso();
      tb.revokeReason = reason;
      return { replayed: false, pointsAwarded: award ? -award.points : 0 };
    });
  }

  // --- gestion des équipes -------------------------------------------------------
  createTeam(team: Team): void {
    const lower = team.name.trim().toLowerCase();
    if (this.state.teams.some((t) => t.name.toLowerCase() === lower || t.slug === team.slug)) {
      throw new PodiumError("DUPLICATE", "Nom d'équipe déjà utilisé.");
    }
    this.state.teams.push(team);
  }

  updateTeam(teamId: string, patch: Pick<Team, "name" | "slug" | "color" | "status">): void {
    const team = this.team(teamId);
    const lower = patch.name.trim().toLowerCase();
    if (this.state.teams.some((t) => t.id !== teamId && (t.name.toLowerCase() === lower || t.slug === patch.slug))) {
      throw new PodiumError("DUPLICATE", "Nom d'équipe déjà utilisé.");
    }
    Object.assign(team, patch);
  }

  deleteTeam(teamId: string): void {
    this.team(teamId);
    if (this.state.events.some((e) => e.teamId === teamId) || this.state.teamBadges.some((b) => b.teamId === teamId)) {
      throw new PodiumError(
        "INVALID_INPUT",
        "Cette équipe a déjà un historique de points ou de badges, que le journal conserve définitivement. Passez-la en « Inactive » pour la retirer du classement.",
      );
    }
    this.state.teams = this.state.teams.filter((t) => t.id !== teamId);
    this.state.members = this.state.members.filter((m) => m.teamId !== teamId);
    this.state.progress = this.state.progress.filter((p) => p.teamId !== teamId);
  }

  // --- lectures ---------------------------------------------------------------------
  leaderboard(): LeaderboardEntry[] {
    const { teams, events, progress, teamBadges } = this.state;
    const entries = teams.map((t) => {
      const own = events.filter((e) => e.teamId === t.id);
      return {
        teamId: t.id,
        name: t.name,
        slug: t.slug,
        color: t.color,
        status: t.status,
        totalPoints: own.reduce((sum, e) => sum + e.points, 0),
        completedChallenges: progress.filter((p) => p.teamId === t.id && p.status === "completed").length,
        lastPointsAt: own.length > 0 ? own[own.length - 1]!.createdAt : null,
        badgeCount: teamBadges.filter((b) => b.teamId === t.id && !b.revokedAt).length,
        rank: null as number | null,
      };
    });
    const ranks = rankTeams(entries);
    for (const e of entries) e.rank = ranks.get(e.teamId) ?? null;
    return entries.sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity) || a.name.localeCompare(b.name, "fr"));
  }

  /** Équivalent de la fonction SQL leaderboard_at. */
  leaderboardAt(at: number): PastRank[] {
    return leaderboardAt(this.state.teams, this.state.events, this.state.progress, at);
  }

  snapshot(): CompetitionData {
    const s = structuredClone(this.state);
    return {
      competition: s.competition,
      teams: s.teams,
      challenges: s.challenges,
      badges: s.badges,
      leaderboard: this.leaderboard(),
      progress: s.progress,
      events: s.events,
      teamBadges: s.teamBadges,
    };
  }
}
