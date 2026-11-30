import { CircleCheckBig, Flag, Flame, TrendingUp } from "lucide-react";
import { ACHIEVEMENTS, achievementDef, type AchievementId } from "@/lib/domain/achievements";

const ICONS = { "coup-d-envoi": Flag, "serie-de-3": Flame, remontada: TrendingUp, completiste: CircleCheckBig } as const;

/** Pictogrammes décoratifs : le nom de l'exploit est toujours écrit à côté. */
export function AchievementIcon({ id }: { id: AchievementId }) {
  const Icon = ICONS[id];
  return <Icon aria-hidden="true" focusable="false" strokeWidth={2.2} width="100%" height="100%" />;
}

export function AchievementChips({ ids }: { ids: AchievementId[] }) {
  if (ids.length === 0) {
    return (
      <span className="text-muted">
        <span aria-hidden="true">—</span>
        <span className="sr-only">Aucun exploit</span>
      </span>
    );
  }
  return (
    <ul className="chips">
      {ids.map((id) => (
        <li key={id} className="chip">
          <AchievementIcon id={id} />
          {achievementDef(id).name}
        </li>
      ))}
    </ul>
  );
}

export function AchievementRules() {
  return (
    <details className="mt-4 text-sm">
      <summary className="inline-flex min-h-[44px] cursor-pointer items-center font-bold">Comment débloquer les exploits ?</summary>
      <p className="mt-0">Les exploits sont calculés automatiquement à partir du journal des points. Ils ne rapportent pas de points.</p>
      <ul className="m-0 grid list-none gap-2 p-0">
        {ACHIEVEMENTS.map((a) => (
          <li key={a.id} className="flex items-start gap-2">
            <span className="chip shrink-0">
              <AchievementIcon id={a.id} />
              {a.name}
            </span>
            <span>{a.rule}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}
