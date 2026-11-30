"use client";

import { Pause, Play } from "lucide-react";
import type { LiveStatus } from "@/lib/live/useLiveSnapshot";
import { formatTime } from "@/lib/domain/format";

const LABEL: Record<LiveStatus, string> = {
  connecting: "Connexion au direct…",
  live: "En direct",
  reconnecting: "Reconnexion au direct… actualisation automatique toutes les 15 s",
  offline: "Direct interrompu : actualisation automatique toutes les 15 s",
  demo: "Démo : actualisation toutes les 5 s",
};

interface Props {
  status: LiveStatus;
  updatedAt: string;
  announcementsOn: boolean;
  onToggleAnnouncements: (on: boolean) => void;
  paused: boolean;
  onTogglePause: () => void;
}

/** Barre d'état du direct, posée sur la scène. */
export function LiveStatusBar({ status, updatedAt, announcementsOn, onToggleAnnouncements, paused, onTogglePause }: Props) {
  const dot = paused ? "" : status === "live" ? "live-dot--live" : status === "demo" ? "live-dot--demo" : "";
  return (
    <div className="live-bar">
      {/* role="status" : seul l'état de connexion est annoncé, pas l'heure qui change à chaque relecture */}
      <div className="live-bar__state">
        <p role="status" className="live-pill">
          <span className={`live-dot ${dot}`} aria-hidden="true" />
          {paused ? "Direct en pause : le classement ne bouge plus" : LABEL[status]}
        </p>
        <p className="stage__muted m-0">
          Mis à jour à{" "}
          <time dateTime={updatedAt} suppressHydrationWarning className="tnum">
            {formatTime(updatedAt)}
          </time>
        </p>
      </div>
      <div className="live-bar__controls">
      <button type="button" className="btn btn--ghost btn--sm" onClick={onTogglePause}>
        {paused ? <Play aria-hidden="true" focusable="false" /> : <Pause aria-hidden="true" focusable="false" />}
        {paused ? "Reprendre le direct" : "Mettre le direct en pause"}
      </button>
      <label className="live-bar__check">
        <input
          type="checkbox"
          className="h-6 w-6 accent-[var(--flare)]"
          checked={announcementsOn}
          onChange={(e) => onToggleAnnouncements(e.target.checked)}
        />
        Annoncer aux lecteurs d&apos;écran
      </label>
      </div>
    </div>
  );
}
