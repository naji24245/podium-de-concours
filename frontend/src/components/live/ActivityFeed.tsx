"use client";

import { ChevronDown, Radio } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { formatPoints, formatTime } from "@/lib/domain/format";
import type { FeedItem } from "@/lib/domain/snapshot";

export function describeEvent(e: FeedItem): string {
  switch (e.kind) {
    case "challenge":
      return `Défi « ${e.challengeTitle ?? "inconnu"} »`;
    case "badge":
      return `Badge « ${e.badgeName ?? "inconnu"} »`;
    case "bonus":
      return `Bonus : ${e.reason ?? ""}`;
    case "penalty":
      return `Pénalité : ${e.reason ?? ""}`;
    case "correction":
      return `${e.isReversal ? "Annulation" : "Correction"} : ${e.reason ?? ""}`;
  }
}

/**
 * Fil d'activité, du plus récent au plus ancien. Pas de région live ici : les changements importants
 * sont annoncés ailleurs, une seule fois.
 * `limit` : n'affiche que les premières entrées, un bouton (aria-expanded) déplie le reste.
 */
export function ActivityFeed({ items, showTeam = true, limit }: { items: FeedItem[]; showTeam?: boolean; limit?: number }) {
  const [expanded, setExpanded] = useState(false);
  const listId = useId();
  if (items.length === 0)
    return (
      <div className="empty-card">
        <Radio className="empty-card__icon" aria-hidden="true" focusable="false" />
        <div>
          <p className="empty-card__title">Aucun point attribué pour le moment</p>
          <p className="m-0 text-muted">Chaque score, badge, bonus ou pénalité s&apos;affichera ici, le plus récent en haut.</p>
        </div>
      </div>
    );
  const hidden = limit !== undefined && !expanded ? Math.max(0, items.length - limit) : 0;
  const shown = hidden > 0 ? items.slice(0, limit) : items;
  return (
    <>
      <ol id={listId} className="feed">
        {shown.map((e) => (
          <li key={e.id} className={showTeam ? "feed__item--team" : undefined}>
            <time dateTime={e.createdAt}>{formatTime(e.createdAt)}</time>
            {showTeam ? (
              <>
                <Link href={`/equipes/${e.teamId}`} className="feed__team">
                  {e.teamName}
                </Link>
                <span className={`feed__points ${e.points > 0 ? "feed__points--plus" : "feed__points--minus"}`}>
                  {formatPoints(e.points, { signed: true })}
                </span>
                <span className="feed__detail">{describeEvent(e)}</span>
              </>
            ) : (
              <>
                <p className="m-0 min-w-0">
                  <span className="feed__detail">{describeEvent(e)}</span>
                </p>
                <span className={`feed__points ${e.points > 0 ? "feed__points--plus" : "feed__points--minus"}`}>
                  {formatPoints(e.points, { signed: true })}
                </span>
              </>
            )}
          </li>
        ))}
      </ol>
      {limit !== undefined && items.length > limit && (
        <button
          type="button"
          className="btn btn--ghost btn--sm feed-more"
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={() => setExpanded((x) => !x)}
        >
          {expanded ? "Afficher moins" : `Afficher les ${hidden} autres`}
          <ChevronDown aria-hidden="true" focusable="false" className={expanded ? "rotate-180" : undefined} />
        </button>
      )}
    </>
  );
}
