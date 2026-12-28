import { NextRequest, NextResponse } from "next/server";
import { createJsonEtagResponse } from "@/lib/httpCache";
import { getSportplusMatchDetailServer } from "@/lib/sportplus";
import { getSportplusSnapshotStale } from "@/lib/sportplusFallback";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: rawId } = await context.params;
  const id = Number(rawId);
  if (!Number.isFinite(id) || id <= 0) {
    return NextResponse.json({ error: "Invalid match id" }, { status: 400 });
  }

  const sp = request.nextUrl.searchParams;
  const lang = sp.get("lang") ?? "en";
  const sportIdRaw = sp.get("sport_id");
  const tournamentIdRaw = sp.get("tournament_id");
  const pbp = sp.get("pbp");

  const detail = await getSportplusMatchDetailServer({
    id,
    lang,
    sportId: sportIdRaw ? Number(sportIdRaw) : undefined,
    tournamentId: tournamentIdRaw ? Number(tournamentIdRaw) : undefined,
    pbp,
  });

  if (!detail) {
    return NextResponse.json({ error: "Match not found" }, { status: 404 });
  }

  return createJsonEtagResponse(request, detail, {
    cacheControl: "public, s-maxage=30, stale-while-revalidate=120",
    extraHeaders: getSportplusSnapshotStale() ? { "X-Stale": "1" } : undefined,
  });
}
