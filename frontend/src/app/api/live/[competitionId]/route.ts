/** Instantané du classement (JSON), relu par le navigateur à chaque notification temps réel. */
import { NextResponse } from "next/server";
import { reader } from "@/lib/data";
import { buildSnapshot } from "@/lib/domain/snapshot";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_req: Request, { params }: { params: Promise<{ competitionId: string }> }) {
  const { competitionId } = await params;
  if (!UUID.test(competitionId)) {
    return NextResponse.json({ error: "Identifiant de compétition invalide." }, { status: 400 });
  }
  try {
    const data = await reader.getCompetitionData(competitionId);
    if (!data) return NextResponse.json({ error: "Compétition introuvable." }, { status: 404 });
    return NextResponse.json(buildSnapshot(data), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Lecture du classement impossible." }, { status: 503 });
  }
}
