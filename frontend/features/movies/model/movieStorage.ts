import type { Movie } from "@/types/movie";
import { MOVIE_CACHE_KEY_PREFIX } from "./constants";

function getMovieCacheKey(movieId: number): string {
  return `${MOVIE_CACHE_KEY_PREFIX}${movieId}`;
}

export function cacheMovie(movie: Movie): void {
  try {
    window.sessionStorage.setItem(
      getMovieCacheKey(movie.id),
      JSON.stringify(movie)
    );
  } catch {
    // ignore storage errors
  }
}

export function cacheMoviePreservingTorrents(movie: Movie): void {
  try {
    const key = getMovieCacheKey(movie.id);
    const existingRaw = window.sessionStorage.getItem(key);
    let shouldWrite = true;
    if (existingRaw && !(movie.torrents && movie.torrents.length > 0)) {
      const existing = JSON.parse(existingRaw) as Movie;
      if (existing?.torrents && existing.torrents.length > 0) {
        shouldWrite = false;
      }
    }
    if (shouldWrite) {
      window.sessionStorage.setItem(key, JSON.stringify(movie));
    }
  } catch {
    // ignore storage errors
  }
}
