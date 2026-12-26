import type { Movie, Torrent } from "@/types/movie";
import type { SeriesShow, SeriesTorrent } from "@/types/series";
import type { AnimeShow, AnimeTorrent } from "@/types/anime";
import type { SportplusEmbedStream, SportplusFixture } from "@/lib/sportplus";

export type ResolutionTier = "CAM" | "HD" | "4K";
export type ResolutionLabel =
  | ResolutionTier
  | "CAM/HD"
  | "CAM/4K"
  | "HD/CAM"
  | "HD/4K"
  | "4K/CAM"
  | "4K/HD";

export interface ResolutionSources {
  torrent: ResolutionTier | null;
  embedded: ResolutionTier | null;
  label: ResolutionLabel | null;
}

export interface MovieResolutionOptions {
  /**
   * Explicit live embedded stream tier from the player.
   * Pass `null` when embed servers have no streaming sources available.
   */
  embeddedResolution?: ResolutionTier | null;
}

export interface ShowResolutionOptions {
  torrents?: readonly Pick<SeriesTorrent | AnimeTorrent, "quality" | "title">[] | null;
  embeddedResolution?: ResolutionTier | null;
}

const CAM_RE =
  /\b(cam|camrip|hd-?cam|hq-?cam|ts|hd-?ts|telesync|tc|hd-?tc|telecine|workprint|scr|dvdscr|screener|pre-?dvd|r5|1xbet|parimatch|korsub|hcsub|clean\s*audio)\b/i;
const FOUR_K_RE = /\b(2160p?|4k|uhd|ultra\s*hd)\b/i;
const HD_RE =
  /\b(1080p?|720p?|fhd|full\s*hd|hd|bluray|blu-ray|web-?dl|webrip|web|hdtv|hdrip)\b/i;
const VERIFIED_DIGITAL_RELEASE_RE =
  /\b(web-?dl|webrip|bluray|blu-ray|bdrip|brrip|hdrip|remux)\b/i;

const TIER_RANK: Record<ResolutionTier, number> = {
  CAM: 1,
  HD: 2,
  "4K": 3,
};

/**
 * Parse a single quality/release label into a normalized badge tier.
 * Checks CAM before 4K and HD so labels like "HDCAM 1080p" classify as CAM,
 * and distinguishes 4K (2160p/4K/UHD) from HD (1080p/720p/WEB-DL/BluRay).
 */
export function parseResolutionTier(raw?: string | null): ResolutionTier | null {
  if (!raw || typeof raw !== "string") return null;
  const text = raw.trim();
  if (!text) return null;
  if (CAM_RE.test(text)) return "CAM";
  if (FOUR_K_RE.test(text)) return "4K";
  if (HD_RE.test(text)) return "HD";
  return null;
}

/**
 * Combine Torrent and Embedded resolution tiers into a single display label
 * (`Torrent/Embedded`). Deduplicates matching tiers (HD/HD -> HD, 4K/4K -> 4K)
 * and omits whichever source is unavailable.
 */
export function formatDualResolution(
  torrentTier?: ResolutionTier | null,
  embeddedTier?: ResolutionTier | null
): ResolutionLabel | null {
  const torrent = torrentTier ?? null;
  const embedded = embeddedTier ?? null;
  if (!torrent && !embedded) return null;
  if (!torrent) return embedded;
  if (!embedded) return torrent;
  if (torrent === embedded) return torrent;
  return `${torrent}/${embedded}` as ResolutionLabel;
}

export function formatResolutionTooltip(sources: ResolutionSources): string {
  if (!sources.label) return "";
  if (sources.torrent && sources.embedded) {
    return sources.torrent === sources.embedded
      ? `${sources.label} quality (Torrent & Embedded)`
      : `Torrent: ${sources.torrent} / Embedded: ${sources.embedded}`;
  }
  if (sources.torrent) return `${sources.torrent} quality (Torrent)`;
  if (sources.embedded) return `${sources.embedded} quality (Embedded)`;
  return `${sources.label} quality`;
}

