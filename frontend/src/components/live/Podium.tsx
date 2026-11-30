"use client";

import { Crown } from "lucide-react";
import { LayoutGroup, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { TeamAvatar } from "@/components/TeamAvatar";
import { formatNumber, ordinal } from "@/lib/domain/format";
import type { LiveRow } from "@/lib/domain/snapshot";

const MEDAL_SR = ["médaille d'or", "médaille d'argent", "médaille de bronze"] as const;
/** Changement de marche : ressort sans rebond marqué, assez long pour que l'œil suive l'échange. */
const SWAP = { type: "spring", duration: 0.95, bounce: 0.14 } as const;
/** Durée de l'entrée orchestrée (marches puis équipes) : ensuite, les animations CSS d'entrée sont retirées
 *  pour ne pas rejouer ni gêner le vol d'une équipe d'une marche à l'autre. */
const ENTRY_MS = 1_600;

function Gap({ points, leader }: { points: number; leader: number }) {
  const gap = leader - points;
  if (gap <= 0) return <span className="podium__gap">à égalité avec le 1er</span>;
  return (
    <span className="podium__gap">
      <span aria-hidden="true">−{formatNumber(gap)} pts du 1er</span>
      <span className="sr-only">{formatNumber(gap)} points derrière le 1er</span>
    </span>
  );
}

/**
 * Bloc d'une équipe sur sa marche. L'état « arrivée » est figé au montage : seul un bloc recréé après
 * l'entrée (changement de marche) le reçoit, jamais une équipe déjà en place.
 *  - 1re place : le bloc vole depuis son ancienne marche (layoutId), au premier plan.
 *    Seuls l'avatar et la couronne sont visibles en vol ; le nom et le score apparaissent à l'arrivée.
 *  - 2e et 3e : il se pose sans croiser le leader, puis réapparaît en fondu (CSS).
 */
function PodiumTeam({ row, place, entering }: { row: LiveRow; place: number; entering: boolean }) {
  const [arrive] = useState(!entering && place > 0);
  const [lead] = useState(!entering && place === 0);
  return (
    <motion.div
      layoutId={`podium-${row.teamId}`}
      // position seulement : le bloc ne se déforme pas (pas de mise à l'échelle du texte) pendant le vol
      layout="position"
      transition={arrive ? { duration: 0 } : SWAP}
      className={`podium__team${arrive ? " podium__team--arrive" : ""}${lead ? " podium__team--lead" : ""}`}
    >
      {place === 0 && <Crown className="podium__crown" aria-hidden="true" focusable="false" strokeWidth={2.2} />}
      <span className="podium__avatar">
        <TeamAvatar name={row.name} color={row.color} size="lg" />
      </span>
      <Link href={`/equipes/${row.teamId}`} className="podium__name">
        {row.name}
      </Link>
      <span className="podium__score">
        <AnimatedNumber value={row.totalPoints} unit="points" countUp memoKey={`podium-${row.teamId}`} className="podium__points" />
        <span className="podium__unit" aria-hidden="true">
          pts
        </span>
      </span>
    </motion.div>
  );
}

/**
 * Podium du top 3, le visuel principal du site.
 *  - L'ordre du DOM suit le rang (1, 2, 3) pour les lecteurs d'écran et le clavier ; seule la
 *    grille CSS place la 2e à gauche et la 3e à droite.
 *  - Chaque équipe est un bloc identifié par son id (key + layoutId) : quand elle change de marche,
 *    le bloc « vole » jusqu'à sa nouvelle place. Avec prefers-reduced-motion, MotionConfig (LiveBoard)
 *    coupe ce déplacement.
 *  - Nouveau leader (`celebrate` change) : la couronne retombe sur sa tête, un reflet balaie la marche d'or.
 *  - Les points montent depuis 0 au premier affichage, puis d'une valeur à l'autre.
 */
export function Podium({
  rows,
  animate,
  celebrate = 0,
  showGaps = true,
}: {
  rows: LiveRow[];
  animate: boolean;
  celebrate?: number;
  /** Faux pendant le vol d'un nouveau leader : les écarts réapparaissent (en fondu) à son arrivée. */
  showGaps?: boolean;
}) {
  const places = [0, 1, 2].map((i) => rows[i] ?? null);
  const leaderPoints = rows[0]?.totalPoints ?? 0;
  const [entering, setEntering] = useState(animate);
  useEffect(() => {
    if (!entering) return;
    const t = setTimeout(() => setEntering(false), ENTRY_MS);
    return () => clearTimeout(t);
  }, [entering]);

  return (
    <LayoutGroup id="podium">
      <ol className={`podium${entering ? " podium--animate" : ""}`} aria-label="Podium : les trois premières équipes">
        {places.map((row, i) => (
          <li key={`place-${i}`} className={`podium__place--${i + 1}`}>
            {row ? (
              <PodiumTeam key={row.teamId} row={row} place={i} entering={entering} />
            ) : (
              <div className="podium__team">
                <span className="podium__ghost" aria-hidden="true" />
                <p className="podium__empty m-0">Place à prendre</p>
              </div>
            )}
            <div className="plinth">
              {i === 0 && celebrate > 0 && <span key={celebrate} className="plinth__flash" aria-hidden="true" />}
              <span className="plinth__rank" aria-hidden="true">
                {row?.rank ?? i + 1}
              </span>
              {/* Écart au 1er gravé sur la face de la marche : l'équipe est posée directement sur l'arête. */}
              {i > 0 && row && showGaps && <Gap points={row.totalPoints} leader={leaderPoints} />}
              <span className="sr-only">
                {ordinal(row?.rank ?? i + 1)} place, {MEDAL_SR[i]}
              </span>
            </div>
          </li>
        ))}
      </ol>
    </LayoutGroup>
  );
}
