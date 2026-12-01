import type { AnimeShow } from "@/types/anime";
import { ANIME_CACHE_KEY_PREFIX } from "./constants";

export function cacheAnimeShow(show: AnimeShow): void {
  try {
    window.sessionStorage.setItem(
      `${ANIME_CACHE_KEY_PREFIX}${show.id}`,
      JSON.stringify(show)
    );
  } catch {
    // ignore storage errors
  }
}
