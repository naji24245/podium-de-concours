/** Choix de la source : Supabase si les clés publiques sont présentes, sinon mode démo. */
import "server-only";
import { isDemoMode } from "@/lib/env";
import type { Competition } from "@/lib/domain/types";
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
