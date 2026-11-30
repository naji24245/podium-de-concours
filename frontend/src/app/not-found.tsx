import Link from "next/link";

export default function NotFound() {
  return (
    <div className="stage on-stage">
      <div className="container stage__inner pb-14 sm:pb-20">
        <span className="lost-number" aria-hidden="true">
          404
        </span>
        <h1 className="mt-4">Page introuvable</h1>
        <p className="max-w-[60ch]">L&apos;adresse saisie ne correspond à aucune page : elle a peut-être changé, ou une lettre manque.</p>
        <Link href="/" className="btn">
          Revenir au classement
        </Link>
      </div>
    </div>
  );
}
