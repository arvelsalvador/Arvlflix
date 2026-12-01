import type { CatalogSort } from "./catalogTypes";

export const DEFAULT_CATALOG_GENRE = "All" as const;

export const CATALOG_SORT = {
  ALL: "all",
  NEWEST: "newest",
  POPULAR: "popular",
  FAVORITES: "favorites",
  TOP_RATED: "top_rated",
  DECENT_RATED: "decent_rated",
} as const;

export const CATALOG_FILTER_OPTIONS: readonly {
  id: CatalogSort;
  label: string;
}[] = [
  { id: CATALOG_SORT.ALL, label: "All" },
  { id: CATALOG_SORT.NEWEST, label: "Newest" },
  { id: CATALOG_SORT.POPULAR, label: "Popular" },
  { id: CATALOG_SORT.FAVORITES, label: "Favorites" },
  { id: CATALOG_SORT.TOP_RATED, label: "Top Rated" },
  { id: CATALOG_SORT.DECENT_RATED, label: "Decent Rated" },
];

export const CATALOG_PAGE_LIMIT = 30;

export const CATALOG_HAS_MORE_THRESHOLD = {
  SEARCH: 18,
  CATALOG: 24,
} as const;

export const CATALOG_SKELETON_COUNT = 10;

export const NAV_TAB_ROUTES = {
  home: "/",
  movies: "/movies",
  series: "/series",
  anime: "/anime",
  mylist: "/?tab=mylist",
} as const;

/** Fallback poster gradients used only when a cover image is missing or fails to load. */
export const FALLBACK_POSTER_GRADIENTS = [
  "from-[#7C3AED] via-[#4C1D95] to-[#1E1B4B]",
  "from-[#F97316] via-[#9A3412] to-[#2A0F0A]",
  "from-[#DC2626] via-[#7F1D1D] to-[#1F0A0A]",
  "from-[#EC4899] via-[#9D174D] to-[#3B0764]",
  "from-[#3B82F6] via-[#1E3A8A] to-[#450A0A]",
  "from-[#F59E0B] via-[#92400E] to-[#1C1006]",
  "from-[#14B8A6] via-[#1E40AF] to-[#312E81]",
  "from-[#475569] via-[#1E293B] to-[#020617]",
] as const;
