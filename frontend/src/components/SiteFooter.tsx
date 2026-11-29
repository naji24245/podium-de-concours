import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-12 border-t border-line bg-surface">
      <div className="container flex flex-wrap items-center justify-between gap-4 py-6 text-sm">
        <p className="m-0">
          Défi « Podium de concours » de la Nuit de l&apos;Info, proposé par le BDE Miage Paris Cité.
        </p>
        <ul className="m-0 flex list-none flex-wrap gap-4 p-0">
          <li>
            <Link href="/accessibilite">Accessibilité : partiellement conforme (RGAA 4.1 / WCAG 2.2 AA)</Link>
          </li>
        </ul>
      </div>
    </footer>
  );
}
