import type { CastMember, Movie } from "@/types/movie";
import type {
  SeriesCastMember,
  SeriesDetailResponse,
  SeriesEpisode,
  SeriesShow,
} from "@/types/series";
import type { RawSuggestionCandidate } from "@/lib/searchSuggestions";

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
  vote_count?: number;
  popularity?: number;
  poster_path?: string | null;
  backdrop_path?: string | null;
  genre_ids?: number[];
  original_language?: string;
  origin_country?: string[];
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
  vote_count?: number;
  popularity?: number;
  poster_path?: string | null;
  backdrop_path?: string | null;
  genre_ids?: number[];
  original_language?: string;
}

export interface TmdbReleaseDatesResponse {
  id?: number;
  results?: {
    iso_3166_1?: string;
    release_dates?: {
      release_date?: string;
      type?: number;
    }[];
  }[];
}

interface TmdbCollectionResponse {
  id?: number;
  name?: string;
  parts?: TmdbMovieListItem[];
}

interface TmdbMovieDetailResponse extends TmdbMovieListItem {
  imdb_id?: string | null;
  runtime?: number | null;
  genres?: { id?: number; name?: string }[];
  belongs_to_collection?: {
    id?: number;
    name?: string;
    poster_path?: string | null;
    backdrop_path?: string | null;
  } | null;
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
  recommendations?: {
    results?: TmdbMovieListItem[];
  };
  similar?: {
    results?: TmdbMovieListItem[];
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
  params?: Record<string, string>,
  timeoutMs = REQUEST_TIMEOUT_MS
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
      signal: AbortSignal.timeout(timeoutMs),
      next: { revalidate: 300 },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

const DIGITAL_RELEASE_TYPES = new Set([4, 5, 6]); // 4=Digital, 5=Physical, 6=TV
const RECENT_RELEASE_CHECK_WINDOW_DAYS = 45;
const THEATRICAL_FALLBACK_BUFFER_DAYS = 30;
const RELEASE_CHECK_TIMEOUT_MS = 1800;
const RELEASE_STATUS_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_RELEASE_STATUS_CACHE = 500;

const RELEASE_STATUS_CACHE = new Map<
  number,
  { available: boolean; expiresAt: number }
>();

export function getTodayIsoDate(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function daysSinceReleaseDate(
  releaseDate?: string,
  now = new Date()
): number | null {
  if (!releaseDate) return null;
  const trimmed = releaseDate.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;
  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);
  const releaseUtc = Date.UTC(year, month - 1, day);
  if (!Number.isFinite(releaseUtc)) return null;
  const todayUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );
  return Math.floor((todayUtc - releaseUtc) / 86_400_000);
}

export function hasDigitalReleaseOnOrBefore(
  payload: TmdbReleaseDatesResponse | null,
  todayIso: string
): boolean {
  if (!Array.isArray(payload?.results)) return false;
  for (const country of payload.results) {
    if (!Array.isArray(country?.release_dates)) continue;
    for (const rd of country.release_dates) {
      if (typeof rd?.type !== "number" || !DIGITAL_RELEASE_TYPES.has(rd.type)) {
        continue;
      }
      const datePart = (rd.release_date || "").trim().slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(datePart) && datePart <= todayIso) {
        return true;
      }
    }
  }
  return false;
}

export function classifyTmdbMovieAvailability(
  raw: Pick<TmdbMovieListItem, "release_date" | "vote_count">,
  options?: { now?: Date; minVotes?: number }
): "reject" | "accept" | "needs_digital_check" {
  const now = options?.now ?? new Date();
  const minVotes = options?.minVotes ?? 0;
  const days = daysSinceReleaseDate(raw.release_date, now);
  if (days === null || days < 0) return "reject";
  if (
    minVotes > 0 &&
    typeof raw.vote_count === "number" &&
    raw.vote_count < minVotes
  ) {
    return "reject";
  }
  if (days >= RECENT_RELEASE_CHECK_WINDOW_DAYS) return "accept";
  return "needs_digital_check";
}

