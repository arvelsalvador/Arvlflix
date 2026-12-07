import type { CastMember, Movie } from "@/types/movie";
import type {
  SeriesCastMember,
  SeriesDetailResponse,
  SeriesEpisode,
  SeriesShow,
} from "@/types/series";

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

const TMDB_GENRE_ID_BY_NAME: Record<string, number> = {
  action: 28,
  adventure: 12,
  animation: 16,
  comedy: 35,
  crime: 80,
  documentary: 99,
  drama: 18,
  family: 10751,
  fantasy: 14,
  history: 36,
  horror: 27,
  music: 10402,
  mystery: 9648,
  romance: 10749,
  "sci-fi": 878,
  "science fiction": 878,
  thriller: 53,
  war: 10752,
  western: 37,
};

const TMDB_TV_GENRE_MAP: Record<number, string> = {
  10759: "Action & Adventure",
  16: "Animation",
  35: "Comedy",
  80: "Crime",
  99: "Documentary",
  18: "Drama",
  10751: "Family",
  10762: "Kids",
  9648: "Mystery",
  10763: "News",
  10764: "Reality",
  10765: "Sci-Fi & Fantasy",
  10766: "Soap",
  10767: "Talk",
  10768: "War & Politics",
  37: "Western",
};

const TMDB_TV_GENRE_ID_BY_NAME: Record<string, number> = {
  action: 10759,
  adventure: 10759,
  "action & adventure": 10759,
  animation: 16,
  comedy: 35,
  crime: 80,
  documentary: 99,
  drama: 18,
  family: 10751,
  fantasy: 10765,
  horror: 9648,
  mystery: 9648,
  romance: 18,
  "sci-fi": 10765,
  "science-fiction": 10765,
  "sci-fi & fantasy": 10765,
  thriller: 80,
  war: 10768,
  western: 37,
};

interface TmdbPagedResponse<T> {
  page?: number;
  total_pages?: number;
  results?: T[];
}

interface TmdbTvListItem {
  id?: number;
  name?: string;
  original_name?: string;
  overview?: string;
  first_air_date?: string;
  vote_average?: number;
  poster_path?: string | null;
  backdrop_path?: string | null;
  genre_ids?: number[];
  original_language?: string;
}

interface TmdbTvDetailResponse extends TmdbTvListItem {
  status?: string | null;
  episode_run_time?: number[];
  genres?: { id?: number; name?: string }[];
  networks?: { name?: string }[];
  seasons?: { season_number?: number; episode_count?: number }[];
  external_ids?: { imdb_id?: string | null };
  credits?: {
    cast?: {
      name?: string;
      character?: string;
      profile_path?: string | null;
    }[];
  };
}

interface TmdbTvSeasonResponse {
  season_number?: number;
  episodes?: {
    id?: number;
    name?: string;
    season_number?: number;
    episode_number?: number;
    air_date?: string | null;
    runtime?: number | null;
    vote_average?: number | null;
    overview?: string | null;
    still_path?: string | null;
  }[];
}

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

const TMDB_PAGE_SIZE = 20;

async function fetchTmdbSlice<T extends { id: number }>(
  fetchSinglePage: (
    tmdbPage: number
  ) => Promise<{ items: T[]; totalPages: number }>,
  page: number,
  limit: number
): Promise<{ items: T[]; hasMore: boolean; totalPages: number }> {
  const safePage = Math.max(1, Math.floor(page));
  const safeLimit = Math.max(1, Math.min(50, Math.floor(limit)));
  const startIndex = (safePage - 1) * safeLimit;
  const endIndex = startIndex + safeLimit - 1;
  const firstTmdbPage = Math.floor(startIndex / TMDB_PAGE_SIZE) + 1;
  const lastTmdbPage = Math.min(500, Math.floor(endIndex / TMDB_PAGE_SIZE) + 1);

  if (firstTmdbPage > 500) {
    return { items: [], hasMore: false, totalPages: 1 };
  }

  const pageNums: number[] = [];
  for (let p = firstTmdbPage; p <= lastTmdbPage; p++) {
    pageNums.push(p);
  }

  const responses = await Promise.all(pageNums.map((p) => fetchSinglePage(p)));
  const tmdbTotalPages = Math.min(
    500,
    Math.max(1, responses[0]?.totalPages ?? 1)
  );

  // Dedupe while preserving order across adjacent TMDB pages
  const combined: T[] = [];
  const seen = new Set<number>();
  for (const r of responses) {
    for (const item of r.items) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        combined.push(item);
      }
    }
  }

  const offsetInCombined = startIndex - (firstTmdbPage - 1) * TMDB_PAGE_SIZE;
  const sliced = combined.slice(offsetInCombined, offsetInCombined + safeLimit);
  const totalPages = Math.max(
    1,
    Math.floor((tmdbTotalPages * TMDB_PAGE_SIZE) / safeLimit)
  );

  return {
    items: sliced,
    hasMore: safePage < totalPages && sliced.length >= safeLimit,
    totalPages,
  };
}

