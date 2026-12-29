import { extractTorrentQuality } from "@/lib/torrent";
import type {
  SeriesCastMember,
  SeriesDetailResponse,
  SeriesEpisode,
  SeriesShow,
  SeriesTorrent,
} from "@/types/series";
import {
  formatDualResolution,
  parseResolutionTier,
  resolveTorrentsResolution,
} from "@/lib/mediaQuality";
import { fetchTmdbTvBackdropByImdb } from "@/lib/tmdb";

const TVMAZE_BASE = "https://api.tvmaze.com";
const EZTV_HOSTS = [
  "https://eztvx.to",
  "https://eztv.re",
  "https://eztv.wf",
];
const REQUEST_TIMEOUT_MS = 9000;

let preferredEztvHost: string | null = null;

interface TvMazeRawShow {
  id: number;
  name: string;
  type?: string | null;
  premiered?: string | null;
  status?: string | null;
  runtime?: number | null;
  averageRuntime?: number | null;
  language?: string | null;
  genres?: string[];
  summary?: string | null;
  rating?: { average?: number | null };
  weight?: number | null;
  externals?: { imdb?: string | null };
  network?: { name?: string | null } | null;
  webChannel?: { name?: string | null } | null;
  image?: { medium?: string | null; original?: string | null } | null;
  _embedded?: {
    episodes?: TvMazeRawEpisode[];
    cast?: {
      person?: { name?: string; image?: { medium?: string } | null };
      character?: { name?: string };
    }[];
  };
}

interface TvMazeRawEpisode {
  id: number;
  name: string;
  season: number;
  number: number;
  airdate?: string | null;
  runtime?: number | null;
  rating?: { average?: number | null };
  summary?: string | null;
  image?: { medium?: string | null; original?: string | null } | null;
}

interface EztvRawTorrent {
  id: number;
  title?: string;
  magnet_url?: string;
  hash?: string;
  season?: string | number;
  episode?: string | number;
  seeds?: number;
  peers?: number;
  size_bytes?: string | number;
}

interface EztvApiResponse {
  torrents_count?: number;
  torrents?: EztvRawTorrent[];
}

