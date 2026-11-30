import Link from "next/link";
import { TeamAvatar } from "@/components/TeamAvatar";
import type { LiveRow } from "@/lib/domain/snapshot";

const STATUS_TEXT = {
  active: "Aucun point pour l'instant",
  inactive: "Inactive",
  disqualified: "Disqualifiée",
} as const;

/** Équipes hors classement : carte compacte dans la colonne latérale (bloc secondaire). */
export function WaitingTeams({ rows }: { rows: LiveRow[] }) {
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="attente-titre" className="side-card">
      <h2 id="attente-titre" className="side-card__title">
        En attente de premiers points
      </h2>
      <p className="side-card__intro">Pas encore classées : elles n&apos;ont pas marqué, ou ne sont pas actives.</p>
      <ul className="side-card__list">
        {rows.map((row) => (
          <li key={row.teamId}>
            <TeamAvatar name={row.name} color={row.color} />
            <span className="min-w-0">
              <Link href={`/equipes/${row.teamId}`} className="font-bold text-ink">
                {row.name}
              </Link>
              <span className="block text-sm text-muted">{STATUS_TEXT[row.status]}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
