import { NextRequest } from "next/server";
import { createJsonEtagResponse } from "@/lib/httpCache";
import { getSportsEvents } from "@/lib/sports";
import { getSportplusSnapshotTtlSeconds } from "@/lib/sportplusFallback";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const league = request.nextUrl.searchParams.get("league") ?? undefined;
  const events = await getSportsEvents(league);
  const ttlSec = getSportplusSnapshotTtlSeconds();
  const sMaxAge = Math.min(ttlSec, 60);
  const swr = Math.max(60, ttlSec * 2);

  return createJsonEtagResponse(request, events, {
    cacheControl: `public, max-age=10, s-maxage=${sMaxAge}, stale-while-revalidate=${swr}`,
  });
}
