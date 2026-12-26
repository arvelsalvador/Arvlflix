import type { Movie } from "@/types/movie";
import { fetchYtsMovies } from "@/lib/yts";
import {
  formatDualResolution,
  parseResolutionLabel,
  parseResolutionTier,
  resolveTorrentsResolution,
} from "@/lib/mediaQuality";

const QUALITY_INDEX_TTL_MS = 30 * 60 * 1000;
const QUALITY_FETCH_BUDGET_MS = 2200;
const SEARCH_QUALITY_TTL_MS = 10 * 60 * 1000;
const SEARCH_QUALITY_BUDGET_MS = 1800;
const MAX_SEARCH_CACHE = 100;

export type IndexedTorrentTier = "HD" | "4K";

export interface YtsQualityIndex {
  imdbCodes: Set<string>;
  yearsByTitle: Map<string, Set<number>>;
  tierByImdb: Map<string, IndexedTorrentTier>;
  tiersByTitleYear: Map<string, Map<number, IndexedTorrentTier>>;
}

interface CachedIndex {
  index: YtsQualityIndex;
  expiresAt: number;
}

let cachedQualityIndex: CachedIndex | null = null;
let inflightQualityIndex: Promise<YtsQualityIndex> | null = null;
const searchQualityCache = new Map<string, CachedIndex>();

function pickHigherIndexedTier(
  a?: IndexedTorrentTier | null,
  b?: IndexedTorrentTier | null
): IndexedTorrentTier | null {
  if (a === "4K" || b === "4K") return "4K";
  if (a === "HD" || b === "HD") return "HD";
  return null;
}

