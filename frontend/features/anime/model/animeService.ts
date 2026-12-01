import type { AnimeShow } from "@/types/anime";
import { extractApiError } from "@/features/shared/catalog/model/catalogHelpers";
import { ANIME_HAS_MORE_THRESHOLD } from "./constants";
import { buildAnimeApiUrl } from "./animeHelpers";
import type { AnimeCatalogQuery, AnimeCatalogResult } from "./types";

export async function fetchAnimeCatalog(
  params: AnimeCatalogQuery
): Promise<AnimeCatalogResult> {
  try {
    const res = await fetch(buildAnimeApiUrl(params));
    const data: unknown = await res.json();

    if (!res.ok || !Array.isArray(data)) {
      return {
        items: [],
        hasMore: false,
        error: extractApiError(data, "Failed to load anime catalog."),
      };
    }

    const items = data as AnimeShow[];
    const threshold = params.query
      ? ANIME_HAS_MORE_THRESHOLD.SEARCH
      : ANIME_HAS_MORE_THRESHOLD.CATALOG;

    return {
      items,
      hasMore: items.length >= threshold,
      error: null,
    };
  } catch {
    return {
      items: [],
      hasMore: false,
      error: "Network error while loading anime.",
    };
  }
}
