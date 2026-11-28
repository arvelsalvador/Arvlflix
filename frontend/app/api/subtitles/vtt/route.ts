import { NextResponse } from "next/server";
import { convertSrtToVtt } from "@/lib/subtitles";

const REQUEST_TIMEOUT_MS = 10_000;

const ALLOWED_HOST_SUFFIXES = [
  ".strem.io",
  "strem.io",
  ".opensubtitles.org",
  "opensubtitles.org",
  ".opensubtitles.com",
  "opensubtitles.com",
];

function isAllowedSubtitleUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_HOST_SUFFIXES.some(
      (suffix) => host === suffix || host.endsWith(suffix)
    );
  } catch {
    return false;
  }
}

function decodeSubtitleBytes(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  try {
    // Try strict UTF-8 first
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    // Fallback to Windows-1252 / Latin-1 for older SRT files
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const targetUrl = searchParams.get("url")?.trim();
  const offsetParam = Number.parseFloat(searchParams.get("offset") || "0");
  const offsetSeconds = Number.isFinite(offsetParam) ? offsetParam : 0;

  if (!targetUrl || !isAllowedSubtitleUrl(targetUrl)) {
    return NextResponse.json(
      { error: "Invalid or unsupported subtitle URL." },
      { status: 400 }
    );
  }

  try {
    const res = await fetch(targetUrl, {
      headers: { "User-Agent": "ArvlFlix/1.0" },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `Subtitle source returned HTTP ${res.status}.` },
        { status: 502 }
      );
    }

    const arrayBuf = await res.arrayBuffer();
    const rawText = decodeSubtitleBytes(arrayBuf);
    const vtt = convertSrtToVtt(rawText, offsetSeconds);

    return new NextResponse(vtt, {
      status: 200,
      headers: {
        "Content-Type": "text/vtt; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch subtitle file." },
      { status: 502 }
    );
  }
}
