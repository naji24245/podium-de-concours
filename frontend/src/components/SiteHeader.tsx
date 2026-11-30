import Link from "next/link";
import { SiteNav } from "./SiteNav";
import { ThemeToggle } from "./ThemeToggle";

function Logo() {
  // Trois marches 2-1-3 en biais : décoratif, le nom du site est écrit à côté.
  return (
    <svg width="34" height="30" viewBox="0 0 34 30" aria-hidden="true" focusable="false">
      <path d="M4 13h9l-3 17H1Z" fill="var(--silver)" />
      <path d="M15 3h10l-4.5 27H10.5Z" fill="var(--gold)" />
      <path d="M26 17h8l-2.2 13H23.8Z" fill="var(--bronze)" />
    </svg>
  );
}

export function SiteHeader({ demo }: { demo: boolean }) {
  return (
    <header className="site-header">
      {demo && (
        <p className="demo-banner">
          <strong>Mode démo</strong> : données fictives
          <span className="demo-banner__more"> et mises à jour simulées (aucune clé Supabase configurée)</span>.
        </p>
      )}
      <div className="container site-header__inner">
        <Link href="/" className="brand">
          <Logo />
          <span>
            <span className="brand__name">Podium de concours</span>
            <span className="brand__sub">Nuit de l&apos;Info, en direct</span>
          </span>
        </Link>
        <SiteNav />
        <div className="site-header__theme">
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
