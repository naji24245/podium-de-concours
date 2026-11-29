import { ACHIEVEMENTS, achievementDef, type AchievementId } from "@/lib/domain/achievements";

/** Pictogrammes décoratifs : le nom de l'exploit est toujours écrit à côté. */
export function AchievementIcon({ id }: { id: AchievementId }) {
  const common = { viewBox: "0 0 24 24", "aria-hidden": true, focusable: false, fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  switch (id) {
    case "coup-d-envoi":
      return (
        <svg {...common}>
          <path d="M5 21V4" />
          <path d="M5 4h11l-2 4 2 4H5" />
        </svg>
      );
    case "serie-de-3":
      return (
        <svg {...common}>
          <path d="M4 20v-5M10 20v-9M16 20V6" />
          <path d="M20 4v16" opacity=".35" />
        </svg>
      );
    case "remontada":
      return (
        <svg {...common}>
          <path d="M4 19c6 0 10-4 12-12" />
          <path d="M11 7h5v5" />
        </svg>
      );
    case "completiste":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="m8 12 3 3 5-6" />
        </svg>
      );
  }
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
