import type { Torrent } from "@/types/movie";

const DEFAULT_TRACKERS = [
  "udp://tracker.opentrackr.org:1337/announce",
  "udp://open.stealth.si:80/announce",
  "udp://tracker.torrent.eu.org:451/announce",
  "udp://open.demonii.com:1337/announce",
  "udp://exodus.desync.com:6969/announce",
  "http://tracker.opentrackr.org:1337/announce",
];

const UNPLAYABLE_MOVIE_RE = /\b(3d|sbs|hsbs|remux)\b/i;

const CAM_QUALITY_RE =
  /\b(cam|camrip|hd-?cam|hq-?cam|ts|telesync|hd-?ts|tc|hd-?tc|telecine|dvdscr|screener|workprint|pre-?dvd|r5|1xbet|parimatch|korsub|hcsub|clean\s*audio)\b/i;

const FOREIGN_ONLY_RE =
  /\b(rus|russian|ukr|ukrainian|ita|italian|french|vff|truefrench|german|spanish|castellano|latino|hindi|tamil|telugu|polish|turkish)\b/i;

interface TorrentioStreamItem {
  name?: string;
  title?: string;
  infoHash?: string;
  fileIdx?: number;
  sources?: string[];
  behaviorHints?: {
    filename?: string;
  };
}

function buildMagnet(hash: string, title: string, sources?: string[]): string {
  const trackers = new Set<string>(DEFAULT_TRACKERS);
  if (Array.isArray(sources)) {
    for (const src of sources) {
      if (typeof src === "string" && src.startsWith("tracker:")) {
        trackers.add(src.slice("tracker:".length));
        if (trackers.size >= 12) break;
      }
    }
  }
  const params = [`xt=urn:btih:${hash}`, `dn=${encodeURIComponent(title)}`];
  for (const tr of trackers) {
    params.push(`tr=${encodeURIComponent(tr)}`);
  }
  return `magnet:?${params.join("&")}`;
}

function parseSizeToBytes(raw: string): number {
  const m = raw.match(/💾\s*([\d.]+)\s*(TB|GB|MB|KB)/i);
  if (!m) return 0;
  const val = Number.parseFloat(m[1]);
  if (!Number.isFinite(val)) return 0;
  const unit = m[2].toUpperCase();
  if (unit === "TB") return val * 1024 ** 4;
  if (unit === "GB") return val * 1024 ** 3;
  if (unit === "MB") return val * 1024 ** 2;
  if (unit === "KB") return val * 1024;
  return val;
}

function extractSizeLabel(raw: string): string | undefined {
  const m = raw.match(/💾\s*([\d.]+\s*(?:TB|GB|MB|KB))/i);
  return m ? m[1].trim() : undefined;
}

function extractQuality(text: string): string {
  if (CAM_QUALITY_RE.test(text)) return "CAM";
  if (/\b(2160p|4k|uhd)\b/i.test(text)) return "2160p";
  if (/\b1080p\b/i.test(text)) return "1080p";
  if (/\b720p\b/i.test(text)) return "720p";
  if (/\b480p\b/i.test(text)) return "480p";
  return "HD";
}

function isForeignOnly(title: string): boolean {
  if (!FOREIGN_ONLY_RE.test(title)) return false;
  if (/\b(eng|english|multi|dual)\b|🇬🇧|🇺🇸/i.test(title)) return false;
  return true;
}

function scoreMovieStream(
  meta: string,
  quality: string,
  seeds: number,
  sizeBytes: number
): number {
  let score = Math.min(seeds, 300);

  if (/\.(mp4|m4v)\b|\bmp4\b/i.test(meta)) score += 60;
  else if (/\.mkv\b|\bmkv\b/i.test(meta)) score -= 10;

  if (/\b(x264|h\.?264|avc)\b/i.test(meta)) score += 45;
  else if (/\b(x265|h\.?265|hevc|av1|10bit|dv|dolby\s*vision)\b/i.test(meta)) score -= 50;

  if (/\b(aac|aac2\.0|aac5\.1)\b/i.test(meta)) score += 25;
  else if (/\b(dts|truehd|atmos)\b/i.test(meta)) score -= 20;

  if (quality === "1080p") score += 35;
  else if (quality === "720p") score += 25;
  else if (quality === "2160p") score += 10;
  else if (quality === "CAM") score -= 45;

  // Prefer stream-friendly file sizes (< 6 GB) over huge 25 GB+ rips
  const gb = sizeBytes / 1024 ** 3;
  if (gb > 0 && gb <= 3.5) score += 25;
  else if (gb > 3.5 && gb <= 8) score += 10;
  else if (gb > 12) score -= 40;

  return score;
}

/**
 * Fetch movie torrents by exact IMDb ID via Torrentio (aggregates 1337x, RARBG,
 * TorrentGalaxy, YTS, Kickass, Nyaa, etc.) and rank for fast browser streaming.
 */
export async function fetchTorrentioMovieTorrents(
  imdbCode?: string | null,
  limit = 6
): Promise<Torrent[]> {
  const id = (imdbCode || "").trim().toLowerCase();
  if (!/^tt\d{5,9}$/i.test(id)) return [];

  try {
    const res = await fetch(
      `https://torrentio.strem.fun/stream/movie/${encodeURIComponent(id)}.json`,
      {
        headers: { "User-Agent": "ArvlFlix/1.0" },
        signal: AbortSignal.timeout(3500),
        cache: "no-store",
      }
    );
    if (!res.ok) return [];

    const data = (await res.json()) as { streams?: TorrentioStreamItem[] };
    const seenHashes = new Set<string>();
    const candidates: Array<{ torrent: Torrent; score: number }> = [];

    for (const s of data.streams ?? []) {
      const hash = (s.infoHash || "").trim().toLowerCase();
      if (!hash || seenHashes.has(hash) || !s.title) continue;

      const lines = s.title
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);
      const releaseTitle = lines[0] ?? "";
      const fileName = (s.behaviorHints?.filename || "").trim();
      const meta = `${releaseTitle} ${fileName} ${s.name ?? ""}`;

      if (UNPLAYABLE_MOVIE_RE.test(meta)) continue;
      if (isForeignOnly(s.title)) continue;

      const seeds = Number(s.title.match(/👤\s*(\d+)/)?.[1] ?? 0);
      if (seeds <= 0) continue;

      const sizeBytes = parseSizeToBytes(s.title);
      // Skip massive >20 GB rips that buffer heavily over WebTorrent
      if (sizeBytes > 20 * 1024 ** 3) continue;

      const quality = extractQuality(meta);
      if (quality === "2160p" && seeds < 20) continue;

      seenHashes.add(hash);
      const displayTitle = fileName
        ? fileName.replace(/^.*[/\\]/, "")
        : releaseTitle;

      const torrent: Torrent = {
        hash,
        quality,
        type: "torrentio",
        size: extractSizeLabel(s.title),
        seeds,
        peers: 0,
        url: buildMagnet(hash, displayTitle || id, s.sources),
        title: displayTitle || releaseTitle,
      };

      candidates.push({
        torrent,
        score: scoreMovieStream(meta, quality, seeds, sizeBytes),
      });
    }

    candidates.sort((a, b) => b.score - a.score);
    return candidates.slice(0, limit).map((c) => c.torrent);
  } catch {
    return [];
  }
}
