import { NextResponse } from "next/server";
import { getSportsEvent } from "@/lib/sports";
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
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const event = await getSportsEvent(slug);
  if (!event) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }
  const body = JSON.stringify(event);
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
