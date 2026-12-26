import type { ContinueWatchingItem } from "@/lib/continueWatching";
import type { AnimeEpisode, AnimeShow } from "@/types/anime";
import type { SeriesEpisode, SeriesShow } from "@/types/series";

interface ResumeEpisode {
  number: number;
  torrents: readonly unknown[];
}

interface SeriesResumeEpisode extends ResumeEpisode {
  season: number;
}

function parseEpisodeQuery(value: string | null): number | null {
  if (value === null || !/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function firstAvailableEpisode<T extends ResumeEpisode>(
  episodes: readonly T[]
): T | null {
  return (
    episodes.find((episode) => episode.torrents.length > 0) ??
    episodes[0] ??
    null
  );
}

function playbackValues(
  currentTime: number,
  duration: number,
  fallbackDuration = 0
) {
  const safeCurrentTime =
    Number.isFinite(currentTime) && currentTime >= 0 ? currentTime : 0;
  const safeDuration =
    Number.isFinite(duration) && duration > 0 ? duration : fallbackDuration;

  return {
    currentTime: safeCurrentTime,
    duration: safeDuration,
    progress:
      safeDuration > 0 ? (safeCurrentTime / safeDuration) * 100 : 1,
  };
}

export function createSeriesContinueWatchingEntry(
  show: SeriesShow,
  episode: SeriesEpisode,
  currentTime: number,
  duration: number,
  qualityOverride?: string | null
): Omit<ContinueWatchingItem, "updatedAt"> {
  const runtime =
    typeof episode.runtime === "number" &&
    Number.isFinite(episode.runtime) &&
    episode.runtime > 0
      ? episode.runtime * 60
      : 0;
  const playback = playbackValues(currentTime, duration, runtime);
  const episodeCode = `S${String(episode.season).padStart(2, "0")}E${String(episode.number).padStart(2, "0")}`;

  return {
    key: `series-${show.id}`,
    id: show.id,
    kind: "series",
    title: show.name,
    poster: show.poster,
    backdrop: show.backdrop || show.poster,
    year: show.year,
    quality: qualityOverride !== undefined ? (qualityOverride ?? undefined) : show.quality,
    genre: show.genres[0],
    rating: show.rating,
    href: `/series/${show.id}?season=${episode.season}&episode=${episode.number}`,
    subtitle: `${episodeCode} · ${episode.name}`,
    ...playback,
  };
}

export function createAnimeContinueWatchingEntry(
  anime: AnimeShow,
  episode: AnimeEpisode | null,
  currentTime: number,
  duration: number,
  qualityOverride?: string | null
): Omit<ContinueWatchingItem, "updatedAt"> {
  const playback = playbackValues(currentTime, duration);
  const episodeSubtitle = episode
    ? anime.type.toLowerCase() === "movie"
      ? `MOVIE · ${episode.title}`
      : `EP ${episode.number} · ${episode.title}`
    : anime.type.toLowerCase() === "movie"
      ? "Movie"
      : "Anime";

  return {
    key: `anime-${anime.id}`,
    id: anime.id,
    kind: "anime",
    title: anime.title_english || anime.title,
    poster: anime.poster,
    backdrop: anime.backdrop || anime.poster,
    year: anime.year,
    quality: qualityOverride !== undefined ? (qualityOverride ?? undefined) : anime.quality,
    genre: anime.genres[0],
    rating: anime.rating,
    href: episode
      ? `/anime/${anime.id}?episode=${episode.number}`
      : `/anime/${anime.id}`,
    subtitle: episodeSubtitle,
    ...playback,
  };
}

export function selectSeriesEpisodeForResume<T extends SeriesResumeEpisode>(
  episodes: readonly T[],
  seasonQuery: string | null,
  episodeQuery: string | null
): T | null {
  const season = parseEpisodeQuery(seasonQuery);
  const number = parseEpisodeQuery(episodeQuery);
  const requested =
    season === null || number === null
      ? undefined
      : episodes.find(
          (episode) => episode.season === season && episode.number === number
        );

  return requested ?? firstAvailableEpisode(episodes);
}

export function selectAnimeEpisodeForResume<T extends ResumeEpisode>(
  episodes: readonly T[],
  episodeQuery: string | null
): T | null {
  const number = parseEpisodeQuery(episodeQuery);
  const requested =
    number === null
      ? undefined
      : episodes.find((episode) => episode.number === number);

  return requested ?? firstAvailableEpisode(episodes);
}
