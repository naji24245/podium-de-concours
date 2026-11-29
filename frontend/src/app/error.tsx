"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <>
      <h1>Le classement est momentanément indisponible</h1>
      <p>La lecture des données a échoué. Vérifiez la connexion à Supabase, puis réessayez.</p>
      <button type="button" className="btn" onClick={reset}>
        Réessayer
      </button>
    </>
  );
}
