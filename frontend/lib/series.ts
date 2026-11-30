import type {
  SeriesCastMember,
  SeriesDetailResponse,
  SeriesEpisode,
  SeriesShow,
  SeriesTorrent,
} from "@/types/series";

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
  if (/2160p|4k/i.test(title)) return "2160p";
  if (/1080p/i.test(title)) return "1080p";
  if (/720p/i.test(title)) return "720p";
  if (/480p/i.test(title)) return "480p";
  return "HD";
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
  };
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

export type SeriesSortMode = "all" | "newest" | "popular" | "favorites";

export async function fetchPopularSeries(
  limit = 24,
  genre?: string,
  page = 1,
  sort: SeriesSortMode = "all"
): Promise<SeriesShow[]> {
  const safePage = Math.max(1, Math.floor(page));
  const offset = (safePage - 1) * limit;
  const needed = offset + limit;
  const tvmazePageCount = genre
    ? Math.min(12, Math.max(3, Math.ceil(needed / 40) + 1))
    : Math.min(10, Math.max(1, Math.ceil(needed / 180) + (safePage > 1 ? 1 : 0)));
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
  return rawShows
    .filter((s) => s.image?.original || s.image?.medium)
    .filter((s) => !trimmedGenre || matchesSeriesGenre(s.genres, trimmedGenre))
    .sort((a, b) => {
      const ratingDiff = (b.rating?.average ?? 0) - (a.rating?.average ?? 0);
      if (sort === "popular") {
        // TVMaze "weight" is its popularity index (0-100).
        return (b.weight ?? 0) - (a.weight ?? 0) || ratingDiff;
      }
      if (sort === "newest") {
        return (b.premiered || "").localeCompare(a.premiered || "") || ratingDiff;
      }
      return ratingDiff;
    })
    .slice(offset, offset + limit)
    .map(normalizeShow);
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
    .filter((s): s is TvMazeRawShow => Boolean(s && s.id))
    .map(normalizeShow);
}

const TORRENT_TRACKERS = [
  "udp://tracker.opentrackr.org:1337/announce",
  "udp://open.stealth.si:80/announce",
  "udp://tracker.torrent.eu.org:451/announce",
  "udp://open.demonii.com:1337/announce",
  "udp://exodus.desync.com:6969/announce",
  "udp://explodie.org:6969",
];

function parseSizeToBytes(text: string): number {
  const m = text.match(/💾\s*([\d.]+)\s*(GB|MB|TB)/i);
  if (!m) return 0;
  const n = Number(m[1]);
  const unit = m[2].toUpperCase();
  return Math.round(n * (unit === "TB" ? 1024 ** 4 : unit === "GB" ? 1024 ** 3 : 1024 ** 2));
}

/**
 * Look up playable torrents for ONE episode via Torrentio (fast, per-episode).
 * Used because EZTV mirrors are frequently unreachable.
 */
export async function fetchEpisodeTorrents(
  imdbId: string,
  season: number,
  episode: number
): Promise<SeriesTorrent[]> {
  const id = imdbId.trim();
  if (!/^tt\d+$/i.test(id)) return [];
  try {
    const res = await fetch(
      `https://torrentio.strem.fun/stream/series/${id}:${season}:${episode}.json`,
      {
        headers: { "User-Agent": "ArvlFlix/1.0" },
        signal: AbortSignal.timeout(12000),
        cache: "no-store",
      }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      streams?: { title?: string; infoHash?: string }[];
    };
    const code = new RegExp(
      `s0?${season}[\\s._-]*e0?${episode}(?!\\d)`,
      "i"
    );
    const out: SeriesTorrent[] = [];
    for (const [i, s] of (data.streams ?? []).entries()) {
      if (!s.infoHash || !s.title) continue;
      const [name = ""] = s.title.split("\n");
      // Only single-episode releases (the backend streams the whole magnet).
      if (!code.test(name) || /e\d+\s*-\s*e?\d+/i.test(name)) continue;
      if (/s\d+e\d+\s*-\s*e?\d+/i.test(name) && !code.test(name)) continue;
      const seeds = Number(s.title.match(/👤\s*(\d+)/)?.[1] ?? 0);
      out.push({
        id: i,
        title: name,
        magnet_url: `magnet:?xt=urn:btih:${s.infoHash}&dn=${encodeURIComponent(name)}${TORRENT_TRACKERS.map((t) => `&tr=${encodeURIComponent(t)}`).join("")}`,
        hash: s.infoHash,
        season,
        episode,
        seeds,
        peers: 0,
        size_bytes: parseSizeToBytes(s.title),
        quality: extractQuality(name),
      });
    }
    return out
      .filter((t) => t.quality !== "2160p" || t.seeds > 50)
      .sort((a, b) => b.seeds - a.seeds)
      .slice(0, 8);
  } catch {
    return [];
  }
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
  const torrents = show.imdb_id
    ? await fetchEztvTorrentsByImdb(show.imdb_id)
    : [];

  // Group EZTV torrents by S{season}E{episode}
  const torrentsByEp = new Map<string, SeriesTorrent[]>();
  for (const t of torrents) {
    if (t.season <= 0 || t.episode <= 0) continue;
    const key = `${t.season}:${t.episode}`;
    const list = torrentsByEp.get(key) ?? [];
    list.push(t);
    torrentsByEp.set(key, list);
  }

  // Sort each episode's torrents: prefer well-seeded 720p/1080p
  for (const list of torrentsByEp.values()) {
    list.sort((a, b) => b.seeds - a.seeds);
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

  return { show, episodes, seasons };
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return "";
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb.toFixed(2)} GB`;
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(0)} MB`;
}
