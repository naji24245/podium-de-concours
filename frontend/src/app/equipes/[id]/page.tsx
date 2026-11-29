import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { AchievementIcon } from "@/components/AchievementChips";
import { ProgressMeter } from "@/components/ProgressMeter";
import { RankDelta } from "@/components/RankDelta";
import { TeamAvatar } from "@/components/TeamAvatar";
import { ActivityFeed } from "@/components/live/ActivityFeed";
import { LiveRefresher } from "@/components/live/LiveRefresher";
import { reader } from "@/lib/data";
import {
  formatDate,
  formatDateTime,
  formatNumber,
  formatPoints,
  ordinal,
  PROGRESS_STATUS_LABEL,
  TEAM_STATUS_LABEL,
} from "@/lib/domain/format";
import { ACHIEVEMENTS } from "@/lib/domain/achievements";
import { buildSnapshot, toFeedItems } from "@/lib/domain/snapshot";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Props = { params: Promise<{ id: string }> };

const load = cache(async (id: string) => {
  if (!UUID.test(id)) return null;
  const competitionId = await reader.getTeamCompetitionId(id);
  if (!competitionId) return null;
  const data = await reader.getCompetitionData(competitionId);
  if (!data) return null;
  const team = data.teams.find((t) => t.id === id);
  if (!team) return null;
  return { data, team, members: await reader.getMembers(id), now: Date.now() };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const loaded = await load((await params).id);
  return { title: loaded ? loaded.team.name : "Équipe introuvable" };
}

export default async function TeamPage({ params }: Props) {
  const loaded = await load((await params).id);
  if (!loaded) notFound();
  const { data, team, members, now } = loaded;

  const snapshot = buildSnapshot(data, now);
  const row = [...snapshot.ranked, ...snapshot.waiting].find((r) => r.teamId === team.id)!;
  const isRanked = snapshot.ranked.some((r) => r.teamId === team.id);
  const cells = new Map(data.progress.filter((p) => p.teamId === team.id).map((p) => [p.challengeId, p]));
  const badgeById = new Map(data.badges.map((b) => [b.id, b]));
  const owned = data.teamBadges.filter((b) => b.teamId === team.id);
  const activeBadges = owned.filter((b) => !b.revokedAt);
  const revokedBadges = owned.filter((b) => b.revokedAt);
  const history = toFeedItems(
    data,
    data.events.filter((e) => e.teamId === team.id).sort((a, b) => b.id - a.id),
  );

  return (
    <>
      <LiveRefresher competitionId={data.competition.id} />
      <nav aria-label="Fil d'Ariane" className="mb-4 text-sm">
        <ol className="m-0 flex list-none flex-wrap gap-2 p-0">
          <li>
            <Link href="/">Classement</Link>
            <span aria-hidden="true"> ›</span>
          </li>
          <li aria-current="page">{team.name}</li>
        </ol>
      </nav>

      <header className="board mb-10 !pb-6">
        <div className="flex flex-wrap items-center gap-5">
          <TeamAvatar name={team.name} color={team.color} size="xl" />
          <div className="min-w-0">
            <h1 className="m-0 text-board-ink">{team.name}</h1>
            <p className="board__muted m-0 mt-1">
              {data.competition.name}
              {team.status !== "active" && (
                <>
                  {" "}
                  — équipe <strong className="text-board-ink">{TEAM_STATUS_LABEL[team.status].toLowerCase()}</strong>
                </>
              )}
            </p>
          </div>
        </div>
        <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <dt className="board__muted text-sm">Rang</dt>
            <dd className="m-0 font-display text-4xl font-bold text-board-amber">
              {isRanked && row.rank !== null ? `${ordinal(row.rank)}` : "—"}
              {!isRanked && <span className="block text-base font-normal text-board-ink">Hors classement</span>}
            </dd>
          </div>
          <div>
            <dt className="board__muted text-sm">Points</dt>
            <dd className="m-0 font-display text-4xl font-bold text-board-amber">{formatNumber(row.totalPoints)}</dd>
          </div>
          <div>
            <dt className="board__muted text-sm">Défis terminés</dt>
            <dd className="m-0 font-display text-4xl font-bold text-board-amber">
              {row.completedChallenges}
              <span className="text-2xl text-board-ink"> / {snapshot.challengeCount}</span>
            </dd>
          </div>
          <div>
            <dt className="board__muted text-sm">Évolution sur 1 h</dt>
            <dd className="m-0 mt-2 inline-block rounded bg-surface px-2 py-1">
              <RankDelta delta={isRanked ? row.rankDelta : null} />
            </dd>
          </div>
        </dl>
      </header>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-10">
          <section aria-labelledby="progression-titre">
            <h2 id="progression-titre" className="mt-0">
              Progression par défi
            </h2>
            <div className="table-scroll" role="region" aria-labelledby="progression-caption" tabIndex={0}>
              <table className="data-table">
                <caption id="progression-caption">
                  {snapshot.challengeCount} défis, avancement global de {row.progressPercent}&nbsp;%
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Défi</th>
                    <th scope="col">Statut</th>
                    <th scope="col">Avancement</th>
                    <th scope="col" className="num">
                      Meilleur score
                    </th>
                    <th scope="col" className="num">
                      Tentatives
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.challenges.map((c) => {
                    const cell = cells.get(c.id);
                    const opensLater = Date.parse(c.opensAt) > now;
                    const closed = Date.parse(c.closesAt) < now;
                    return (
                      <tr key={c.id}>
                        <th scope="row">
                          <span className="font-bold">
                            {c.position}. {c.title}
                          </span>
                          {c.description && <span className="block text-sm text-muted">{c.description}</span>}
                        </th>
                        <td>
                          {opensLater ? (
                            <span className="tag">Ouvre le {formatDate(c.opensAt)}</span>
                          ) : (
                            <span className="tag">{PROGRESS_STATUS_LABEL[cell?.status ?? "not_started"]}</span>
                          )}
                          {closed && <span className="tag ml-1">Fermé</span>}
                        </td>
                        <td>
                          <ProgressMeter percent={cell?.percent ?? 0} />
                        </td>
                        <td className="num whitespace-nowrap">
                          {formatNumber(cell?.bestScore ?? 0)}
                          <span className="text-muted"> / {formatNumber(c.maxPoints)}</span>
                        </td>
                        <td className="num">{cell?.attempts ?? 0}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section aria-labelledby="exploits-titre">
            <h2 id="exploits-titre">Exploits</h2>
            <p className="text-sm text-muted">
              Calculés automatiquement à partir du journal des points ; ils ne rapportent pas de points.{" "}
              {row.achievements.length} sur {ACHIEVEMENTS.length} débloqué{row.achievements.length > 1 ? "s" : ""}.
            </p>
            <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2">
              {ACHIEVEMENTS.map((a) => {
                const unlocked = row.achievements.includes(a.id);
                return (
                  <li key={a.id} className={`panel flex gap-3 ${unlocked ? "" : "border-dashed"}`}>
                    <span
                      className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${unlocked ? "bg-board text-board-amber" : "bg-surface-2 text-muted"}`}
                    >
                      <span className="block h-6 w-6">
                        <AchievementIcon id={a.id} />
                      </span>
                    </span>
                    <span>
                      <span className="block font-display text-xl font-bold">{a.name}</span>
                      <span className={`tag mb-1 ${unlocked ? "!border-ink font-bold" : ""}`}>{unlocked ? "Débloqué" : "À débloquer"}</span>
                      <span className="block text-sm">{a.rule}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>

          <section aria-labelledby="badges-titre">
            <h2 id="badges-titre">Badges officiels</h2>
            <p className="text-sm text-muted">Attribués par le jury ; ils peuvent rapporter des points bonus.</p>
            {activeBadges.length === 0 ? (
              <p>Aucun badge pour le moment.</p>
            ) : (
              <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2">
                {activeBadges.map((tb) => {
                  const b = badgeById.get(tb.badgeId);
                  if (!b) return null;
                  return (
                    <li key={tb.badgeId} className="panel">
                      <p className="m-0 font-display text-xl font-bold">{b.name}</p>
                      {b.description && <p className="m-0 text-sm">{b.description}</p>}
                      <p className="m-0 mt-2 text-sm text-muted">
                        {b.bonusPoints > 0 ? formatPoints(b.bonusPoints, { signed: true }) : "Honorifique, sans points"} —
                        obtenu le {formatDateTime(tb.awardedAt)}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
            {revokedBadges.length > 0 && (
              <>
                <h3>Badges retirés</h3>
                <ul>
                  {revokedBadges.map((tb, i) => (
                    <li key={`${tb.badgeId}-${i}`}>
                      <strong>{badgeById.get(tb.badgeId)?.name}</strong> : {tb.revokeReason}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section aria-labelledby="membres-titre">
            <h2 id="membres-titre">Membres</h2>
            {members.length === 0 ? (
              <p>Aucun membre inscrit.</p>
            ) : (
              <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                {members.map((m) => (
                  <li key={m.id} className="tag !px-3 !py-1 !text-base">
                    {m.displayName}
                    {m.isCaptain && <strong> (capitaine)</strong>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside aria-labelledby="historique-titre" className="min-w-0">
          <h2 id="historique-titre" className="mt-0">
            Historique des points
          </h2>
          <p className="mt-0 text-sm text-muted">
            {history.length} événement{history.length > 1 ? "s" : ""}, du plus récent au plus ancien. Le journal est définitif :
            une erreur se corrige par un nouvel événement.
          </p>
          <ActivityFeed items={history} showTeam={false} />
        </aside>
      </div>
    </>
  );
}
