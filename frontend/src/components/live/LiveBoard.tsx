"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { formatDate, formatPoints, ordinal } from "@/lib/domain/format";
import type { LiveSnapshot } from "@/lib/domain/snapshot";
import { useAnnouncer } from "@/lib/live/useAnnouncer";
import { useLiveSnapshot, type LiveChanges } from "@/lib/live/useLiveSnapshot";
import { ActivityFeed } from "./ActivityFeed";
import { LeaderboardTable } from "./LeaderboardTable";
import { LiveStatusBar } from "./LiveStatusBar";
import { Podium } from "./Podium";
import { WaitingTeams } from "./WaitingTeams";

const HIGHLIGHT_MS = 2_500;
const ANNOUNCE_KEY = "podium-annonces";

function readAnnouncePref(): boolean {
  try {
    return localStorage.getItem(ANNOUNCE_KEY) !== "off";
  } catch {
    return true;
  }
}
const noop = () => () => {};

export function changeMessages(changes: LiveChanges): string[] {
  const messages: string[] = [];
  if (changes.newLeader) {
    messages.push(`Nouveau leader : ${changes.newLeader.name}, ${formatPoints(changes.newLeader.totalPoints)}.`);
  }
  for (const row of changes.enteredTop3) {
    messages.push(`${row.name} entre dans le top 3, ${ordinal(row.rank ?? 0)} place.`);
  }
  return messages;
}

export function LiveBoard({ initial }: { initial: LiveSnapshot }) {
  const storedPref = useSyncExternalStore(noop, readAnnouncePref, () => true);
  const [prefOverride, setPrefOverride] = useState<boolean | null>(null);
  const announcementsOn = prefOverride ?? storedPref;
  const { text: announcement, announce } = useAnnouncer(announcementsOn);
  const [updated, setUpdated] = useState<ReadonlySet<string>>(new Set());
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const onChanges = useCallback(
    (changes: LiveChanges) => {
      announce(changeMessages(changes));
      if (changes.updatedTeamIds.length > 0) {
        setUpdated(new Set(changes.updatedTeamIds));
        clearTimeout(highlightTimer.current);
        highlightTimer.current = setTimeout(() => setUpdated(new Set()), HIGHLIGHT_MS);
      }
    },
    [announce],
  );
  useEffect(() => () => clearTimeout(highlightTimer.current), []);

  const [paused, setPaused] = useState(false);
  const { snapshot, status, error, refresh } = useLiveSnapshot(initial, onChanges, paused);
  const { competition } = snapshot;

  const toggleAnnouncements = (on: boolean) => {
    setPrefOverride(on);
    try {
      localStorage.setItem(ANNOUNCE_KEY, on ? "on" : "off");
    } catch {
      // préférence non mémorisée
    }
  };

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="m-0">Classement en direct</h1>
          <p className="m-0 mt-1 text-muted">
            {competition.name}, du {formatDate(competition.startsAt)} au {formatDate(competition.endsAt)}
          </p>
        </div>
        <LiveStatusBar
          status={status}
          updatedAt={snapshot.generatedAt}
          announcementsOn={announcementsOn}
          onToggleAnnouncements={toggleAnnouncements}
          paused={paused}
          onTogglePause={() => setPaused((p) => !p)}
        />
      </div>

      {/* Région d'annonces : nouveau leader, entrée dans le top 3 (regroupées, 1 annonce / 5 s max) */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {competition.isFrozen && (
        <p className="notice mb-6">
          <strong>Classement gelé.</strong> Les scores ne changent plus : les résultats affichés sont définitifs.
        </p>
      )}

      {error && (
        <div className="notice notice--error mb-6" role="alert">
          <p className="m-0">
            {error} Les scores affichés datent de la dernière mise à jour réussie.{" "}
            <button type="button" className="btn btn--ghost ml-2" onClick={() => void refresh()}>
              Réessayer
            </button>
          </p>
        </div>
      )}

      <section aria-labelledby="podium-titre" className="board mb-10">
        <h2 id="podium-titre" className="m-0 text-board-ink">
          Podium
        </h2>
        <Podium rows={snapshot.ranked} animate />
      </section>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <section aria-labelledby="tableau-titre" className="min-w-0">
          <h2 id="tableau-titre" className="mt-0">
            Toutes les équipes
          </h2>
          <LeaderboardTable rows={snapshot.ranked} challengeCount={snapshot.challengeCount} updated={updated} />
        </section>
        <aside aria-labelledby="fil-titre" className="min-w-0">
          <h2 id="fil-titre" className="mt-0">
            Fil d&apos;activité
          </h2>
          <p className="mt-0 text-sm text-muted">Les {snapshot.feed.length} derniers points attribués, du plus récent au plus ancien.</p>
          <ActivityFeed items={snapshot.feed} />
        </aside>
      </div>

      <WaitingTeams rows={snapshot.waiting} />
    </>
  );
}