/**
 * Fetch TMDB's official global trending movies (1 fast JSON request).
 * Returns an empty array when TMDB_API_KEY is not configured.
 */
export async function fetchTmdbTrendingMovies(
  window: "day" | "week" = "week"
): Promise<Movie[]> {
  const result = await fetchTmdbTrendingMoviesPage(window, 1, 20);
  return result.movies;
}

export async function fetchTmdbTrendingMoviesPage(
  window: "day" | "week" = "week",
  page = 1,
  limit = 24
): Promise<{ movies: Movie[]; hasMore: boolean; totalPages: number }> {
  const result = await fetchTmdbSlice(
    async (tmdbPage) => {
      const data = await fetchTmdbJson<TmdbPagedResponse<TmdbMovieListItem>>(
        `/trending/movie/${window}`,
        { language: "en-US", page: String(tmdbPage) }
      );
      const items = Array.isArray(data?.results)
        ? data.results
            .map(normalizeTmdbListItem)
            .filter((m): m is Movie => Boolean(m))
        : [];
      return { items, totalPages: Number(data?.total_pages) || 1 };
    },
    page,
    limit
  );
  return {
    movies: result.items,
    hasMore: result.hasMore,
    totalPages: result.totalPages,
  };
}

export async function fetchTmdbNowPlayingMoviesPage(
  page = 1,
  limit = 24
): Promise<{ movies: Movie[]; hasMore: boolean; totalPages: number }> {
  const result = await fetchTmdbSlice(
    async (tmdbPage) => {
      const data = await fetchTmdbJson<TmdbPagedResponse<TmdbMovieListItem>>(
        "/movie/now_playing",
        { language: "en-US", page: String(tmdbPage) }
      );
      const items = Array.isArray(data?.results)
        ? data.results
            .map(normalizeTmdbListItem)
            .filter((m): m is Movie => Boolean(m))
        : [];
      return { items, totalPages: Number(data?.total_pages) || 1 };
    },
    page,
    limit
  );
  return {
    movies: result.items,
    hasMore: result.hasMore,
    totalPages: result.totalPages,
  };
}

export async function fetchTmdbMoviesByGenrePage(
  genre: string,
  page = 1,
  sortBy: "popularity.desc" | "primary_release_date.desc" = "popularity.desc",
  limit = 24
): Promise<{ movies: Movie[]; hasMore: boolean; totalPages: number }> {
  const genreId = TMDB_GENRE_ID_BY_NAME[genre.trim().toLowerCase()];
  if (!genreId) return { movies: [], hasMore: false, totalPages: 1 };
  const result = await fetchTmdbSlice(
    async (tmdbPage) => {
      const params: Record<string, string> = {
        language: "en-US",
        page: String(tmdbPage),
        with_genres: String(genreId),
        sort_by: sortBy,
        include_adult: "false",
      };
      if (sortBy === "primary_release_date.desc") {
        params["vote_count.gte"] = "20";
        params["primary_release_date.lte"] = new Date().toISOString().slice(0, 10);
      }
      const data = await fetchTmdbJson<TmdbPagedResponse<TmdbMovieListItem>>(
        "/discover/movie",
        params
      );
      const items = Array.isArray(data?.results)
        ? data.results
            .map(normalizeTmdbListItem)
            .filter((m): m is Movie => Boolean(m))
        : [];
      return { items, totalPages: Number(data?.total_pages) || 1 };
    },
    page,
    limit
  );
  return {
    movies: result.items,
    hasMore: result.hasMore,
    totalPages: result.totalPages,
  };
}

