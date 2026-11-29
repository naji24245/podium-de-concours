"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Classement" },
  { href: "/admin", label: "Gestion des équipes" },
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
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
