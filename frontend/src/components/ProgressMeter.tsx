/** Jauge d'avancement : la valeur est écrite en clair, la barre n'est qu'un rappel visuel. */
export function ProgressMeter({ percent, label }: { percent: number; label?: string }) {
  const value = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <span className="meter">
      <span className="meter__track" aria-hidden="true">
        <span className="meter__fill block" style={{ width: `${value}%` }} />
      </span>
      <span className="meter__value">
        {label ? <span className="sr-only">{label} : </span> : null}
        {value}&nbsp;%
      </span>
    </span>
  );
}