async function hasAvailableDigitalRelease(
  tmdbId: number,
  todayIso: string
): Promise<boolean | null> {
  const cached = RELEASE_STATUS_CACHE.get(tmdbId);
  if (cached) {
    if (Date.now() < cached.expiresAt) return cached.available;
    RELEASE_STATUS_CACHE.delete(tmdbId);
  }

  const data = await fetchTmdbJson<TmdbReleaseDatesResponse>(
    `/movie/${tmdbId}/release_dates`,
    undefined,
    RELEASE_CHECK_TIMEOUT_MS
  );
  if (!data) return null;

  const available = hasDigitalReleaseOnOrBefore(data, todayIso);
  if (RELEASE_STATUS_CACHE.size >= MAX_RELEASE_STATUS_CACHE) {
    const oldestKey = RELEASE_STATUS_CACHE.keys().next().value;
    if (oldestKey !== undefined) RELEASE_STATUS_CACHE.delete(oldestKey);
  }
  RELEASE_STATUS_CACHE.set(tmdbId, {
    available,
    expiresAt: Date.now() + RELEASE_STATUS_CACHE_TTL_MS,
  });
  return available;
}

export function resolveRecentReleaseQuality(
  daysSinceRelease: number | null,
  hasDigital: boolean | null
): "CAM" | undefined {
  if (hasDigital === true) return undefined;
  if (hasDigital === false) return "CAM";
  if (daysSinceRelease !== null && daysSinceRelease >= THEATRICAL_FALLBACK_BUFFER_DAYS) {
    return undefined;
  }
  return "CAM";
}

