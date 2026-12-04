import type { AnimeTorrent } from "@/types/anime";
import type { Torrent } from "@/types/movie";

const NYAA_RSS_BASE = "https://nyaa.si/?page=rss";
const REQUEST_TIMEOUT_MS = 9000;

const NYAA_TRACKERS = [
  "http://nyaa.tracker.wf:7777/announce",
  "udp://tracker.opentrackr.org:1337/announce",
  "udp://open.stealth.si:80/announce",
  "udp://tracker.torrent.eu.org:451/announce",
  "udp://exodus.desync.com:6969/announce",
  "udp://open.demonii.com:1337/announce",
  "udp://explodie.org:6969/announce",
  "udp://p4p.arenabg.com:1337/announce",
];

function parseSizeToMiB(sizeText: string): number {
  const match = /([\d.]+)\s*(KiB|MiB|GiB|KB|MB|GB)/i.exec(sizeText);
  if (!match) return 0;
  const value = Number.parseFloat(match[1]);
  if (!Number.isFinite(value)) return 0;
  const unit = match[2].toUpperCase();
  if (unit.startsWith("G")) return value * 1024;
  if (unit.startsWith("K")) return value / 1024;
  return value;
}

/**
 * Score an anime release for fast browser streaming:
 * - Rewards active seeders (capped so massive dead/remux packs don't overshadow fast streams)
 * - Rewards browser-friendly H.264/MP4 & 720p/1080p releases
 * - Penalizes 10-bit HEVC/x265 & giant Blu-ray REMUXes that buffer slowly or lose audio in Chrome
 */
export function scoreAnimeTorrent(t: AnimeTorrent): number {
  if (t.seeds <= 0) return -1000;
  let score = Math.min(t.seeds, 150) * 2;
  if (t.isMp4Preferred) score += 60;
  if (t.quality === "720p") score += 25;
  else if (t.quality === "1080p") score += 18;
  if (/\b(hevc|x265|h\.?265|10[- ]?bit)\b/i.test(t.title)) score -= 35;
  if (/\b(remux|bdmv|flac)\b/i.test(t.title)) score -= 45;
  const sizeMiB = parseSizeToMiB(t.size);
  // Single-episode sweet spot (120 MB – 1.5 GB) starts fastest
  if (!t.isBatch && sizeMiB > 0 && sizeMiB <= 1500) score += 20;
  return score;
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .trim();
}

function readTag(block: string, tag: string): string {
  const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`<${escaped}[^>]*>([\\s\\S]*?)<\\/${escaped}>`, "i").exec(
    block
  );
  return match ? decodeXmlEntities(match[1]) : "";
}

export function extractQuality(title: string): string {
  if (/2160p|4k/i.test(title)) return "2160p";
  if (/1080p/i.test(title)) return "1080p";
  if (/720p/i.test(title)) return "720p";
  if (/480p/i.test(title)) return "480p";
  return "HD";
}

function buildMagnet(infoHash: string, title: string): string {
  const dn = encodeURIComponent(title);
  const tr = NYAA_TRACKERS.map((t) => `&tr=${encodeURIComponent(t)}`).join("");
  return `magnet:?xt=urn:btih:${infoHash}&dn=${dn}${tr}`;
}

/**
 * Detect episode number from common anime release naming conventions:
 *  - "S01E12", "E12", "EP12", "Episode 12"
 *  - "[SubGroup] Show Title - 12 [1080p]"
 */
