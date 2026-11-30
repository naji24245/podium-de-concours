import Link from "next/link";
import { GhostPodium } from "@/components/GhostPodium";

export default function TeamNotFound() {
  return (
    <div className="stage on-stage stage--fill">
      <div className="container stage__inner">
        <span className="lost-number" aria-hidden="true">
          404
        </span>
        <h1 className="mt-4">Équipe introuvable</h1>
        <p className="max-w-[60ch]">Cette équipe n&apos;existe pas ou a été supprimée.</p>
        <Link href="/" className="btn">
          Revenir au classement
        </Link>
      </div>
      <GhostPodium />
    </div>
  );
}
