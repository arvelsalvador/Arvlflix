import type { AnimeShow } from "@/types/anime";
import {
  buildCatalogRouteUrl,
  interleaveById,
  parseCatalogUrlParams,
} from "@/features/shared/catalog/model/catalogHelpers";
import {
  ANIME_API_FILTER_BY_SORT,
  ANIME_CATALOG_PAGE_LIMIT,
  ANIME_FILTER,
  ANIME_GENRES,
  ANIME_ROUTE_PATH,
  DEFAULT_ANIME_GENRE,
} from "./constants";
import type { AnimeCatalogQuery, AnimeFilter, AnimeUrlState } from "./types";

export function parseAnimeUrlParams(search: string): AnimeUrlState {
  return parseCatalogUrlParams(search, ANIME_GENRES, DEFAULT_ANIME_GENRE);
}

export function buildAnimeRouteUrl(genre: string, page: number): string {
  return buildCatalogRouteUrl(ANIME_ROUTE_PATH, genre, page);
}

export function buildAnimeApiUrl({
  genre,
  filter,
  query,
  page,
}: AnimeCatalogQuery): string {
  const params = new URLSearchParams({
    limit: String(ANIME_CATALOG_PAGE_LIMIT),
    page: String(page),
  });
  if (query) {
    params.set("q", query);
  } else {
    params.set("filter", ANIME_API_FILTER_BY_SORT[filter]);
    if (genre !== DEFAULT_ANIME_GENRE) params.set("genre", genre);
  }
  return `/api/anime?${params.toString()}`;
}

export function sortAnimeShows(
  shows: AnimeShow[],
  activeFilter: AnimeFilter
): AnimeShow[] {
  const newest = [...shows].sort((a, b) => b.year - a.year || b.id - a.id);
  const popular = [...shows].sort(
    (a, b) => (b.scored_by ?? 0) - (a.scored_by ?? 0) || b.rating - a.rating
  );

  if (activeFilter === ANIME_FILTER.NEWEST) return newest;
  if (activeFilter === ANIME_FILTER.POPULAR) return shows;
  if (activeFilter === ANIME_FILTER.FAVORITES) {
    return [...shows].sort(
      (a, b) => b.rating - a.rating || (b.scored_by ?? 0) - (a.scored_by ?? 0)
    );
  }
  if (activeFilter === ANIME_FILTER.TOP_RATED) {
    return [...shows]
      .filter((show) => show.rating >= 7.5 && show.rating <= 10)
      .sort(
        (a, b) => b.rating - a.rating || (b.scored_by ?? 0) - (a.scored_by ?? 0)
      );
  }
  if (activeFilter === ANIME_FILTER.DECENT_RATED) {
    return [...shows]
      .filter((show) => show.rating > 0 && show.rating < 7.5)
      .sort(
        (a, b) => b.rating - a.rating || (b.scored_by ?? 0) - (a.scored_by ?? 0)
      );
  }

  return interleaveById(popular, newest);
}
