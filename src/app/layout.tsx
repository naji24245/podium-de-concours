import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Podium de concours", template: "%s · Podium de concours" },
  description: "Classement en temps réel des équipes de la Nuit de l'Info.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <a className="skip-link" href="#contenu">
          Aller au contenu
        </a>
        <main id="contenu" className="container" tabIndex={-1}>
          {children}
        </main>
      </body>
    </html>
  );
}
