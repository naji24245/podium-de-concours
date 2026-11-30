import { ChevronDown, CircleCheckBig, Flag, Flame, TrendingUp, Trophy } from "lucide-react";
import { ACHIEVEMENTS, achievementDef, type AchievementId } from "@/lib/domain/achievements";

const ICONS = { "coup-d-envoi": Flag, "serie-de-3": Flame, remontada: TrendingUp, completiste: CircleCheckBig } as const;

/** Pictogrammes décoratifs : le nom de l'exploit est toujours écrit à côté. */
export function AchievementIcon({ id }: { id: AchievementId }) {
  const Icon = ICONS[id];
  return <Icon aria-hidden="true" focusable="false" strokeWidth={2.2} width="100%" height="100%" />;
}

/** Exploits en pictogrammes à côté du nom (tableau). Le nom de chaque exploit est lu, et affiché au survol ;
 *  la légende « Comment débloquer les exploits ? » associe chaque pictogramme à son nom. */
export function AchievementIcons({ ids }: { ids: AchievementId[] }) {
  if (ids.length === 0) return null;
  return (
    <span className="achievement-icons">
      <span className="sr-only">, exploits : </span>
      {ids.map((id, i) => (
        <span key={id} className="achievement-icon" title={achievementDef(id).name}>
          <AchievementIcon id={id} />
          <span className="sr-only">
            {achievementDef(id).name}
            {i < ids.length - 1 ? ", " : ""}
          </span>
        </span>
      ))}
    </span>
  );
}

export function AchievementRules() {
  return (
    <details className="disclosure text-sm">
      <summary>
        <Trophy aria-hidden="true" focusable="false" />
        Comment débloquer les exploits ?
        <ChevronDown aria-hidden="true" focusable="false" />
      </summary>
      <div className="disclosure__body">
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
      </div>
    </details>
  );
}
