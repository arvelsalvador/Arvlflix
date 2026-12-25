import type { Torrent } from "@/types/movie";

const DEFAULT_TPB_HOSTS = ["https://apibay.org"];
const REQUEST_TIMEOUT_MS = 3000;

// Movie categories on The Pirate Bay: 201 = Movies, 207 = HD Movies
const ALLOWED_MOVIE_CATEGORIES = new Set(["201", "207"]);

const TPB_TRACKERS = [
  "udp://tracker.opentrackr.org:1337/announce",
  "udp://open.stealth.si:80/announce",
  "udp://tracker.torrent.eu.org:451/announce",
  "udp://exodus.desync.com:6969/announce",
  "udp://open.demonii.com:1337/announce",
  "udp://explodie.org:6969/announce",
  "udp://tracker.tiny-vps.com:6969/announce",
  "udp://p4p.arenabg.com:1337/announce",
  "http://tracker.opentrackr.org:1337/announce",
  "wss://tracker.openwebtorrent.com",
  "wss://tracker.webtorrent.dev",
];

const UNPLAYABLE_ARCHIVE_RE =
  /\b(iso|bdmv|dvd-?r|rar|zip|vob|3d|hsbs|sbs|half-?sbs|sample)\b/i;

const CAM_QUALITY_RE =
  /\b(cam|camrip|hd-?cam|hq-?cam|ts|hd-?ts|telesync|tc|hd-?tc|telecine|workprint|wp|screener|scr|dvdscr|pre-?dvd|r5|1xbet|parimatch|korsub|hcsub|clean\s*audio)\b/i;

const MULTI_MOVIE_PACK_RE =
  /\b(trilogy|quadrilogy|pentalogy|anthology|collection|complete\s+(?:series|saga|set)|movie\s*pack|\d+\s*-\s*\d+\s*pack|1-\d+\s+pack)\b/i;

interface ApibayRawItem {
  id?: string;
  name?: string;
  info_hash?: string;
  leechers?: string | number;
  seeders?: string | number;
  size?: string | number;
  num_files?: string | number;
  username?: string;
  added?: string | number;
  status?: string;
  category?: string;
  imdb?: string;
}

interface ScoredTpbCandidate {
  item: ApibayRawItem;
  hash: string;
  name: string;
  seeds: number;
  peers: number;
  sizeBytes: number;
  quality: string;
  score: number;
}

function getCandidateHosts(): string[] {
  const envUrl = process.env.PIRATEBAY_API_URL?.trim();
  if (envUrl) {
    try {
      return [new URL(envUrl).origin, ...DEFAULT_TPB_HOSTS];
    } catch {
      return DEFAULT_TPB_HOSTS;
    }
  }
  return DEFAULT_TPB_HOSTS;
}

function extractQuality(title: string): string {
  if (CAM_QUALITY_RE.test(title)) return "CAM";
  if (/\b(2160p|4k|uhd)\b/i.test(title)) return "2160p";
  if (/\b1080p\b/i.test(title)) return "1080p";
  if (/\b720p\b/i.test(title)) return "720p";
  if (/\b480p\b/i.test(title)) return "480p";
  return "HD";
}

function formatSizeBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb.toFixed(2)} GB`;
  const mb = bytes / (1024 * 1024);
  return `${Math.round(mb)} MB`;
}

function buildMagnetLink(infoHash: string, title: string): string {
  const dn = encodeURIComponent(title);
  const tr = TPB_TRACKERS.map((t) => `&tr=${encodeURIComponent(t)}`).join("");
  return `magnet:?xt=urn:btih:${infoHash}&dn=${dn}${tr}`;
}

function normalizeForMatch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function matchesTitleRoughly(
  torrentName: string,
  expectedTitle: string,
  expectedYear?: number
): boolean {
  const normTorrent = normalizeForMatch(torrentName);
  const tokens = normalizeForMatch(expectedTitle)
    .split(" ")
    .filter((w) => w.length >= 2 && !["the", "and", "of", "in", "to", "a"].includes(w));

  if (tokens.length === 0) return true;

  const matched = tokens.filter((token) => normTorrent.includes(token)).length;
  const requiredRatio = tokens.length <= 2 ? 1 : 0.7;
  if (matched / tokens.length < requiredRatio) {
    return false;
  }

  // If year is known and torrent mentions a 4-digit year, allow ±1 year tolerance
  if (expectedYear && expectedYear > 1900) {
    const years = torrentName.match(/\b(19\d{2}|20\d{2})\b/g);
    if (years && years.length > 0) {
      const hasCloseYear = years.some(
        (y) => Math.abs(Number(y) - expectedYear) <= 1
      );
      if (!hasCloseYear) return false;
    }
  }

  return true;
}

/**
 * Score a TPB movie torrent for direct HTML5 <video> browser streaming:
 * - Strongly rewards H.264/x264/MP4/AAC & trusted/VIP uploaders
 * - Rewards 720p/1080p and practical streaming file sizes (400 MB - 4 GB)
 * - Penalizes HEVC/x265, 10-bit, REMUX, and AC3/EAC3/DTS/TrueHD audio (often silent in Chrome/Firefox)
 */
function scoreTpbMovieTorrent(
  name: string,
  seeds: number,
  sizeBytes: number,
  quality: string,
  status?: string,
  username?: string
): number {
  if (seeds <= 0) return -10_000;

  // Logarithmic + capped seed reward so healthy seed counts matter without a giant x265 pack crushing a 50-seed MP4
  let score = Math.min(seeds, 200) * 1.1 + Math.log10(seeds + 1) * 35;

  const lowerStatus = (status || "").toLowerCase();
  if (lowerStatus === "vip") score += 45;
  else if (lowerStatus === "trusted") score += 30;

  // Browser-friendly video/container/audio cues
  if (/\b(mp4|m4v)\b/i.test(name)) score += 40;
  if (/\b(x264|h\.?264|avc)\b/i.test(name)) score += 35;
  if (/\b(aac|aac2\.0|aac5\.1)\b/i.test(name)) score += 25;
  if (/\b(yts|yify)\b/i.test(name) || /^(yify|yts)$/i.test(username || "")) {
    // YTS/YIFY releases are consistently H.264 + AAC MP4
    score += 45;
  }

  // Quality sweet spot for streaming (HD/4K preferred over CAM when both exist)
  if (quality === "720p") score += 25;
  else if (quality === "1080p") score += 22;
  else if (quality === "2160p") score -= 25;
  else if (quality === "CAM") score -= 45;

  // Browser-hostile codecs & surround-only audio tracks
  if (/\b(x265|h\.?265|hevc|10[- ]?bit|10bit)\b/i.test(name)) score -= 55;
  if (/\b(dts|dts-hd|truehd|atmos|ac3|eac3|ddp\s*5\.1|dd5\.1|5\.1ch|flac)\b/i.test(name)) {
    score -= 40;
  }
  if (/\b(remux|bluray\s+remux|uhd)\b/i.test(name)) score -= 60;
  if (/\.mkv\b|\bmkv\b/i.test(name)) score -= 15;

  // Streaming size sweet spot: 450 MB – 3.5 GB starts and seeks fastest
  const sizeGiB = sizeBytes / (1024 * 1024 * 1024);
  if (sizeGiB >= 0.45 && sizeGiB <= 3.5) {
    score += 20;
  } else if (sizeGiB > 6) {
    score -= 30;
  } else if (sizeGiB > 0 && sizeGiB < 0.25) {
    // Suspiciously tiny for a full movie
    score -= 50;
  }

  return score;
}

async function queryApibay(query: string): Promise<ApibayRawItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const hosts = getCandidateHosts();
  const params = new URLSearchParams({
    q: trimmed,
    cat: "200", // Video category (filtered down to 201/207 movies below)
  });

  for (const host of hosts) {
    try {
      const res = await fetch(`${host}/q.php?${params.toString()}`, {
        headers: { "User-Agent": "ArvlFlix/1.0" },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        cache: "no-store",
      });
      if (!res.ok) continue;
      const data = (await res.json()) as unknown;
      if (!Array.isArray(data)) continue;
      return data as ApibayRawItem[];
    } catch {
      // Try next mirror if configured
    }
  }

  return [];
}

function filterAndRankItems(
  items: ApibayRawItem[],
  options: {
    expectedTitle?: string;
    expectedYear?: number;
    requireTitleMatch: boolean;
    limit: number;
  }
): Torrent[] {
  const allowPacks = Boolean(
    options.expectedTitle && MULTI_MOVIE_PACK_RE.test(options.expectedTitle)
  );
  const seenHashes = new Set<string>();
  const scored: ScoredTpbCandidate[] = [];

  for (const item of items) {
    const id = String(item.id || "");
    const name = (item.name || "").trim();
    const hash = (item.info_hash || "").trim().toLowerCase();

    // apibay returns id="0" and an all-zero hash when there are no results
    if (
      !name ||
      id === "0" ||
      !/^[a-f0-9]{40}$/i.test(hash) ||
      /^0+$/.test(hash) ||
      seenHashes.has(hash)
    ) {
      continue;
    }

    const category = String(item.category || "");
    if (category && !ALLOWED_MOVIE_CATEGORIES.has(category)) {
      continue;
    }

    const seeds = Number(item.seeders) || 0;
    const peers = Number(item.leechers) || 0;
    const sizeBytes = Number(item.size) || 0;
    if (seeds <= 0) continue;

    // Skip unplayable archives, ISOs, 3D, samples (CAM releases are allowed)
    if (UNPLAYABLE_ARCHIVE_RE.test(name)) continue;

    // Skip multi-movie packs (e.g. "Matrix 1-4 Pack") unless the title itself mentions it
    if (!allowPacks && MULTI_MOVIE_PACK_RE.test(name)) continue;

    // Skip TV episode releases accidentally filed under movies
    if (/\bS\d{1,2}E\d{1,2}\b/i.test(name)) continue;

    if (
      options.requireTitleMatch &&
      options.expectedTitle &&
      !matchesTitleRoughly(name, options.expectedTitle, options.expectedYear)
    ) {
      continue;
    }

    const quality = extractQuality(name);
    const score = scoreTpbMovieTorrent(
      name,
      seeds,
      sizeBytes,
      quality,
      item.status,
      item.username
    );

    seenHashes.add(hash);
    scored.push({
      item,
      hash,
      name,
      seeds,
      peers,
      sizeBytes,
      quality,
      score,
    });
  }

  scored.sort((a, b) => b.score - a.score);

  // Pick a diverse set of top-ranked torrents: best well-seeded 1080p & 720p first, then highest score
  const picked: ScoredTpbCandidate[] = [];
  const usedQualities = new Set<string>();

  for (const candidate of scored) {
    if (picked.length >= options.limit) break;
    if (
      (candidate.quality === "1080p" || candidate.quality === "720p") &&
      candidate.seeds >= 5 &&
      !usedQualities.has(candidate.quality)
    ) {
      picked.push(candidate);
      usedQualities.add(candidate.quality);
    }
  }
  for (const candidate of scored) {
    if (picked.length >= options.limit) break;
    if (!picked.includes(candidate)) {
      picked.push(candidate);
    }
  }

  return picked.map((c) => {
    const addedSec = Number(c.item.added);
    const dateUploaded =
      Number.isFinite(addedSec) && addedSec > 0
        ? new Date(addedSec * 1000).toISOString().split("T")[0]
        : undefined;

    return {
      hash: c.hash,
      quality: c.quality,
      type: "tpb",
      size: formatSizeBytes(c.sizeBytes),
      seeds: c.seeds,
      peers: c.peers,
      url: buildMagnetLink(c.hash, c.name),
      title: c.name,
      date_uploaded: dateUploaded,
    };
  });
}

export interface PirateBayMovieQuery {
  imdbCode?: string | null;
  title?: string;
  year?: number;
  limit?: number;
}

/**
 * Fetch browser-friendly movie torrents from The Pirate Bay (apibay.org).
 * Queries by IMDb ID first for exact matching, then falls back to title + year if needed.
 */
export async function fetchPirateBayMovieTorrents({
  imdbCode,
  title,
  year,
  limit = 4,
}: PirateBayMovieQuery): Promise<Torrent[]> {
  const normalizedImdb = imdbCode?.trim().toLowerCase();
  const hasValidImdb = Boolean(normalizedImdb && /^tt\d{5,10}$/i.test(normalizedImdb));

  if (hasValidImdb && normalizedImdb) {
    const imdbItems = await queryApibay(normalizedImdb);
    const imdbTorrents = filterAndRankItems(imdbItems, {
      expectedTitle: title,
      expectedYear: year,
      requireTitleMatch: false,
      limit,
    });
    if (imdbTorrents.length > 0) {
      return imdbTorrents;
    }
  }

  const cleanTitle = (title || "")
    .replace(/[:–—\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleanTitle) return [];

  if (year && year > 1900) {
    const textQuery = `${cleanTitle} ${year}`;
    const [textItems, fallbackItems] = await Promise.all([
      queryApibay(textQuery),
      queryApibay(cleanTitle),
    ]);
    const textTorrents = filterAndRankItems(textItems, {
      expectedTitle: cleanTitle,
      expectedYear: year,
      requireTitleMatch: true,
      limit,
    });
    if (textTorrents.length > 0) {
      return textTorrents;
    }
    return filterAndRankItems(fallbackItems, {
      expectedTitle: cleanTitle,
      expectedYear: year,
      requireTitleMatch: true,
      limit,
    });
  }

  const fallbackItems = await queryApibay(cleanTitle);
  return filterAndRankItems(fallbackItems, {
    expectedTitle: cleanTitle,
    expectedYear: year,
    requireTitleMatch: true,
    limit,
  });
}
