import type { AnimeShow } from "@/types/anime";
import type { HomeFeedResponse, Movie } from "@/types/movie";
import type { SeriesShow } from "@/types/series";
import type { AnimeFilter } from "@/features/anime/model/types";

type ApiError = { error?: string };

async function readJson<T>(response: Response): Promise<T & ApiError> {
  return (await response.json()) as T & ApiError;
}

export async function fetchHomeFeed(): Promise<{
  response: Response;
  data: HomeFeedResponse & ApiError;
}> {
  const response = await fetch("/api/movies?category=home", {
    cache: "no-store",
  });
  return { response, data: await readJson<HomeFeedResponse>(response) };
}

export async function fetchTopSeries(): Promise<SeriesShow[]> {
  const response = await fetch("/api/series?limit=10");
  const data = await readJson<SeriesShow[]>(response);
  return response.ok && Array.isArray(data) ? data : [];
}

export async function fetchMoviesByGenres(genres: string[]): Promise<Movie[]> {
  const responses = await Promise.all(
    genres.map(async (genre) => {
      const response = await fetch(
        `/api/movies?genre=${encodeURIComponent(genre)}&limit=24`
      );
      const data = await response.json();
      return response.ok && Array.isArray(data) ? (data as Movie[]) : [];
    })
  );

  const byId = new Map<number, Movie>();
  for (const movies of responses) {
    for (const movie of movies) {
      if (!byId.has(movie.id)) byId.set(movie.id, movie);
    }
  }

  const lowerGenres = genres.map((genre) => genre.toLowerCase());
  const allMovies = Array.from(byId.values());
  const exactMatches = allMovies.filter((movie) => {
    const movieGenres = (movie.genres || []).map((genre) => genre.toLowerCase());
    return lowerGenres.every((genre) => movieGenres.includes(genre));
  });

  return exactMatches.length > 0 ? exactMatches : allMovies;
}

export async function searchHomeMovies(query: string): Promise<Movie[]> {
  const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
  const data = await response.json();
  if (!response.ok || !Array.isArray(data)) {
    const message =
      typeof data === "object" &&
      data !== null &&
      "error" in data &&
      typeof data.error === "string"
        ? data.error
        : "Failed to fetch movies.";
    throw new Error(message);
  }
  return data as Movie[];
}

export async function fetchSeriesCatalog(
  searchTerm: string
): Promise<SeriesShow[]> {
  const url = searchTerm
    ? `/api/series?q=${encodeURIComponent(searchTerm)}&limit=25`
    : "/api/series?limit=25";
  const response = await fetch(url);
  const data = await response.json();
  if (!response.ok || !Array.isArray(data)) {
    throw new Error(
      typeof data?.error === "string" ? data.error : "Failed to load TV series."
    );
  }
  return data as SeriesShow[];
}

export async function fetchAnimeCatalog(
  searchTerm: string,
  filter: AnimeFilter
): Promise<AnimeShow[]> {
  const apiFilter =
    filter === "favorites"
      ? "favorite"
      : filter === "newest"
        ? "newest"
        : "bypopularity";
  const url = searchTerm
    ? `/api/anime?q=${encodeURIComponent(searchTerm)}&limit=25`
    : `/api/anime?filter=${apiFilter}&limit=25`;
  const response = await fetch(url);
  const data = await response.json();
  if (!response.ok || !Array.isArray(data)) {
    throw new Error(
      typeof data?.error === "string" ? data.error : "Failed to load anime catalog."
    );
  }
  return data as AnimeShow[];
}