export function stripHtml(html?: string | null): string {
  if (!html) return "";
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractQuality(title: string): string {
  return extractTorrentQuality(title);
}

function isPremieredOnOrBeforeToday(premiered?: string | null): boolean {
  if (!premiered || typeof premiered !== "string") return true;
  const trimmed = premiered.trim();
  if (!/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return true;
  return trimmed.slice(0, 10) <= new Date().toISOString().slice(0, 10);
}

function normalizeShow(raw: TvMazeRawShow): SeriesShow {
  const year = raw.premiered ? Number(raw.premiered.slice(0, 4)) || 0 : 0;
  const poster = raw.image?.original || raw.image?.medium || "";
  const cast: SeriesCastMember[] | undefined = raw._embedded?.cast
    ?.filter((c) => c.person?.name)
    .slice(0, 8)
    .map((c) => ({
      name: c.person!.name!,
      character: c.character?.name || undefined,
      image: c.person?.image?.medium || undefined,
    }));
  const isAired = isPremieredOnOrBeforeToday(raw.premiered);

  return {
    id: raw.id,
    name: raw.name || "Untitled Series",
    premiered: raw.premiered || undefined,
    year,
    status: raw.status || undefined,
    rating: raw.rating?.average ?? 0,
    runtime: raw.averageRuntime ?? raw.runtime ?? null,
    language: raw.language || undefined,
    genres: Array.isArray(raw.genres) ? raw.genres : [],
    summary: stripHtml(raw.summary) || "No synopsis available for this series.",
    imdb_id: raw.externals?.imdb ?? null,
    network: raw.network?.name || raw.webChannel?.name || undefined,
    poster,
    backdrop: raw.image?.original || raw.image?.medium || "",
    cast,
    embedded_quality: isAired ? "HD" : undefined,
    quality: isAired ? "HD" : undefined,
  };
}

function isTvMazeAnimeShow(raw: TvMazeRawShow): boolean {
  const genres = Array.isArray(raw.genres) ? raw.genres : [];
  if (genres.some((g) => g.trim().toLowerCase() === "anime")) {
    return true;
  }
  const isAnimation = (raw.type || "").trim().toLowerCase() === "animation";
  const lang = (raw.language || "").trim().toLowerCase();
  return (
    isAnimation &&
    (lang === "japanese" || lang === "chinese" || lang === "korean")
  );
}

function matchesSeriesGenre(showGenres: string[] | undefined, target: string): boolean {
  if (!Array.isArray(showGenres) || showGenres.length === 0) return false;
  const normalizedTarget = target.trim().toLowerCase();
  const aliases =
    normalizedTarget === "sci-fi" || normalizedTarget === "science-fiction"
      ? ["sci-fi", "science-fiction"]
      : [normalizedTarget];
  return showGenres.some((g) => aliases.includes(g.toLowerCase()));
}

export type SeriesSortMode =
  | "all"
  | "newest"
  | "popular"
  | "favorites"
  | "top_rated"
  | "decent_rated";

export interface SeriesCatalogPage {
  items: SeriesShow[];
  hasMore: boolean;
  totalPages: number;
}

export async function fetchPopularSeriesPage(
  limit = 24,
  genre?: string,
  page = 1,
  sort: SeriesSortMode = "all"
): Promise<SeriesCatalogPage> {
  const safePage = Math.max(1, Math.floor(page));
  const offset = (safePage - 1) * limit;
  const needed = offset + limit;
  const isFiltered =
    Boolean(genre) || sort === "top_rated" || sort === "decent_rated";
  const tvmazePageCount = isFiltered
    ? 12
    : Math.min(12, Math.max(4, Math.ceil(needed / 180) + 1));
  const pages = Array.from({ length: tvmazePageCount }, (_, i) => i);

  const responses = await Promise.all(
    pages.map(async (tvmazePage) => {
      const res = await fetch(`${TVMAZE_BASE}/shows?page=${tvmazePage}`, {
        headers: { "User-Agent": "ArvlFlix/1.0" },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        next: { revalidate: 3600 },
      });
      if (!res.ok) return [] as TvMazeRawShow[];
      const data = (await res.json()) as TvMazeRawShow[];
      return Array.isArray(data) ? data : [];
    })
  );

  const rawShows = responses.flat();
  if (rawShows.length === 0) {
    throw new Error("TVMaze returned no series.");
  }

  const trimmedGenre = genre?.trim();
  const filtered = rawShows
    .filter((s) => s.image?.original || s.image?.medium)
    .filter((s) => !isTvMazeAnimeShow(s))
    .filter((s) => !trimmedGenre || matchesSeriesGenre(s.genres, trimmedGenre))
    .filter((s) => {
      const rating = s.rating?.average ?? 0;
      if (sort === "top_rated") return rating >= 7.5 && rating <= 10;
      if (sort === "decent_rated") return rating > 0 && rating < 7.5;
      return true;
    })
    .sort((a, b) => {
      const ratingDiff = (b.rating?.average ?? 0) - (a.rating?.average ?? 0);
      const yearDiff = (b.premiered || "").localeCompare(a.premiered || "");
      if (sort === "popular") {
        // TVMaze "weight" is its popularity index (0-100).
        return (b.weight ?? 0) - (a.weight ?? 0) || ratingDiff || a.id - b.id;
      }
      if (sort === "newest") {
        return yearDiff || ratingDiff || a.id - b.id;
      }
      return ratingDiff || yearDiff || a.id - b.id;
    });

  return {
    items: filtered.slice(offset, offset + limit).map(normalizeShow),
    hasMore: filtered.length > offset + limit,
    totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
  };
}

export async function searchSeries(query: string): Promise<SeriesShow[]> {
  const res = await fetch(
    `${TVMAZE_BASE}/search/shows?q=${encodeURIComponent(query)}`,
    {
      headers: { "User-Agent": "ArvlFlix/1.0" },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
    }
  );

  if (!res.ok) {
    throw new Error(`TVMaze search returned HTTP ${res.status}.`);
  }

  const results = (await res.json()) as { show?: TvMazeRawShow }[];
  if (!Array.isArray(results)) return [];

  return results
    .map((r) => r.show)
    .filter((s): s is TvMazeRawShow => Boolean(s && s.id && !isTvMazeAnimeShow(s)))
    .map(normalizeShow);
}

/**
 * Score a TV episode torrent for fast startup, smooth buffering, and browser-native audio:
 * - Rewards high seeders (including season packs where WebTorrent downloads ONLY the target episode file)
 * - Rewards MP4/AAC/Opus/2CH & H.264 so native <video> plays with instant seeking and zero audio issues
 * - Rewards practical per-episode sizes (180 MB – 1.6 GB) and 720p/1080p
 * - Penalizes giant BluRay REMUXes, XviD AVIs, Russian multi-voiceover packs, and surround-only codecs
 */
export function scoreSeriesTorrent(t: {
  title: string;
  seeds: number;
  size_bytes: number;
  quality: string;
}): number {
  const { title, seeds, size_bytes: sizeBytes, quality } = t;
  if (seeds <= 0) return -10_000;

  let score = Math.min(seeds, 300) * 1.15 + Math.log10(seeds + 1) * 42;

  // Browser-native audio & container cues
  if (/\.(mp4|m4v)\b|\bmp4\b/i.test(title)) score += 38;
  if (/\b(aac|aac2\.0|aac\s*2\.0|opus|opus2\.0|mp3|2ch)\b/i.test(title)) score += 42;
  else if (/\b(aac\s*5\.?1|aac\s*6ch)\b/i.test(title)) score += 28;
  if (/\b(rarbg|qxr|psa|eztv)\b/i.test(title)) score += 20;

  // Video codec compatibility
  if (/\b(x264|h\.?264|avc)\b/i.test(title)) score += 32;
  else if (/\b(x265|h\.?265|hevc)\b/i.test(title)) score -= 8;
  if (/\bav1\b/i.test(title)) score -= 22;

  // Resolution sweet spot for fast buffering
  if (quality === "720p") score += 32;
  else if (quality === "1080p") score += 28;
  else if (quality === "480p") score += 10;
  else if (quality === "2160p") score -= 35;

  // Surround codecs (supported via backend FFmpeg AAC transcode, but slightly slower than native AAC Range)
  if (/\b(dts(?:-hd|-ma)?|truehd|atmos)\b/i.test(title)) score -= 35;
  else if (/\b(eac3|e-ac3|ac3|ddp\s*5\.?1|dd5\.?1)\b/i.test(title)) score -= 16;

  // Heavy / legacy formats & multi-dub voiceover packs
  if (/\b(remux|bdremux|bluray\s+remux)\b/i.test(title)) score -= 85;
  if (/\.avi\b|\b(xvid|divx)\b/i.test(title)) score -= 75;
  if (/[А-Яа-яЁё]|\b(lostfilm|kubik|goblin|rutracker|rutor)\b/i.test(title)) score -= 45;

  // Per-episode size sweet spot (180 MB – 1.6 GB buffers fastest)
  if (sizeBytes > 0) {
    const sizeGiB = sizeBytes / (1024 * 1024 * 1024);
    if (sizeGiB >= 0.18 && sizeGiB <= 1.6) score += 30;
    else if (sizeGiB > 1.6 && sizeGiB <= 2.8) score += 8;
    else if (sizeGiB > 4.2) score -= 55;
    else if (sizeGiB < 0.06) score -= 80;
  }

  return score;
}

async function fetchEztvTorrentsByImdb(
  imdbId: string
): Promise<SeriesTorrent[]> {
  const numericImdb = imdbId.replace(/^tt/i, "").trim();
  if (!numericImdb) return [];

  const hosts = preferredEztvHost
    ? [preferredEztvHost, ...EZTV_HOSTS.filter((h) => h !== preferredEztvHost)]
    : EZTV_HOSTS;

  const attempt = async (host: string): Promise<SeriesTorrent[]> => {
    const url = `${host}/api/get-torrents?imdb_id=${encodeURIComponent(numericImdb)}&limit=100`;
    const res = await fetch(url, {
      headers: { "User-Agent": "ArvlFlix/1.0" },
      signal: AbortSignal.timeout(3500),
      cache: "no-store",
    });
    if (!res.ok) throw new Error("bad status");
    const data = (await res.json()) as EztvApiResponse;
    preferredEztvHost = host;
    const raw = data?.torrents;
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((t) => t.magnet_url && t.hash)
      .map((t) => ({
        id: t.id,
        title: t.title || "Episode Torrent",
        magnet_url: t.magnet_url!,
        hash: t.hash!,
        season: Number(t.season) || 0,
        episode: Number(t.episode) || 0,
        seeds: Number(t.seeds) || 0,
        peers: Number(t.peers) || 0,
        size_bytes: Number(t.size_bytes) || 0,
        quality: extractQuality(t.title || ""),
      }));
  };

  try {
    // Race all mirrors in parallel; first success wins.
    return await Promise.any(hosts.map(attempt));
  } catch {
    return [];
  }
}

const TITLE_STOP_WORDS = new Set([
  "the",
  "a",
  "an",
  "of",
  "and",
  "in",
  "on",
  "at",
  "to",
  "for",
  "us",
  "uk",
]);

function normalizeTitleTokens(input: string, stripParenSuffix = false): string[] {
  let cleaned = input.replace(/\b([a-z])\.(?=[a-z](?:\.|\b))/gi, "$1");
  if (stripParenSuffix) {
    cleaned = cleaned.replace(/\s*\([^)]*\)\s*$/g, "");
  }
  return cleaned
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

/**
 * Verify a torrent release title actually corresponds to the show name
 * so mis-tagged EZTV results (e.g. "Breaking Brad" under Breaking Bad's IMDb ID) are dropped.
 */
function matchesShowTitle(torrentTitle: string, showName: string): boolean {
  const rawShowTokens = normalizeTitleTokens(showName, true);
  if (rawShowTokens.length === 0) return true;

  const filtered = rawShowTokens.filter((t) => !TITLE_STOP_WORDS.has(t));
  const tokens = filtered.length > 0 ? filtered : rawShowTokens;

  const torrentTokens = new Set(normalizeTitleTokens(torrentTitle));
  let matched = 0;
  for (const token of tokens) {
    if (torrentTokens.has(token)) matched += 1;
  }

  const required =
    tokens.length <= 2 ? tokens.length : Math.ceil(tokens.length * 0.75);
  return matched >= required;
}

export async function fetchSeriesDetails(
  showId: number
): Promise<SeriesDetailResponse | null> {
  const res = await fetch(
    `${TVMAZE_BASE}/shows/${showId}?embed[]=episodes&embed[]=cast`,
    {
      headers: { "User-Agent": "ArvlFlix/1.0" },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
    }
  );

  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`TVMaze show lookup returned HTTP ${res.status}.`);
  }

  const raw = (await res.json()) as TvMazeRawShow;
  const show = normalizeShow(raw);

  const rawEpisodes = raw._embedded?.episodes ?? [];
  const [torrents, tmdbBackdrop] = await Promise.all([
    show.imdb_id ? fetchEztvTorrentsByImdb(show.imdb_id) : Promise.resolve([]),
    show.imdb_id
      ? fetchTmdbTvBackdropByImdb(show.imdb_id).catch(() => null)
      : Promise.resolve(null),
  ]);
  if (tmdbBackdrop) {
    show.backdrop = tmdbBackdrop;
  }

  // Group EZTV torrents by S{season}E{episode}, dropping mismatched titles
  const torrentsByEp = new Map<string, SeriesTorrent[]>();
  for (const t of torrents) {
    if (t.season <= 0 || t.episode <= 0) continue;
    if (!matchesShowTitle(t.title, show.name)) continue;
    const key = `${t.season}:${t.episode}`;
    const list = torrentsByEp.get(key) ?? [];
    list.push(t);
    torrentsByEp.set(key, list);
  }

  // Sort each episode's torrents by streaming score (seeds + browser-friendly codecs + size)
  for (const list of torrentsByEp.values()) {
    list.sort((a, b) => scoreSeriesTorrent(b) - scoreSeriesTorrent(a));
  }

  const episodes: SeriesEpisode[] = rawEpisodes
    .filter((ep) => ep.season > 0 && ep.number > 0)
    .map((ep) => ({
      id: ep.id,
      name: ep.name || `Episode ${ep.number}`,
      season: ep.season,
      number: ep.number,
      airdate: ep.airdate || undefined,
      runtime: ep.runtime ?? null,
      rating: ep.rating?.average ?? null,
      summary: stripHtml(ep.summary),
      image: ep.image?.original || ep.image?.medium || undefined,
      torrents: torrentsByEp.get(`${ep.season}:${ep.number}`) ?? [],
    }));

  const seasons = Array.from(new Set(episodes.map((e) => e.season))).sort(
    (a, b) => a - b
  );

  const allEpTorrents = episodes.flatMap((ep) => ep.torrents);
  const torrentTier = resolveTorrentsResolution(allEpTorrents);
  const embeddedTier = parseResolutionTier(show.embedded_quality) ?? "HD";
  const enrichedShow: SeriesShow = {
    ...show,
    torrent_quality: torrentTier ?? undefined,
    embedded_quality: embeddedTier ?? undefined,
    quality: formatDualResolution(torrentTier, embeddedTier) ?? show.quality,
  };

  return { show: enrichedShow, episodes, seasons };
}

