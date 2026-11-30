"use client";

import { Pause, Play } from "lucide-react";
import type { LiveStatus } from "@/lib/live/useLiveSnapshot";

const LABEL: Record<LiveStatus, string> = {
  connecting: "Connexion au direct…",
  live: "En direct",
  reconnecting: "Reconnexion au direct… actualisation automatique toutes les 15 s",
  offline: "Direct interrompu : actualisation automatique toutes les 15 s",
  demo: "Démo, actualisée toutes les 5 s",
};

interface Props {
  status: LiveStatus;
  announcementsOn: boolean;
  onToggleAnnouncements: (on: boolean) => void;
  paused: boolean;
  onTogglePause: () => void;
}

/**
 * Barre de contexte du direct (comme le bandeau de course F1) : état à gauche, contrôles à droite,
 * sur une seule ligne fine. Sur téléphone, le bouton pause devient une icône (son nom reste lu).
 */
export function LiveStatusBar({ status, announcementsOn, onToggleAnnouncements, paused, onTogglePause }: Props) {
  const dot = paused ? "" : status === "live" ? "live-dot--live" : status === "demo" ? "live-dot--demo" : "";
  return (
    <div className="live-bar">
      {/* role="status" : seul l'état de connexion est annoncé, pas l'heure qui change à chaque relecture */}
      <p role="status" className="live-pill">
        <span className={`live-dot ${dot}`} aria-hidden="true" />
        {paused ? "Direct en pause : le classement ne bouge plus" : LABEL[status]}
      </p>
      <button type="button" className="btn btn--ghost btn--sm live-bar__pause" onClick={onTogglePause}>
        {paused ? <Play aria-hidden="true" focusable="false" /> : <Pause aria-hidden="true" focusable="false" />}
        <span className="live-bar__pause-label">{paused ? "Reprendre le direct" : "Mettre le direct en pause"}</span>
      </button>
      <label className="live-bar__check">
        <input type="checkbox" checked={announcementsOn} onChange={(e) => onToggleAnnouncements(e.target.checked)} />
        Annoncer aux lecteurs d&apos;écran
      </label>
    </div>
  );
}
