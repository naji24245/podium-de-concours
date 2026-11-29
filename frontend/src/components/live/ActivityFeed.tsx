import Link from "next/link";
import { formatPoints, formatTime } from "@/lib/domain/format";
import type { FeedItem } from "@/lib/domain/snapshot";

export function describeEvent(e: FeedItem): string {
  switch (e.kind) {
    case "challenge":
      return `Défi « ${e.challengeTitle ?? "inconnu"} »`;
    case "badge":
      return `Badge « ${e.badgeName ?? "inconnu"} »`;
    case "bonus":
      return `Bonus : ${e.reason ?? ""}`;
    case "penalty":
      return `Pénalité : ${e.reason ?? ""}`;
    case "correction":
      return `${e.isReversal ? "Annulation" : "Correction"} : ${e.reason ?? ""}`;
  }
}

/** Fil d'activité. Pas de région live ici : les changements importants sont annoncés ailleurs, une seule fois. */
export function ActivityFeed({ items, showTeam = true, columns = false }: { items: FeedItem[]; showTeam?: boolean; columns?: boolean }) {
  if (items.length === 0) return <p className="text-muted">Aucun point attribué pour le moment.</p>;
  return (
    <ol className={`feed${columns ? " feed--columns" : ""}`}>
      {items.map((e) => (
        <li key={e.id}>
          <time dateTime={e.createdAt}>{formatTime(e.createdAt)}</time>
          <p className="m-0 min-w-0">
            {showTeam && (
              <>
                <Link href={`/equipes/${e.teamId}`} className="font-bold text-ink">
                  {e.teamName}
                </Link>
                <br />
              </>
            )}
            <span className="feed__detail">{describeEvent(e)}</span>
          </p>
          <span className={`feed__points ${e.points > 0 ? "feed__points--plus" : "feed__points--minus"}`}>
            {formatPoints(e.points, { signed: true })}
          </span>
        </li>
      ))}
    </ol>
  );
}
