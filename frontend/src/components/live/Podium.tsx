"use client";

import { Crown } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { TeamAvatar } from "@/components/TeamAvatar";
import { ordinal } from "@/lib/domain/format";
import type { LiveRow } from "@/lib/domain/snapshot";

const METAL = ["Or", "Argent", "Bronze"] as const;
const MEDAL_SR = ["médaille d'or", "médaille d'argent", "médaille de bronze"] as const;
/** Changement de marche : ressort Apple-like, sans rebond marqué (skill animate). */
const SWAP = { type: "spring", duration: 0.6, bounce: 0.18 } as const;

/**
 * Podium du top 3, la scène du site.
 *  - L'ordre du DOM suit le rang (1, 2, 3) pour les lecteurs d'écran et le clavier ; seule la
 *    grille CSS place la 2e à gauche et la 3e à droite.
 *  - Quand une équipe change de marche, son bloc « vole » jusqu'à sa nouvelle place
 *    (layoutId). Avec prefers-reduced-motion, MotionConfig (LiveBoard) coupe ce déplacement.
 *  - Les points montent depuis 0 au premier affichage, puis d'une valeur à l'autre.
 */
export function Podium({ rows, animate }: { rows: LiveRow[]; animate: boolean }) {
  const places = [0, 1, 2].map((i) => rows[i] ?? null);
  return (
    <ol className={`podium${animate ? " podium--animate" : ""}`} aria-label="Podium : les trois premières équipes">
      {places.map((row, i) => (
        <li key={`place-${i}`} className={`podium__place--${i + 1}`}>
          {row ? (
            <motion.div layoutId={`podium-${row.teamId}`} transition={SWAP} className="podium__team">
              {i === 0 && <Crown className="podium__crown" aria-hidden="true" focusable="false" strokeWidth={2.2} />}
              <span className="podium__avatar">
                <TeamAvatar name={row.name} color={row.color} size="lg" />
              </span>
              <Link href={`/equipes/${row.teamId}`} className="podium__name">
                {row.name}
              </Link>
              <span>
                <AnimatedNumber value={row.totalPoints} unit="points" countUp className="podium__points" />
                <span className="podium__unit" aria-hidden="true">
                  {" "}
                  pts
                </span>
              </span>
            </motion.div>
          ) : (
            <div className="podium__team">
              <span className="podium__ghost" aria-hidden="true" />
              <p className="podium__empty m-0">Place à prendre</p>
            </div>
          )}
          <div className="plinth">
            <span className="plinth__rank" aria-hidden="true">
              {row?.rank ?? i + 1}
            </span>
            <span className="plinth__label" aria-hidden="true">
              {METAL[i]}
            </span>
            <span className="sr-only">
              {ordinal(row?.rank ?? i + 1)} place, {MEDAL_SR[i]}
            </span>
          </div>
        </li>
      ))}
    </ol>
  );
}
