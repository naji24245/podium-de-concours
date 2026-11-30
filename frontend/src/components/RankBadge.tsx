/** Rang dans un parallélogramme (métal pour le top 3). Le nombre reste du texte lisible. */
export function RankBadge({ rank }: { rank: number | null }) {
  if (rank === null) return <span className="text-muted">—</span>;
  return <span className={`rank-badge${rank <= 3 ? ` rank-badge--${rank}` : ""}`}>{rank}</span>;
}
