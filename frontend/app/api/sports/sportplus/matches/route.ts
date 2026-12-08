import { NextRequest, NextResponse } from "next/server";
import { getSportplusMatchesServer } from "@/lib/sportplus";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const lang = sp.get("lang") ?? "en";
  const sportIdRaw = sp.get("sport_id");
  const tournamentIdRaw = sp.get("tournament_id");
  const sportId = sportIdRaw ? Number(sportIdRaw) : undefined;
  const tournamentId = tournamentIdRaw ? Number(tournamentIdRaw) : undefined;

  const data = await getSportplusMatchesServer({
    lang,
    sportId: sportId && Number.isFinite(sportId) ? sportId : undefined,
    tournamentId:
      tournamentId && Number.isFinite(tournamentId) ? tournamentId : undefined,
  });

  return NextResponse.json(data, {
    headers: { "Cache-Control": "no-store" },
  });
}
