/** Traduction des codes SQLSTATE métier (voir l'en-tête de la migration) en erreurs typées. */
import type { PostgrestError } from "@supabase/supabase-js";

export const PODIUM_ERROR_CODES = {
  PD001: "APPEND_ONLY",
  PD002: "COMPETITION_FROZEN",
  PD003: "TEAM_NOT_ACTIVE",
  PD004: "CHALLENGE_CLOSED",
  PD005: "IDEMPOTENCY_CONFLICT",
  PD006: "INVALID_INPUT",
  PD007: "NOT_FOUND",
} as const;

export type PodiumErrorCode = (typeof PODIUM_ERROR_CODES)[keyof typeof PODIUM_ERROR_CODES] | "DATABASE_ERROR";

export class PodiumError extends Error {
  readonly code: PodiumErrorCode;
  readonly sqlState?: string;

  constructor(code: PodiumErrorCode, message: string, sqlState?: string) {
    super(message);
    this.name = "PodiumError";
    this.code = code;
    this.sqlState = sqlState;
  }
}

export function toPodiumError(error: PostgrestError): PodiumError {
  const code = PODIUM_ERROR_CODES[error.code as keyof typeof PODIUM_ERROR_CODES] ?? "DATABASE_ERROR";
  return new PodiumError(code, error.message, error.code);
}
