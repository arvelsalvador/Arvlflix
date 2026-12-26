import type { CastMember, Movie } from "@/types/movie";

const CINEMETA_BASE = "https://v3-cinemeta.strem.io";
const IMDB_SUGGEST_BASE = "https://v3.sg.media-imdb.com/suggestion/x";
const REQUEST_TIMEOUT_MS = 7000;

/**
 * High positive numeric namespace for IMDb/Cinemeta movies so they never collide with
 * YTS movie IDs (which are small integers < 1,000,000) while remaining valid positive
 * numbers for Movie.id, My List, MovieGrid fallback gradients, and /movie/[id] routes.
 */
export const IMDB_MOVIE_ID_OFFSET = 1_000_000_000;
const IMDB_MOVIE_ID_MAX_EXCLUSIVE = 2_000_000_000;

export function imdbIdToMovieId(imdbId?: string | null): number | null {
  if (!imdbId) return null;
  const match = /^tt(\d{5,9})$/i.exec(imdbId.trim());
  if (!match) return null;
  const numeric = Number.parseInt(match[1], 10);
  if (!Number.isFinite(numeric) || numeric <= 0) return null;
  return IMDB_MOVIE_ID_OFFSET + numeric;
}

export function movieIdToImdbId(movieId: number): string | null {
  if (
    !Number.isInteger(movieId) ||
    movieId <= IMDB_MOVIE_ID_OFFSET ||
    movieId >= IMDB_MOVIE_ID_MAX_EXCLUSIVE
  ) {
    return null;
  }
  const numeric = movieId - IMDB_MOVIE_ID_OFFSET;
  if (numeric <= 0) return null;
  // Historical IMDb IDs below 10,000,000 are 7-digit zero-padded (e.g. tt0133093)
  return `tt${String(numeric).padStart(7, "0")}`;
}

export function isImdbMovieId(movieId: number): boolean {
  return (
    Number.isInteger(movieId) &&
    movieId > IMDB_MOVIE_ID_OFFSET &&
    movieId < IMDB_MOVIE_ID_MAX_EXCLUSIVE
  );
}

interface CinemetaRawMeta {
  id?: string;
  imdb_id?: string;
  type?: string;
  name?: string;
  poster?: string;
  background?: string;
  description?: string;
  genres?: string[];
  imdbRating?: string | number;
  releaseInfo?: string;
  runtime?: string;
  language?: string | null;
  country?: string | null;
  cast?: string[];
  trailers?: { source?: string; type?: string }[];
}

interface ImdbSuggestItem {
  id?: string;
  l?: string;
  qid?: string;
  q?: string;
  y?: number;
  s?: string;
  i?: { imageUrl?: string };
}

function parseYear(releaseInfo?: string): number {
  if (!releaseInfo) return 0;
  const match = /\b(19\d{2}|20\d{2})\b/.exec(releaseInfo);
  return match ? Number.parseInt(match[1], 10) : 0;
}

function parseRuntimeMinutes(runtime?: string): number | undefined {
  if (!runtime) return undefined;
  const minMatch = /(\d+)\s*min/i.exec(runtime);
  if (minMatch) return Number.parseInt(minMatch[1], 10);
  const plain = Number.parseInt(runtime, 10);
  return Number.isFinite(plain) && plain > 0 ? plain : undefined;
}

function upgradePosterUrl(url?: string, imdbId?: string): {
  large: string;
  medium: string;
} {
  if (url && url.includes("/poster/small/")) {
    return {
      large: url.replace("/poster/small/", "/poster/medium/"),
      medium: url,
    };
  }
  if (url) {
    return { large: url, medium: url };
  }
  if (imdbId) {
    return {
      large: `https://images.metahub.space/poster/medium/${imdbId}/img`,
      medium: `https://images.metahub.space/poster/small/${imdbId}/img`,
    };
  }
  return { large: "", medium: "" };
}

