import { NextRequest, NextResponse } from "next/server";
import { probeStreamUrl, type StreamProbeResult } from "@/lib/sportsStreamHealth";

export const dynamic = "force-dynamic";

const MAX_PROBE_STREAMS = 12;

interface ProbeInputStream {
  url?: unknown;
  is_hls?: unknown;
}

export async function POST(request: NextRequest) {
  let body: { streams?: ProbeInputStream[] };
  try {
    body = (await request.json()) as { streams?: ProbeInputStream[] };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const rawList = Array.isArray(body?.streams) ? body.streams : [];
  const items = rawList
    .filter((s): s is { url: string; is_hls?: boolean } => typeof s?.url === "string" && s.url.trim().length > 0)
    .slice(0, MAX_PROBE_STREAMS);

  if (items.length === 0) {
    return NextResponse.json({ results: {} });
  }

  const settled = await Promise.all(
    items.map((item) => {
      const isHls = Boolean(item.is_hls) || /\.m3u8(\?|$)/i.test(item.url);
      return probeStreamUrl(item.url, isHls ? "hls" : "embed");
    })
  );

  const results: Record<string, StreamProbeResult> = {};
  for (const res of settled) {
    results[res.url] = res;
  }

  return NextResponse.json(
    { results },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
