"use client";

import { MotionConfig } from "motion/react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { achievementDef } from "@/lib/domain/achievements";
import { formatDate, formatPoints, formatTime, ordinal } from "@/lib/domain/format";
import type { LiveSnapshot } from "@/lib/domain/snapshot";
import { useAnnouncer } from "@/lib/live/useAnnouncer";
import { useLiveSnapshot, type LiveChanges } from "@/lib/live/useLiveSnapshot";
import { ActivityFeed } from "./ActivityFeed";
import { CelebrationBanner, Confetti } from "./Celebration";
import { LeaderboardTable } from "./LeaderboardTable";
import { LiveStatusBar } from "./LiveStatusBar";
import { Podium } from "./Podium";
import { WaitingTeams } from "./WaitingTeams";

const HIGHLIGHT_MS = 2_500;
const CELEBRATION_MS = 4_000;
/** Nouveau leader : le tableau, le fil et les écarts attendent que le leader se soit posé (vol ≈ 0,6 s). */
const LEADER_HOLD_MS = 900;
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
    messages.push(`L'équipe ${row.name} entre dans le top 3, ${ordinal(row.rank ?? 0)} place.`);
  }
  for (const { row, id } of changes.newAchievements) {
    messages.push(`L'équipe ${row.name} débloque l'exploit « ${achievementDef(id).name} ».`);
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
  const [celebration, setCelebration] = useState<{ message: string | null; burst: number }>({ message: null, burst: 0 });
  const celebrationTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Fin de la retenue du tableau (horodatage) quand un nouveau leader vole vers la 1re marche.
  const holdUntil = useRef(0);
  const [holding, setHolding] = useState(false);

  const onChanges = useCallback(
    (changes: LiveChanges) => {
      announce(changeMessages(changes));
      if (changes.newLeader && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        holdUntil.current = Date.now() + LEADER_HOLD_MS;
        setHolding(true);
      }
      if (changes.updatedTeamIds.length > 0) {
        setUpdated(new Set(changes.updatedTeamIds));
        clearTimeout(highlightTimer.current);
        highlightTimer.current = setTimeout(() => setUpdated(new Set()), HIGHLIGHT_MS);
      }
      const podium = changes.newLeader
        ? `Nouveau leader : ${changes.newLeader.name}\u202f!`
        : changes.enteredTop3[0]
          ? `${changes.enteredTop3[0].name} monte sur le podium\u202f!`
          : null;
      if (podium) {
        setCelebration((c) => ({ message: podium, burst: c.burst + 1 }));
        clearTimeout(celebrationTimer.current);
        celebrationTimer.current = setTimeout(() => setCelebration((c) => ({ ...c, message: null })), CELEBRATION_MS);
      }
    },
    [announce],
  );
  useEffect(
    () => () => {
      clearTimeout(highlightTimer.current);
      clearTimeout(celebrationTimer.current);
    },
    [],
  );

  const [paused, setPaused] = useState(false);
  const { snapshot, status, error, refresh } = useLiveSnapshot(initial, onChanges, paused);
  const { competition } = snapshot;

  // Instantané du tableau, du fil et des écarts : le même que le podium, sauf pendant le vol d'un nouveau
  // leader, où il garde l'ancien état jusqu'à l'arrivée (un temps à la fois : le spectacle, puis les données).
  const [board, setBoard] = useState(initial);
  useEffect(() => {
    const t = setTimeout(() => {
      setBoard(snapshot);
      setHolding(false);
    }, Math.max(0, holdUntil.current - Date.now()));
    return () => clearTimeout(t);
  }, [snapshot]);

  const toggleAnnouncements = (on: boolean) => {
    setPrefOverride(on);
    try {
      localStorage.setItem(ANNOUNCE_KEY, on ? "on" : "off");
    } catch {
      // préférence non mémorisée
    }
  };

  return (
    // reducedMotion="user" : avec prefers-reduced-motion, Motion coupe les déplacements
    // (lignes qui glissent, équipes qui changent de marche) et garde les fondus.
    <MotionConfig reducedMotion="user">
      <div className="stage stage--live on-stage">
        <div className="container stage__inner">
          {/* En-tête compact : titre et compétition sur une ligne, puis la barre de contexte du direct. */}
          <div className="live-head">
            <h1 className="live-head__title">Classement en direct</h1>
            <p className="live-head__meta stage__muted">
              {competition.name}
              <span className="live-head__dates">
                <span aria-hidden="true"> · </span>
                <span className="whitespace-nowrap">
                  du {formatDate(competition.startsAt)} au {formatDate(competition.endsAt)}
                </span>
              </span>
              <span aria-hidden="true"> · </span>
              <span className="whitespace-nowrap">
                mis à jour à{" "}
                <time dateTime={snapshot.generatedAt} suppressHydrationWarning className="tnum">
                  {formatTime(snapshot.generatedAt)}
                </time>
              </span>
            </p>
          </div>
          <LiveStatusBar
            status={status}
            announcementsOn={announcementsOn}
            onToggleAnnouncements={toggleAnnouncements}
            paused={paused}
            onTogglePause={() => setPaused((p) => !p)}
          />

          {competition.isFrozen && (
            <p className="notice mt-4 mb-0 text-ink">
              <strong>Classement gelé.</strong> Les scores ne changent plus : les résultats affichés sont définitifs.
            </p>
          )}

          {error && (
            <div className="notice notice--error mt-4 text-ink" role="alert">
              <p className="m-0">
                {error} Les scores affichés datent de la dernière mise à jour réussie.{" "}
                <button type="button" className="btn ml-2" onClick={() => void refresh()}>
                  Réessayer
                </button>
              </p>
            </div>
          )}

          <section aria-labelledby="podium-titre" className="podium-zone">
            {/* Le podium est le visuel principal : son titre n'est utile qu'à la navigation par titres. */}
            <h2 id="podium-titre" className="sr-only">
              Podium
            </h2>
            <Confetti burst={celebration.burst} />
            <CelebrationBanner message={celebration.message} burst={celebration.burst} />
            <Podium
              rows={snapshot.ranked}
              animate
              celebrate={celebration.burst}
              showGaps={!holding}
            />
          </section>
        </div>
      </div>

      {/* Région d'annonces : nouveau leader, entrée dans le top 3 (regroupées, 1 annonce / 5 s max) */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <div className="container board-layout">
        <section aria-labelledby="tableau-titre" className="min-w-0">
          <div className="section-head">
            <h2 id="tableau-titre">Toutes les équipes</h2>
            <p className="section-head__aside">
              {board.ranked.length} équipe{board.ranked.length > 1 ? "s" : ""} classée{board.ranked.length > 1 ? "s" : ""}
              <span aria-hidden="true"> · </span>
              {board.challengeCount} défis
            </p>
          </div>
          <LeaderboardTable rows={board.ranked} challengeCount={board.challengeCount} updated={updated} />
        </section>
        <aside aria-labelledby="fil-titre" className="board-side min-w-0">
          <div className="section-head">
              <h2 id="fil-titre">Fil d&apos;activité</h2>
              {board.feed.length > 0 && <p className="section-head__aside">Le plus récent en haut</p>}
            </div>
          <ActivityFeed items={board.feed} limit={6} />
          <WaitingTeams rows={board.waiting} />
        </aside>
      </div>
    </MotionConfig>
  );
}
