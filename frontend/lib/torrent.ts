import type { Movie, Torrent } from "@/types/movie";

export function formatSpeed(bytesPerSec: number): string {
  if (bytesPerSec >= 1024 * 1024) {
    return `${(bytesPerSec / (1024 * 1024)).toFixed(2)} MB/s`;
  }
  if (bytesPerSec >= 1024) {
    return `${(bytesPerSec / 1024).toFixed(0)} KB/s`;
  }
  return `${bytesPerSec} B/s`;
}

export function formatRuntime(minutes?: number): string {
  if (!minutes || minutes <= 0) return "";
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return `${mins}m`;
  return `${hours}h ${String(mins).padStart(2, "0")}m`;
}

function isDirectTorrentUrl(torrent: Torrent): boolean {
  return Boolean(torrent.url && /^https?:\/\//i.test(torrent.url));
}

function isFallbackProvider(torrent: Torrent): boolean {
  const type = (torrent.type || "").toLowerCase();
  return type === "tpb" || type === "piratebay" || type === "nyaa";
}

/**
 * Order torrents from fastest/most reliable to fallback:
 * 1) Well-seeded direct .torrent releases from primary source (YTS: guaranteed H.264/AAC MP4, <1s metadata)
 *    with 720p preferred first for fastest startup
 * 2) Well-seeded fallback sources (TPB browser-codec-ranked, Nyaa)
 * 3) Any remaining low-seed torrents
 */
export function rankTorrentsForStreaming(torrents?: Torrent[]): Torrent[] {
  if (!torrents?.length) return [];

  // Dedupe by lowercase hash (or url) first, preserving provider priority
  const seen = new Set<string>();
  const unique: Torrent[] = [];
  for (const t of torrents) {
    const key = (t.hash || t.url || "").toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(t);
  }

  const primaryWellSeeded: Torrent[] = [];
  const fallbackWellSeeded: Torrent[] = [];
  const lowSeeded: Torrent[] = [];

  for (const t of unique) {
    const seeds = t.seeds ?? 0;
    if (seeds >= 10 && !isFallbackProvider(t) && isDirectTorrentUrl(t)) {
      primaryWellSeeded.push(t);
    } else if (seeds > 0 && isFallbackProvider(t)) {
      fallbackWellSeeded.push(t);
    } else {
      lowSeeded.push(t);
    }
  }

  // Sort primary (YTS) by highest seeds, preferring 720p first for fast startup
  primaryWellSeeded.sort((a, b) => (b.seeds ?? 0) - (a.seeds ?? 0));
  const fastPrimary720p = primaryWellSeeded.find((t) => t.quality === "720p");
  const orderedPrimary = fastPrimary720p
    ? [fastPrimary720p, ...primaryWellSeeded.filter((t) => t !== fastPrimary720p)]
    : primaryWellSeeded;

  // Keep fallback torrents in their provider-scored order (TPB already scores H.264/MP4/VIP above x265/DTS),
  // only nudging a well-seeded TPB/Nyaa ahead of dead/0-seed ones.
  lowSeeded.sort((a, b) => (b.seeds ?? 0) - (a.seeds ?? 0));

  return [...orderedPrimary, ...fallbackWellSeeded, ...lowSeeded];
}

/**
 * Pick the fastest torrent to stream: prefer 720p (smaller, starts faster)
 * with the most seeders, otherwise fall back to the highest-seeded torrent.
 */
export function pickBestTorrent(torrents?: Torrent[]): Torrent | undefined {
  return rankTorrentsForStreaming(torrents)[0];
}

export function getMagnetLink(movie: Movie, torrent: Torrent): string {
  if (torrent.url?.startsWith("magnet:")) {
    return torrent.url;
  }
  const title = movie.title_english || movie.title || "movie";
  if (torrent.hash) {
    return `magnet:?xt=urn:btih:${torrent.hash}&dn=${encodeURIComponent(title)}`;
  }
  return torrent.url;
}

/**
 * Return the direct HTTP(S) .torrent download URL when available (YTS / Nyaa),
 * so the backend can fetch metadata in <1s without waiting for magnet peer handshakes.
 */
export function getTorrentDownloadUrl(torrent: Torrent): string | undefined {
  if (torrent.url && /^https?:\/\//i.test(torrent.url)) {
    return torrent.url;
  }
  return undefined;
}

const QUALITY_ORDER: Record<string, number> = {
  "2160p": 1,
  "4k": 1,
  "1080p": 2,
  "720p": 3,
  "480p": 4,
  "3d": 5,
};

function getQualityRank(quality?: string): number {
  if (!quality) return 99;
  const key = quality.trim().toLowerCase();
  return QUALITY_ORDER[key] ?? 50;
}

/**
 * Deduplicate and sort torrents for the download menu:
 * highest resolution first (2160p -> 1080p -> 720p -> 480p -> 3D -> other),
 * preferring direct .torrent URLs and higher seeder counts within the same quality.
 */
export function getDownloadableTorrents(torrents?: Torrent[]): Torrent[] {
  if (!torrents?.length) return [];

  const seen = new Set<string>();
  const unique: Torrent[] = [];
  for (const t of torrents) {
    const key = (t.hash || t.url || "").toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(t);
  }

  return unique.sort((a, b) => {
    const qDiff = getQualityRank(a.quality) - getQualityRank(b.quality);
    if (qDiff !== 0) return qDiff;

    const aDirect = isDirectTorrentUrl(a) ? 1 : 0;
    const bDirect = isDirectTorrentUrl(b) ? 1 : 0;
    if (aDirect !== bDirect) return bDirect - aDirect;

    return (b.seeds ?? 0) - (a.seeds ?? 0);
  });
}
