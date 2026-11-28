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

/**
 * Pick the fastest torrent to stream: prefer 720p (smaller, starts faster)
 * with the most seeders, otherwise fall back to the highest-seeded torrent.
 */
export function pickBestTorrent(torrents?: Torrent[]): Torrent | undefined {
  if (!torrents?.length) return undefined;

  const sortedBySeeds = [...torrents].sort(
    (a, b) => (b.seeds ?? 0) - (a.seeds ?? 0)
  );
  const wellSeeded720p = sortedBySeeds.find(
    (t) => t.quality === "720p" && (t.seeds ?? 0) > 0
  );
  return wellSeeded720p ?? sortedBySeeds[0];
}

export function getMagnetLink(movie: Movie, torrent: Torrent): string {
  if (torrent.url?.startsWith("magnet:")) {
    return torrent.url;
  }
  if (torrent.hash) {
    return `magnet:?xt=urn:btih:${torrent.hash}&dn=${encodeURIComponent(movie.title_english)}`;
  }
  return torrent.url;
}
