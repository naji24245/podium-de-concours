import Link from "next/link";
import { GhostPodium } from "@/components/GhostPodium";

export default function NotFound() {
  return (
    <div className="stage on-stage stage--fill">
      <div className="container stage__inner">
        <span className="lost-number" aria-hidden="true">
          404
        </span>
        <h1 className="mt-4">Page introuvable</h1>
        <p className="max-w-[60ch]">L&apos;adresse saisie ne correspond à aucune page : elle a peut-être changé, ou une lettre manque.</p>
        <Link href="/" className="btn">
          Revenir au classement
        </Link>
      </div>
      <GhostPodium />
    </div>
  );
}
