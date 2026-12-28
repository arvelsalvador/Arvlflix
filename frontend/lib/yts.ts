import type { Movie } from "@/types/movie";
import {
  formatDualResolution,
  resolveTorrentsResolution,
} from "@/lib/mediaQuality";

const DEFAULT_API_HOSTS = [
  "https://yts.lt",
  "https://yts.bz",
  "https://yts.am",
  "https://yts.ag",
  "https://yts.mx",
];

const DEFAULT_TIMEOUT_MS = 3500;
const PREFERRED_TIMEOUT_MS = 3000;
const ENV_TIMEOUT_MS = 4000;

let preferredHost: string | null = null;

function getCandidateHosts(): { hosts: string[]; fromEnv: boolean } {
  const envUrl = process.env.YTS_API_URL?.trim();
  if (envUrl) {
    try {
      return { hosts: [new URL(envUrl).origin], fromEnv: true };
    } catch {
      return { hosts: DEFAULT_API_HOSTS, fromEnv: false };
    }
  }
  return {
    hosts: preferredHost
      ? [preferredHost, ...DEFAULT_API_HOSTS.filter((h) => h !== preferredHost)]
      : DEFAULT_API_HOSTS,
    fromEnv: false,
  };
}

export interface YtsQueryParams {
  query_term?: string;
  genre?: string;
  quality?: string;
  sort_by?:
    | "title"
    | "year"
    | "rating"
    | "peers"
    | "seeds"
    | "download_count"
    | "like_count"
    | "date_added";
  order_by?: "desc" | "asc";
  limit?: number;
  page?: number;
  minimum_rating?: number;
}

interface YtsApiResponse {
  status?: string;
  status_message?: string;
  data?: {
    movie_count?: number;
    movies?: Movie[];
    movie?: Movie;
  };
}

const YTS_BLURRED_BG_RE = /yts\.[a-z]+\/.*background\.jpg/i;
const IMDB_ID_RE = /^tt\d+$/i;

function getSharpBackground(raw: Movie): string | undefined {
  const candidate = raw.background_image_original || raw.background_image;
  if (candidate && !YTS_BLURRED_BG_RE.test(candidate)) {
    return candidate;
  }
  const imdb = raw.imdb_code?.trim();
  if (imdb && IMDB_ID_RE.test(imdb)) {
    return `https://images.metahub.space/background/large/${imdb}/img`;
  }
  return raw.large_cover_image || raw.medium_cover_image || candidate;
}

function normalizeMovie(raw: Movie): Movie {
  const sharpBg = getSharpBackground(raw);
  const torrentTier = resolveTorrentsResolution(raw.torrents);
  const embeddedTier = torrentTier === "CAM" ? "CAM" : "HD";
  return {
    ...raw,
    title_english: raw.title_english || raw.title || "Untitled",
    background_image: sharpBg,
    background_image_original: sharpBg,
    torrent_quality: raw.torrent_quality ?? (torrentTier ?? undefined),
    embedded_quality: raw.embedded_quality ?? embeddedTier,
    quality:
      raw.quality ??
      formatDualResolution(torrentTier, embeddedTier) ??
      undefined,
  };
}

async function fetchFromYtsHost(
  host: string,
  endpointPath: string,
  queryString: string,
  timeoutMs: number,
  externalSignal?: AbortSignal
): Promise<{ host: string; payload: YtsApiResponse }> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  try {
    const url = queryString
      ? `${host}${endpointPath}?${queryString}`
      : `${host}${endpointPath}`;
    const response = await fetch(url, {
      headers: { "User-Agent": "ArvlFlix/1.0" },
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`${host}${endpointPath} returned HTTP ${response.status}.`);
    }

    const payload = (await response.json()) as YtsApiResponse;
    if (payload?.status !== "ok") {
      throw new Error(
        payload?.status_message || `Invalid API status from ${host}.`
      );
    }

    return { host, payload };
  } finally {
    clearTimeout(timeoutId);
    externalSignal?.removeEventListener("abort", onExternalAbort);
  }
}

