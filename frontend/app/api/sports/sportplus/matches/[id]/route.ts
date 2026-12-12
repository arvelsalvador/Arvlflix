import { NextRequest, NextResponse } from "next/server";
import { getSportplusMatchDetailServer } from "@/lib/sportplus";
import { getSportplusSnapshotTtlSeconds } from "@/lib/sportplusFallback";

export const dynamic = "force-dynamic";

function computeWeakEtag(body: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < body.length; i++) {
    const ch = body.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch ^ (i & 0xff);
    h2 = Math.imul(h2, 0x01000193);
  }
  return `W/"${body.length.toString(16)}-${(h1 >>> 0).toString(16)}${(h2 >>> 0).toString(16)}"`;
}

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

  const body = JSON.stringify(detail);
  const etag = computeWeakEtag(body);
  const ttlSec = getSportplusSnapshotTtlSeconds();
  const sMaxAge = Math.min(ttlSec, 60);
  const swr = Math.max(60, ttlSec * 2);

  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    ETag: etag,
    "Cache-Control": `public, max-age=10, s-maxage=${sMaxAge}, stale-while-revalidate=${swr}`,
  };

  if (request.headers.get("if-none-match") === etag) {
    return new NextResponse(null, { status: 304, headers });
  }

  return new NextResponse(body, { status: 200, headers });
}