/**
 * Enrich a TMDB series detail payload with EZTV episode torrents (bounded by a
 * short timeout) and populate dual-source Torrent / Embedded quality metadata.
 */
export async function enrichSeriesDetailsWithTorrents(
  details: SeriesDetailResponse,
  timeoutMs = 2000
): Promise<SeriesDetailResponse> {
  const imdbId = details.show.imdb_id?.trim();
  const hasExistingTorrents = details.episodes.some(
    (ep) => ep.torrents && ep.torrents.length > 0
  );

  let episodes = details.episodes;
  if (!hasExistingTorrents && imdbId && /^tt\d+$/i.test(imdbId)) {
    const torrents = await Promise.race([
      fetchEztvTorrentsByImdb(imdbId).catch(() => [] as SeriesTorrent[]),
      new Promise<SeriesTorrent[]>((resolve) =>
        setTimeout(() => resolve([]), timeoutMs)
      ),
    ]);

    if (torrents.length > 0) {
      const torrentsByEp = new Map<string, SeriesTorrent[]>();
      for (const t of torrents) {
        if (t.season <= 0 || t.episode <= 0) continue;
        if (!matchesShowTitle(t.title, details.show.name)) continue;
        const key = `${t.season}:${t.episode}`;
        const list = torrentsByEp.get(key) ?? [];
        list.push(t);
        torrentsByEp.set(key, list);
      }
      for (const list of torrentsByEp.values()) {
        list.sort((a, b) => scoreSeriesTorrent(b) - scoreSeriesTorrent(a));
      }
      if (torrentsByEp.size > 0) {
        episodes = details.episodes.map((ep) => ({
          ...ep,
          torrents: torrentsByEp.get(`${ep.season}:${ep.number}`) ?? ep.torrents,
        }));
      }
    }
  }

  const allEpTorrents = episodes.flatMap((ep) => ep.torrents ?? []);
  const torrentTier = resolveTorrentsResolution(allEpTorrents);
  const embeddedTier =
    parseResolutionTier(details.show.embedded_quality) ??
    (isPremieredOnOrBeforeToday(details.show.premiered) ? "HD" : null);

  return {
    ...details,
    show: {
      ...details.show,
      torrent_quality: torrentTier ?? details.show.torrent_quality,
      embedded_quality: embeddedTier ?? details.show.embedded_quality,
      quality:
        formatDualResolution(torrentTier, embeddedTier) ?? details.show.quality,
    },
    episodes,
  };
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return "";
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb.toFixed(2)} GB`;
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(0)} MB`;
}
