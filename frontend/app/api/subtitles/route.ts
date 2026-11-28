import { NextResponse } from "next/server";
import {
  normalizeSubtitleLang,
  type SubtitleTrack,
} from "@/lib/subtitles";

const OPENSUBTITLES_V3_BASE = "https://opensubtitles-v3.strem.io";
const REQUEST_TIMEOUT_MS = 8000;

interface OpenSubRawItem {
  id?: string | number;
  url?: string;
  lang?: string;
  SubEncoding?: string;
  subtitleFileName?: string;
  movieReleaseName?: string;
}

interface OpenSubResponse {
  subtitles?: OpenSubRawItem[];
}

const PREFERRED_LANG_ORDER = [
  "en",
  "tl",
  "es",
  "fr",
  "de",
  "pt",
  "it",
  "id",
  "ja",
  "ko",
  "zh",
  "ar",
  "hi",
  "ru",
  "nl",
  "tr",
  "vi",
  "th",
];

function scoreReleaseMatch(
  item: OpenSubRawItem,
  releaseHint: string
): number {
  let score = 0;
  const hay = `${item.movieReleaseName || ""} ${item.subtitleFileName || ""}`.toLowerCase();

  // Prefer non-HI (hearing impaired) tracks slightly unless no other exists
  if (/\b(sdh|hi|hearing)\b/i.test(hay)) score -= 5;
  if (/\b(yts|yify|bluray|brrip|web-?dl|webrip)\b/i.test(hay)) score += 10;

  if (releaseHint) {
    const tokens = releaseHint
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 3);
    for (const token of tokens) {
      if (hay.includes(token)) score += 12;
    }
  }

  return score;
}

function cleanReleaseLabel(item: OpenSubRawItem): string | undefined {
  const raw = (item.movieReleaseName || item.subtitleFileName || "").trim();
  if (!raw) return undefined;
  return raw
    .replace(/\.(srt|vtt)$/i, "")
    .replace(/[_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 48);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const imdb = searchParams.get("imdb")?.trim().toLowerCase();
  const season = searchParams.get("season")?.trim();
  const episode = searchParams.get("episode")?.trim();
  const releaseHint = searchParams.get("release")?.trim() || "";

  if (!imdb || !/^tt\d{5,10}$/i.test(imdb)) {
    return NextResponse.json({ subtitles: [] });
  }

  const endpoint =
    season && episode
      ? `${OPENSUBTITLES_V3_BASE}/subtitles/series/${encodeURIComponent(imdb)}:${encodeURIComponent(season)}:${encodeURIComponent(episode)}.json`
      : `${OPENSUBTITLES_V3_BASE}/subtitles/movie/${encodeURIComponent(imdb)}.json`;

  try {
    const res = await fetch(endpoint, {
      headers: { "User-Agent": "ArvlFlix/1.0" },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json({ subtitles: [] });
    }

    const data = (await res.json()) as OpenSubResponse;
    const rawList = Array.isArray(data?.subtitles) ? data.subtitles : [];

    // Group by normalized language and keep the top synced variants per language
    const byLang = new Map<string, { raw: OpenSubRawItem; score: number }[]>();
    const seenUrls = new Set<string>();

    for (const item of rawList) {
      if (!item.url || !/^https?:\/\//i.test(item.url) || seenUrls.has(item.url)) {
        continue;
      }
      seenUrls.add(item.url);

      const { code } = normalizeSubtitleLang(item.lang);
      const bucket = byLang.get(code) ?? [];
      bucket.push({ raw: item, score: scoreReleaseMatch(item, releaseHint) });
      byLang.set(code, bucket);
    }

    const sortedLangs = Array.from(byLang.keys()).sort((a, b) => {
      const idxA = PREFERRED_LANG_ORDER.indexOf(a);
      const idxB = PREFERRED_LANG_ORDER.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b);
    });

    const tracks: SubtitleTrack[] = [];

    for (const langCode of sortedLangs) {
      const candidates = (byLang.get(langCode) ?? []).sort(
        (a, b) => b.score - a.score
      );
      // Keep up to 4 English options (for quick sync switching) and up to 2 per other language
      const maxPerLang = langCode === "en" ? 4 : 2;
      const top = candidates.slice(0, maxPerLang);

      top.forEach(({ raw }, idx) => {
        const { code, label: langLabel } = normalizeSubtitleLang(raw.lang);
        const releaseName = cleanReleaseLabel(raw);
        const suffix = top.length > 1 ? ` #${idx + 1}` : "";
        tracks.push({
          id: `os_${String(raw.id || `${code}_${idx}`)}`,
          lang: code,
          langLabel,
          label: `${langLabel}${suffix}`,
          url: `/api/subtitles/vtt?url=${encodeURIComponent(raw.url!)}`,
          source: "opensubtitles",
          releaseName,
        });
      });
    }

    return NextResponse.json({ subtitles: tracks });
  } catch {
    return NextResponse.json({ subtitles: [] });
  }
}