export async function fetchTmdbRatedMoviesPage(
  category: "top_rated" | "decent_rated",
  genre?: string,
  page = 1,
  limit = 24
): Promise<{ movies: Movie[]; hasMore: boolean; totalPages: number }> {
  let genreId: number | undefined;
  if (genre) {
    genreId = TMDB_GENRE_ID_BY_NAME[genre.trim().toLowerCase()];
    if (!genreId) return { movies: [], hasMore: false, totalPages: 1 };
  }
  const result = await fetchTmdbSlice(
    async (tmdbPage) => {
      const params: Record<string, string> = {
        language: "en-US",
        page: String(tmdbPage),
        sort_by: "vote_average.desc",
        "vote_count.gte": "200",
        include_adult: "false",
      };
      if (genreId) {
        params.with_genres = String(genreId);
      }
      if (category === "top_rated") {
        params["vote_average.gte"] = "7.5";
      } else {
        params["vote_average.gte"] = "5.0";
        params["vote_average.lte"] = "7.4";
      }
      const data = await fetchTmdbJson<TmdbPagedResponse<TmdbMovieListItem>>(
        "/discover/movie",
        params
      );
      const items = Array.isArray(data?.results)
        ? data.results
            .map(normalizeTmdbListItem)
            .filter((m): m is Movie => Boolean(m))
        : [];
      return { items, totalPages: Number(data?.total_pages) || 1 };
    },
    page,
    limit
  );
  return {
    movies: result.items,
    hasMore: result.hasMore,
    totalPages: result.totalPages,
  };
}

export async function searchTmdbMovies(
  query: string,
  page = 1,
  limit = 24
): Promise<{ movies: Movie[]; hasMore: boolean; totalPages: number }> {
  const trimmed = query.trim();
  if (!trimmed) return { movies: [], hasMore: false, totalPages: 1 };
  const result = await fetchTmdbSlice(
    async (tmdbPage) => {
      const data = await fetchTmdbJson<TmdbPagedResponse<TmdbMovieListItem>>(
        "/search/movie",
        {
          query: trimmed,
          language: "en-US",
          include_adult: "false",
          page: String(tmdbPage),
        }
      );
      const items = Array.isArray(data?.results)
        ? data.results
            .map(normalizeTmdbListItem)
            .filter((m): m is Movie => Boolean(m))
        : [];
      return { items, totalPages: Number(data?.total_pages) || 1 };
    },
    page,
    limit
  );
  return {
    movies: result.items,
    hasMore: result.hasMore,
    totalPages: result.totalPages,
  };
}

function normalizeTmdbTvListItem(raw: TmdbTvListItem): SeriesShow | null {
  const showId = tmdbIdToMovieId(raw.id);
  const name = (raw.name || raw.original_name || "").trim();
  if (!showId || !name) return null;

  const year = parseReleaseYear(raw.first_air_date);
  const rating =
    typeof raw.vote_average === "number" && Number.isFinite(raw.vote_average)
      ? Math.round(raw.vote_average * 10) / 10
      : 0;
  const poster = raw.poster_path ? `${TMDB_IMAGE_BASE}/w500${raw.poster_path}` : "";
  const backdrop = raw.backdrop_path
    ? `${TMDB_IMAGE_BASE}/w1280${raw.backdrop_path}`
    : poster;
  const genres = Array.isArray(raw.genre_ids)
    ? raw.genre_ids
        .map((id) => TMDB_TV_GENRE_MAP[id])
        .filter((g): g is string => Boolean(g))
    : [];

  return {
    id: showId,
    name,
    premiered: raw.first_air_date || undefined,
    year,
    rating,
    language: raw.original_language || undefined,
    genres,
    summary: raw.overview || "",
    imdb_id: String(raw.id),
    poster,
    backdrop,
  };
}