export function normalizeMovieTitleForMatch(title?: string | null): string {
  return (title || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function buildYtsQualityIndex(
  movies: readonly Movie[],
  defaultTier: IndexedTorrentTier = "4K"
): YtsQualityIndex {
  const imdbCodes = new Set<string>();
  const yearsByTitle = new Map<string, Set<number>>();
  const tierByImdb = new Map<string, IndexedTorrentTier>();
  const tiersByTitleYear = new Map<string, Map<number, IndexedTorrentTier>>();

  for (const m of movies) {
    if (!m) continue;
    const rawTier =
      resolveTorrentsResolution(m.torrents) ??
      parseResolutionTier(m.torrent_quality ?? m.quality);
    const tier: IndexedTorrentTier | null =
      rawTier === "4K" || rawTier === "HD"
        ? rawTier
        : rawTier === "CAM"
          ? null
          : defaultTier;
    if (!tier) continue;

    const imdb = (m.imdb_code || "").trim().toLowerCase();
    if (/^tt\d+$/i.test(imdb)) {
      imdbCodes.add(imdb);
      const next = pickHigherIndexedTier(tierByImdb.get(imdb), tier);
      if (next) tierByImdb.set(imdb, next);
    }

    const titles = [m.title_english, m.title].filter(
      (t): t is string => typeof t === "string" && t.trim().length > 0
    );
    const year = typeof m.year === "number" && m.year >= 1900 ? m.year : 0;

    for (const rawTitle of titles) {
      const key = normalizeMovieTitleForMatch(rawTitle);
      if (!key) continue;
      let years = yearsByTitle.get(key);
      if (!years) {
        years = new Set<number>();
        yearsByTitle.set(key, years);
      }
      if (year > 0) years.add(year);

      let yearTiers = tiersByTitleYear.get(key);
      if (!yearTiers) {
        yearTiers = new Map<number, IndexedTorrentTier>();
        tiersByTitleYear.set(key, yearTiers);
      }
      const next = pickHigherIndexedTier(yearTiers.get(year), tier);
      if (next) yearTiers.set(year, next);
    }
  }

  return { imdbCodes, yearsByTitle, tierByImdb, tiersByTitleYear };
}

export function resolveQualityFromIndex(
  movie: Pick<Movie, "imdb_code" | "title_english" | "title" | "year">,
  index: YtsQualityIndex
): IndexedTorrentTier | null {
  const imdb = (movie.imdb_code || "").trim().toLowerCase();
  if (/^tt\d+$/i.test(imdb)) {
    const byImdb = index.tierByImdb.get(imdb);
    if (byImdb) return byImdb;
    if (index.imdbCodes.has(imdb)) return "4K";
  }

  const year = typeof movie.year === "number" && movie.year >= 1900 ? movie.year : 0;
  const titles = [movie.title_english, movie.title];
  let best: IndexedTorrentTier | null = null;

  for (const rawTitle of titles) {
    const key = normalizeMovieTitleForMatch(rawTitle);
    if (!key) continue;
    const yearTiers = index.tiersByTitleYear.get(key);
    if (yearTiers && yearTiers.size > 0) {
      if (year === 0) {
        for (const t of yearTiers.values()) {
          best = pickHigherIndexedTier(best, t);
        }
        continue;
      }
      // Allow +-1 year tolerance for Dec/Jan theatrical vs digital release dates
      for (const candidateYear of [year, year - 1, year + 1, 0]) {
        const matched = yearTiers.get(candidateYear);
        if (matched) best = pickHigherIndexedTier(best, matched);
      }
      continue;
    }

    const years = index.yearsByTitle.get(key);
    if (!years) continue;
    if (
      year === 0 ||
      years.size === 0 ||
      years.has(year) ||
      years.has(year - 1) ||
      years.has(year + 1)
    ) {
      best = pickHigherIndexedTier(best, "4K");
    }
  }

  return best;
}

export function matchesQualityIndex(
  movie: Pick<Movie, "imdb_code" | "title_english" | "title" | "year">,
  index: YtsQualityIndex
): boolean {
  return resolveQualityFromIndex(movie, index) !== null;
}

export function applyQualityIndexToMovies(
  movies: readonly Movie[],
  index: YtsQualityIndex | null
): Movie[] {
  if (!Array.isArray(movies) || movies.length === 0) return [];
  return movies.map((movie) => {
    if (!movie) return movie;
    const explicit = parseResolutionLabel(movie.quality);
    if (explicit) return movie;
    const fromTorrents = resolveTorrentsResolution(movie.torrents);
    if (fromTorrents) {
      const embedded = parseResolutionTier(movie.embedded_quality);
      return {
        ...movie,
        torrent_quality: fromTorrents,
        quality: formatDualResolution(fromTorrents, embedded) ?? fromTorrents,
      };
    }
    if (index) {
      const indexedTier = resolveQualityFromIndex(movie, index);
      if (indexedTier) {
        const embedded = parseResolutionTier(movie.embedded_quality);
        return {
          ...movie,
          torrent_quality: indexedTier,
          quality: formatDualResolution(indexedTier, embedded) ?? indexedTier,
        };
      }
    }
    return movie;
  });
}

async function fetchGlobalQualityIndex(): Promise<YtsQualityIndex> {
  const [r4kDate, r4kSeeds, r4kDownloads, rHdDate, rHdSeeds] =
    await Promise.allSettled([
      fetchYtsMovies({
        quality: "2160p",
        sort_by: "date_added",
        order_by: "desc",
        limit: 50,
        page: 1,
      }),
      fetchYtsMovies({
        quality: "2160p",
        sort_by: "seeds",
        order_by: "desc",
        limit: 50,
        page: 1,
      }),
      fetchYtsMovies({
        quality: "2160p",
        sort_by: "download_count",
        order_by: "desc",
        limit: 50,
        page: 1,
      }),
      fetchYtsMovies({
        quality: "1080p",
        sort_by: "date_added",
        order_by: "desc",
        limit: 50,
        page: 1,
      }),
      fetchYtsMovies({
        quality: "1080p",
        sort_by: "seeds",
        order_by: "desc",
        limit: 50,
        page: 1,
      }),
    ]);

  const movies4k: Movie[] = [];
  for (const res of [r4kDate, r4kSeeds, r4kDownloads]) {
    if (res.status === "fulfilled" && Array.isArray(res.value)) {
      movies4k.push(...res.value);
    }
  }
  const moviesHd: Movie[] = [];
  for (const res of [rHdDate, rHdSeeds]) {
    if (res.status === "fulfilled" && Array.isArray(res.value)) {
      moviesHd.push(...res.value);
    }
  }

  return mergeQualityIndices(
    buildYtsQualityIndex(movies4k, "4K"),
    buildYtsQualityIndex(moviesHd, "HD")
  )!;
}

async function getGlobalQualityIndex(): Promise<YtsQualityIndex | null> {
  const now = Date.now();
  if (cachedQualityIndex && now < cachedQualityIndex.expiresAt) {
    return cachedQualityIndex.index;
  }

  if (!inflightQualityIndex) {
    inflightQualityIndex = fetchGlobalQualityIndex()
      .then((index) => {
        if (index.imdbCodes.size > 0 || index.yearsByTitle.size > 0) {
          cachedQualityIndex = {
            index,
            expiresAt: Date.now() + QUALITY_INDEX_TTL_MS,
          };
        }
        return index;
      })
      .finally(() => {
        inflightQualityIndex = null;
      });
  }

  // Never block catalog responses if YTS is slow; stale cache still wins if present
  const stale = cachedQualityIndex?.index ?? null;
  return Promise.race([
    inflightQualityIndex.catch(() => stale),
    new Promise<YtsQualityIndex | null>((resolve) =>
      setTimeout(() => resolve(stale), QUALITY_FETCH_BUDGET_MS)
    ),
  ]);
}

async function getSearchQualityIndex(query: string): Promise<YtsQualityIndex | null> {
  const key = normalizeMovieTitleForMatch(query);
  if (!key) return null;
  const now = Date.now();
  const cached = searchQualityCache.get(key);
  if (cached && now < cached.expiresAt) {
    return cached.index;
  }

  const fetched = await Promise.race([
    fetchYtsMovies({
      query_term: query,
      sort_by: "seeds",
      order_by: "desc",
      limit: 15,
    })
      .then((list) => buildYtsQualityIndex(list, "HD"))
      .catch(() => null),
    new Promise<null>((resolve) =>
      setTimeout(() => resolve(null), SEARCH_QUALITY_BUDGET_MS)
    ),
  ]);

  if (fetched) {
    if (searchQualityCache.size >= MAX_SEARCH_CACHE) {
      const oldest = searchQualityCache.keys().next().value;
      if (oldest !== undefined) searchQualityCache.delete(oldest);
    }
    searchQualityCache.set(key, {
      index: fetched,
      expiresAt: Date.now() + SEARCH_QUALITY_TTL_MS,
    });
  }

  return fetched;
}

function mergeQualityIndices(
  a: YtsQualityIndex | null,
  b: YtsQualityIndex | null
): YtsQualityIndex | null {
  if (!a) return b;
  if (!b) return a;
  const imdbCodes = new Set<string>([...a.imdbCodes, ...b.imdbCodes]);
  const tierByImdb = new Map<string, IndexedTorrentTier>(a.tierByImdb);
  for (const [imdb, tier] of b.tierByImdb) {
    const next = pickHigherIndexedTier(tierByImdb.get(imdb), tier);
    if (next) tierByImdb.set(imdb, next);
  }

  const yearsByTitle = new Map<string, Set<number>>();
  for (const [title, years] of a.yearsByTitle) {
    yearsByTitle.set(title, new Set(years));
  }
  for (const [title, years] of b.yearsByTitle) {
    const existing = yearsByTitle.get(title);
    if (existing) {
      for (const y of years) existing.add(y);
    } else {
      yearsByTitle.set(title, new Set(years));
    }
  }

  const tiersByTitleYear = new Map<string, Map<number, IndexedTorrentTier>>();
  for (const [title, yearMap] of a.tiersByTitleYear) {
    tiersByTitleYear.set(title, new Map(yearMap));
  }
  for (const [title, yearMap] of b.tiersByTitleYear) {
    let existing = tiersByTitleYear.get(title);
    if (!existing) {
      existing = new Map<number, IndexedTorrentTier>();
      tiersByTitleYear.set(title, existing);
    }
    for (const [yr, tier] of yearMap) {
      const next = pickHigherIndexedTier(existing.get(yr), tier);
      if (next) existing.set(yr, next);
    }
  }

  return { imdbCodes, yearsByTitle, tierByImdb, tiersByTitleYear };
}

/**
 * Enrich catalog movies (especially TMDB lists with torrents: []) with verified
 * 4K / HD torrent badges using a cached YTS index. Fast, non-blocking, and safe on timeout.
 */
export async function enrichMoviesWithQuality(
  movies: readonly Movie[],
  options?: { searchQuery?: string }
): Promise<Movie[]> {
  if (!Array.isArray(movies) || movies.length === 0) return [];
  const needsEnrichment = movies.some(
    (m) =>
      m &&
      !parseResolutionLabel(m.quality) &&
      (!m.torrents || m.torrents.length === 0)
  );
  if (!needsEnrichment) {
    return applyQualityIndexToMovies(movies, null);
  }

  const [globalIdx, searchIdx] = await Promise.all([
    getGlobalQualityIndex(),
    options?.searchQuery
      ? getSearchQualityIndex(options.searchQuery)
      : Promise.resolve(null),
  ]);

  return applyQualityIndexToMovies(movies, mergeQualityIndices(globalIdx, searchIdx));
}
