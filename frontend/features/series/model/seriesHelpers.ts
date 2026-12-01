import type { SeriesShow } from "@/types/series";
import {
  buildCatalogRouteUrl,
  interleaveById,
  parseCatalogUrlParams,
} from "@/features/shared/catalog/model/catalogHelpers";
import {
  DEFAULT_SERIES_GENRE,
  SERIES_CATALOG_PAGE_LIMIT,
  SERIES_GENRES,
  SERIES_ROUTE_PATH,
  SERIES_SORT,
} from "./constants";
import type { SeriesCatalogQuery, SeriesSort, SeriesUrlState } from "./types";

export function parseSeriesUrlParams(search: string): SeriesUrlState {
  return parseCatalogUrlParams(search, SERIES_GENRES, DEFAULT_SERIES_GENRE);
}

export function buildSeriesRouteUrl(genre: string, page: number): string {
  return buildCatalogRouteUrl(SERIES_ROUTE_PATH, genre, page);
}

export function buildSeriesApiUrl({
  genre,
  query,
  page,
  sort,
}: SeriesCatalogQuery): string {
  if (query) {
    return `/api/series?q=${encodeURIComponent(query)}&limit=${SERIES_CATALOG_PAGE_LIMIT}&page=${page}`;
  }
  if (genre !== DEFAULT_SERIES_GENRE) {
    return `/api/series?genre=${encodeURIComponent(genre)}&sort=${sort}&limit=${SERIES_CATALOG_PAGE_LIMIT}&page=${page}`;
  }
  return `/api/series?sort=${sort}&limit=${SERIES_CATALOG_PAGE_LIMIT}&page=${page}`;
}

export function sortSeriesShows(
  shows: SeriesShow[],
  sort: SeriesSort
): SeriesShow[] {
  switch (sort) {
    case SERIES_SORT.NEWEST:
      return [...shows].sort((a, b) => b.year - a.year || b.rating - a.rating);
    case SERIES_SORT.POPULAR:
      return shows;
    case SERIES_SORT.FAVORITES:
      return [...shows].sort((a, b) => b.rating - a.rating || b.year - a.year);
    case SERIES_SORT.TOP_RATED:
      return [...shows]
        .filter((show) => show.rating >= 7.5 && show.rating <= 10)
        .sort((a, b) => b.rating - a.rating || b.year - a.year);
    case SERIES_SORT.DECENT_RATED:
      return [...shows]
        .filter((show) => show.rating > 0 && show.rating < 7.5)
        .sort((a, b) => b.rating - a.rating || b.year - a.year);
    case SERIES_SORT.ALL: {
      const newest = [...shows].sort(
        (a, b) => b.year - a.year || b.rating - a.rating
      );
      const popular = [...shows].sort(
        (a, b) => b.rating - a.rating || b.year - a.year
      );
      return interleaveById(popular, newest);
    }
    default:
      return shows;
  }
}
