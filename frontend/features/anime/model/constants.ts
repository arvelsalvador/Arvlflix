import {
  CATALOG_HAS_MORE_THRESHOLD,
  CATALOG_PAGE_LIMIT,
  CATALOG_SORT,
  DEFAULT_CATALOG_GENRE,
  NAV_TAB_ROUTES,
} from "@/features/shared/catalog/model/catalogConstants";
import type { AnimeFilter } from "./types";

export const DEFAULT_ANIME_GENRE = DEFAULT_CATALOG_GENRE;

export const ANIME_GENRES = [
  DEFAULT_ANIME_GENRE,
  "Action",
  "Adventure",
  "Comedy",
  "Drama",
  "Fantasy",
  "Horror",
  "Mystery",
  "Romance",
  "Sci-Fi",
  "Slice of Life",
  "Sports",
  "Supernatural",
] as const;

export const ANIME_FILTER = CATALOG_SORT;
export const ANIME_CATALOG_PAGE_LIMIT = CATALOG_PAGE_LIMIT;
export const ANIME_HAS_MORE_THRESHOLD = CATALOG_HAS_MORE_THRESHOLD;
export { NAV_TAB_ROUTES };

export const ANIME_API_FILTER_BY_SORT: Record<
  AnimeFilter,
  "bypopularity" | "newest" | "favorite" | "top_rated" | "decent_rated"
> = {
  all: "bypopularity",
  popular: "bypopularity",
  newest: "newest",
  favorites: "favorite",
  top_rated: "top_rated",
  decent_rated: "decent_rated",
};

export const ANIME_CACHE_KEY_PREFIX = "arvlflix_anime_";
export const ANIME_ROUTE_PATH = "/anime";
export const ANIME_DETAIL_ROUTE_PREFIX = "/anime/";