async function fetchYtsEndpoint(
  endpointPath: string,
  searchParams?: URLSearchParams
): Promise<YtsApiResponse> {
  const { hosts, fromEnv } = getCandidateHosts();
  const queryString = searchParams?.toString() ?? "";

  if (fromEnv) {
    const result = await fetchFromYtsHost(
      hosts[0],
      endpointPath,
      queryString,
      ENV_TIMEOUT_MS
    );
    preferredHost = result.host;
    return result.payload;
  }

  let remainingHosts = hosts;
  if (preferredHost && hosts.includes(preferredHost)) {
    const currentPreferred = preferredHost;
    try {
      const result = await fetchFromYtsHost(
        currentPreferred,
        endpointPath,
        queryString,
        PREFERRED_TIMEOUT_MS
      );
      preferredHost = result.host;
      return result.payload;
    } catch {
      if (preferredHost === currentPreferred) {
        preferredHost = null;
      }
      remainingHosts = hosts.filter((h) => h !== currentPreferred);
    }
  }

  const controllers = remainingHosts.map(() => new AbortController());
  try {
    const winner = await Promise.any(
      remainingHosts.map((host, index) =>
        fetchFromYtsHost(
          host,
          endpointPath,
          queryString,
          DEFAULT_TIMEOUT_MS,
          controllers[index].signal
        )
      )
    );
    preferredHost = winner.host;
    for (const c of controllers) {
      c.abort();
    }
    return winner.payload;
  } catch (error) {
    if (error instanceof AggregateError && error.errors.length > 0) {
      const firstErr = error.errors[0];
      throw new Error(
        firstErr instanceof Error ? firstErr.message : String(firstErr)
      );
    }
    throw new Error(
      error instanceof Error ? error.message : "Failed to connect to YTS API."
    );
  }
}

export interface YtsMoviesPageResult {
  movies: Movie[];
  movieCount: number;
  totalPages: number;
}

export async function fetchYtsMoviesPage(
  params: YtsQueryParams
): Promise<YtsMoviesPageResult> {
  const searchParams = new URLSearchParams();
  if (params.query_term) searchParams.set("query_term", params.query_term);
  if (params.genre) searchParams.set("genre", params.genre);
  if (params.quality) searchParams.set("quality", params.quality);
  if (params.sort_by) searchParams.set("sort_by", params.sort_by);
  if (params.order_by) searchParams.set("order_by", params.order_by);
  if (params.limit) searchParams.set("limit", String(params.limit));
  if (params.page) searchParams.set("page", String(params.page));
  if (typeof params.minimum_rating === "number") {
    searchParams.set("minimum_rating", String(params.minimum_rating));
  }

  const payload = await fetchYtsEndpoint("/api/v2/list_movies.json", searchParams);
  const rawMovies = payload.data?.movies;
  const movies = Array.isArray(rawMovies) ? rawMovies.map(normalizeMovie) : [];
  const effectiveLimit = params.limit && params.limit > 0 ? params.limit : 20;
  const currentPage = params.page && params.page > 0 ? params.page : 1;
  const movieCount =
    typeof payload.data?.movie_count === "number" && payload.data.movie_count > 0
      ? payload.data.movie_count
      : movies.length;
  const totalPages =
    movieCount > 0
      ? Math.max(currentPage, Math.ceil(movieCount / effectiveLimit))
      : movies.length >= effectiveLimit
        ? currentPage + 1
        : currentPage;

  return { movies, movieCount, totalPages };
}

export async function fetchYtsMovies(params: YtsQueryParams): Promise<Movie[]> {
  const { movies } = await fetchYtsMoviesPage(params);
  return movies;
}

export async function fetchYtsMovieDetails(movieId: number): Promise<Movie | null> {
  const searchParams = new URLSearchParams({
    movie_id: String(movieId),
    with_images: "true",
    with_cast: "true",
  });

  const payload = await fetchYtsEndpoint(
    "/api/v2/movie_details.json",
    searchParams
  );
  const movie = payload.data?.movie;
  if (!movie || !movie.id) {
    return null;
  }

  return normalizeMovie(movie);
}

export async function fetchYtsMovieSuggestions(movieId: number): Promise<Movie[]> {
  const searchParams = new URLSearchParams({
    movie_id: String(movieId),
  });

  const payload = await fetchYtsEndpoint(
    "/api/v2/movie_suggestions.json",
    searchParams
  );
  const movies = payload.data?.movies;
  if (!Array.isArray(movies)) {
    return [];
  }

  return movies.map(normalizeMovie);
}