function splitDualQuality(raw?: string | null): {
  torrent: ResolutionTier | null;
  embedded: ResolutionTier | null;
  isDual: boolean;
} {
  if (!raw || typeof raw !== "string" || !raw.includes("/")) {
    return { torrent: null, embedded: null, isDual: false };
  }
  const segments = raw.split("/");
  if (segments.length < 2) {
    return { torrent: null, embedded: null, isDual: false };
  }
  const left = parseResolutionTier(segments[0]);
  const right = parseResolutionTier(segments[1]);
  if (!left && !right) {
    return { torrent: null, embedded: null, isDual: false };
  }
  return { torrent: left, embedded: right, isDual: true };
}

/**
 * Parse either a single resolution string (`1080p`, `2160p`, `CAM`) or a
 * dual-source label (`HD/4K`, `CAM/HD`, `HD/HD` -> `HD`, `4K/4K` -> `4K`).
 */
export function parseResolutionLabel(raw?: string | null): ResolutionLabel | null {
  if (!raw || typeof raw !== "string") return null;
  const text = raw.trim();
  if (!text) return null;
  const dual = splitDualQuality(text);
  if (dual.isDual) {
    return formatDualResolution(dual.torrent, dual.embedded);
  }
  return parseResolutionTier(text);
}

/**
 * True when a resolution label represents a CAM-only embedded/title source.
 * Dual labels where the embedded source is already HD/4K (e.g. `CAM/HD`)
 * return false because the embedded player has a non-CAM stream.
 */
export function isCamResolution(raw?: string | null): boolean {
  if (!raw || typeof raw !== "string") return false;
  const dual = splitDualQuality(raw);
  if (dual.isDual) {
    return dual.embedded === "CAM" || (dual.embedded === null && dual.torrent === "CAM");
  }
  return parseResolutionTier(raw) === "CAM";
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
 * Returns the highest verified non-CAM digital/disc resolution (`4K` or `HD`)
 * among torrents (WEB-DL, WEBRip, BluRay, YTS, etc.). Prevents mislabeled or
 * upscaled Torrentio/PirateBay "1080p"/"HD" CAM rips from overriding TMDB's CAM tag.
 */
export function resolveVerifiedDigitalTorrentsResolution(
  torrents?: readonly Pick<Torrent, "quality" | "type" | "title">[] | null
): "HD" | "4K" | null {
  if (!Array.isArray(torrents) || torrents.length === 0) return null;
  const verifiedTiers: (ResolutionTier | null)[] = torrents.map((t) => {
    const combined = `${t?.quality ?? ""} ${t?.type ?? ""} ${t?.title ?? ""}`.trim();
    if (!combined || CAM_RE.test(combined)) return null;
    const tier = parseResolutionTier(combined);
    if (tier !== "HD" && tier !== "4K") return null;
    const typeLower = (t?.type ?? "").trim().toLowerCase();
    if (typeLower === "yts" || typeLower === "bluray" || typeLower === "web") {
      return tier;
    }
    return VERIFIED_DIGITAL_RELEASE_RE.test(combined) ? tier : null;
  });
  const best = pickHighestTier(verifiedTiers);
  return best === "HD" || best === "4K" ? best : null;
}

export function hasVerifiedNonCamHdTorrent(
  torrents?: readonly Pick<Torrent, "quality" | "type" | "title">[] | null
): boolean {
  return resolveVerifiedDigitalTorrentsResolution(torrents) !== null;
}

function parseExplicitEmbeddedField(raw?: string): ResolutionTier | null | undefined {
  if (raw === undefined) return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.toLowerCase() === "none") return null;
  return parseResolutionTier(trimmed);
}

