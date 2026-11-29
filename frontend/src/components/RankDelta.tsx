/** Variation de rang sur la dernière heure : flèche + texte visible + phrase complète pour les lecteurs d'écran. */
export function RankDelta({ delta }: { delta: number | "new" | null }) {
  if (delta === null) {
    return (
      <span className="delta delta--none">
        <span aria-hidden="true">—</span>
        <span className="sr-only">Pas encore d&apos;historique</span>
      </span>
    );
  }
  if (delta === "new") {
    return <span className="delta delta--none">Nouvelle</span>;
  }
  if (delta === 0) {
    return (
      <span className="delta delta--same">
        <span aria-hidden="true">=</span> Stable
      </span>
    );
  }
  const up = delta > 0;
  const n = Math.abs(delta);
  return (
    <span className={`delta ${up ? "delta--up" : "delta--down"}`}>
      <span aria-hidden="true">
        {up ? "▲" : "▼"} {up ? "+" : "−"}
        {n}
      </span>
      <span className="sr-only">
        {up ? "Gagne" : "Perd"} {n} place{n > 1 ? "s" : ""}
      </span>
    </span>
  );
}
