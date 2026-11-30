"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Classement" },
  // Sur téléphone, seul « Gestion » est visible : le nom accessible commence par ce mot (WCAG 2.5.3).
  { href: "/admin", label: "Gestion", rest: "\u00a0des équipes" },
  { href: "/accessibilite", label: "Accessibilité" },
];

export function SiteNav() {
  const pathname = usePathname();
  const current = (href: string) => (href === "/" ? pathname === "/" || pathname.startsWith("/equipes") : pathname.startsWith(href));
  return (
    <nav className="nav" aria-label="Navigation principale">
      <ul>
        {LINKS.map((l) => (
          <li key={l.href}>
            <Link href={l.href} aria-current={current(l.href) ? "page" : undefined}>
              {l.label}
              {l.rest && <span className="nav__rest">{l.rest}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
