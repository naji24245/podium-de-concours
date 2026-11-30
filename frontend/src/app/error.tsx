"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="stage on-stage">
      <div className="container stage__inner pb-14 sm:pb-20">
        <h1>Le classement est momentanément indisponible</h1>
        <p className="max-w-[60ch]">La lecture des données a échoué. Vérifiez la connexion à Supabase, puis réessayez.</p>
        <button type="button" className="btn" onClick={reset}>
          Réessayer
        </button>
      </div>
    </div>
  );
}
