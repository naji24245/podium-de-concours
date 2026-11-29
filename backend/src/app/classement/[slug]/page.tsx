import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getPublicClient } from "@/lib/db/client";
import { getCompetitionBySlug, getLeaderboard } from "@/lib/db/queries";
import { LiveLeaderboard } from "./LiveLeaderboard";

// Toujours rendu à la demande : le premier affichage contient le classement à jour,
// puis le composant client prend le relais en temps réel.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

// Mutualise la requête entre generateMetadata et la page.
const loadCompetition = cache((slug: string) => getCompetitionBySlug(getPublicClient(), slug));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const competition = await loadCompetition((await params).slug);
  return { title: competition ? `Classement — ${competition.name}` : "Compétition introuvable" };
}

export default async function LeaderboardPage({ params }: Props) {
  const competition = await loadCompetition((await params).slug);
  if (!competition) notFound();

  const initialRows = await getLeaderboard(getPublicClient(), competition.id);

  return (
    <>
      <p>
        <Link href="/">← Toutes les compétitions</Link>
      </p>
      <LiveLeaderboard
        competitionId={competition.id}
        competitionName={competition.name}
        isFrozen={competition.is_frozen}
        initialRows={initialRows}
      />
    </>
  );
}
