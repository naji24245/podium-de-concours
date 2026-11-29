import Link from "next/link";
import { SiteNav } from "./SiteNav";
import { ThemeToggle } from "./ThemeToggle";

function Logo() {
  // Trois marches 2-1-3 : décoratif, le nom du site est écrit à côté.
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true" focusable="false">
      <rect x="1" y="13" width="9" height="16" rx="1.5" fill="var(--silver)" />
      <rect x="10.5" y="5" width="9" height="24" rx="1.5" fill="var(--gold)" />
      <rect x="20" y="18" width="9" height="11" rx="1.5" fill="var(--bronze)" />
    </svg>
  );
}

export function SiteHeader({ demo }: { demo: boolean }) {
  return (
    <header className="site-header">
      {demo && (
        <p className="m-0 max-w-none border-b border-line bg-surface-2 px-4 py-1 text-center text-sm">
          <strong>Mode démo</strong> : données fictives et mises à jour simulées (aucune clé Supabase configurée).
        </p>
      )}
      <div className="container site-header__inner">
        <Link href="/" className="brand">
          <Logo />
          Podium de concours
        </Link>
        <SiteNav />
        <div className="ml-auto">
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
