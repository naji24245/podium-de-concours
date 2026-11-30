import type { Metadata, Viewport } from "next";
import { Anybody, Lexend } from "next/font/google";
import type { ReactNode } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { isDemoMode } from "@/lib/env";
import "./globals.css";

// Lexend : conçue pour la fluidité de lecture (largeur et espacement réglés pour réduire
// l'effort visuel). Texte courant, formulaires.
const body = Lexend({ subsets: ["latin"], variable: "--font-body", display: "swap" });
// Anybody : variable en largeur (axe wdth) et en italique. Étroite pour les chiffres du
// classement, élargie pour l'équipe en tête : la largeur est un outil de hiérarchie.
const display = Anybody({
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["wdth"],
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
    { media: "(prefers-color-scheme: light)", color: "#12163a" },
    { media: "(prefers-color-scheme: dark)", color: "#12163a" },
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
        {/* Pleine largeur : chaque page pose sa scène puis son .container */}
        <main id="contenu" tabIndex={-1} className="flex flex-1 flex-col outline-none">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
