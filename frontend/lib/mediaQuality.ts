import type { Movie, Torrent } from "@/types/movie";
import type { SeriesShow } from "@/types/series";
import type { AnimeShow } from "@/types/anime";
import type { SportplusEmbedStream, SportplusFixture } from "@/lib/sportplus";

export type ResolutionTier = "CAM" | "4K";

const CAM_RE =
  /\b(cam|camrip|hd-?cam|hq-?cam|ts|hd-?ts|telesync|tc|hd-?tc|telecine|workprint|scr|dvdscr|screener|pre-?dvd|r5|1xbet|parimatch|korsub|hcsub|clean\s*audio)\b/i;
const FOUR_K_RE = /\b(2160p?|4k|uhd|ultra\s*hd)\b/i;
const HD_RE =
  /\b(1080p?|720p?|fhd|full\s*hd|hd|bluray|blu-ray|web-?dl|webrip|web|hdtv|hdrip)\b/i;
const VERIFIED_DIGITAL_RELEASE_RE =
  /\b(web-?dl|webrip|bluray|blu-ray|bdrip|brrip|hdrip|remux)\b/i;

const TIER_RANK: Record<ResolutionTier, number> = {
  CAM: 1,
  "4K": 2,
};

/**
 * Parse a single quality/release label into a normalized badge tier.
 * Checks CAM before 4K/HD so labels like "HDCAM 1080p" classify as CAM.
 * Any HD quality maps to 4K since the server defaults to 4K when HD is available.
 */
export function parseResolutionTier(raw?: string | null): ResolutionTier | null {
  if (!raw || typeof raw !== "string") return null;
  const text = raw.trim();
  if (!text) return null;
  if (CAM_RE.test(text)) return "CAM";
  if (FOUR_K_RE.test(text) || HD_RE.test(text)) return "4K";
  return null;
}

function pickHighestTier(tiers: (ResolutionTier | null)[]): ResolutionTier | null {
  let best: ResolutionTier | null = null;
  for (const tier of tiers) {
    if (!tier) continue;
    if (!best || TIER_RANK[tier] > TIER_RANK[best]) {
      best = tier;
    }
  }
  return best;
}

export function resolveTorrentsResolution(
  torrents?: readonly Pick<Torrent, "quality" | "type" | "title">[] | null
): ResolutionTier | null {
  if (!Array.isArray(torrents) || torrents.length === 0) return null;
  return pickHighestTier(
    torrents.map((t) =>
      parseResolutionTier(`${t?.quality ?? ""} ${t?.type ?? ""} ${t?.title ?? ""}`)
    )
  );
}

/**
 * True only when at least one torrent represents a verified non-CAM digital/disc
 * HD/4K release (WEB-DL, WEBRip, BluRay, YTS, etc.). Prevents mislabeled or
 * upscaled Torrentio/PirateBay "1080p"/"HD" CAM rips from overriding TMDB's CAM tag.
 */
export function hasVerifiedNonCamHdTorrent(
  torrents?: readonly Pick<Torrent, "quality" | "type" | "title">[] | null
): boolean {
  if (!Array.isArray(torrents) || torrents.length === 0) return false;
  return torrents.some((t) => {
    const combined = `${t?.quality ?? ""} ${t?.type ?? ""} ${t?.title ?? ""}`.trim();
    if (!combined || CAM_RE.test(combined)) return false;
    const tier = parseResolutionTier(combined);
    if (tier !== "4K") return false;
    const typeLower = (t?.type ?? "").trim().toLowerCase();
    if (typeLower === "yts" || typeLower === "bluray" || typeLower === "web") {
      return true;
    }
    return VERIFIED_DIGITAL_RELEASE_RE.test(combined);
  });
}

export function resolveMovieResolution(
  movie?: Pick<Movie, "quality" | "torrents"> | null
): ResolutionTier | null {
  if (!movie) return null;
  const explicit = parseResolutionTier(movie.quality);
  if (explicit === "CAM") {
    // Only a verified digital/disc HD/4K torrent overrides an explicit CAM tag
    return hasVerifiedNonCamHdTorrent(movie.torrents) ? "4K" : "CAM";
  }
  const fromTorrents = resolveTorrentsResolution(movie.torrents);
  if (fromTorrents === "4K") return "4K";
  if (explicit) return explicit;
  if (fromTorrents) return fromTorrents;
  return "4K";
}

export function resolveSeriesResolution(
  show?: Pick<SeriesShow, "quality"> | null
): ResolutionTier | null {
  if (!show) return null;
  return parseResolutionTier(show.quality) ?? "4K";
}

export function resolveAnimeResolution(
  show?: Pick<AnimeShow, "quality"> | null
): ResolutionTier | null {
  if (!show) return null;
  return parseResolutionTier(show.quality) ?? "4K";
}

export function resolveSportsResolution(
  fixture?: Pick<SportplusFixture, "quality" | "embed_streams"> | null
): ResolutionTier | null {
  if (!fixture) return null;
  const explicit = parseResolutionTier(fixture.quality);
  if (explicit) return explicit;
  const streams: readonly SportplusEmbedStream[] = Array.isArray(fixture.embed_streams)
    ? fixture.embed_streams
    : [];
  if (streams.length === 0) return null;
  return pickHighestTier(
    streams.map((s) => parseResolutionTier(`${s?.quality ?? ""} ${s?.label ?? ""}`))
  );
}

export function extractYearFromDate(value?: string | number | null): number | null {
  if (typeof value === "number") {
    return Number.isInteger(value) && value >= 1900 && value <= 2099 ? value : null;
  }
  if (typeof value !== "string" || !value.trim()) return null;
  const trimmed = value.trim();
  const isoMatch = /^(19\d{2}|20\d{2})\b/.exec(trimmed);
  if (isoMatch) return Number.parseInt(isoMatch[1], 10);
  const parsed = Date.parse(trimmed);
  if (!Number.isNaN(parsed)) {
    const year = new Date(parsed).getUTCFullYear();
    if (year >= 1900 && year <= 2099) return year;
  }
  const anyMatch = /\b(19\d{2}|20\d{2})\b/.exec(trimmed);
  return anyMatch ? Number.parseInt(anyMatch[1], 10) : null;
}
