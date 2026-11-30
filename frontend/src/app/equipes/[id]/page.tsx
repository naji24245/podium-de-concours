import type { Metadata } from "next";
import { Crown, Medal } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, type CSSProperties } from "react";
import { AchievementIcon } from "@/components/AchievementChips";
import { ProgressMeter } from "@/components/ProgressMeter";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { RankDelta } from "@/components/RankDelta";
import { TeamAvatar } from "@/components/TeamAvatar";
import { ActivityFeed } from "@/components/live/ActivityFeed";
import { LiveRefresher } from "@/components/live/LiveRefresher";
import { loadLive, reader } from "@/lib/data";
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
import { toFeedItems } from "@/lib/domain/snapshot";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Props = { params: Promise<{ id: string }> };

const load = cache(async (id: string) => {
  if (!UUID.test(id)) return null;
  const competitionId = await reader.getTeamCompetitionId(id);
  if (!competitionId) return null;
  const now = Date.now();
  const live = await loadLive(competitionId, now);
  if (!live) return null;
  const team = live.data.teams.find((t) => t.id === id);
  if (!team) return null;
  return { ...live, team, members: await reader.getMembers(id), now };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const loaded = await load((await params).id);
  return { title: loaded ? loaded.team.name : "Équipe introuvable" };
}

export default async function TeamPage({ params }: Props) {
  const loaded = await load((await params).id);
  if (!loaded) notFound();
  const { data, snapshot, team, members, now } = loaded;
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

  const topThree = isRanked && row.rank !== null && row.rank <= 3;
  return (
    <>
      <LiveRefresher competitionId={data.competition.id} />
      <header className="stage team-hero on-stage" style={{ "--team": team.color } as CSSProperties}>
        <div className="container stage__inner pb-2">
          <nav aria-label="Fil d'Ariane" className="mb-6 text-sm">
            <ol className="m-0 flex list-none flex-wrap gap-2 p-0">
              <li>
                <Link href="/">Classement</Link>
                <span aria-hidden="true" className="stage__muted">
                  {" "}
                  ›
                </span>
              </li>
              <li aria-current="page" className="stage__muted">
                {team.name}
              </li>
            </ol>
          </nav>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
            <TeamAvatar name={team.name} color={team.color} size="xl" />
            <div className="min-w-0">
              <h1 className="team-hero__name">{team.name}</h1>
              <p className="stage__muted m-0 mt-2">
                {data.competition.name}
                {team.status !== "active" && (
                  <>
                    , équipe <strong className="text-stage-ink">{TEAM_STATUS_LABEL[team.status].toLowerCase()}</strong>
                  </>
                )}
              </p>
            </div>
          </div>
          <dl className="stat-row">
            <div>
              <dt className="stage__muted text-sm">Rang</dt>
              <dd className={`stat-value stat-value--rank m-0${topThree ? " stat-value--gold" : ""}`}>
                {isRanked && row.rank !== null ? `${ordinal(row.rank)}` : "—"}
                {!isRanked && <span className="block font-sans text-base font-normal not-italic text-stage-ink">Hors classement</span>}
              </dd>
            </div>
            <div>
              <dt className="stage__muted text-sm">Points</dt>
              <dd className="stat-value m-0">
                <AnimatedNumber value={row.totalPoints} unit="points" />
              </dd>
            </div>
            <div>
              <dt className="stage__muted text-sm">Défis terminés</dt>
              <dd className="stat-value m-0">
                {row.completedChallenges}
                <span className="text-2xl text-stage-ink"> / {snapshot.challengeCount}</span>
              </dd>
            </div>
            <div>
              <dt className="stage__muted text-sm">Évolution sur 1 h</dt>
              <dd className="m-0">
                <RankDelta board delta={isRanked ? row.rankDelta : null} />
              </dd>
            </div>
          </dl>
        </div>
      </header>

      <div className="container">
      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-10">
          <section aria-labelledby="progression-titre">
            <h2 id="progression-titre" className="mt-0">
              Progression par défi
            </h2>
            {/* Téléphone : une carte par défi (même contenu que le tableau, qui est masqué). */}
            <p className="text-sm text-muted sm:hidden">
              {snapshot.challengeCount} défis, avancement global de {row.progressPercent}&nbsp;%
            </p>
            <ol className="challenge-cards sm:hidden">
              {data.challenges.map((c) => {
                const cell = cells.get(c.id);
                const opensLater = Date.parse(c.opensAt) > now;
                const closed = Date.parse(c.closesAt) < now;
                return (
                  <li key={c.id}>
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="challenge-cards__title">
                        {c.position}. {c.title}
                      </h3>
                      <span className="whitespace-nowrap font-bold tnum">
                        {formatNumber(cell?.bestScore ?? 0)}
                        <span className="font-normal text-muted"> / {formatNumber(c.maxPoints)}</span>
                      </span>
                    </div>
                    {c.description && <p className="m-0 text-sm text-muted">{c.description}</p>}
                    <div className="flex flex-wrap items-center gap-2">
                      {opensLater ? (
                        <span className="tag">Ouvre le {formatDate(c.opensAt)}</span>
                      ) : (
                        <span className={cell?.status === "completed" ? "tag tag--done" : "tag"}>
                          {PROGRESS_STATUS_LABEL[cell?.status ?? "not_started"]}
                        </span>
                      )}
                      {closed && <span className="tag">Fermé</span>}
                      <span className="text-sm text-muted">
                        {cell?.attempts ?? 0} tentative{(cell?.attempts ?? 0) > 1 ? "s" : ""}
                      </span>
                    </div>
                    <ProgressMeter percent={cell?.percent ?? 0} label="Avancement" />
                  </li>
                );
              })}
            </ol>
            <div className="table-scroll hidden sm:block" role="region" aria-labelledby="progression-caption" tabIndex={0}>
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
                            <span className={cell?.status === "completed" ? "tag tag--done" : "tag"}>{PROGRESS_STATUS_LABEL[cell?.status ?? "not_started"]}</span>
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
            <ul className="ledger">
              {ACHIEVEMENTS.map((a) => {
                const unlocked = row.achievements.includes(a.id);
                return (
                  <li key={a.id} className={unlocked ? "ledger__item" : "ledger__item ledger__item--locked"}>
                    <span className={`ledger__icon ${unlocked ? "ledger__icon--on" : ""}`}>
                      <span className="block h-6 w-6">
                        <AchievementIcon id={a.id} />
                      </span>
                    </span>
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-baseline gap-x-3">
                        <span className="font-display text-xl font-bold">{a.name}</span>
                        <span className={unlocked ? "text-sm font-bold" : "text-sm text-muted"}>{unlocked ? "Débloqué" : "À débloquer"}</span>
                      </span>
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
              <ul className="ledger">
                {activeBadges.map((tb) => {
                  const b = badgeById.get(tb.badgeId);
                  if (!b) return null;
                  return (
                    <li key={tb.badgeId} className="ledger__item">
                      <span className="ledger__icon ledger__icon--on medal">
                        <Medal aria-hidden="true" focusable="false" strokeWidth={2.2} width="100%" height="100%" />
                      </span>
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-baseline gap-x-3">
                          <span className="ledger__title">{b.name}</span>
                          <span className="text-sm font-bold text-up">
                            {b.bonusPoints > 0 ? formatPoints(b.bonusPoints, { signed: true }) : "Honorifique"}
                          </span>
                        </span>
                        {b.description && <span className="block text-sm">{b.description}</span>}
                        <span className="block text-sm text-muted">Obtenu le {formatDateTime(tb.awardedAt)}</span>
                      </span>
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
              <ul className="members">
                {members.map((m) => (
                  <li key={m.id}>
                    <span className="members__initial" aria-hidden="true">
                      {m.displayName.slice(0, 1)}
                    </span>
                    <span>
                      {m.displayName}
                      {m.isCaptain && (
                        <span className="members__captain">
                          <Crown aria-hidden="true" focusable="false" /> capitaine
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside aria-labelledby="historique-titre" className="history-aside min-w-0">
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
      </div>
    </>
  );
}
