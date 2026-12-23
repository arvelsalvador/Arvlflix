import { NextRequest, NextResponse } from "next/server";
import {
  rewriteM3u8Playlist,
  validatePublicStreamUrl,
} from "@/lib/sportsStreamHealth";

export const dynamic = "force-dynamic";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const UPSTREAM_TIMEOUT_MS = 8_000;

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Cache-Control": "no-store",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get("url");
  const target = validatePublicStreamUrl(rawUrl);
  if (!target) {
    return NextResponse.json(
      { error: "Invalid or unsupported stream URL" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  try {
    const upstream = await fetch(target.toString(), {
      method: "GET",
      headers: {
        "User-Agent": UA,
        Accept: "*/*",
      },
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: `Upstream stream returned HTTP ${upstream.status}` },
        { status: upstream.status >= 400 && upstream.status < 500 ? 502 : 502, headers: CORS_HEADERS }
      );
    }

    const finalUrl = upstream.url || target.toString();
    const contentType = (upstream.headers.get("content-type") ?? "").toLowerCase();
    const looksLikePlaylist =
      contentType.includes("mpegurl") ||
      /\.m3u8(\?|$)/i.test(finalUrl);

    if (looksLikePlaylist) {
      const text = await upstream.text();
      if (!text.trimStart().startsWith("#EXTM3U")) {
        return NextResponse.json(
          { error: "Upstream response is not a valid HLS playlist" },
          { status: 502, headers: CORS_HEADERS }
        );
      }
      const rewritten = rewriteM3u8Playlist(text, finalUrl, "/api/sports/hls?url=");
      return new NextResponse(rewritten, {
        status: 200,
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "application/vnd.apple.mpegurl; charset=utf-8",
        },
      });
    }

    return new NextResponse(upstream.body, {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": contentType || "video/mp2t",
      },
    });
  } catch (err) {
    const isTimeout =
      err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
    return NextResponse.json(
      { error: isTimeout ? "Upstream stream timed out" : "Upstream stream unreachable" },
      { status: isTimeout ? 504 : 502, headers: CORS_HEADERS }
    );
  }
}
