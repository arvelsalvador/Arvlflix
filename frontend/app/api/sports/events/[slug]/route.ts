import { NextResponse } from "next/server";
import { createJsonEtagResponse } from "@/lib/httpCache";
import { getSportsEvent } from "@/lib/sports";
import { getSportplusSnapshotTtlSeconds } from "@/lib/sportplusFallback";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const event = await getSportsEvent(slug);
  if (!event) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }
  const ttlSec = getSportplusSnapshotTtlSeconds();
  const sMaxAge = Math.min(ttlSec, 60);
  const swr = Math.max(60, ttlSec * 2);

  return createJsonEtagResponse(request, event, {
    cacheControl: `public, max-age=10, s-maxage=${sMaxAge}, stale-while-revalidate=${swr}`,
  });
}
