import { NextRequest } from "next/server";
import { createJsonEtagResponse } from "@/lib/httpCache";
import { getSportplusMatchesServer } from "@/lib/sportplus";
import { getSportplusSnapshotStale } from "@/lib/sportplusFallback";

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

  return createJsonEtagResponse(request, data, {
    cacheControl: "public, s-maxage=30, stale-while-revalidate=120",
    extraHeaders: getSportplusSnapshotStale() ? { "X-Stale": "1" } : undefined,
  });
}
