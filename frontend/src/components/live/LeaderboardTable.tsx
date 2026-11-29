import Link from "next/link";
import { FlapNumber } from "@/components/FlapNumber";
import { ProgressMeter } from "@/components/ProgressMeter";
import { RankDelta } from "@/components/RankDelta";
import { TeamAvatar } from "@/components/TeamAvatar";
import type { LiveRow } from "@/lib/domain/snapshot";
import type { ReactNode } from "react";

interface Props {
  rows: LiveRow[];
  challengeCount: number;
  updated: ReadonlySet<string>;
  /** Colonne supplémentaire (exploits), rendue par l'appelant. */
  extraColumn?: { header: string; cell: (row: LiveRow) => ReactNode };
}

export function LeaderboardTable({ rows, challengeCount, updated, extraColumn }: Props) {
  return (
    <>
      <div className="table-scroll" role="region" aria-labelledby="classement-titre" tabIndex={0}>
        <table className="data-table" aria-describedby="regle-departage">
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
              <th scope="col" className="num">
                Défis terminés
              </th>
              <th scope="col">Avancement</th>
              {extraColumn && <th scope="col">{extraColumn.header}</th>}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={extraColumn ? 7 : 6}>Aucune équipe n&apos;a encore marqué de points.</td>
              </tr>
            )}
            {rows.map((row) => (
              <tr key={row.teamId} className={updated.has(row.teamId) ? "is-updated" : undefined}>
                <td className="rank-cell">
                  {row.rank}
                  {row.rank !== null && row.rank <= 3 && <span className={`medal medal--${row.rank}`} aria-hidden="true" />}
                </td>
                <th scope="row">
                  <span className="team-cell">
                    <TeamAvatar name={row.name} color={row.color} />
                    <Link href={`/equipes/${row.teamId}`}>{row.name}</Link>
                  </span>
                </th>
                <td className="num">
                  <FlapNumber value={row.totalPoints} unit="points" />
                </td>
                <td>
                  <RankDelta delta={row.rankDelta} />
                </td>
                <td className="num">
                  {row.completedChallenges}
                  <span className="text-muted"> / {challengeCount}</span>
                </td>
                <td>
                  <ProgressMeter percent={row.progressPercent} />
                </td>
                {extraColumn && <td>{extraColumn.cell(row)}</td>}
              </tr>
            ))}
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
