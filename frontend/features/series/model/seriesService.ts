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
    const hasMoreHeader = res.headers.get("X-Has-More");
    const totalPagesHeader = res.headers.get("X-Total-Pages");
    const parsedTotalPages = totalPagesHeader
      ? Number.parseInt(totalPagesHeader, 10)
      : Number.NaN;
    const totalPages =
      Number.isFinite(parsedTotalPages) && parsedTotalPages >= 1
        ? parsedTotalPages
        : undefined;
    const hasMore =
      hasMoreHeader !== null
        ? hasMoreHeader === "true"
        : items.length >= threshold;

    return {
      items,
      hasMore,
      totalPages,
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