export function parseEpisodeNumber(title: string): {
  episode: number | null;
  isBatch: boolean;
} {
  const isBatch =
    /\b(batch|complete|season\s*\d+|s\d+\s*-\s*s\d+|\d{1,3}\s*[-~]\s*\d{1,3})\b/i.test(
      title
    ) && !/S\d{1,2}E\d{1,3}/i.test(title);

  if (isBatch) {
    return { episode: null, isBatch: true };
  }

  const patterns = [
    /S\d{1,2}E(\d{1,4})/i,
    /\b(?:EP|Episode)\.?\s*(\d{1,4})\b/i,
    /\s-\s(\d{1,4})(?:\s*v\d)?(?:\s*[\[\(]|\s|$)/,
    /\bE(\d{2,4})\b/,
  ];

  for (const regex of patterns) {
    const match = regex.exec(title);
    if (match) {
      const num = Number.parseInt(match[1], 10);
      if (Number.isFinite(num) && num > 0 && num < 3000) {
        return { episode: num, isBatch: false };
      }
    }
  }

  return { episode: null, isBatch: false };
}

export interface NyaaSearchOptions {
  query: string;
  /** Nyaa category: "1_2" = Anime English-translated, "0_0" = All categories */
  category?: string;
  limit?: number;
}

export async function searchNyaaRss({
  query,
  category = "1_2",
  limit = 40,
}: NyaaSearchOptions): Promise<AnimeTorrent[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const params = new URLSearchParams({
    q: trimmed,
    c: category,
    f: "0",
    s: "seeders",
    o: "desc",
  });

  try {
    const res = await fetch(`${NYAA_RSS_BASE}&${params.toString()}`, {
      headers: { "User-Agent": "ArvlFlix/1.0" },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
    });

    if (!res.ok) return [];
    const xml = await res.text();
    if (!xml.includes("<item>")) return [];

    const items = xml.match(/<item>[\s\S]*?<\/item>/gi) ?? [];
    const seen = new Set<string>();
    const results: AnimeTorrent[] = [];

    for (const block of items) {
      const title = readTag(block, "title");
      const infoHash = readTag(block, "nyaa:infoHash").toLowerCase();
      if (!title || !infoHash || seen.has(infoHash)) continue;
      // Skip non-video entries (soundtracks, manga, previews)
      if (/\b(ost|soundtrack|manga|ncop|nced|pv\d*)\b/i.test(title)) continue;

      const link = readTag(block, "link");
      const torrentUrl = /\.torrent(\?|$)/i.test(link) ? link : undefined;
      const seeds = Number.parseInt(readTag(block, "nyaa:seeders"), 10) || 0;
      const leechers =
        Number.parseInt(readTag(block, "nyaa:leechers"), 10) || 0;
      const size = readTag(block, "nyaa:size");
      const pubDate = readTag(block, "pubDate");
      const { episode, isBatch } = parseEpisodeNumber(title);
      const isMp4Preferred =
        /\.mp4\b|\bmp4\b/i.test(title) && !/\b(hevc|x265|h265|10bit)\b/i.test(title);

      seen.add(infoHash);
      results.push({
        id: infoHash,
        title,
        infoHash,
        magnet_url: buildMagnet(infoHash, title),
        torrent_url: torrentUrl,
        quality: extractQuality(title),
        seeds,
        leechers,
        size,
        episode,
        isBatch,
        isMp4Preferred,
        pubDate: pubDate || undefined,
      });

      if (results.length >= limit) break;
    }

    // Rank for fast browser streaming (active seeders + browser-friendly codecs + fast startup size)
    return results.sort((a, b) => scoreAnimeTorrent(b) - scoreAnimeTorrent(a));
  } catch {
    return [];
  }
}

/**
 * Search Nyaa across all categories (c=0_0) as a fallback torrent source for movies.
 * Returns normalized YTS-compatible Torrent objects (preserving direct .torrent URLs)
 * so MovieWatchView auto-fallback works seamlessly.
 */
export async function fetchNyaaMovieFallbackTorrents(
  title: string,
  year?: number
): Promise<Torrent[]> {
  const cleanTitle = title.replace(/[:–—\-]+/g, " ").replace(/\s+/g, " ").trim();
  if (!cleanTitle) return [];

  const primaryQuery = year && year > 1900 ? `${cleanTitle} ${year}` : cleanTitle;
  let items = await searchNyaaRss({
    query: primaryQuery,
    category: "0_0",
    limit: 12,
  });

  // If title + year had no seeded matches, try the clean title alone
  if (items.filter((i) => i.seeds > 0 && !i.isBatch).length === 0 && year) {
    items = await searchNyaaRss({
      query: cleanTitle,
      category: "0_0",
      limit: 12,
    });
  }

  return items
    .filter((item) => item.seeds > 0 && !item.isBatch)
    .slice(0, 4)
    .map((item) => ({
      url: item.torrent_url || item.magnet_url,
      hash: item.infoHash,
      quality: item.quality,
      type: "nyaa",
      seeds: item.seeds,
      peers: item.leechers,
      size: item.size,
      date_uploaded: item.pubDate,
    }));
}
