import type { Movie } from "@/types/movie";
import {
  buildCatalogRouteUrl,
  parseCatalogUrlParams,
} from "@/features/shared/catalog/model/catalogHelpers";
import {
  DEFAULT_MOVIE_GENRE,
  MOVIE_API_CATEGORY_BY_SORT,
  MOVIE_CATALOG_PAGE_LIMIT,
  MOVIE_GENRES,
  MOVIE_SORT,
  MOVIES_ROUTE_PATH,
} from "./constants";
import type { MovieCatalogQuery, MovieSort, MoviesUrlState } from "./types";

export function getCoverCandidates(movie: Movie): string[] {
  return [movie.large_cover_image, movie.medium_cover_image].filter(
    (src): src is string => Boolean(src && src.trim())
  );
}

export function sortAndFilterMovies(
  movies: Movie[],
  sort: MovieSort,
  myList: Movie[]
): Movie[] {
  switch (sort) {
    case MOVIE_SORT.NEWEST:
      return [...movies].sort(
        (a, b) => b.year - a.year || b.rating - a.rating || a.id - b.id
      );
    case MOVIE_SORT.POPULAR:
      return movies;
    case MOVIE_SORT.FAVORITES:
      return myList;
    case MOVIE_SORT.TOP_RATED:
      return [...movies]
        .filter((movie) => movie.rating >= 7.5 && movie.rating <= 10)
        .sort((a, b) => b.rating - a.rating || b.year - a.year || a.id - b.id);
    case MOVIE_SORT.DECENT_RATED:
      return [...movies]
        .filter((movie) => movie.rating > 0 && movie.rating < 7.5)
        .sort((a, b) => b.rating - a.rating || b.year - a.year || a.id - b.id);
    default:
      return movies;
  }
}

export function parseMoviesUrlParams(search: string): MoviesUrlState {
  const { genre, page } = parseCatalogUrlParams(
    search,
    MOVIE_GENRES,
    DEFAULT_MOVIE_GENRE
  );
  const sortParam = new URLSearchParams(search).get("sort");
  const sort: MovieSort =
    sortParam === "latest" || sortParam === MOVIE_SORT.NEWEST
      ? MOVIE_SORT.NEWEST
      : sortParam === MOVIE_SORT.POPULAR ||
          sortParam === MOVIE_SORT.FAVORITES ||
          sortParam === MOVIE_SORT.TOP_RATED ||
          sortParam === MOVIE_SORT.DECENT_RATED
        ? sortParam
        : MOVIE_SORT.ALL;

  return { genre, sort, page };
}

export function buildMoviesRouteUrl(genre: string, page: number): string {
  return buildCatalogRouteUrl(MOVIES_ROUTE_PATH, genre, page);
}

export function buildMoviesApiUrl({
  genre,
  query,
  page,
  sort,
}: MovieCatalogQuery): string {
  if (query) {
    return `/api/search?q=${encodeURIComponent(query)}&page=${page}`;
  }
  const category =
    sort === MOVIE_SORT.FAVORITES
      ? MOVIE_API_CATEGORY_BY_SORT.all
      : MOVIE_API_CATEGORY_BY_SORT[sort];
  const params = new URLSearchParams({
    category,
    limit: String(MOVIE_CATALOG_PAGE_LIMIT),
    page: String(page),
  });
  if (genre !== DEFAULT_MOVIE_GENRE) {
    params.set("genre", genre);
  }
  return `/api/movies?${params.toString()}`;
}

export function getEmptyMoviesMessage(
  submittedQuery: string,
  activeGenre: string
): string {
  if (submittedQuery) {
    return `No movies matched "${submittedQuery}". Try another title.`;
  }
  const genreLabel =
    activeGenre === DEFAULT_MOVIE_GENRE ? "" : `${activeGenre} `;
  return `No ${genreLabel}movies could be loaded right now.`;
}
