import type { SeriesShow } from "@/types/series";
import { SERIES_CACHE_KEY_PREFIX } from "./constants";

export function cacheSeriesShow(show: SeriesShow): void {
  try {
    window.sessionStorage.setItem(
      `${SERIES_CACHE_KEY_PREFIX}${show.id}`,
      JSON.stringify(show)
    );
  } catch {
    // ignore storage errors
  }
}
