import type { CastMember, Movie } from "@/types/movie";

const TMDB_API_BASE = "https://api.themoviedb.org/3";
const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p";
const REQUEST_TIMEOUT_MS = 4000;

/**
 * High positive numeric namespace for TMDB movies so they never collide with
 * YTS IDs (< 1,000,000) or Cinemeta/IMDb IDs (1,000,000,000 .. 1,999,999,999).
 */
export const TMDB_MOVIE_ID_OFFSET = 2_000_000_000;

export function tmdbIdToMovieId(tmdbId?: number | null): number | null {
  if (typeof tmdbId !== "number" || !Number.isInteger(tmdbId) || tmdbId <= 0) {
    return null;
  }
  return TMDB_MOVIE_ID_OFFSET + tmdbId;
}

export function movieIdToTmdbId(movieId: number): number | null {
  if (!Number.isInteger(movieId) || movieId <= TMDB_MOVIE_ID_OFFSET) {
    return null;
  }
  const tmdbId = movieId - TMDB_MOVIE_ID_OFFSET;
  return tmdbId > 0 ? tmdbId : null;
}

const TMDB_GENRE_MAP: Record<number, string> = {
  28: "Action",
  12: "Adventure",
  16: "Animation",
  35: "Comedy",
  80: "Crime",
  99: "Documentary",
  18: "Drama",
  10751: "Family",
  14: "Fantasy",
  36: "History",
  27: "Horror",
  10402: "Music",
  9648: "Mystery",
  10749: "Romance",
  878: "Sci-Fi",
  10770: "TV Movie",
  53: "Thriller",
  10752: "War",
  37: "Western",
};

interface TmdbMovieListItem {
  id?: number;
  title?: string;
  original_title?: string;
  overview?: string;
  release_date?: string;
  vote_average?: number;
  poster_path?: string | null;
  backdrop_path?: string | null;
  genre_ids?: number[];
  original_language?: string;
}

interface TmdbMovieDetailResponse extends TmdbMovieListItem {
  imdb_id?: string | null;
  runtime?: number | null;
  genres?: { id?: number; name?: string }[];
  external_ids?: { imdb_id?: string | null };
  credits?: {
    cast?: {
      name?: string;
      character?: string;
      profile_path?: string | null;
    }[];
  };
  videos?: {
    results?: {
      site?: string;
      type?: string;
      key?: string;
      official?: boolean;
    }[];
  };
}

function getTmdbAuth(): { key: string; isBearer: boolean } | null {
  const raw = (
    process.env.TMDB_API_KEY ||
    process.env.TMDB_ACCESS_TOKEN ||
    ""
  ).trim();
  if (!raw) return null;
  // TMDB v4 Read Access Tokens are JWTs (long strings starting with "eyJ")
  const isBearer = raw.length > 60 && raw.includes(".");
  return { key: raw, isBearer };
}

export function isTmdbConfigured(): boolean {
  return getTmdbAuth() !== null;
}

