"use client";

import { RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { GhostPodium } from "@/components/GhostPodium";

const AUTO_RETRY_S = 30;

/**
 * Lecture des données impossible : on garde le plateau, on explique, et on retente seul
 * toutes les 30 s (retry() relit les données, contrairement à reset()).
 */
export default function ErrorPage({ retry }: { error: Error; retry: () => void }) {
  const [left, setLeft] = useState(AUTO_RETRY_S);
  const [failedAt] = useState(() => new Date());

  useEffect(() => {
    const t = setTimeout(() => {
      if (left <= 1) {
        retry();
        setLeft(AUTO_RETRY_S);
      } else {
        setLeft(left - 1);
      }
    }, 1_000);
    return () => clearTimeout(t);
  }, [left, retry]);

  return (
    <div className="stage on-stage stage--fill">
      <div className="container stage__inner">
        <h1>Le classement est momentanément indisponible</h1>
        <div className="error-card">
          <p className="m-0">La lecture des données a échoué. Vérifiez la connexion à Supabase, puis réessayez.</p>
          <p className="stage__muted m-0 text-sm">
            Échec constaté à{" "}
            <time dateTime={failedAt.toISOString()} suppressHydrationWarning>
              {failedAt.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
            </time>
            . Nouvelle tentative automatique dans <span className="tnum">{left}</span>&nbsp;s.
          </p>
          <div>
            <button type="button" className="btn" onClick={() => retry()}>
              <RefreshCw aria-hidden="true" focusable="false" />
              Réessayer maintenant
            </button>
          </div>
        </div>
      </div>
      <GhostPodium />
    </div>
  );
}
