/** Source Supabase : lectures avec la clé anon (RLS), écritures avec service_role via les fonctions métier. */
import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";
import type { Json } from "@/types/database";
import { PodiumError, toPodiumError } from "@/lib/errors";
import { slugify } from "@/lib/domain/format";
import type { Competition, CompetitionData } from "@/lib/domain/types";
import { getPublicClient } from "@/lib/supabase/public";
import { getServiceClient } from "@/lib/supabase/service";
import type { PodiumReader, PodiumWriter, TeamInput, WriteResult } from "./source";

type Res = { data: unknown; error: PostgrestError | null };

function check<R extends Res>(res: R): NonNullable<R["data"]> {
  if (res.error) throw toPodiumError(res.error);
  if (res.data === null || res.data === undefined) throw new PodiumError("NOT_FOUND", "Réponse vide de la base.");
  return res.data as NonNullable<R["data"]>;
}

function checkMaybe<R extends Res>(res: R): NonNullable<R["data"]> | null {
  if (res.error) throw toPodiumError(res.error);
  return (res.data ?? null) as NonNullable<R["data"]> | null;
}

type CompetitionRow = { id: string; name: string; slug: string; starts_at: string; ends_at: string; is_frozen: boolean };
const toCompetition = (c: CompetitionRow): Competition => ({
  id: c.id,
  name: c.name,
  slug: c.slug,
  startsAt: c.starts_at,
  endsAt: c.ends_at,
  isFrozen: c.is_frozen,
});

export const supabaseReader: PodiumReader = {
  async listCompetitions() {
    const db = getPublicClient();
    const rows = check(await db.from("competitions").select("*").order("starts_at", { ascending: false }));
    return rows.map(toCompetition);
  },

  async getCompetitionBySlug(slug) {
    const db = getPublicClient();
    const row = checkMaybe(await db.from("competitions").select("*").eq("slug", slug).maybeSingle());
    return row ? toCompetition(row) : null;
  },

  async getTeamCompetitionId(teamId) {
    const db = getPublicClient();
    const row = checkMaybe(await db.from("teams").select("competition_id").eq("id", teamId).maybeSingle());
    return row?.competition_id ?? null;
  },

  async getMembers(teamId) {
    const db = getPublicClient();
    const rows = check(
      await db.from("members_public").select("*").eq("team_id", teamId).order("is_captain", { ascending: false }).order("display_name"),
    );
    return rows.map((m) => ({ id: m.id ?? "", teamId, displayName: m.display_name ?? "", isCaptain: Boolean(m.is_captain) }));
  },

  async getCompetitionData(competitionId): Promise<CompetitionData | null> {
    const db = getPublicClient();
    const competition = checkMaybe(await db.from("competitions").select("*").eq("id", competitionId).maybeSingle());
    if (!competition) return null;

    const [teams, challenges, badges, leaderboard, progress, events, teamBadges] = await Promise.all([
      db.from("teams").select("id, competition_id, name, slug, color, status").eq("competition_id", competitionId),
      db.from("challenges").select("*").eq("competition_id", competitionId).order("position"),
      db.from("badges").select("*").eq("competition_id", competitionId).order("name"),
      db
        .from("leaderboard")
        .select("*")
        .eq("competition_id", competitionId)
        .order("rank", { ascending: true, nullsFirst: false })
        .order("name"),
      db.from("team_challenge_progress").select("*").eq("competition_id", competitionId),
      // Colonnes publiques uniquement : idempotency_key n'est pas lisible par anon.
      db
        .from("score_events")
        .select("id, team_id, kind, points, challenge_id, badge_id, reverses_event_id, reason, actor, created_at")
        .eq("competition_id", competitionId)
        .order("id"),
      db.from("team_badges").select("team_id, badge_id, awarded_at, revoked_at, revoke_reason").eq("competition_id", competitionId),
    ]);

    return {
      competition: toCompetition(competition),
      teams: check(teams).map((t) => ({
        id: t.id,
        competitionId: t.competition_id,
        name: t.name,
        slug: t.slug,
        color: t.color,
        status: t.status,
      })),
      challenges: check(challenges).map((c) => ({
        id: c.id,
        position: c.position,
        title: c.title,
        description: c.description,
        maxPoints: c.max_points,
        opensAt: c.opens_at,
        closesAt: c.closes_at,
      })),
      badges: check(badges).map((b) => ({
        id: b.id,
        code: b.code,
        name: b.name,
        description: b.description,
        iconAlt: b.icon_alt,
        bonusPoints: b.bonus_points,
      })),
      leaderboard: check(leaderboard).map((r) => ({
        teamId: r.team_id ?? "",
        name: r.name ?? "",
        slug: r.slug ?? "",
        color: r.color ?? "#545454",
        status: r.status ?? "inactive",
        totalPoints: r.total_points ?? 0,
        completedChallenges: r.completed_challenges ?? 0,
        lastPointsAt: r.last_points_at,
        badgeCount: r.badge_count ?? 0,
        rank: r.rank,
      })),
      progress: check(progress).map((p) => ({
        teamId: p.team_id,
        challengeId: p.challenge_id,
        status: p.status,
        percent: p.percent,
        bestScore: p.best_score,
        attempts: p.attempts,
        completedAt: p.completed_at,
        updatedAt: p.updated_at,
      })),
      events: check(events).map((e) => ({
        id: e.id,
        teamId: e.team_id,
        kind: e.kind,
        points: e.points,
        challengeId: e.challenge_id,
        badgeId: e.badge_id,
        reversesEventId: e.reverses_event_id,
        reason: e.reason,
        actor: e.actor,
        createdAt: e.created_at,
      })),
      teamBadges: check(teamBadges).map((b) => ({
        teamId: b.team_id,
        badgeId: b.badge_id,
        awardedAt: b.awarded_at,
        revokedAt: b.revoked_at,
        revokeReason: b.revoke_reason,
      })),
    };
  },
};

