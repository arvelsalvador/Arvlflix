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
      return [...movies].sort((a, b) => b.year - a.year || b.rating - a.rating);
    case MOVIE_SORT.POPULAR:
      return movies;
    case MOVIE_SORT.FAVORITES:
      return myList;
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
      : sortParam === MOVIE_SORT.POPULAR || sortParam === MOVIE_SORT.FAVORITES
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
  if (genre !== DEFAULT_MOVIE_GENRE) {
    return `/api/movies?genre=${encodeURIComponent(genre)}&limit=${MOVIE_CATALOG_PAGE_LIMIT}&page=${page}`;
  }
  const category =
    sort === MOVIE_SORT.FAVORITES
      ? MOVIE_API_CATEGORY_BY_SORT.all
      : MOVIE_API_CATEGORY_BY_SORT[sort];
  return `/api/movies?category=${category}&limit=${MOVIE_CATALOG_PAGE_LIMIT}&page=${page}`;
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
