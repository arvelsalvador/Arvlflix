import type { SeriesShow } from "@/types/series";
import { extractApiError } from "@/features/shared/catalog/model/catalogHelpers";
import { SERIES_HAS_MORE_THRESHOLD } from "./constants";
import { buildSeriesApiUrl } from "./seriesHelpers";
import type { SeriesCatalogQuery, SeriesCatalogResult } from "./types";

export async function fetchSeriesCatalog(
  params: SeriesCatalogQuery
): Promise<SeriesCatalogResult> {
  try {
    const res = await fetch(buildSeriesApiUrl(params));
    const data: unknown = await res.json();

    if (!res.ok || !Array.isArray(data)) {
      return {
        items: [],
        hasMore: false,
        error: extractApiError(data, "Failed to load TV series."),
      };
    }

    const items = data as SeriesShow[];
    const threshold = params.query
      ? SERIES_HAS_MORE_THRESHOLD.SEARCH
      : SERIES_HAS_MORE_THRESHOLD.CATALOG;

    return {
      items,
      hasMore: items.length >= threshold,
      error: null,
    };
  } catch {
    return {
      items: [],
      hasMore: false,
      error: "Network error while loading TV series.",
    };
  }
}
