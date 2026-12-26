import type { AnimeShow } from "@/types/anime";
import type { Movie } from "@/types/movie";
import type { SeriesShow } from "@/types/series";
import { pickBestTorrent } from "@/lib/torrent";
import {
  resolveAnimeResolutionSources,
  resolveMovieResolutionSources,
  resolveSeriesResolutionSources,
} from "@/lib/mediaQuality";

export type MobileMediaKind = "movie" | "series" | "anime";

export interface MobileCatalogItem {
  id: number;
  kind: MobileMediaKind;
  title: string;
  year: number;
  rating: number;
  poster: string;
  backdrop?: string;
  genres: string[];
  summary?: string;
  quality?: string;
  torrentQuality?: string;
  embeddedQuality?: string;
  seeds?: number;
  episodesCount?: number | null;
  imdbCode?: string;
  raw?: Movie | SeriesShow | AnimeShow;
}

export function movieToMobileItem(movie: Movie): MobileCatalogItem {
  const poster = movie.medium_cover_image || movie.large_cover_image || "";
  const backdropCandidates = [
    movie.background_image_original,
    movie.background_image,
    movie.large_screenshot_image1,
    movie.large_screenshot_image2,
    movie.large_screenshot_image3,
  ].filter((url): url is string => Boolean(url && url.trim()));
  const distinctBackdrop =
    backdropCandidates.find(
      (url) => url !== poster && url !== movie.large_cover_image && url !== movie.medium_cover_image
    ) || "";
  const sources = resolveMovieResolutionSources(movie);

  return {
    id: movie.id,
    kind: "movie",
    title: movie.title_english || movie.title || "Untitled",
    year: movie.year || 0,
    rating: Number(movie.rating) || 0,
    poster,
    backdrop: distinctBackdrop,
    genres: Array.isArray(movie.genres) ? movie.genres : [],
    summary: movie.description_full || movie.summary || movie.description_intro || "",
    quality: sources.label ?? undefined,
    torrentQuality: sources.torrent ?? undefined,
    embeddedQuality: sources.embedded ?? undefined,
    seeds: pickBestTorrent(movie.torrents)?.seeds,
    imdbCode: movie.imdb_code,
    raw: movie,
  };
}

export function seriesToMobileItem(show: SeriesShow): MobileCatalogItem {
  const sources = resolveSeriesResolutionSources(show);
  return {
    id: show.id,
    kind: "series",
    title: show.name || "Untitled Series",
    year: show.year || 0,
    rating: Number(show.rating) || 0,
    poster: show.poster || "",
    backdrop: show.backdrop || "",
    genres: Array.isArray(show.genres) ? show.genres : [],
    summary: show.summary || "",
    quality: sources.label ?? undefined,
    torrentQuality: sources.torrent ?? undefined,
    embeddedQuality: sources.embedded ?? undefined,
    imdbCode: show.imdb_id ?? undefined,
    raw: show,
  };
}

export function animeToMobileItem(show: AnimeShow): MobileCatalogItem {
  const sources = resolveAnimeResolutionSources(show);
  return {
    id: show.id,
    kind: "anime",
    title: show.title_english || show.title || "Untitled Anime",
    year: show.year || 0,
    rating: Number(show.rating) || 0,
    poster: show.poster || "",
    backdrop: show.backdrop || "",
    genres: Array.isArray(show.genres) ? show.genres : [],
    summary: show.synopsis || "",
    quality: sources.label ?? undefined,
    torrentQuality: sources.torrent ?? undefined,
    embeddedQuality: sources.embedded ?? undefined,
    episodesCount: show.episodes_count,
    raw: show,
  };
}

const POSTER_FALLBACK_GRADIENTS = [
  "linear-gradient(180deg, #3c8aa8 0%, #102a46 65%, #071326 100%)",
  "linear-gradient(180deg, #c62828 0%, #5c1015 65%, #23060a 100%)",
  "linear-gradient(180deg, #b86a19 0%, #592f09 65%, #221004 100%)",
  "linear-gradient(180deg, #b89814 0%, #574408 65%, #1e1704 100%)",
  "linear-gradient(180deg, #526a36 0%, #253418 65%, #0f160a 100%)",
  "linear-gradient(180deg, #2e59b8 0%, #142862 65%, #08112d 100%)",
  "linear-gradient(180deg, #6c3fa8 0%, #2f1857 65%, #130826 100%)",
];

export function getPosterFallbackGradient(title: string, id = 0): string {
  let hash = id;
  for (let i = 0; i < title.length; i++) {
    hash = (hash * 31 + title.charCodeAt(i)) | 0;
  }
  return POSTER_FALLBACK_GRADIENTS[Math.abs(hash) % POSTER_FALLBACK_GRADIENTS.length];
}

export function splitHeroTitle(title: string): { lead: string; accent: string } {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1) {
    return { lead: title.trim(), accent: "" };
  }
  if (words.length === 2) {
    return { lead: words[0], accent: words[1] };
  }
  const splitIdx = words.length > 4 ? words.length - 2 : words.length - 1;
  return {
    lead: words.slice(0, splitIdx).join(" "),
    accent: words.slice(splitIdx).join(" "),
  };
}

export function getMobileWatchHref(
  kind: MobileMediaKind,
  id: number | string,
  opts?: { autoplay?: boolean; season?: number; episode?: number; genre?: string }
): string {
  const params = new URLSearchParams();
  if (opts?.autoplay) params.set("autoplay", "1");
  if (opts?.season) params.set("season", String(opts.season));
  if (opts?.episode) params.set("episode", String(opts.episode));
  if (opts?.genre && opts.genre.trim() && opts.genre.trim().toLowerCase() !== "all") {
    params.set("genre", opts.genre.trim());
  }
  const qs = params.toString();
  return `/mobile/watch/${kind}/${encodeURIComponent(String(id))}${qs ? `?${qs}` : ""}`;
}
