/** Podium en filigrane (décoratif) : garde le plateau du direct sur les pages d'erreur et 404. */
export function GhostPodium() {
  return (
    <div className="ghost-podium" aria-hidden="true">
      <span className="ghost-podium__step ghost-podium__step--2">2</span>
      <span className="ghost-podium__step ghost-podium__step--1">1</span>
      <span className="ghost-podium__step ghost-podium__step--3">3</span>
    </div>
  );
}
