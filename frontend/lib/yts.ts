import type { Movie } from "@/types/movie";

const DEFAULT_API_HOSTS = [
  "https://yts.lt",
  "https://yts.bz",
  "https://yts.am",
  "https://yts.ag",
  "https://yts.mx",
];

const REQUEST_TIMEOUT_MS = 8000;

let preferredHost: string | null = null;

function getCandidateHosts(): string[] {
  const envUrl = process.env.YTS_API_URL?.trim();
  if (envUrl) {
    try {
      return [new URL(envUrl).origin];
    } catch {
      return DEFAULT_API_HOSTS;
    }
  }
  return preferredHost
    ? [preferredHost, ...DEFAULT_API_HOSTS.filter((h) => h !== preferredHost)]
    : DEFAULT_API_HOSTS;
}

export interface YtsQueryParams {
  query_term?: string;
  genre?: string;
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

function normalizeMovie(raw: Movie): Movie {
  return {
    ...raw,
    title_english: raw.title_english || raw.title || "Untitled",
  };
}

async function fetchYtsEndpoint(
  endpointPath: string,
  searchParams?: URLSearchParams
): Promise<YtsApiResponse> {
  const hosts = getCandidateHosts();
  const queryString = searchParams?.toString() ?? "";
  let lastError = "Failed to connect to YTS API.";

  for (const host of hosts) {
    try {
      const url = queryString
        ? `${host}${endpointPath}?${queryString}`
        : `${host}${endpointPath}`;
      const response = await fetch(url, {
        headers: { "User-Agent": "ArvlFlix/1.0" },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        cache: "no-store",
      });

      if (!response.ok) {
        lastError = `${host}${endpointPath} returned HTTP ${response.status}.`;
        continue;
      }

      const payload = (await response.json()) as YtsApiResponse;
      if (payload?.status !== "ok") {
        lastError =
          payload?.status_message || `Invalid API status from ${host}.`;
        continue;
      }

      preferredHost = host;
      return payload;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
  }

  throw new Error(lastError);
}

export async function fetchYtsMovies(params: YtsQueryParams): Promise<Movie[]> {
  const searchParams = new URLSearchParams();
  if (params.query_term) searchParams.set("query_term", params.query_term);
  if (params.genre) searchParams.set("genre", params.genre);
  if (params.sort_by) searchParams.set("sort_by", params.sort_by);
  if (params.order_by) searchParams.set("order_by", params.order_by);
  if (params.limit) searchParams.set("limit", String(params.limit));
  if (params.page) searchParams.set("page", String(params.page));
  if (typeof params.minimum_rating === "number") {
    searchParams.set("minimum_rating", String(params.minimum_rating));
  }

  const payload = await fetchYtsEndpoint("/api/v2/list_movies.json", searchParams);
  const movies = payload.data?.movies;
  if (!Array.isArray(movies)) {
    return [];
  }

  return movies.map(normalizeMovie);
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