function normalizeCinemetaMeta(raw: CinemetaRawMeta): Movie | null {
  const imdbCode = (raw.imdb_id || raw.id || "").trim();
  const movieId = imdbIdToMovieId(imdbCode);
  if (!movieId || !raw.name) return null;

  const year = parseYear(raw.releaseInfo);
  const ratingNum = Number.parseFloat(String(raw.imdbRating ?? ""));
  const rating = Number.isFinite(ratingNum) && ratingNum > 0 ? ratingNum : 0;
  const posters = upgradePosterUrl(raw.poster, imdbCode);
  const background =
    raw.background ||
    `https://images.metahub.space/background/large/${imdbCode}/img`;

  const cast: CastMember[] | undefined = Array.isArray(raw.cast)
    ? raw.cast
        .filter((name): name is string => typeof name === "string" && name.trim().length > 0)
        .slice(0, 8)
        .map((name) => ({ name: name.trim() }))
    : undefined;

  const trailer = Array.isArray(raw.trailers)
    ? raw.trailers.find((t) => t?.source)?.source
    : undefined;

  return {
    id: movieId,
    imdb_code: imdbCode,
    title: raw.name,
    title_english: raw.name,
    title_long: year ? `${raw.name} (${year})` : raw.name,
    year,
    rating,
    runtime: parseRuntimeMinutes(raw.runtime),
    genres: Array.isArray(raw.genres) ? raw.genres : [],
    summary: raw.description || undefined,
    description_full: raw.description || undefined,
    language: raw.language || undefined,
    yt_trailer_code: trailer || undefined,
    background_image: background,
    background_image_original: background,
    medium_cover_image: posters.medium,
    large_cover_image: posters.large,
    cast,
    torrents: [],
    embedded_quality:
      year === 0 || year <= new Date().getUTCFullYear() ? "HD" : undefined,
  };
}

/**
 * Search movie metadata via Stremio's public Cinemeta catalog (no API key needed).
 * Falls back to IMDb's public suggestion endpoint if Cinemeta returns nothing.
 */
export async function searchFallbackMovieMetadata(
  query: string,
  limit = 10
): Promise<Movie[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  try {
    const encoded = encodeURIComponent(trimmed);
    const res = await fetch(
      `${CINEMETA_BASE}/catalog/movie/top/search=${encoded}.json`,
      {
        headers: { "User-Agent": "ArvlFlix/1.0" },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        cache: "no-store",
      }
    );

    if (res.ok) {
      const data = (await res.json()) as { metas?: CinemetaRawMeta[] };
      const metas = Array.isArray(data?.metas) ? data.metas : [];
      const movies = metas
        .filter((m) => !m.type || m.type === "movie")
        .map(normalizeCinemetaMeta)
        .filter((m): m is Movie => Boolean(m))
        .slice(0, limit);

      if (movies.length > 0) {
        return movies;
      }
    }
  } catch {
    // Fall through to IMDb suggestion API
  }

  return searchImdbSuggestions(trimmed, limit);
}

async function searchImdbSuggestions(
  query: string,
  limit = 8
): Promise<Movie[]> {
  try {
    const res = await fetch(
      `${IMDB_SUGGEST_BASE}/${encodeURIComponent(query)}.json`,
      {
        headers: { "User-Agent": "ArvlFlix/1.0" },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        cache: "no-store",
      }
    );
    if (!res.ok) return [];

    const data = (await res.json()) as { d?: ImdbSuggestItem[] };
    const items = Array.isArray(data?.d) ? data.d : [];
    const results: Movie[] = [];

    for (const item of items) {
      if (!item.id || !item.l) continue;
      const isMovie =
        item.qid === "movie" ||
        item.qid === "tvMovie" ||
        /\bfeature\b|\bmovie\b/i.test(item.q || "");
      if (!isMovie) continue;

      const movieId = imdbIdToMovieId(item.id);
      if (!movieId) continue;

      const poster =
        item.i?.imageUrl ||
        `https://images.metahub.space/poster/medium/${item.id}/img`;
      const year = typeof item.y === "number" ? item.y : 0;

      results.push({
        id: movieId,
        imdb_code: item.id,
        title: item.l,
        title_english: item.l,
        title_long: year ? `${item.l} (${year})` : item.l,
        year,
        rating: 0,
        genres: [],
        background_image: `https://images.metahub.space/background/large/${item.id}/img`,
        background_image_original: `https://images.metahub.space/background/large/${item.id}/img`,
        medium_cover_image: poster,
        large_cover_image: poster,
        torrents: [],
      });

      if (results.length >= limit) break;
    }

    return results;
  } catch {
    return [];
  }
}

/**
 * Fetch rich movie metadata (synopsis, rating, runtime, cast, trailer, backdrop)
 * for an IMDb ID using Cinemeta.
 */