async function fetchTmdbJson<T>(
  endpointPath: string,
  params?: Record<string, string>
): Promise<T | null> {
  const auth = getTmdbAuth();
  if (!auth) return null;

  const url = new URL(`${TMDB_API_BASE}${endpointPath}`);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, v);
    }
  }

  const headers: Record<string, string> = {
    Accept: "application/json",
    "User-Agent": "ArvlFlix/1.0",
  };
  if (auth.isBearer) {
    headers.Authorization = `Bearer ${auth.key}`;
  } else {
    url.searchParams.set("api_key", auth.key);
  }

  try {
    const res = await fetch(url.toString(), {
      headers,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      next: { revalidate: 300 },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function parseReleaseYear(releaseDate?: string): number {
  if (!releaseDate) return 0;
  const match = /^(\d{4})/.exec(releaseDate.trim());
  return match ? Number.parseInt(match[1], 10) : 0;
}

function normalizeTmdbListItem(raw: TmdbMovieListItem): Movie | null {
  const movieId = tmdbIdToMovieId(raw.id);
  const title = (raw.title || raw.original_title || "").trim();
  if (!movieId || !title) return null;

  const year = parseReleaseYear(raw.release_date);
  const rating =
    typeof raw.vote_average === "number" && Number.isFinite(raw.vote_average)
      ? Math.round(raw.vote_average * 10) / 10
      : 0;
  const posterLarge = raw.poster_path
    ? `${TMDB_IMAGE_BASE}/w500${raw.poster_path}`
    : "";
  const posterMedium = raw.poster_path
    ? `${TMDB_IMAGE_BASE}/w342${raw.poster_path}`
    : "";
  const backdrop = raw.backdrop_path
    ? `${TMDB_IMAGE_BASE}/w1280${raw.backdrop_path}`
    : posterLarge;
  const genres = Array.isArray(raw.genre_ids)
    ? raw.genre_ids
        .map((id) => TMDB_GENRE_MAP[id])
        .filter((g): g is string => Boolean(g))
    : [];

  return {
    id: movieId,
    imdb_code: String(raw.id),
    title,
    title_english: title,
    title_long: year ? `${title} (${year})` : title,
    year,
    rating,
    genres,
    summary: raw.overview || undefined,
    description_full: raw.overview || undefined,
    language: raw.original_language || undefined,
    background_image: backdrop,
    background_image_original: backdrop,
    medium_cover_image: posterMedium,
    large_cover_image: posterLarge,
    torrents: [],
  };
}

/**
 * Fetch TMDB's official global trending movies (1 fast JSON request).
 * Returns an empty array when TMDB_API_KEY is not configured.
 */
export async function fetchTmdbTrendingMovies(
  window: "day" | "week" = "week"
): Promise<Movie[]> {
  const data = await fetchTmdbJson<{ results?: TmdbMovieListItem[] }>(
    `/trending/movie/${window}`,
    { language: "en-US", page: "1" }
  );
  if (!Array.isArray(data?.results)) return [];
  return data.results
    .map(normalizeTmdbListItem)
    .filter((m): m is Movie => Boolean(m));
}

/**
 * Fetch full TMDB movie details including IMDb ID, cast, runtime, and trailer
 * in 1 single API call using `append_to_response`.
 */
export async function fetchTmdbMovieDetails(
  tmdbId: number
): Promise<{ movie: Movie; imdbCode: string | null } | null> {
  const data = await fetchTmdbJson<TmdbMovieDetailResponse>(
    `/movie/${tmdbId}`,
    {
      language: "en-US",
      append_to_response: "external_ids,credits,videos",
    }
  );
  if (!data || !data.id) return null;

  const base = normalizeTmdbListItem(data);
  if (!base) return null;

  const rawImdb = (data.imdb_id || data.external_ids?.imdb_id || "")
    .trim()
    .toLowerCase();
  const imdbCode = /^tt\d{5,9}$/i.test(rawImdb) ? rawImdb : null;

  const genres = Array.isArray(data.genres)
    ? data.genres
        .map((g) => g?.name?.trim())
        .filter((g): g is string => Boolean(g))
    : base.genres;

  const cast: CastMember[] | undefined = Array.isArray(data.credits?.cast)
    ? data.credits.cast
        .filter((c) => Boolean(c?.name?.trim()))
        .slice(0, 8)
        .map((c) => ({
          name: c.name!.trim(),
          character_name: c.character?.trim() || undefined,
          url_small_image: c.profile_path
            ? `${TMDB_IMAGE_BASE}/w185${c.profile_path}`
            : undefined,
        }))
    : undefined;

  const videos = Array.isArray(data.videos?.results) ? data.videos.results : [];
  const trailer =
    videos.find(
      (v) => v.site === "YouTube" && v.type === "Trailer" && v.official && v.key
    ) ||
    videos.find((v) => v.site === "YouTube" && v.type === "Trailer" && v.key) ||
    videos.find((v) => v.site === "YouTube" && v.key);

  const movie: Movie = {
    ...base,
    imdb_code: imdbCode || String(tmdbId),
    runtime:
      typeof data.runtime === "number" && data.runtime > 0
        ? data.runtime
        : undefined,
    genres,
    cast,
    yt_trailer_code: trailer?.key || undefined,
  };

  return { movie, imdbCode };
}