async function filterAvailableTmdbMovies(
  rawItems: TmdbMovieListItem[] | undefined,
  options?: { minVotes?: number; now?: Date }
): Promise<Movie[]> {
  if (!Array.isArray(rawItems) || rawItems.length === 0) return [];
  const now = options?.now ?? new Date();
  const todayIso = getTodayIsoDate(now);

  const decisions = await Promise.all(
    rawItems.map(async (raw): Promise<Movie | null> => {
      const verdict = classifyTmdbMovieAvailability(raw, options);
      if (verdict === "reject") return null;
      if (verdict === "accept") {
        const accepted = normalizeTmdbListItem(raw);
        return accepted ? { ...accepted, embedded_quality: "HD" } : null;
      }

      // Recently released (< 45 days): keep theatrical-only releases visible and
      // tag them as CAM until a Digital/Physical/TV release is available.
      const normalized = normalizeTmdbListItem(raw);
      if (!normalized) return null;

      let hasDigital: boolean | null = null;
      if (typeof raw.id === "number" && raw.id > 0) {
        hasDigital = await hasAvailableDigitalRelease(raw.id, todayIso);
      }
      const days = daysSinceReleaseDate(raw.release_date, now);
      const quality = resolveRecentReleaseQuality(days, hasDigital);
      return quality
        ? { ...normalized, quality, embedded_quality: quality }
        : { ...normalized, embedded_quality: "HD" };
    })
  );

  return decisions.filter((m): m is Movie => Boolean(m));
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
const MAX_TMDB_TOPUP_PAGES = 5;

export async function fetchTmdbSlice<T extends { id: number }>(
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
  let sliced = combined.slice(offsetInCombined, offsetInCombined + safeLimit);

  // If filtering (e.g. unreleased movies) shortened this page, top up from subsequent TMDB pages.
  let nextTmdbPage = lastTmdbPage + 1;
  let extraFetched = 0;
  while (
    sliced.length < safeLimit &&
    nextTmdbPage <= tmdbTotalPages &&
    extraFetched < MAX_TMDB_TOPUP_PAGES
  ) {
    const extra = await fetchSinglePage(nextTmdbPage);
    nextTmdbPage += 1;
    extraFetched += 1;
    if (extra.items.length === 0) break;
    for (const item of extra.items) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        combined.push(item);
      }
    }
    sliced = combined.slice(offsetInCombined, offsetInCombined + safeLimit);
  }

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
      const items = await filterAvailableTmdbMovies(data?.results);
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
  const todayIso = getTodayIsoDate();
  const result = await fetchTmdbSlice(
    async (tmdbPage) => {
      // No release-type or vote-count restrictions so all newly released theatrical
      // and CAM movies appear (tagged CAM via filterAvailableTmdbMovies until digital drops).
      const data = await fetchTmdbJson<TmdbPagedResponse<TmdbMovieListItem>>(
        "/discover/movie",
        {
          language: "en-US",
          page: String(tmdbPage),
          sort_by: "primary_release_date.desc",
          include_adult: "false",
          "release_date.lte": todayIso,
          "primary_release_date.lte": todayIso,
        }
      );
      const items = await filterAvailableTmdbMovies(data?.results);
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
  const todayIso = getTodayIsoDate();
  const result = await fetchTmdbSlice(
    async (tmdbPage) => {
      const params: Record<string, string> = {
        language: "en-US",
        page: String(tmdbPage),
        with_genres: String(genreId),
        sort_by: sortBy,
        include_adult: "false",
        "release_date.lte": todayIso,
        "primary_release_date.lte": todayIso,
      };
      const data = await fetchTmdbJson<TmdbPagedResponse<TmdbMovieListItem>>(
        "/discover/movie",
        params
      );
      const items = await filterAvailableTmdbMovies(data?.results);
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
  const todayIso = getTodayIsoDate();
  const result = await fetchTmdbSlice(
    async (tmdbPage) => {
      const params: Record<string, string> = {
        language: "en-US",
        page: String(tmdbPage),
        sort_by: "vote_average.desc",
        "vote_count.gte": "200",
        include_adult: "false",
        "release_date.lte": todayIso,
        "primary_release_date.lte": todayIso,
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
      const items = await filterAvailableTmdbMovies(data?.results);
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
      const items = await filterAvailableTmdbMovies(data?.results);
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

/**
 * Fast TMDB movie search for live suggestions.
 * Preserves popularity, vote_count, release_date, and upcoming releases so
 * the suggestion ranking engine can apply popularity/recency/exact-match rules.
 */
export async function searchTmdbMovieSuggestions(
  query: string,
  limit = 20
): Promise<RawSuggestionCandidate[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const data = await fetchTmdbJson<TmdbPagedResponse<TmdbMovieListItem>>(
    "/search/movie",
    {
      query: trimmed,
      language: "en-US",
      include_adult: "false",
      page: "1",
    },
    5000
  );
  if (!data) {
    throw new Error("TMDB movie search unavailable");
  }
  const rawList = Array.isArray(data.results) ? data.results : [];
  const candidates: RawSuggestionCandidate[] = [];
  for (const raw of rawList) {
    const movieId = tmdbIdToMovieId(raw.id);
    const title = (raw.title || raw.original_title || "").trim();
    if (!movieId || !title) continue;
    const altTitles =
      raw.original_title && raw.original_title.trim() !== title
        ? [raw.original_title.trim()]
        : undefined;
    const genres = Array.isArray(raw.genre_ids)
      ? raw.genre_ids
          .map((id) => TMDB_GENRE_MAP[id])
          .filter((g): g is string => Boolean(g))
      : [];
    const poster = raw.poster_path
      ? `${TMDB_IMAGE_BASE}/w342${raw.poster_path}`
      : "";
    const backdrop = raw.backdrop_path
      ? `${TMDB_IMAGE_BASE}/w780${raw.backdrop_path}`
      : poster;
    candidates.push({
      id: movieId,
      kind: "movie",
      title,
      altTitles,
      year: parseReleaseYear(raw.release_date),
      releaseDate: raw.release_date || undefined,
      rating:
        typeof raw.vote_average === "number" && Number.isFinite(raw.vote_average)
          ? Math.round(raw.vote_average * 10) / 10
          : 0,
      poster,
      backdrop,
      genre: genres[0],
      popularity: typeof raw.popularity === "number" ? raw.popularity : 0,
      voteCount: typeof raw.vote_count === "number" ? raw.vote_count : 0,
    });
    if (candidates.length >= limit) break;
  }
  return candidates;
}

const TMDB_ANIMATION_GENRE_ID = 16;
const TMDB_ANIME_LANGUAGES = new Set(["ja", "zh", "cn", "ko"]);
const TMDB_ANIME_COUNTRIES = new Set(["JP", "CN", "TW", "HK", "KR"]);

function isTmdbAnimeSeries(raw: TmdbTvListItem): boolean {
  const genres = Array.isArray(raw.genre_ids) ? raw.genre_ids : [];
  if (!genres.includes(TMDB_ANIMATION_GENRE_ID)) return false;

  const lang = (raw.original_language || "").trim().toLowerCase();
  if (TMDB_ANIME_LANGUAGES.has(lang)) return true;

  const countries = Array.isArray(raw.origin_country) ? raw.origin_country : [];
  return countries.some((code) =>
    TMDB_ANIME_COUNTRIES.has(code.trim().toUpperCase())
  );
}

function normalizeTmdbTvListItem(raw: TmdbTvListItem): SeriesShow | null {
  if (isTmdbAnimeSeries(raw)) return null;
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

  const firstAirDate = (raw.first_air_date || "").trim();
  const isAired =
    !firstAirDate ||
    (/^\d{4}-\d{2}-\d{2}/.test(firstAirDate) &&
      firstAirDate.slice(0, 10) <= getTodayIsoDate());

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
    embedded_quality: isAired ? "HD" : undefined,
    quality: isAired ? "HD" : undefined,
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

/**
 * Fast TMDB TV series search for live suggestions.
 * Excludes anime (handled by AniList) and preserves popularity, vote_count,
 * and first_air_date for the suggestion ranking engine.
 */
export async function searchTmdbSeriesSuggestions(
  query: string,
  limit = 20
): Promise<RawSuggestionCandidate[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const data = await fetchTmdbJson<TmdbPagedResponse<TmdbTvListItem>>(
    "/search/tv",
    {
      query: trimmed,
      language: "en-US",
      include_adult: "false",
      page: "1",
    },
    5000
  );
  if (!data) {
    throw new Error("TMDB series search unavailable");
  }
  const rawList = Array.isArray(data.results) ? data.results : [];
  const candidates: RawSuggestionCandidate[] = [];
  for (const raw of rawList) {
    if (isTmdbAnimeSeries(raw)) continue;
    const showId = tmdbIdToMovieId(raw.id);
    const title = (raw.name || raw.original_name || "").trim();
    if (!showId || !title) continue;
    const altTitles =
      raw.original_name && raw.original_name.trim() !== title
        ? [raw.original_name.trim()]
        : undefined;
    const genres = Array.isArray(raw.genre_ids)
      ? raw.genre_ids
          .map((id) => TMDB_TV_GENRE_MAP[id])
          .filter((g): g is string => Boolean(g))
      : [];
    const poster = raw.poster_path
      ? `${TMDB_IMAGE_BASE}/w342${raw.poster_path}`
      : "";
    const backdrop = raw.backdrop_path
      ? `${TMDB_IMAGE_BASE}/w780${raw.backdrop_path}`
      : poster;
    candidates.push({
      id: showId,
      kind: "series",
      title,
      altTitles,
      year: parseReleaseYear(raw.first_air_date),
      releaseDate: raw.first_air_date || undefined,
      rating:
        typeof raw.vote_average === "number" && Number.isFinite(raw.vote_average)
          ? Math.round(raw.vote_average * 10) / 10
          : 0,
      poster,
      backdrop,
      genre: genres[0],
      popularity: typeof raw.popularity === "number" ? raw.popularity : 0,
      voteCount: typeof raw.vote_count === "number" ? raw.vote_count : 0,
    });
    if (candidates.length >= limit) break;
  }
  return candidates;
}

export async function fetchTmdbTvBackdropByImdb(
  imdbId?: string | null
): Promise<string | null> {
  if (!isTmdbConfigured() || !imdbId) return null;
  const cleaned = imdbId.trim().toLowerCase();
  if (!/^tt\d{5,9}$/i.test(cleaned)) return null;
  const data = await fetchTmdbJson<{
    tv_results?: { backdrop_path?: string | null }[];
  }>(`/find/${encodeURIComponent(cleaned)}`, { external_source: "imdb_id" }, 2500);
  const path = data?.tv_results?.[0]?.backdrop_path;
  return path ? `${TMDB_IMAGE_BASE}/w1280${path}` : null;
}

function stripAnimeSeasonSuffix(title: string): string {
  return title
    .replace(/\b(?:season\s*\d+|\d+(?:st|nd|rd|th)\s*season|part\s*\d+|cour\s*\d+|final\s*season)\b/gi, "")
    .replace(/[:\-–—]+\s*$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeBackdropMatchKey(value?: string | null): string {
  return (value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export async function fetchTmdbAnimeBackdrop(options: {
  titles: (string | null | undefined)[];
  year?: number;
  isMovie?: boolean;
}): Promise<string | null> {
  if (!isTmdbConfigured()) return null;

  const queries: string[] = [];
  const seenQ = new Set<string>();
  const pushQuery = (raw?: string | null) => {
    if (!raw) return;
    const stripped = stripAnimeSeasonSuffix(raw);
    const key = normalizeBackdropMatchKey(stripped);
    if (!key || key.length < 2 || seenQ.has(key)) return;
    seenQ.add(key);
    queries.push(stripped);
  };

  for (const t of options.titles) {
    pushQuery(t);
  }
  if (queries.length === 0) return null;

  const endpoint = options.isMovie ? "/search/movie" : "/search/tv";
  const targetKeys = new Set(queries.map((q) => normalizeBackdropMatchKey(q)));

  for (const q of queries.slice(0, 2)) {
    const data = await fetchTmdbJson<
      TmdbPagedResponse<TmdbTvListItem & TmdbMovieListItem>
    >(
      endpoint,
      {
        query: q,
        language: "en-US",
        include_adult: "false",
        page: "1",
      },
      2500
    );
    const list = Array.isArray(data?.results) ? data.results : [];
    let bestPath: string | null = null;
    let bestScore = -1;

    for (const item of list) {
      if (!item?.backdrop_path) continue;
      const names = [
        item.name,
        item.original_name,
        item.title,
        item.original_title,
      ]
        .map(normalizeBackdropMatchKey)
        .filter(Boolean);

      let titleScore = 0;
      for (const n of names) {
        for (const tk of targetKeys) {
          if (n === tk) {
            titleScore = Math.max(titleScore, 100);
          } else if (n.startsWith(tk) || tk.startsWith(n)) {
            titleScore = Math.max(titleScore, 60);
          } else if (n.includes(tk) || tk.includes(n)) {
            titleScore = Math.max(titleScore, 30);
          }
        }
      }
      if (titleScore === 0) continue;

      const genres = Array.isArray(item.genre_ids) ? item.genre_ids : [];
      const isAnimation = genres.includes(TMDB_ANIMATION_GENRE_ID);
      const isJa =
        (item.original_language || "").toLowerCase() === "ja" ||
        (Array.isArray(item.origin_country) &&
          item.origin_country.includes("JP"));
      const itemYear = parseReleaseYear(item.first_air_date || item.release_date);
      const yearBonus =
        options.year && itemYear && Math.abs(itemYear - options.year) <= 1
          ? 15
          : 0;

      const total =
        titleScore + (isAnimation ? 35 : 0) + (isJa ? 20 : 0) + yearBonus;
      if (total > bestScore) {
        bestScore = total;
        bestPath = item.backdrop_path;
      }
    }

    if (bestPath) {
      return `${TMDB_IMAGE_BASE}/w1280${bestPath}`;
    }
  }

  return null;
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
 * Order other movies in the same TMDB franchise collection:
 * sequels released after the current movie first (chronological ascending),
 * followed by earlier installments (chronological ascending).
 */
export function orderTmdbCollectionParts(
  parts: TmdbMovieListItem[] | undefined,
  currentTmdbId: number,
  currentReleaseDate?: string
): TmdbMovieListItem[] {
  if (!Array.isArray(parts) || parts.length === 0) return [];

  const seen = new Set<number>([currentTmdbId]);
  const candidates: TmdbMovieListItem[] = [];
  for (const part of parts) {
    if (!part?.id || seen.has(part.id) || !part.poster_path) continue;
    seen.add(part.id);
    candidates.push(part);
  }

  const dateKey = (item: TmdbMovieListItem) => (item.release_date || "").trim();
  const compareChronological = (a: TmdbMovieListItem, b: TmdbMovieListItem) => {
    const da = dateKey(a);
    const db = dateKey(b);
    if (da && db && da !== db) return da < db ? -1 : 1;
    if (da && !db) return -1;
    if (!da && db) return 1;
    return (a.id ?? 0) - (b.id ?? 0);
  };

  const currentDate = (currentReleaseDate || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(currentDate)) {
    return candidates.sort(compareChronological);
  }

  const sequels = candidates
    .filter((item) => {
      const d = dateKey(item);
      return d !== "" && d > currentDate;
    })
    .sort(compareChronological);
  const earlier = candidates
    .filter((item) => {
      const d = dateKey(item);
      return d === "" || d <= currentDate;
    })
    .sort(compareChronological);

  return [...sequels, ...earlier];
}

/**
 * Build "More like this" movie suggestions.
 * If the movie belongs to a franchise/collection, available collection parts
 * (sequels first, then earlier installments) are placed first without any recency penalty.
 * Remaining slots (or all slots for standalone movies) are filled with related,
 * recent (last 5 years), popularity-ranked TMDB recommendations + similar movies.
 */
export function buildTmdbMovieSuggestions(options: {
  currentTmdbId: number;
  collectionParts?: Movie[];
  recommendations?: TmdbMovieListItem[];
  similar?: TmdbMovieListItem[];
  now?: Date;
  limit?: number;
}): Movie[] {
  const {
    currentTmdbId,
    collectionParts = [],
    recommendations = [],
    similar = [],
    now = new Date(),
    limit = 10,
  } = options;

  const suggestions: Movie[] = [];
  const seenRelated = new Set<number>([currentTmdbId]);

  for (const part of collectionParts) {
    const partTmdbId = movieIdToTmdbId(part.id);
    if (partTmdbId) {
      if (seenRelated.has(partTmdbId)) continue;
      seenRelated.add(partTmdbId);
    }
    suggestions.push(part);
    if (suggestions.length >= limit) return suggestions;
  }

  const rankedRaw: { item: TmdbMovieListItem; isRec: boolean }[] = [];
  for (const item of recommendations) {
    if (!item?.id || seenRelated.has(item.id) || !item.poster_path) continue;
    seenRelated.add(item.id);
    rankedRaw.push({ item, isRec: true });
  }
  for (const item of similar) {
    if (!item?.id || seenRelated.has(item.id) || !item.poster_path) continue;
    seenRelated.add(item.id);
    rankedRaw.push({ item, isRec: false });
  }

  // Score by popularity + vote count (with a boost for direct TMDB recommendations)
  // Prefer movies released within the last 5 years from now; only backfill older ones if < 5 recent exist
  const minRecentYear = now.getFullYear() - 5;
  const extractYear = (releaseDate?: string) => {
    const y = Number((releaseDate || "").slice(0, 4));
    return Number.isFinite(y) ? y : 0;
  };

  const scoreRelated = (entry: { item: TmdbMovieListItem; isRec: boolean }) => {
    const pop = typeof entry.item.popularity === "number" ? entry.item.popularity : 0;
    const votes = typeof entry.item.vote_count === "number" ? entry.item.vote_count : 0;
    const rating = typeof entry.item.vote_average === "number" ? entry.item.vote_average : 0;
    return pop * 2 + Math.log10(votes + 1) * 25 + rating * 3 + (entry.isRec ? 30 : 0);
  };

  const recentRelated = rankedRaw
    .filter((entry) => extractYear(entry.item.release_date) >= minRecentYear)
    .sort((a, b) => scoreRelated(b) - scoreRelated(a));
  const olderRelated = rankedRaw
    .filter((entry) => extractYear(entry.item.release_date) < minRecentYear)
    .sort((a, b) => scoreRelated(b) - scoreRelated(a));

  for (const entry of [...recentRelated, ...olderRelated]) {
    const normalized = normalizeTmdbListItem(entry.item);
    if (normalized) suggestions.push(normalized);
    if (suggestions.length >= limit) break;
  }

  return suggestions;
}

/**
 * Fetch full TMDB movie details including IMDb ID, cast, runtime, and trailer
 * in 1 single API call using `append_to_response`, plus collection sequels when
 * the movie belongs to a franchise.
 */
export async function fetchTmdbMovieDetails(
  tmdbId: number
): Promise<{ movie: Movie; imdbCode: string | null; suggestions: Movie[] } | null> {
  const data = await fetchTmdbJson<TmdbMovieDetailResponse>(
    `/movie/${tmdbId}`,
    {
      language: "en-US",
      append_to_response: "external_ids,credits,videos,recommendations,similar",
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

  let detailQuality: string | undefined;
  let detailEmbeddedQuality: string | undefined = "HD";
  if (classifyTmdbMovieAvailability(data) === "needs_digital_check") {
    const hasDigital = await hasAvailableDigitalRelease(tmdbId, getTodayIsoDate());
    detailQuality = resolveRecentReleaseQuality(
      daysSinceReleaseDate(data.release_date),
      hasDigital
    );
    detailEmbeddedQuality = detailQuality ?? "HD";
  } else if (classifyTmdbMovieAvailability(data) === "reject") {
    detailEmbeddedQuality = undefined;
  }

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
    quality: detailQuality,
    embedded_quality: detailEmbeddedQuality,
  };

  // If this movie belongs to a franchise collection, fetch available sequels/parts
  let collectionParts: Movie[] = [];
  const collectionId = data.belongs_to_collection?.id;
  if (typeof collectionId === "number" && Number.isInteger(collectionId) && collectionId > 0) {
    const collectionData = await fetchTmdbJson<TmdbCollectionResponse>(
      `/collection/${collectionId}`,
      { language: "en-US" },
      2500
    );
    const orderedRawParts = orderTmdbCollectionParts(
      collectionData?.parts,
      tmdbId,
      data.release_date
    );
    if (orderedRawParts.length > 0) {
      collectionParts = await filterAvailableTmdbMovies(orderedRawParts);
    }
  }

  const suggestions = buildTmdbMovieSuggestions({
    currentTmdbId: tmdbId,
    collectionParts,
    recommendations: Array.isArray(data.recommendations?.results)
      ? data.recommendations.results
      : [],
    similar: Array.isArray(data.similar?.results) ? data.similar.results : [],
  });

  return { movie, imdbCode, suggestions };
}

/**
 * Look up TMDB cast with actor headshots for a movie identified by IMDb ID
 * (used to enrich Cinemeta / YTS movies whose cast entries lack profile photos).
 */
export async function fetchTmdbMovieCastByImdb(
  imdbCode: string
): Promise<CastMember[] | null> {
  if (!isTmdbConfigured()) return null;
  const cleanImdb = imdbCode.trim().toLowerCase();
  if (!/^tt\d{5,9}$/.test(cleanImdb)) return null;

  const found = await fetchTmdbJson<{
    movie_results?: { id?: number }[];
  }>(`/find/${encodeURIComponent(cleanImdb)}`, {
    external_source: "imdb_id",
  }, 2000);

  const tmdbId = found?.movie_results?.[0]?.id;
  if (!tmdbId || !Number.isInteger(tmdbId)) return null;

  const credits = await fetchTmdbJson<{
    cast?: {
      name?: string;
      character?: string;
      profile_path?: string | null;
    }[];
  }>(`/movie/${tmdbId}/credits`, { language: "en-US" }, 2000);

  if (!Array.isArray(credits?.cast) || credits.cast.length === 0) return null;

  const mapped: CastMember[] = credits.cast
    .filter((c) => Boolean(c?.name?.trim()))
    .slice(0, 8)
    .map((c) => ({
      name: c.name!.trim(),
      character_name: c.character?.trim() || undefined,
      url_small_image: c.profile_path
        ? `${TMDB_IMAGE_BASE}/w185${c.profile_path}`
        : undefined,
    }));

  return mapped.length > 0 ? mapped : null;
}