export async function fetchCinemetaMovieDetails(
  imdbId: string
): Promise<Movie | null> {
  const normalized = imdbId.trim().toLowerCase();
  if (!/^tt\d{5,9}$/i.test(normalized)) return null;

  try {
    const res = await fetch(`${CINEMETA_BASE}/meta/movie/${normalized}.json`, {
      headers: { "User-Agent": "ArvlFlix/1.0" },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
    });

    if (!res.ok) return null;
    const data = (await res.json()) as { meta?: CinemetaRawMeta };
    if (!data?.meta) return null;

    return normalizeCinemetaMeta({ ...data.meta, imdb_id: normalized });
  } catch {
    return null;
  }
}

async function fetchCinemetaCatalogPath(
  catalogPath: string,
  limit: number
): Promise<Movie[]> {
  try {
    const res = await fetch(`${CINEMETA_BASE}${catalogPath}`, {
      headers: { "User-Agent": "ArvlFlix/1.0" },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      next: { revalidate: 300 },
    });

    if (!res.ok) return [];
    const data = (await res.json()) as { metas?: CinemetaRawMeta[] };
    const metas = Array.isArray(data?.metas) ? data.metas : [];

    return metas
      .filter((m) => !m.type || m.type === "movie")
      .map(normalizeCinemetaMeta)
      .filter((m): m is Movie => Boolean(m))
      .slice(0, limit);
  } catch {
    return [];
  }
}

/**
 * Fetch current popular / trending movies from Cinemeta (IMDb-backed).
 */
export async function fetchCinemetaTopMovies(
  limit = 50,
  skip = 0
): Promise<Movie[]> {
  const path =
    skip > 0
      ? `/catalog/movie/top/skip=${skip}.json`
      : "/catalog/movie/top.json";
  return fetchCinemetaCatalogPath(path, limit);
}

/**
 * Fetch top-rated movies from Cinemeta (IMDb-backed).
 */
export async function fetchCinemetaTopRatedMovies(
  limit = 30,
  skip = 0,
  genre?: string
): Promise<Movie[]> {
  const trimmedGenre = genre?.trim();
  const params: string[] = [];
  if (trimmedGenre) params.push(`genre=${encodeURIComponent(trimmedGenre)}`);
  if (skip > 0) params.push(`skip=${skip}`);
  const path =
    params.length > 0
      ? `/catalog/movie/imdbRating/${params.join("&")}.json`
      : "/catalog/movie/imdbRating.json";
  return fetchCinemetaCatalogPath(path, limit);
}

/**
 * Fetch a deep, deduplicated pool of movies from Cinemeta across both `top` and
 * `imdbRating` catalogs (optionally scoped to a genre) so server-side filtering
 * and global sorting produce full, accurately ordered pages.
 */
export async function fetchCinemetaMoviePool(
  genre?: string,
  chunksPerCatalog = 8
): Promise<Movie[]> {
  const CHUNK_SIZE = 50;
  const skips = Array.from(
    { length: Math.max(1, chunksPerCatalog) },
    (_, index) => index * CHUNK_SIZE
  );
  const trimmedGenre = genre?.trim();

  const requests = [
    ...skips.map((skip) =>
      trimmedGenre
        ? fetchCinemetaMoviesByGenre(trimmedGenre, CHUNK_SIZE, skip)
        : fetchCinemetaTopMovies(CHUNK_SIZE, skip)
    ),
    ...skips.map((skip) =>
      fetchCinemetaTopRatedMovies(CHUNK_SIZE, skip, trimmedGenre)
    ),
  ];

  const batches = await Promise.all(requests);
  const seen = new Set<number>();
  const unique: Movie[] = [];

  for (const batch of batches) {
    for (const movie of batch) {
      if (!seen.has(movie.id)) {
        seen.add(movie.id);
        unique.push(movie);
      }
    }
  }

  return unique;
}

/**
 * Fetch movies released in a specific year from Cinemeta.
 */
export async function fetchCinemetaMoviesByYear(
  year: number,
  limit = 50
): Promise<Movie[]> {
  return fetchCinemetaCatalogPath(
    `/catalog/movie/year/genre=${encodeURIComponent(String(year))}.json`,
    limit
  );
}

/**
 * Fetch popular movies for a specific genre from Cinemeta.
 */
export async function fetchCinemetaMoviesByGenre(
  genre: string,
  limit = 30,
  skip = 0
): Promise<Movie[]> {
  const trimmed = genre.trim();
  if (!trimmed) return [];
  const encoded = encodeURIComponent(trimmed);
  const path =
    skip > 0
      ? `/catalog/movie/top/genre=${encoded}&skip=${skip}.json`
      : `/catalog/movie/top/genre=${encoded}.json`;
  return fetchCinemetaCatalogPath(path, limit);
}
