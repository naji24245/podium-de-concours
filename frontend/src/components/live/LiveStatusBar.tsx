"use client";

import { Megaphone, MegaphoneOff, Pause, Play } from "lucide-react";
import type { LiveStatus } from "@/lib/live/useLiveSnapshot";

const LABEL: Record<LiveStatus, string> = {
  connecting: "Connexion au direct…",
  live: "En direct",
  reconnecting: "Reconnexion au direct… actualisation automatique toutes les 15 s",
  offline: "Direct interrompu : actualisation automatique toutes les 15 s",
  demo: "Démo, actualisée toutes les 5 s",
};

/** Libellés courts, affichés seuls sur téléphone (le libellé complet reste lu). */
const SHORT: Record<LiveStatus, string> = {
  connecting: "Connexion…",
  live: "En direct",
  reconnecting: "Reconnexion…",
  offline: "Direct interrompu",
  demo: "Démo · 5 s",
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
 * sur une seule ligne fine. Sur téléphone, les deux boutons prennent un libellé court (leur nom complet reste lu).
 */
export function LiveStatusBar({ status, announcementsOn, onToggleAnnouncements, paused, onTogglePause }: Props) {
  const dot = paused ? "" : status === "live" ? "live-dot--live" : status === "demo" ? "live-dot--demo" : "";
  return (
    <div className="live-bar">
      {/* role="status" : seul l'état de connexion est annoncé, pas l'heure qui change à chaque relecture */}
      <p role="status" className="live-pill">
        <span className={`live-dot ${dot}`} aria-hidden="true" />
        <span className="live-pill__full">{paused ? "Direct en pause : le classement ne bouge plus" : LABEL[status]}</span>
        <span className="live-pill__short" aria-hidden="true">
          {paused ? "En pause" : SHORT[status]}
        </span>
      </p>
      <button type="button" className="btn btn--ghost btn--sm live-bar__pause" onClick={onTogglePause}>
        {paused ? <Play aria-hidden="true" focusable="false" /> : <Pause aria-hidden="true" focusable="false" />}
        <span className="live-bar__btn-label">{paused ? "Reprendre le direct" : "Mettre le direct en pause"}</span>
        <span className="live-bar__btn-short" aria-hidden="true">
          {paused ? "Reprendre" : "Pause"}
        </span>
      </button>
      {/* Bouton bascule (aria-pressed) : icône seule sur téléphone, le nom reste lu. */}
      <button
        type="button"
        className="btn btn--ghost btn--sm live-bar__toggle"
        aria-pressed={announcementsOn}
        onClick={() => onToggleAnnouncements(!announcementsOn)}
      >
        {announcementsOn ? <Megaphone aria-hidden="true" focusable="false" /> : <MegaphoneOff aria-hidden="true" focusable="false" />}
        <span className="live-bar__btn-label">Annoncer aux lecteurs d&apos;écran</span>
        <span className="live-bar__btn-short" aria-hidden="true">
          Annoncer
        </span>
      </button>
    </div>
  );
}