function service() {
  const db = getServiceClient();
  if (!db) throw new PodiumError("DATABASE_ERROR", "SUPABASE_SERVICE_ROLE_KEY absente : écriture impossible.");
  return db;
}

function toResult(json: Json): WriteResult {
  const obj = (json ?? {}) as { replayed?: boolean; points_awarded?: number };
  return { replayed: Boolean(obj.replayed), pointsAwarded: Number(obj.points_awarded ?? 0) };
}

/**
 * Le schéma impose un avatar (URL + texte alternatif) ; l'interface affiche des initiales.
 * Voir BACKEND_REQUESTS.md (demande n° 2) pour rendre ces colonnes facultatives.
 */
function teamColumns(input: TeamInput) {
  const slug = slugify(input.name);
  return {
    name: input.name,
    slug,
    color: input.color.toUpperCase(),
    status: input.status,
    avatar_url: `/avatars/${slug}.svg`,
    avatar_alt: `Initiales de l'équipe ${input.name}`,
  };
}

export const supabaseWriter: PodiumWriter = {
  async createTeam(competitionId, input) {
    const row = check(
      await service()
        .from("teams")
        .insert({ competition_id: competitionId, ...teamColumns(input) })
        .select("id")
        .single(),
    );
    return { id: row.id };
  },

  async updateTeam(teamId, input) {
    checkMaybe(await service().from("teams").update(teamColumns(input)).eq("id", teamId));
  },

  async deleteTeam(teamId) {
    const db = service();
    const events = await db.from("score_events").select("id", { count: "exact", head: true }).eq("team_id", teamId);
    const badges = await db.from("team_badges").select("id", { count: "exact", head: true }).eq("team_id", teamId);
    if (events.error) throw toPodiumError(events.error);
    if (badges.error) throw toPodiumError(badges.error);
    if ((events.count ?? 0) > 0 || (badges.count ?? 0) > 0) {
      throw new PodiumError(
        "INVALID_INPUT",
        "Cette équipe a déjà un historique de points ou de badges, que le journal conserve définitivement. Passez-la en « Inactive » pour la retirer du classement.",
      );
    }
    // Pas de transaction côté client : ordre choisi pour que chaque étape laisse une base cohérente.
    // Demande n° 1 de BACKEND_REQUESTS.md : une fonction delete_team() atomique.
    checkMaybe(await db.from("team_challenge_progress").delete().eq("team_id", teamId));
    checkMaybe(await db.from("members").delete().eq("team_id", teamId));
    checkMaybe(await db.from("team_scores").delete().eq("team_id", teamId));
    checkMaybe(await db.from("teams").delete().eq("id", teamId));
  },

  async submitScore(i) {
    return toResult(
      check(
        await service().rpc("submit_challenge_score", {
          p_idempotency_key: i.idempotencyKey,
          p_team_id: i.teamId,
          p_challenge_id: i.challengeId,
          p_score: i.score,
          p_actor: i.actor,
        }),
      ),
    );
  },

  async updateProgress(i) {
    return toResult(
      check(
        await service().rpc("update_progress", {
          p_idempotency_key: i.idempotencyKey,
          p_team_id: i.teamId,
          p_challenge_id: i.challengeId,
          p_status: i.status,
          p_percent: i.percent,
          p_actor: i.actor,
        }),
      ),
    );
  },

  async addAdjustment(i) {
    return toResult(
      check(
        await service().rpc("add_score_adjustment", {
          p_idempotency_key: i.idempotencyKey,
          p_team_id: i.teamId,
          p_kind: i.kind,
          p_points: i.kind === "penalty" ? -Math.abs(i.points) : Math.abs(i.points),
          p_reason: i.reason,
          p_actor: i.actor,
        }),
      ),
    );
  },
};
