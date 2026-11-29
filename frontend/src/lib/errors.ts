/** Codes SQLSTATE métier de la base (voir l'en-tête de la migration) traduits en erreurs typées. */
import type { PostgrestError } from "@supabase/supabase-js";

export const PODIUM_ERROR_CODES = {
  PD001: "APPEND_ONLY",
  PD002: "COMPETITION_FROZEN",
  PD003: "TEAM_NOT_ACTIVE",
  PD004: "CHALLENGE_CLOSED",
  PD005: "IDEMPOTENCY_CONFLICT",
  PD006: "INVALID_INPUT",
  PD007: "NOT_FOUND",
  "23505": "DUPLICATE",
} as const;

export type PodiumErrorCode = (typeof PODIUM_ERROR_CODES)[keyof typeof PODIUM_ERROR_CODES] | "DATABASE_ERROR";

export class PodiumError extends Error {
  readonly code: PodiumErrorCode;

  constructor(code: PodiumErrorCode, message: string) {
    super(message);
    this.name = "PodiumError";
    this.code = code;
  }
}

export function toPodiumError(error: PostgrestError): PodiumError {
  const code = PODIUM_ERROR_CODES[error.code as keyof typeof PODIUM_ERROR_CODES] ?? "DATABASE_ERROR";
  return new PodiumError(code, error.message);
}

/** Message affichable à un administrateur : explique quoi faire, sans détail technique. */
export function userMessage(error: unknown): string {
  if (error instanceof PodiumError) {
    switch (error.code) {
      case "COMPETITION_FROZEN":
        return "La compétition est gelée : aucun point ne peut plus être ajouté.";
      case "TEAM_NOT_ACTIVE":
        return "Cette équipe n'est pas active. Réactivez-la avant d'enregistrer des points.";
      case "CHALLENGE_CLOSED":
        return "Ce défi n'est pas ouvert en ce moment. Vérifiez ses dates d'ouverture et de fermeture.";
      case "IDEMPOTENCY_CONFLICT":
        return "Ce formulaire a déjà été envoyé avec d'autres valeurs. Rechargez la page puis recommencez.";
      case "DUPLICATE":
        return "Une équipe porte déjà ce nom dans cette compétition. Choisissez un autre nom.";
      case "INVALID_INPUT":
      case "NOT_FOUND":
        return error.message;
      default:
        return "La base de données a refusé l'opération. Réessayez dans un instant.";
    }
  }
  return "L'opération n'a pas abouti. Réessayez dans un instant.";
}
