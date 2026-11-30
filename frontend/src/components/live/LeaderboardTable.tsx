"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { Timer } from "lucide-react";
import type { CSSProperties } from "react";
import { AchievementIcons } from "@/components/AchievementChips";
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
    <>
      <div className="table-scroll" role="region" aria-labelledby="classement-titre" tabIndex={0}>
        <table className="data-table data-table--live" aria-describedby="regle-departage">
          <caption id="classement-titre">
            Classement des {rows.length} équipe{rows.length > 1 ? "s" : ""} en course
          </caption>
          <thead>
            <tr>
              <th scope="col">Rang</th>
              <th scope="col">Équipe</th>
              <th scope="col" className="num">
                Points
              </th>
              <th scope="col">Évolution (1&nbsp;h)</th>
              <th scope="col">Progression</th>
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
                  style={{ "--team": row.color } as CSSProperties}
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
                  <td className="num">
                    <AnimatedNumber value={row.totalPoints} unit="points" className="points-cell" />
                  </td>
                  <td>
                    <RankDelta delta={row.rankDelta} pop={isUpdated} />
                  </td>
                  <td>
                    <span className="progress-cell">
                      <ProgressMeter percent={row.progressPercent} label="Avancement" />
                      <span className="text-sm text-muted">
                        {row.completedChallenges > 1
                          ? `${row.completedChallenges} défis terminés sur ${challengeCount}`
                          : `${row.completedChallenges} défi terminé sur ${challengeCount}`}
                      </span>
                    </span>
                  </td>
                </motion.tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div id="regle-departage" className="mt-3 space-y-1 text-sm text-muted">
        <p className="m-0">
          Règle de départage : à points égaux, l&apos;équipe qui a terminé le plus de défis passe devant ; si l&apos;égalité
          persiste, c&apos;est celle qui a atteint son total la première.
        </p>
        <p className="m-0">
          Évolution : places gagnées (▲) ou perdues (▼) sur la dernière heure. Avancement : moyenne de la progression sur
          tous les défis.
        </p>
      </div>
    </>
  );
}
