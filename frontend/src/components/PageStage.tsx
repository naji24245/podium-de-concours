import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Bandeau de scène des pages secondaires (gestion, déclaration, erreurs) : même plateau que
 * le classement, en plus court. Le h1 de la page est ici ; le contenu suit dans un .container.
 */
export function PageStage({ title, intro, aside, breadcrumb }: { title: ReactNode; intro?: ReactNode; aside?: ReactNode; breadcrumb?: ReactNode }) {
  return (
    <div className="stage on-stage">
      <div className="container stage__inner pb-8 sm:pb-10">
        {breadcrumb}
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div className="min-w-0">
            <h1 className="m-0">{title}</h1>
            {intro && <div className="stage__muted mt-3 max-w-[65ch]">{intro}</div>}
          </div>
          {aside}
        </div>
      </div>
    </div>
  );
}

/** Fil d'Ariane posé sur la scène. */
export function StageBreadcrumb({ items, current }: { items: { href: string; label: string }[]; current: string }) {
  return (
    <nav aria-label="Fil d'Ariane" className="mb-6 text-sm">
      <ol className="m-0 flex list-none flex-wrap gap-2 p-0">
        {items.map((i) => (
          <li key={i.href}>
            <Link href={i.href}>{i.label}</Link>
            <span aria-hidden="true" className="stage__muted">
              {" "}
              ›
            </span>
          </li>
        ))}
        <li aria-current="page" className="stage__muted">
          {current}
        </li>
      </ol>
    </nav>
  );
}
