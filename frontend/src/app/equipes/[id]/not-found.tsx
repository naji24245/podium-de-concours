import Link from "next/link";

export default function TeamNotFound() {
  return (
    <>
      <h1>Équipe introuvable</h1>
      <p>
        Cette équipe n&apos;existe pas ou a été supprimée. <Link href="/">Revenir au classement</Link>.
      </p>
    </>
  );
}
