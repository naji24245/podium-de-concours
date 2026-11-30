/**
 * Variation de rang sur la dernière heure : flèche + texte visible + phrase complète pour les lecteurs d'écran.
 * `board` : sur le panneau sombre (fiche équipe), en grands chiffres comme les autres valeurs du panneau.
 */
export function RankDelta({ delta, board = false, pop = false }: { delta: number | "new" | null; board?: boolean; pop?: boolean }) {
  if (board) return <BoardDelta delta={delta} />;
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
        <span aria-hidden="true">=</span>
        <span className="sr-only">Stable</span>
      </span>
    );
  }
  const up = delta > 0;
  const n = Math.abs(delta);
  return (
    <span className={`delta ${up ? "delta--up" : "delta--down"}${pop ? " delta--pop" : ""}`}>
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

function BoardDelta({ delta }: { delta: number | "new" | null }) {
  if (delta === null) return <span className="delta-board delta-board--text">Pas encore d&apos;historique</span>;
  if (delta === "new") return <span className="delta-board delta-board--text">Nouvelle au classement</span>;
  if (delta === 0) return <span className="delta-board">= Stable</span>;
  const up = delta > 0;
  const n = Math.abs(delta);
  return (
    <span className="delta-board">
      <span aria-hidden="true">
        {up ? "▲ +" : "▼ −"}
        {n}
      </span>
      <span className="sr-only">
        {up ? "Gagne" : "Perd"} {n} place{n > 1 ? "s" : ""}
      </span>
    </span>
  );
}