export async function fetchTmdbTrendingSeriesPage(
  window: "day" | "week" = "week",
  page = 1,
  limit = 24
): Promise<{ items: SeriesShow[]; hasMore: boolean; totalPages: number }> {
  return fetchTmdbSlice(
    async (tmdbPage) => {
      const data = await fetchTmdbJson<TmdbPagedResponse<TmdbTvListItem>>(
        `/trending/tv/${window}`,
        { language: "en-US", page: String(tmdbPage) }
      );
      const items = Array.isArray(data?.results)
        ? data.results
            .map(normalizeTmdbTvListItem)
            .filter((s): s is SeriesShow => Boolean(s))
        : [];
      return { items, totalPages: Number(data?.total_pages) || 1 };
    },
    page,
    limit
  );
}

export async function fetchTmdbSeriesDiscoverPage(options: {
  genre?: string;
  page?: number;
  limit?: number;
  sortBy?: "popularity.desc" | "first_air_date.desc";
}): Promise<{ items: SeriesShow[]; hasMore: boolean; totalPages: number }> {
  const sortBy = options.sortBy ?? "popularity.desc";
  let genreId: number | undefined;
  if (options.genre) {
    genreId = TMDB_TV_GENRE_ID_BY_NAME[options.genre.trim().toLowerCase()];
    if (!genreId) return { items: [], hasMore: false, totalPages: 1 };
  }
  return fetchTmdbSlice(
    async (tmdbPage) => {
      const params: Record<string, string> = {
        language: "en-US",
        page: String(tmdbPage),
        sort_by: sortBy,
        include_adult: "false",
      };
      if (genreId) {
        params.with_genres = String(genreId);
      }
      if (sortBy === "first_air_date.desc") {
        params["vote_count.gte"] = "15";
        params["first_air_date.lte"] = new Date().toISOString().slice(0, 10);
      }
      const data = await fetchTmdbJson<TmdbPagedResponse<TmdbTvListItem>>(
        "/discover/tv",
        params
      );
      const items = Array.isArray(data?.results)
        ? data.results
            .map(normalizeTmdbTvListItem)
            .filter((s): s is SeriesShow => Boolean(s))
        : [];
      return { items, totalPages: Number(data?.total_pages) || 1 };
    },
    options.page ?? 1,
    options.limit ?? 24
  );
}

export async function fetchTmdbRatedSeriesPage(
  category: "top_rated" | "decent_rated",
  genre?: string,
  page = 1,
  limit = 24
): Promise<{ items: SeriesShow[]; hasMore: boolean; totalPages: number }> {
  let genreId: number | undefined;
  if (genre) {
    genreId = TMDB_TV_GENRE_ID_BY_NAME[genre.trim().toLowerCase()];
    if (!genreId) return { items: [], hasMore: false, totalPages: 1 };
  }
  return fetchTmdbSlice(
    async (tmdbPage) => {
      const params: Record<string, string> = {
        language: "en-US",
        page: String(tmdbPage),
        sort_by: "vote_average.desc",
        "vote_count.gte": "150",
        include_adult: "false",
      };
      if (genreId) {
        params.with_genres = String(genreId);
      }
      if (category === "top_rated") {
        params["vote_average.gte"] = "7.5";
      } else {
        params["vote_average.gte"] = "5.0";
        params["vote_average.lte"] = "7.4";
      }
      const data = await fetchTmdbJson<TmdbPagedResponse<TmdbTvListItem>>(
        "/discover/tv",
        params
      );
      const items = Array.isArray(data?.results)
        ? data.results
            .map(normalizeTmdbTvListItem)
            .filter((s): s is SeriesShow => Boolean(s))
        : [];
      return { items, totalPages: Number(data?.total_pages) || 1 };
    },
    page,
    limit
  );
}

