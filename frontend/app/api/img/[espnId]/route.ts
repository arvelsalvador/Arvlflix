import { NextResponse } from "next/server";
import { getTeamByEspnId } from "@/lib/teams";

export const dynamic = "force-dynamic";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const CACHE_CONTROL = "public, max-age=2592000, immutable";

// ESPN image combiner: resizes server-side, so no local image processing
// (and no sharp/new dependency) is needed. Originals are ~500px; we only
// ever serve the 96px render the cards use.
function combinerUrl(logoUrl: string): string | null {
  try {
    const parsed = new URL(logoUrl);
    return `https://a.espncdn.com/combiner/i?img=${encodeURIComponent(parsed.pathname)}&w=96&h=96`;
  } catch {
    return null;
  }
}

interface EdgeCacheLike {
  match: (request: Request) => Promise<Response | undefined>;
  put: (request: Request, response: Response) => Promise<void>;
}

function edgeCache(): EdgeCacheLike | null {
  const holder = globalThis as { caches?: { default?: EdgeCacheLike } };
  return holder.caches?.default ?? null;
}

const memoryCache = new Map<string, { body: ArrayBuffer; contentType: string }>();

export async function GET(
  request: Request,
  context: { params: Promise<{ espnId: string }> }
) {
  const { espnId } = await context.params;
  if (!/^\d+$/.test(espnId)) {
    return NextResponse.json({ error: "Invalid team id" }, { status: 400 });
  }

  const team = getTeamByEspnId(espnId);
  if (!team?.logoUrl) {
    return NextResponse.json({ error: "Team not found" }, { status: 404 });
  }
  const upstream = combinerUrl(team.logoUrl);
  if (!upstream) {
    return NextResponse.json({ error: "Team has no logo" }, { status: 404 });
  }

  const edge = edgeCache();
  if (edge) {
    try {
      const hit = await edge.match(request);
      if (hit) return hit;
    } catch {
      // Cache API unavailable (e.g. local dev): fall through to origin fetch.
    }
  }
  const memHit = memoryCache.get(espnId);
  if (memHit) {
    return new NextResponse(memHit.body, {
      status: 200,
      headers: { "Content-Type": memHit.contentType, "Cache-Control": CACHE_CONTROL },
    });
  }

  let upstreamRes: Response;
  try {
    upstreamRes = await fetch(upstream, {
      headers: { "User-Agent": UA, Accept: "image/png" },
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    return NextResponse.json({ error: "Logo fetch failed" }, { status: 502 });
  }
  if (!upstreamRes.ok) {
    return NextResponse.json({ error: "Logo fetch failed" }, { status: 502 });
  }

  const body = await upstreamRes.arrayBuffer();
  const contentType = upstreamRes.headers.get("content-type") ?? "image/png";
  const headers = { "Content-Type": contentType, "Cache-Control": CACHE_CONTROL };
  memoryCache.set(espnId, { body, contentType });

  const response = new NextResponse(body, { status: 200, headers });
  if (edge) {
    try {
      await edge.put(request, response.clone());
    } catch {
      // Best-effort edge cache only.
    }
  }
  return response;
}
