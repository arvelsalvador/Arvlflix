import { NextRequest, NextResponse } from "next/server";
import { getSportplusSidebar } from "@/lib/sportplus";
import { getSportplusSnapshotStale } from "@/lib/sportplusFallback";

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

export async function GET(request: NextRequest) {
  const lang = request.nextUrl.searchParams.get("lang") ?? "en";
  const sidebar = await getSportplusSidebar(lang);
  const body = JSON.stringify(sidebar);
  const etag = computeWeakEtag(body);
  const headers: Record<string, string> = {
    "Content-Type": "application/json; charset=utf-8",
    ETag: etag,
    "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120",
  };
  if (getSportplusSnapshotStale()) headers["X-Stale"] = "1";

  if (request.headers.get("if-none-match") === etag) {
    return new NextResponse(null, { status: 304, headers });
  }

  return new NextResponse(body, { status: 200, headers });
}
