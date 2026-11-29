import Link from "next/link";

export default function NotFound() {
  return (
    <>
      <h1>Page introuvable</h1>
      <p>
        L&apos;adresse saisie ne correspond à aucune page. <Link href="/">Revenir au classement</Link>.
      </p>
    </>
  );
}