export function resolveMovieResolutionSources(
  movie?: Pick<
    Movie,
    "quality" | "torrents" | "torrent_quality" | "embedded_quality"
  > | null,
  options?: MovieResolutionOptions
): ResolutionSources {
  if (!movie) {
    return { torrent: null, embedded: null, label: null };
  }

  const dualQuality = splitDualQuality(movie.quality);
  const singleExplicit = dualQuality.isDual ? null : parseResolutionTier(movie.quality);
  const hasLiveEmbeddedOverride =
    options !== undefined && "embeddedResolution" in options;
  const fieldEmbedded = parseExplicitEmbeddedField(movie.embedded_quality);

  const isTmdbCam =
    singleExplicit === "CAM" ||
    (!hasLiveEmbeddedOverride && fieldEmbedded === "CAM");

  const hasTorrents = Array.isArray(movie.torrents) && movie.torrents.length > 0;
  const verifiedDigitalTorrent = hasTorrents
    ? resolveVerifiedDigitalTorrentsResolution(movie.torrents)
    : null;

  let torrent: ResolutionTier | null = null;
  if (hasTorrents) {
    if (isTmdbCam) {
      torrent = verifiedDigitalTorrent ?? "CAM";
    } else {
      torrent = resolveTorrentsResolution(movie.torrents);
    }
  } else if (movie.torrent_quality !== undefined) {
    torrent = parseResolutionTier(movie.torrent_quality);
  } else if (dualQuality.isDual) {
    torrent = dualQuality.torrent;
  }

  let embedded: ResolutionTier | null = null;
  if (hasLiveEmbeddedOverride) {
    embedded = options?.embeddedResolution ?? null;
  } else if (fieldEmbedded !== undefined) {
    if (fieldEmbedded === "CAM" && verifiedDigitalTorrent) {
      embedded = null;
    } else {
      embedded = fieldEmbedded;
    }
  } else if (dualQuality.isDual) {
    embedded = dualQuality.embedded;
  } else if (singleExplicit === "CAM") {
    embedded = verifiedDigitalTorrent ? null : "CAM";
  } else if (singleExplicit) {
    // If quality came solely from torrent_quality (e.g. YTS catalog enrichment),
    // don't fabricate an embedded tier when embedded hasn't been checked yet.
    const explicitTorrentField = parseResolutionTier(movie.torrent_quality);
    if (!explicitTorrentField || explicitTorrentField !== singleExplicit) {
      embedded = singleExplicit;
    }
  }

  return {
    torrent,
    embedded,
    label: formatDualResolution(torrent, embedded),
  };
}

export function resolveMovieResolution(
  movie?: Pick<
    Movie,
    "quality" | "torrents" | "torrent_quality" | "embedded_quality"
  > | null,
  options?: MovieResolutionOptions
): ResolutionLabel | null {
  return resolveMovieResolutionSources(movie, options).label;
}

export function resolveSeriesResolutionSources(
  show?: Pick<
    SeriesShow,
    "quality" | "torrent_quality" | "embedded_quality"
  > | null,
  options?: ShowResolutionOptions
): ResolutionSources {
  if (!show) {
    return { torrent: null, embedded: null, label: null };
  }

  const dualQuality = splitDualQuality(show.quality);
  const singleExplicit = dualQuality.isDual ? null : parseResolutionTier(show.quality);
  const hasLiveEmbeddedOverride =
    options !== undefined && "embeddedResolution" in options;
  const fieldEmbedded = parseExplicitEmbeddedField(show.embedded_quality);

  const hasTorrents = Array.isArray(options?.torrents) && options.torrents.length > 0;
  const torrent: ResolutionTier | null = hasTorrents
    ? pickHighestTier(
        options!.torrents!.map((t) =>
          parseResolutionTier(`${t?.quality ?? ""} ${t?.title ?? ""}`)
        )
      )
    : show.torrent_quality !== undefined
      ? parseResolutionTier(show.torrent_quality)
      : dualQuality.isDual
        ? dualQuality.torrent
        : null;

  let embedded: ResolutionTier | null = null;
  if (hasLiveEmbeddedOverride) {
    embedded = options?.embeddedResolution ?? null;
  } else if (fieldEmbedded !== undefined) {
    embedded = fieldEmbedded;
  } else if (dualQuality.isDual) {
    embedded = dualQuality.embedded;
  } else if (singleExplicit) {
    embedded = singleExplicit;
  }

  return {
    torrent,
    embedded,
    label: formatDualResolution(torrent, embedded),
  };
}

export function resolveSeriesResolution(
  show?: Pick<
    SeriesShow,
    "quality" | "torrent_quality" | "embedded_quality"
  > | null,
  options?: ShowResolutionOptions
): ResolutionLabel | null {
  return resolveSeriesResolutionSources(show, options).label;
}

export function resolveAnimeResolutionSources(
  show?: Pick<
    AnimeShow,
    "quality" | "torrent_quality" | "embedded_quality"
  > | null,
  options?: ShowResolutionOptions
): ResolutionSources {
  return resolveSeriesResolutionSources(show, options);
}

export function resolveAnimeResolution(
  show?: Pick<
    AnimeShow,
    "quality" | "torrent_quality" | "embedded_quality"
  > | null,
  options?: ShowResolutionOptions
): ResolutionLabel | null {
  return resolveAnimeResolutionSources(show, options).label;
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
