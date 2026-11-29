"use client";

import { useState } from "react";
import { formatNumber } from "@/lib/domain/format";

/**
 * Nombre affiché en palettes. Seules les palettes dont le chiffre change basculent
 * (animation désactivée avec prefers-reduced-motion). Les palettes sont décoratives :
 * le nombre lisible est donné en texte masqué, avec son unité.
 */
export function FlapNumber({ value, unit, size = "sm" }: { value: number; unit?: string; size?: "sm" | "lg" }) {
  const text = formatNumber(value);
  const [previous, setPrevious] = useState(text);
  const [changed, setChanged] = useState<ReadonlySet<number>>(new Set());

  // Mémorisation de la valeur précédente pendant le rendu (motif recommandé par React).
  if (previous !== text) {
    const set = new Set<number>();
    for (let i = 0; i < text.length; i++) {
      // comparaison alignée à droite : les unités restent sous les unités
      const before = previous[previous.length - text.length + i];
      if (before !== text[i]) set.add(text.length - i);
    }
    setPrevious(text);
    setChanged(set);
  }

  const chars = [...text];
  return (
    <>
      <span className={`flap flap--${size}`} aria-hidden="true">
        {chars.map((ch, i) => {
          const fromRight = chars.length - i;
          if (ch === "-") return <span key="sign" className="flap__cell">−</span>;
          if (!/\d/.test(ch)) return <span key={`sep-${fromRight}`} className="w-[0.15em]" />;
          return (
            <span key={`${fromRight}-${ch}`} className={`flap__cell${changed.has(fromRight) ? " flap__cell--changed" : ""}`}>
              {ch}
            </span>
          );
        })}
      </span>
      <span className="sr-only">
        {value < 0 ? "moins " : ""}
        {formatNumber(Math.abs(value))}
        {unit ? ` ${unit}` : ""}
      </span>
    </>
  );
}
