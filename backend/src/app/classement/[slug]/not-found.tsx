import Link from "next/link";

export default function CompetitionNotFound() {
  return (
    <>
      <h1>Compétition introuvable</h1>
      <p>
        Cette compétition n’existe pas ou a été renommée. <Link href="/">Voir toutes les compétitions</Link>.
      </p>
    </>
  );
}
