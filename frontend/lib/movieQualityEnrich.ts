import type { Movie } from "@/types/movie";
import { fetchYtsMovies } from "@/lib/yts";
import { parseResolutionTier, resolveTorrentsResolution } from "@/lib/mediaQuality";

const FOUR_K_INDEX_TTL_MS = 30 * 60 * 1000;
const FOUR_K_FETCH_BUDGET_MS = 2200;
const SEARCH_4K_TTL_MS = 10 * 60 * 1000;
const SEARCH_4K_BUDGET_MS = 1800;
const MAX_SEARCH_CACHE = 100;

export interface YtsQualityIndex {
  imdbCodes: Set<string>;
  yearsByTitle: Map<string, Set<number>>;
}

interface CachedIndex {
  index: YtsQualityIndex;
  expiresAt: number;
}

let cached4kIndex: CachedIndex | null = null;
let inflight4kIndex: Promise<YtsQualityIndex> | null = null;
const search4kCache = new Map<string, CachedIndex>();

export function normalizeMovieTitleForMatch(title?: string | null): string {
  return (title || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function buildYtsQualityIndex(movies: readonly Movie[]): YtsQualityIndex {
  const imdbCodes = new Set<string>();
  const yearsByTitle = new Map<string, Set<number>>();

  for (const m of movies) {
    if (!m) continue;
    const imdb = (m.imdb_code || "").trim().toLowerCase();
    if (/^tt\d+$/i.test(imdb)) {
      imdbCodes.add(imdb);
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
    }
  }

  return { imdbCodes, yearsByTitle };
}

export function matchesQualityIndex(
  movie: Pick<Movie, "imdb_code" | "title_english" | "title" | "year">,
  index: YtsQualityIndex
): boolean {
  const imdb = (movie.imdb_code || "").trim().toLowerCase();
  if (/^tt\d+$/i.test(imdb) && index.imdbCodes.has(imdb)) {
    return true;
  }

  const year = typeof movie.year === "number" && movie.year >= 1900 ? movie.year : 0;
  const titles = [movie.title_english, movie.title];
  for (const rawTitle of titles) {
    const key = normalizeMovieTitleForMatch(rawTitle);
    if (!key) continue;
    const years = index.yearsByTitle.get(key);
    if (!years) continue;
    if (year === 0 || years.size === 0) return true;
    // Allow +-1 year tolerance for Dec/Jan theatrical vs digital release dates
    if (years.has(year) || years.has(year - 1) || years.has(year + 1)) {
      return true;
    }
  }
  return false;
}

export function applyQualityIndexToMovies(
  movies: readonly Movie[],
  index: YtsQualityIndex | null
): Movie[] {
  if (!Array.isArray(movies) || movies.length === 0) return [];
  return movies.map((movie) => {
    if (!movie) return movie;
    const explicit = parseResolutionTier(movie.quality);
    if (explicit) return movie;
    const fromTorrents = resolveTorrentsResolution(movie.torrents);
    if (fromTorrents) {
      return { ...movie, quality: fromTorrents };
    }
    if (index && matchesQualityIndex(movie, index)) {
      return { ...movie, quality: "4K" };
    }
    return movie;
  });
}

async function fetchGlobal4kIndex(): Promise<YtsQualityIndex> {
  const results = await Promise.allSettled([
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
  ]);

  const combined: Movie[] = [];
  for (const res of results) {
    if (res.status === "fulfilled" && Array.isArray(res.value)) {
      combined.push(...res.value);
    }
  }
  return buildYtsQualityIndex(combined);
}

async function getGlobal4kIndex(): Promise<YtsQualityIndex | null> {
  const now = Date.now();
  if (cached4kIndex && now < cached4kIndex.expiresAt) {
    return cached4kIndex.index;
  }

  if (!inflight4kIndex) {
    inflight4kIndex = fetchGlobal4kIndex()
      .then((index) => {
        if (index.imdbCodes.size > 0 || index.yearsByTitle.size > 0) {
          cached4kIndex = {
            index,
            expiresAt: Date.now() + FOUR_K_INDEX_TTL_MS,
          };
        }
        return index;
      })
      .finally(() => {
        inflight4kIndex = null;
      });
  }

  // Never block catalog responses if YTS is slow; stale cache still wins if present
  const stale = cached4kIndex?.index ?? null;
  const race = await Promise.race([
    inflight4kIndex.catch(() => stale),
    new Promise<YtsQualityIndex | null>((resolve) =>
      setTimeout(() => resolve(stale), FOUR_K_FETCH_BUDGET_MS)
    ),
  ]);
  return race;
}

async function getSearch4kIndex(query: string): Promise<YtsQualityIndex | null> {
  const key = normalizeMovieTitleForMatch(query);
  if (!key) return null;
  const now = Date.now();
  const cached = search4kCache.get(key);
  if (cached && now < cached.expiresAt) {
    return cached.index;
  }

  const fetched = await Promise.race([
    fetchYtsMovies({
      query_term: query,
      quality: "2160p",
      sort_by: "seeds",
      order_by: "desc",
      limit: 15,
    })
      .then((list) => buildYtsQualityIndex(list))
      .catch(() => null),
    new Promise<null>((resolve) =>
      setTimeout(() => resolve(null), SEARCH_4K_BUDGET_MS)
    ),
  ]);

  if (fetched) {
    if (search4kCache.size >= MAX_SEARCH_CACHE) {
      const oldest = search4kCache.keys().next().value;
      if (oldest !== undefined) search4kCache.delete(oldest);
    }
    search4kCache.set(key, {
      index: fetched,
      expiresAt: Date.now() + SEARCH_4K_TTL_MS,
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
  return { imdbCodes, yearsByTitle };
}

/**
 * Enrich catalog movies (especially TMDB lists with torrents: []) with real 4K
 * badges using a cached YTS 2160p index. Fast, non-blocking, and safe on timeout.
 */
export async function enrichMoviesWithQuality(
  movies: readonly Movie[],
  options?: { searchQuery?: string }
): Promise<Movie[]> {
  if (!Array.isArray(movies) || movies.length === 0) return [];
  const needsEnrichment = movies.some(
    (m) => m && !parseResolutionTier(m.quality) && (!m.torrents || m.torrents.length === 0)
  );
  if (!needsEnrichment) {
    return applyQualityIndexToMovies(movies, null);
  }

  const [globalIdx, searchIdx] = await Promise.all([
    getGlobal4kIndex(),
    options?.searchQuery ? getSearch4kIndex(options.searchQuery) : Promise.resolve(null),
  ]);

  return applyQualityIndexToMovies(movies, mergeQualityIndices(globalIdx, searchIdx));
}
