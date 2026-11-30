import Link from "next/link";
import { TeamAvatar } from "@/components/TeamAvatar";
import type { LiveRow } from "@/lib/domain/snapshot";

const STATUS_TEXT = {
  active: "Aucun point pour l'instant",
  inactive: "Inactive",
  disqualified: "Disqualifiée",
} as const;

export function WaitingTeams({ rows }: { rows: LiveRow[] }) {
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="attente-titre" className="mt-10">
      <h2 id="attente-titre">En attente de premiers points</h2>
      <p className="text-muted">
        Ces équipes n&apos;apparaissent pas encore au classement : elles n&apos;ont pas marqué, ou elles ne sont pas actives.
      </p>
      <ul className="ledger ledger--columns">
        {rows.map((row) => (
          <li key={row.teamId} className="ledger__item items-center">
            <TeamAvatar name={row.name} color={row.color} />
            <span className="min-w-0">
              <Link href={`/equipes/${row.teamId}`} className="font-bold text-ink">
                {row.name}
              </Link>
              <br />
              <span className="text-sm text-muted">{STATUS_TEXT[row.status]}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