export async function searchTmdbSeries(
  query: string,
  page = 1,
  limit = 24
): Promise<{ items: SeriesShow[]; hasMore: boolean; totalPages: number }> {
  const trimmed = query.trim();
  if (!trimmed) return { items: [], hasMore: false, totalPages: 1 };
  return fetchTmdbSlice(
    async (tmdbPage) => {
      const data = await fetchTmdbJson<TmdbPagedResponse<TmdbTvListItem>>(
        "/search/tv",
        {
          query: trimmed,
          language: "en-US",
          include_adult: "false",
          page: String(tmdbPage),
        }
      );
      const items = Array.isArray(data?.results)
        ? data.results
            .map(normalizeTmdbTvListItem)
            .filter((s): s is SeriesShow => Boolean(s))
        : [];
      return { items, totalPages: Number(data?.total_pages) || 1 };
    },
    page,
    limit
  );
}

export async function fetchTmdbSeriesDetails(
  tmdbId: number
): Promise<SeriesDetailResponse | null> {
  const data = await fetchTmdbJson<TmdbTvDetailResponse>(`/tv/${tmdbId}`, {
    language: "en-US",
    append_to_response: "external_ids,credits",
  });
  if (!data || !data.id) return null;

  const base = normalizeTmdbTvListItem(data);
  if (!base) return null;

  const rawImdb = (data.external_ids?.imdb_id || "").trim().toLowerCase();
  const imdbId = /^tt\d{5,9}$/i.test(rawImdb) ? rawImdb : String(tmdbId);

  const genres = Array.isArray(data.genres)
    ? data.genres
        .map((g) => g?.name?.trim())
        .filter((g): g is string => Boolean(g))
    : base.genres;

  const cast: SeriesCastMember[] | undefined = Array.isArray(data.credits?.cast)
    ? data.credits.cast
        .filter((c) => Boolean(c?.name?.trim()))
        .slice(0, 8)
        .map((c) => ({
          name: c.name!.trim(),
          character: c.character?.trim() || undefined,
          image: c.profile_path
            ? `${TMDB_IMAGE_BASE}/w185${c.profile_path}`
            : undefined,
        }))
    : undefined;

  const show: SeriesShow = {
    ...base,
    imdb_id: imdbId,
    status: data.status || undefined,
    runtime: data.episode_run_time?.[0] ?? null,
    genres,
    network: data.networks?.[0]?.name || undefined,
    cast,
  };

  const seasonNumbers = (data.seasons ?? [])
    .map((s) => s.season_number)
    .filter(
      (n): n is number =>
        typeof n === "number" && Number.isInteger(n) && n > 0
    )
    .sort((a, b) => a - b)
    .slice(0, 15);

  const seasonPayloads = await Promise.all(
    seasonNumbers.map((sn) =>
      fetchTmdbJson<TmdbTvSeasonResponse>(`/tv/${tmdbId}/season/${sn}`, {
        language: "en-US",
      })
    )
  );

  const episodes: SeriesEpisode[] = [];
  for (const seasonData of seasonPayloads) {
    if (!Array.isArray(seasonData?.episodes)) continue;
    for (const ep of seasonData.episodes) {
      if (
        typeof ep.season_number !== "number" ||
        typeof ep.episode_number !== "number" ||
        ep.season_number <= 0 ||
        ep.episode_number <= 0
      ) {
        continue;
      }
      episodes.push({
        id: ep.id ?? ep.season_number * 10000 + ep.episode_number,
        name: ep.name?.trim() || `Episode ${ep.episode_number}`,
        season: ep.season_number,
        number: ep.episode_number,
        airdate: ep.air_date || undefined,
        runtime: ep.runtime ?? null,
        rating:
          typeof ep.vote_average === "number" && ep.vote_average > 0
            ? Math.round(ep.vote_average * 10) / 10
            : null,
        summary: ep.overview?.trim() || undefined,
        image: ep.still_path
          ? `${TMDB_IMAGE_BASE}/w500${ep.still_path}`
          : undefined,
        torrents: [],
      });
    }
  }

  const seasons = Array.from(new Set(episodes.map((e) => e.season))).sort(
    (a, b) => a - b
  );

  return { show, episodes, seasons };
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
