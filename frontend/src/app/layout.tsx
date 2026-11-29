import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible, Barlow_Condensed } from "next/font/google";
import type { ReactNode } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { isDemoMode } from "@/lib/env";
import "./globals.css";

// Atkinson Hyperlegible : dessinée par le Braille Institute pour les personnes malvoyantes.
// Version d'origine (et non « Next ») : Next.js connaît ses métriques et génère une police de
// secours ajustée, donc pas de décalage de mise en page au chargement.
const body = Atkinson_Hyperlegible({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-body", display: "swap" });
// Barlow Condensed : chiffres étroits et tabulaires, inspirés des panneaux d'affichage.
const display = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-display-face",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Classement en direct · Podium de concours", template: "%s · Podium de concours" },
  description: "Classement en temps réel des équipes de la Nuit de l'Info : podium, défis, badges et exploits.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef2f8" },
    { media: "(prefers-color-scheme: dark)", color: "#0c1630" },
  ],
};

/** Applique le thème choisi avant le premier rendu (pas de flash de mauvais thème). */
const themeScript = `try{var t=localStorage.getItem("podium-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className={`${body.variable} ${display.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a className="skip-link" href="#contenu">
          Aller au contenu
        </a>
        <SiteHeader demo={isDemoMode} />
        <main id="contenu" tabIndex={-1} className="container flex-1 py-6 outline-none sm:py-8">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
