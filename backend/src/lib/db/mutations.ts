/**
 * Écritures — SERVEUR UNIQUEMENT (Server Actions / Route Handlers).
 *
 * Chaque écriture exige une clé d'idempotence. Elle doit être générée UNE fois par
 * intention utilisateur (ex. à l'ouverture du formulaire de notation, avec
 * crypto.randomUUID()) puis renvoyée telle quelle en cas de double clic ou de
 * nouvelle tentative réseau : la base renverra alors { replayed: true, points_awarded: 0 }.
 */
import "server-only";
import type { Database, Enums } from "@/types/database";
import type { PodiumClient } from "./client";
import { PodiumError, toPodiumError } from "./errors";
import { getServiceClient } from "./server";

type Fns = Database["public"]["Functions"];

export interface MutationResult {
  replayed: boolean;
  points_awarded: number;
  event_id?: number | null;
  [key: string]: unknown;
}

export interface WriteBase {
  /** Clé d'idempotence (8 à 200 caractères), stable entre les tentatives. */
  idempotencyKey: string;
  /** Auteur affiché dans l'historique (nom du jury, pas d'email). */
  actor: string;
}

export const newIdempotencyKey = (): string => crypto.randomUUID();

function assertKey(key: string): void {
  if (typeof key !== "string" || key.length < 8 || key.length > 200) {
    throw new PodiumError("INVALID_INPUT", "idempotencyKey obligatoire (8 à 200 caractères).");
  }
}

async function rpc<F extends keyof Fns>(fn: F, args: Fns[F]["Args"], client?: PodiumClient): Promise<Fns[F]["Returns"]> {
  const { data, error } = await (client ?? getServiceClient()).rpc(fn, args);
  if (error) throw toPodiumError(error);
  return data as Fns[F]["Returns"];
}

async function write(fn: keyof Fns, key: string, args: Record<string, unknown>, client?: PodiumClient) {
  assertKey(key);
  return (await rpc(fn, args as never, client)) as unknown as MutationResult;
}

/** Score sur un défi : seule l'amélioration du meilleur score rapporte des points. */
export function submitChallengeScore(
  input: WriteBase & { teamId: string; challengeId: string; score: number; percent?: number },
  client?: PodiumClient,
) {
  return write("submit_challenge_score", input.idempotencyKey, {
    p_idempotency_key: input.idempotencyKey,
    p_team_id: input.teamId,
    p_challenge_id: input.challengeId,
    p_score: input.score,
    p_actor: input.actor,
    p_percent: input.percent,
  } satisfies Fns["submit_challenge_score"]["Args"], client);
}

/** Met à jour statut / pourcentage d'une progression, sans effet sur les points. */
export function updateProgress(
  input: WriteBase & { teamId: string; challengeId: string; status: Enums<"progress_status">; percent: number },
  client?: PodiumClient,
) {
  return write("update_progress", input.idempotencyKey, {
    p_idempotency_key: input.idempotencyKey,
    p_team_id: input.teamId,
    p_challenge_id: input.challengeId,
    p_status: input.status,
    p_percent: input.percent,
    p_actor: input.actor,
  } satisfies Fns["update_progress"]["Args"], client);
}

/** Bonus (points > 0, justification obligatoire). */
export function addBonus(input: WriteBase & { teamId: string; points: number; reason: string }, client?: PodiumClient) {
  return write("add_score_adjustment", input.idempotencyKey, {
    p_idempotency_key: input.idempotencyKey,
    p_team_id: input.teamId,
    p_kind: "bonus",
    p_points: input.points,
    p_reason: input.reason,
    p_actor: input.actor,
  } satisfies Fns["add_score_adjustment"]["Args"], client);
}

/** Pénalité : `points` est le nombre de points retirés (envoyé en négatif à la base). */
export function addPenalty(input: WriteBase & { teamId: string; points: number; reason: string }, client?: PodiumClient) {
  return write("add_score_adjustment", input.idempotencyKey, {
    p_idempotency_key: input.idempotencyKey,
    p_team_id: input.teamId,
    p_kind: "penalty",
    p_points: -Math.abs(input.points),
    p_reason: input.reason,
    p_actor: input.actor,
  } satisfies Fns["add_score_adjustment"]["Args"], client);
}

/** Correction libre (points signés ≠ 0). */
export function addCorrection(input: WriteBase & { teamId: string; points: number; reason: string }, client?: PodiumClient) {
  return write("add_score_adjustment", input.idempotencyKey, {
    p_idempotency_key: input.idempotencyKey,
    p_team_id: input.teamId,
    p_kind: "correction",
    p_points: input.points,
    p_reason: input.reason,
    p_actor: input.actor,
  } satisfies Fns["add_score_adjustment"]["Args"], client);
}

/** Annule exactement un bonus / une pénalité / une correction par un événement inverse. */
export function reverseScoreEvent(input: WriteBase & { teamId: string; eventId: number; reason: string }, client?: PodiumClient) {
  return write("add_score_adjustment", input.idempotencyKey, {
    p_idempotency_key: input.idempotencyKey,
    p_team_id: input.teamId,
    p_kind: "correction",
    p_reverses_event_id: input.eventId,
    p_reason: input.reason,
    p_actor: input.actor,
  } satisfies Fns["add_score_adjustment"]["Args"], client);
}

/** Corrige le meilleur score d'un défi (erreur de jury) ; le delta est journalisé. */
export function correctChallengeScore(
  input: WriteBase & { teamId: string; challengeId: string; newBestScore: number; reason: string },
  client?: PodiumClient,
) {
  return write("correct_challenge_score", input.idempotencyKey, {
    p_idempotency_key: input.idempotencyKey,
    p_team_id: input.teamId,
    p_challenge_id: input.challengeId,
    p_new_best_score: input.newBestScore,
    p_reason: input.reason,
    p_actor: input.actor,
  } satisfies Fns["correct_challenge_score"]["Args"], client);
}

export function awardBadge(input: WriteBase & { teamId: string; badgeId: string }, client?: PodiumClient) {
  return write("award_badge", input.idempotencyKey, {
    p_idempotency_key: input.idempotencyKey,
    p_team_id: input.teamId,
    p_badge_id: input.badgeId,
    p_actor: input.actor,
  } satisfies Fns["award_badge"]["Args"], client);
}

export function revokeBadge(input: WriteBase & { teamId: string; badgeId: string; reason: string }, client?: PodiumClient) {
  return write("revoke_badge", input.idempotencyKey, {
    p_idempotency_key: input.idempotencyKey,
    p_team_id: input.teamId,
    p_badge_id: input.badgeId,
    p_reason: input.reason,
    p_actor: input.actor,
  } satisfies Fns["revoke_badge"]["Args"], client);
}

/** Geler / dégeler (action d'administration ; naturellement idempotente). */
export async function setCompetitionFrozen(competitionId: string, frozen: boolean, client?: PodiumClient) {
  return rpc("set_competition_frozen", { p_competition_id: competitionId, p_frozen: frozen }, client);
}

/** Reconstruit le cache des totaux depuis l'historique ; renvoie le nombre de lignes corrigées. */
export async function rebuildTeamScores(competitionId: string, client?: PodiumClient): Promise<number> {
  return rpc("rebuild_team_scores", { p_competition_id: competitionId }, client);
}
