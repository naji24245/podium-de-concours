import Link from "next/link";
import { FlapNumber } from "@/components/FlapNumber";
import { TeamAvatar } from "@/components/TeamAvatar";
import { ordinal } from "@/lib/domain/format";
import type { LiveRow } from "@/lib/domain/snapshot";

const METAL = ["Or", "Argent", "Bronze"] as const;
const MEDAL_SR = ["médaille d'or", "médaille d'argent", "médaille de bronze"] as const;

/**
 * Podium du top 3. L'ordre du DOM suit le rang (1, 2, 3) pour les lecteurs d'écran et le
 * clavier ; seule la grille CSS place visuellement la 2e à gauche et la 3e à droite.
 */
export function Podium({ rows, animate }: { rows: LiveRow[]; animate: boolean }) {
  const places = [0, 1, 2].map((i) => rows[i] ?? null);
  return (
    <ol className={`podium${animate ? " podium--animate" : ""}`} aria-label="Podium : les trois premières équipes">
      {places.map((row, i) => (
        <li key={row?.teamId ?? `vide-${i}`} className={`podium__place--${i + 1}`}>
          <div className="podium__team">
            {row ? (
              <>
                <TeamAvatar name={row.name} color={row.color} size="lg" />
                <Link href={`/equipes/${row.teamId}`} className="podium__name">
                  {row.name}
                </Link>
                <FlapNumber value={row.totalPoints} unit="points" size="lg" />
                <span className="board__muted text-sm" aria-hidden="true">
                  points
                </span>
              </>
            ) : (
              <p className="podium__empty m-0">Place libre</p>
            )}
          </div>
          <div className="plinth">
            <span className="plinth__rank" aria-hidden="true">
              {row?.rank ?? i + 1}
            </span>
            <span className="plinth__label" aria-hidden="true">
              {METAL[i]}
            </span>
            <span className="sr-only">
              {ordinal(row?.rank ?? i + 1)} place, {MEDAL_SR[i]}
            </span>
          </div>
        </li>
      ))}
    </ol>
  );
}
