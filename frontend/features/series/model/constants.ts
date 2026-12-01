import {
  CATALOG_HAS_MORE_THRESHOLD,
  CATALOG_PAGE_LIMIT,
  CATALOG_SORT,
  DEFAULT_CATALOG_GENRE,
  NAV_TAB_ROUTES,
} from "@/features/shared/catalog/model/catalogConstants";

export const DEFAULT_SERIES_GENRE = DEFAULT_CATALOG_GENRE;

export const SERIES_GENRES = [
  DEFAULT_SERIES_GENRE,
  "Action",
  "Drama",
  "Comedy",
  "Sci-Fi",
  "Thriller",
  "Crime",
  "Horror",
  "Romance",
  "Fantasy",
  "Adventure",
  "Mystery",
] as const;

export const SERIES_SORT = CATALOG_SORT;
export const SERIES_CATALOG_PAGE_LIMIT = CATALOG_PAGE_LIMIT;
export const SERIES_HAS_MORE_THRESHOLD = CATALOG_HAS_MORE_THRESHOLD;
export { NAV_TAB_ROUTES };

export const SERIES_CACHE_KEY_PREFIX = "arvlflix_series_";
export const SERIES_ROUTE_PATH = "/series";
export const SERIES_DETAIL_ROUTE_PREFIX = "/series/";
