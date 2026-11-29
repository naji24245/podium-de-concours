"use client";

import { useEffect, useRef, useState } from "react";
import type { LeaderboardRow } from "@/lib/db/queries";
import { useRealtimeLeaderboard, type RealtimeStatus } from "@/lib/db/useRealtimeLeaderboard";

const STATUS_LABEL: Record<RealtimeStatus, string> = {
  connecting: "Connexion au direct…",
  live: "En direct",
  reconnecting: "Hors direct · actualisation automatique",
  error: "Hors direct · actualisation automatique",
};

const TEAM_STATUS_LABEL = { active: null, inactive: "Inactive", disqualified: "Disqualifiée" } as const;

const numberFormat = new Intl.NumberFormat("fr-FR");
const timeFormat = new Intl.DateTimeFormat("fr-FR", { timeStyle: "medium" });

/** Durée de la mise en évidence d'une ligne modifiée. */
const HIGHLIGHT_MS = 2000;

interface Props {
  competitionId: string;
  competitionName: string;
  isFrozen: boolean;
  initialRows: LeaderboardRow[];
}

export function LiveLeaderboard({ competitionId, competitionName, isFrozen, initialRows }: Props) {
  const { rows, status, error, lastUpdatedAt, announcement, refresh } = useRealtimeLeaderboard(competitionId, {
    initialRows,
  });
  const updated = useChangedTeams(rows);

  // Nombre d'équipes par rang, pour signaler les ex æquo.
  const rankCounts = new Map<number, number>();
  for (const r of rows) if (r.rank !== null) rankCounts.set(r.rank, (rankCounts.get(r.rank) ?? 0) + 1);

  return (
    <>
      <header className="page-header">
        <h1>Classement — {competitionName}</h1>
        <p className={`live-status live-status--${status}`} style={{ margin: 0 }}>
          <span className="live-status__main">
            <span className="live-status__dot" aria-hidden="true" />
            {STATUS_LABEL[status]}
          </span>
          {lastUpdatedAt && (
            <span className="muted" style={{ fontWeight: 400 }}>
              · mis à jour à{" "}
              <time dateTime={lastUpdatedAt.toISOString()} suppressHydrationWarning>
                {timeFormat.format(lastUpdatedAt)}
              </time>
            </span>
          )}
        </p>
      </header>

      {/* Changements de rang annoncés aux lecteurs d'écran (WCAG 4.1.3) */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {isFrozen && (
        <p className="card notice">
          <strong>Classement gelé.</strong> Les scores ne changent plus : les résultats affichés sont définitifs.
        </p>
      )}

      {error && (
        <div className="card notice notice--error" role="alert">
          <p style={{ margin: 0 }}>
            Impossible d’actualiser le classement.
            {lastUpdatedAt && (
              <>
                {" "}
                Les scores affichés datent de{" "}
                <time dateTime={lastUpdatedAt.toISOString()} suppressHydrationWarning>
                  {timeFormat.format(lastUpdatedAt)}
                </time>
                .
              </>
            )}{" "}
            <button type="button" onClick={() => void refresh()}>
              Réessayer
            </button>
          </p>
        </div>
      )}

      {/* Zone défilable atteignable au clavier si le tableau dépasse l'écran (WCAG 2.1.1) */}
      <div className="card table-wrap" role="region" aria-labelledby="leaderboard-caption" tabIndex={0}>
        <table className="leaderboard">
          <caption id="leaderboard-caption">
            Classement des {rows.length} équipe{rows.length > 1 ? "s" : ""}
            <span className="caption-detail">
              Départage : points, puis défis terminés, puis première équipe à atteindre son total.
            </span>
          </caption>
          <thead>
            <tr>
              <th scope="col">Rang</th>
              <th scope="col">Équipe</th>
              <th scope="col" className="num">
                Points
              </th>
              <th scope="col" className="num">
                <abbr title="Défis terminés" className="short">Défis</abbr>
                <span className="long">Défis terminés</span>
              </th>
              <th scope="col" className="num hide-narrow">
                Badges
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="muted">
                  Aucune équipe inscrite pour le moment.
                </td>
              </tr>
            )}
            {rows.map((row) => {
              const tied = row.rank !== null && (rankCounts.get(row.rank) ?? 0) > 1;
              const statusLabel = row.status ? TEAM_STATUS_LABEL[row.status] : null;
              const classes = [
                row.team_id && updated.has(row.team_id) ? "is-updated" : "",
                row.rank === null ? "is-unranked" : "",
              ].join(" ");
              return (
                <tr key={row.team_id} className={classes.trim() || undefined}>
                  <td>
                    {row.rank === null ? (
                      <>
                        <span aria-hidden="true">—</span>
                        <span className="sr-only">Non classée</span>
                      </>
                    ) : (
                      <span className={`rank${row.rank <= 3 ? " rank--podium" : ""}`}>
                        {row.rank}
                        {tied && <span className="muted"> ex æquo</span>}
                      </span>
                    )}
                  </td>
                  {/* L'en-tête de ligne est l'équipe : un lecteur d'écran annonce son nom sur chaque cellule */}
                  <th scope="row" style={{ fontWeight: "inherit" }}>
                    <span className="team">
                      <span className="team__swatch" style={{ background: row.color ?? "transparent" }} aria-hidden="true" />
                      <Avatar row={row} />
                      <span>
                        <span className="team__name">{row.name}</span>
                        {statusLabel && (
                          <>
                            {" "}
                            <span className="tag">{statusLabel}</span>
                          </>
                        )}
                      </span>
                    </span>
                  </th>
                  <td className="num">
                    <span className="points">{numberFormat.format(row.total_points ?? 0)}</span>
                    <span className="sr-only"> points</span>
                  </td>
                  <td className="num">{row.completed_challenges ?? 0}</td>
                  <td className="num hide-narrow">{row.badge_count ?? 0}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** Avatar de l'équipe ; si l'image est indisponible, initiales décoratives (le nom est affiché à côté). */
function Avatar({ row }: { row: LeaderboardRow }) {
  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  // Une image rendue côté serveur peut échouer avant l'hydratation : React ne verra alors
  // jamais l'événement onError. On vérifie donc son état au montage.
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth === 0) setFailed(true);
  }, []);

  if (!row.avatar_url || failed) {
    const initials = (row.name ?? "?")
      .split(/\s+/)
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
    return (
      <span className="avatar avatar--initials" style={{ background: row.color ?? "#545454" }} aria-hidden="true">
        {initials}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- avatars d'origine arbitraire, sans optimisation
    <img
      ref={imgRef}
      className="avatar"
      src={row.avatar_url}
      alt={row.avatar_alt ?? ""}
      width={40}
      height={40}
      onError={() => setFailed(true)}
    />
  );
}

/** Équipes dont le score ou le statut vient de changer (pas celles simplement décalées), surlignées brièvement. */
function useChangedTeams(rows: LeaderboardRow[]): Set<string> {
  const previous = useRef<Map<string, string> | null>(null);
  const [changed, setChanged] = useState<Set<string>>(new Set());

  useEffect(() => {
    const current = new Map(
      rows.map((r) => [r.team_id ?? "", `${r.total_points}|${r.completed_challenges}|${r.badge_count}|${r.status}`]),
    );
    const before = previous.current;
    previous.current = current;
    if (!before) return; // premier rendu : rien à signaler

    const ids = [...current].filter(([id, sig]) => before.has(id) && before.get(id) !== sig).map(([id]) => id);
    if (ids.length === 0) return;
    setChanged(new Set(ids));
    const t = setTimeout(() => setChanged(new Set()), HIGHLIGHT_MS);
    return () => clearTimeout(t);
  }, [rows]);

  return changed;
}
