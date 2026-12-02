import {
  CATALOG_FILTER_OPTIONS,
  CATALOG_HAS_MORE_THRESHOLD,
  CATALOG_PAGE_LIMIT,
  CATALOG_SKELETON_COUNT,
  CATALOG_SORT,
  DEFAULT_CATALOG_GENRE,
  NAV_TAB_ROUTES,
} from "@/features/shared/catalog/model/catalogConstants";
import type { MovieSort } from "./types";

export const DEFAULT_MOVIE_GENRE = DEFAULT_CATALOG_GENRE;

export const MOVIE_GENRES = [
  DEFAULT_MOVIE_GENRE,
  "Action",
  "Drama",
  "Comedy",
  "Sci-Fi",
  "Thriller",
  "Horror",
  "Romance",
  "Adventure",
  "Animation",
  "Crime",
  "Fantasy",
] as const;

export const MOVIE_SORT = CATALOG_SORT;
export const MOVIE_FILTER_OPTIONS = CATALOG_FILTER_OPTIONS;
export const MOVIE_CATALOG_PAGE_LIMIT = CATALOG_PAGE_LIMIT;
export const MOVIE_HAS_MORE_THRESHOLD = CATALOG_HAS_MORE_THRESHOLD;
export const MOVIE_SKELETON_COUNT = CATALOG_SKELETON_COUNT;
export { NAV_TAB_ROUTES };

export const MOVIE_API_CATEGORY_BY_SORT: Record<
  Exclude<MovieSort, "favorites">,
  "all" | "latest" | "popular" | "top_rated" | "decent_rated"
> = {
  all: "all",
  newest: "latest",
  popular: "popular",
  top_rated: "top_rated",
  decent_rated: "decent_rated",
};

export const MOVIE_CACHE_KEY_PREFIX = "arvlflix_movie_";
export const MOVIE_PREFETCH_DELAY_MS = 180;

export const MOVIES_ROUTE_PATH = "/movies";
export const MOVIE_DETAIL_ROUTE_PREFIX = "/movie/";
