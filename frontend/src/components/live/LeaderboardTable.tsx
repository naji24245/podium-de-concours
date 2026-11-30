"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { Timer } from "lucide-react";
import { AchievementIcons, AchievementRules } from "@/components/AchievementChips";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { ProgressMeter } from "@/components/ProgressMeter";
import { RankBadge } from "@/components/RankBadge";
import { RankDelta } from "@/components/RankDelta";
import { TeamAvatar } from "@/components/TeamAvatar";
import type { LiveRow } from "@/lib/domain/snapshot";

interface Props {
  rows: LiveRow[];
  challengeCount: number;
  updated: ReadonlySet<string>;
}

/** Glissement d'une ligne vers son nouveau rang (déplacement à l'écran : ease-in-out fort). */
const REORDER = { duration: 0.45, ease: [0.77, 0, 0.175, 1] } as const;

/**
 * Tour de chronométrage : vrai tableau de données, une ligne par équipe, liseré à sa couleur.
 * Quand le classement change, chaque ligne glisse jusqu'à sa nouvelle place (layout) ; la
 * ligne mise à jour est balayée par un reflet. MotionConfig (LiveBoard) coupe le
 * déplacement avec prefers-reduced-motion ; le surlignage de couleur reste.
 */
export function LeaderboardTable({ rows, challengeCount, updated }: Props) {
  if (rows.length === 0) {
    return (
      <div className="empty-card" id="classement-titre">
        <Timer className="empty-card__icon" aria-hidden="true" focusable="false" />
        <div>
          <p className="empty-card__title">Le direct commence bientôt</p>
          <p className="m-0 text-muted">
            Les équipes apparaîtront ici, dans l&apos;ordre, dès que le jury leur aura attribué leurs premiers points.
          </p>
        </div>
      </div>
    );
  }
  return (
    <div className="board">
      {/* Téléphone : liste de lignes compactes (rang, équipe, évolution, points) ; le détail est sur la fiche. */}
      <ol className="rank-list sm:hidden" aria-label={`Classement des ${rows.length} équipe${rows.length > 1 ? "s" : ""} en course`}>
        {rows.map((row) => (
          <motion.li
            key={row.teamId}
            layout="position"
            transition={REORDER}
            className={updated.has(row.teamId) ? "is-updated" : undefined}
          >
            <RankBadge rank={row.rank} />
            <span className="team-cell">
              <TeamAvatar name={row.name} color={row.color} />
              <span className="min-w-0">
                <Link href={`/equipes/${row.teamId}`}>{row.name}</Link>
                <AchievementIcons ids={row.achievements} />
                <span className="rank-list__meta">
                  <RankDelta delta={row.rankDelta} pop={updated.has(row.teamId)} />
                  <span aria-hidden="true">·</span>
                  <span>
                    {row.completedChallenges}/{challengeCount}
                    <span className="sr-only"> défis terminés</span>
                    <span aria-hidden="true"> défis</span>
                  </span>
                </span>
              </span>
            </span>
            <AnimatedNumber value={row.totalPoints} unit="points" className="points-cell" />
          </motion.li>
        ))}
      </ol>
      <div className="table-scroll hidden sm:block" role="region" aria-labelledby="classement-titre" tabIndex={0}>
        <table className="data-table data-table--live" aria-describedby="regle-departage">
          <caption id="classement-titre" className="sr-only">
            Classement des {rows.length} équipe{rows.length > 1 ? "s" : ""} en course
          </caption>
          <thead>
            <tr>
              <th scope="col">Rang</th>
              <th scope="col">Équipe</th>
              <th scope="col">Évolution (1&nbsp;h)</th>
              <th scope="col">Progression</th>
              <th scope="col" className="num">
                Points
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const isUpdated = updated.has(row.teamId);
              return (
                <motion.tr
                  key={row.teamId}
                  layout="position"
                  transition={REORDER}
                  className={isUpdated ? "is-updated" : undefined}
                >
                  <td>
                    <RankBadge rank={row.rank} />
                  </td>
                  <th scope="row">
                    <span className="team-cell">
                      <TeamAvatar name={row.name} color={row.color} />
                      <span className="min-w-0">
                        <Link href={`/equipes/${row.teamId}`}>{row.name}</Link>
                        <AchievementIcons ids={row.achievements} />
                      </span>
                    </span>
                  </th>
                  <td>
                    <RankDelta delta={row.rankDelta} pop={isUpdated} />
                  </td>
                  <td>
                    {/* Défis terminés (entiers) et avancement moyen (barre) : deux mesures, une colonne. */}
                    <span className="progress-cell">
                      <span className="progress-cell__done">
                        <b>{row.completedChallenges}</b>/{challengeCount}
                        <span className="sr-only"> défi{row.completedChallenges > 1 ? "s" : ""} terminé{row.completedChallenges > 1 ? "s" : ""},</span>
                        <span aria-hidden="true"> terminés</span>
                      </span>
                      <ProgressMeter percent={row.progressPercent} label="avancement moyen" />
                    </span>
                  </td>
                  <td className="num">
                    <AnimatedNumber value={row.totalPoints} unit="points" className="points-cell" />
                  </td>
                </motion.tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="table-foot">
        <p id="regle-departage" className="table-note">
          Départage à points égaux : le plus de défis terminés, puis le premier arrivé à ce total.
        </p>
        <AchievementRules summary="Comment lire le classement ?">
          <dl className="legend-list">
            <dt>Évolution</dt>
            <dd>Places gagnées (▲) ou perdues (▼) sur la dernière heure.</dd>
            <dt>Progression</dt>
            <dd>
              Défis entièrement terminés (par exemple 1/5), et sous ce nombre la barre d&apos;avancement moyen : une équipe
              peut avoir avancé sur plusieurs défis sans en avoir terminé un seul.
            </dd>
          </dl>
          <p className="legend-title">Exploits (pictogrammes à côté du nom)</p>
        </AchievementRules>
      </div>
    </div>
  );
}
