/** Choix de la source : Supabase si les clés publiques sont présentes, sinon mode démo. */
import "server-only";
import { isDemoMode } from "@/lib/env";
import { RANK_WINDOW_MS } from "@/lib/domain/ranking";
import { buildSnapshot, type LiveSnapshot } from "@/lib/domain/snapshot";
import type { Competition, CompetitionData } from "@/lib/domain/types";
import { demoReader, demoWriter } from "./demo-source";
import type { PodiumReader, PodiumWriter } from "./source";
import { supabaseReader, supabaseWriter } from "./supabase-source";

export const reader: PodiumReader = isDemoMode ? demoReader : supabaseReader;

/** Écriture possible ? (mode démo, ou clé service_role présente côté serveur). */
export const canWrite = isDemoMode || Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
export const writer: PodiumWriter = isDemoMode ? demoWriter : supabaseWriter;

/** Compétition de la page d'accueil : COMPETITION_SLUG, sinon celle en cours la plus récente. */
export async function getCurrentCompetition(): Promise<Competition | null> {
  const slug = process.env.COMPETITION_SLUG;
  if (slug) return reader.getCompetitionBySlug(slug);
  const all = await reader.listCompetitions();
  const now = Date.now();
  return all.find((c) => Date.parse(c.startsAt) <= now && now <= Date.parse(c.endsAt)) ?? all[0] ?? null;
}

/**
 * Données d'une compétition + instantané du classement, avec le classement d'il y a
 * une heure (leaderboard_at) pour les flèches ▲▼. Si cette lecture échoue, le
 * classement s'affiche quand même, avec « — » à la place des variations.
 */
export async function loadLive(competitionId: string, now = Date.now()): Promise<{ data: CompetitionData; snapshot: LiveSnapshot } | null> {
  const data = await reader.getCompetitionData(competitionId);
  if (!data) return null;
  const past = await reader.getRanksAt(competitionId, new Date(now - RANK_WINDOW_MS)).catch(() => null);
  return { data, snapshot: buildSnapshot(data, now, past) };
}
