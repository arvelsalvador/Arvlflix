import type { Movie } from "@/types/movie";
import type { CatalogSort } from "@/features/shared/catalog/model/catalogTypes";
import type { MOVIE_GENRES } from "./constants";

export type MovieGenre = (typeof MOVIE_GENRES)[number];

export type MovieSort = CatalogSort;

export interface MoviesUrlState {
  genre: MovieGenre;
  sort: MovieSort;
  page: number;
}

export interface MovieCatalogQuery {
  genre: string;
  query: string;
  page: number;
  sort: MovieSort;
}

export interface MovieCatalogResult {
  movies: Movie[];
  hasMore: boolean;
  totalPages?: number;
  error: string | null;
}
