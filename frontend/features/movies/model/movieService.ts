import type { Movie } from "@/types/movie";
import { MOVIE_HAS_MORE_THRESHOLD } from "./constants";
import { buildMoviesApiUrl } from "./movieHelpers";
import { cacheMovie } from "./movieStorage";
import type { MovieCatalogQuery, MovieCatalogResult } from "./types";

const prefetchedMovieIds = new Set<number>();

export async function fetchMoviesCatalog(
  params: MovieCatalogQuery
): Promise<MovieCatalogResult> {
  try {
    const url = buildMoviesApiUrl(params);
    const res = await fetch(url);
    const data: unknown = await res.json();

    if (!res.ok || !Array.isArray(data)) {
      const errorMessage =
        typeof data === "object" &&
        data !== null &&
        "error" in data &&
        typeof (data as { error?: unknown }).error === "string"
          ? (data as { error: string }).error
          : "Failed to load movies.";
      return { movies: [], hasMore: false, error: errorMessage };
    }

    const movies = data as Movie[];
    const threshold = params.query
      ? MOVIE_HAS_MORE_THRESHOLD.SEARCH
      : MOVIE_HAS_MORE_THRESHOLD.CATALOG;

    return {
      movies,
      hasMore: movies.length >= threshold,
      error: null,
    };
  } catch {
    return {
      movies: [],
      hasMore: false,
      error: "Network error while loading movies.",
    };
  }
}

export function prefetchMovieDetail(movie: Movie): void {
  if (
    (movie.torrents && movie.torrents.length > 0) ||
    prefetchedMovieIds.has(movie.id)
  ) {
    return;
  }

  prefetchedMovieIds.add(movie.id);
  fetch(`/api/movies/${encodeURIComponent(String(movie.id))}`)
    .then((res) => (res.ok ? res.json() : null))
    .then((data: { movie?: Movie } | null) => {
      if (!data?.movie) return;
      cacheMovie(data.movie);
    })
    .catch(() => {
      // ignore silent prefetch errors
    });
}
