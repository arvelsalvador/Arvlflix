"use client";

import { memo, useCallback, useEffect, useRef, useState } from "react";
import type { Movie } from "@/types/movie";
import type { SeriesShow } from "@/types/series";
import type { AnimeShow } from "@/types/anime";
import { pickBestTorrent } from "@/lib/torrent";
import {
  resolveAnimeResolutionSources,
  resolveMovieResolutionSources,
  resolveSeriesResolutionSources,
} from "@/lib/mediaQuality";
import PosterImage from "@/components/PosterImage";
import ResolutionBadge from "@/components/ResolutionBadge";

type TopTenCategory = "movies" | "series" | "anime";

interface TopTenRowProps {
  movies: Movie[];
  series: SeriesShow[];
  moviesLoading: boolean;
  seriesLoading: boolean;
  anime?: AnimeShow[];
  animeLoading?: boolean;
  onOpenAnime?: (show: AnimeShow) => void;
  playingMovieId: number | null;
  streamLoading: boolean;
  isInMyList: (movieId: number) => boolean;
  onPlayMovie: (movie: Movie) => void;
  onOpenSeries: (show: SeriesShow) => void;
  onToggleMyList: (movie: Movie) => void;
}

function PlayIcon() {
  return (
    <svg className="h-12 w-12 fill-current" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 3.6c0-.78.86-1.26 1.53-.86l14.08 8.4a1 1 0 0 1 0 1.72l-14.08 8.4A1 1 0 0 1 6 20.4V3.6z" />
    </svg>
  );
}

function RankNumber({ rank, compact = false }: { rank: number; compact?: boolean }) {
  const isDoubleDigit = rank >= 10;

  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none select-none font-[family-name:var(--font-rank)] font-extrabold leading-[0.76] tabular-nums bg-gradient-to-b from-[#b8ceff] via-[#6d9bff] to-[#2f6bff] bg-clip-text text-transparent drop-shadow-[0_10px_22px_rgba(4,10,32,0.85)] transition-all duration-300 ease-out group-hover:-translate-y-1 group-hover:brightness-110 ${
        compact
          ? isDoubleDigit
            ? "relative z-20 -mt-8 shrink-0 !leading-[1.05] pb-1 text-[64px] tracking-[-0.06em] sm:-mt-16 sm:text-[116px]"
            : "relative z-20 -mt-10 shrink-0 !leading-[1.05] pb-1 text-[76px] tracking-[-0.04em] sm:-mt-20 sm:text-[140px]"
          : isDoubleDigit
            ? "text-[58px] tracking-[-0.06em] sm:text-[106px]"
            : "text-[68px] tracking-[-0.04em] sm:text-[128px]"
      }`}
    >
      {rank}
    </span>
  );
}

function Rating({ rating }: { rating: number }) {
  if (!rating || rating <= 0) {
    return <span className="shrink-0 whitespace-nowrap text-[11px] font-medium text-slate-400/80">N/A</span>;
  }

  return (
    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[12px] font-bold tracking-tight text-white">
      <span className="text-[13px] leading-none text-amber-400" aria-hidden="true">
        ★
      </span>
      <span>{rating.toFixed(1)}</span>
      <span className="font-normal text-slate-400/85">/ 10</span>
    </span>
  );
}

function TopTenRow({
  movies,
  series,
  moviesLoading,
  seriesLoading,
  playingMovieId,
  streamLoading,
  onPlayMovie,
  onOpenSeries,
  anime = [],
  animeLoading = false,
  onOpenAnime,
}: TopTenRowProps) {
  const [activeCategory, setActiveCategory] = useState<TopTenCategory>("movies");
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [showEdgeMask, setShowEdgeMask] = useState(false);
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  const updateScrollState = useCallback(() => {
    const element = scrollerRef.current;
    if (!element) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      setShowEdgeMask(false);
      return;
    }

    const maxScrollLeft = element.scrollWidth - element.clientWidth;
    setCanScrollLeft(element.scrollLeft > 4);
    setCanScrollRight(maxScrollLeft - element.scrollLeft > 4);
    setShowEdgeMask(element.clientWidth >= 600);
  }, []);

  useEffect(() => {
    updateScrollState();
    window.addEventListener("resize", updateScrollState);
    return () => window.removeEventListener("resize", updateScrollState);
  }, [updateScrollState, activeCategory, movies.length, series.length, moviesLoading, seriesLoading, anime.length, animeLoading]);

  const handleSwitchCategory = (category: TopTenCategory) => {
    setActiveCategory(category);
    scrollerRef.current?.scrollTo({ left: 0, behavior: "smooth" });
  };

  const scrollByAmount = (direction: "left" | "right") => {
    const element = scrollerRef.current;
    if (!element) return;
    element.scrollBy({
      left: direction === "left" ? -element.clientWidth * 0.78 : element.clientWidth * 0.78,
      behavior: "smooth",
    });
  };

  const isLoading =
    activeCategory === "movies"
      ? moviesLoading
      : activeCategory === "series"
        ? seriesLoading
        : animeLoading;
  const hasItems =
    activeCategory === "movies"
      ? movies.length > 0
      : activeCategory === "series"
        ? series.length > 0
        : anime.length > 0;
  const isAnime = activeCategory === "anime";
  const cardShows = isAnime
    ? anime.map((a) => ({
        id: a.id,
        name: a.title_english || a.title,
        poster: a.poster,
        year: a.year,
        rating: a.rating,
        genres: a.genres,
        resolutionSources: resolveAnimeResolutionSources(a),
      }))
    : series.map((s) => ({
        id: s.id,
        name: s.name,
        poster: s.poster,
        year: s.year,
        rating: s.rating,
        genres: s.genres,
        resolutionSources: resolveSeriesResolutionSources(s),
      }));
  const openShow = (id: number) => {
    if (isAnime) {
      const found = anime.find((a) => a.id === id);
      if (found) onOpenAnime?.(found);
    } else {
      const found = series.find((s) => s.id === id);
      if (found) onOpenSeries(found);
    }
  };

  const edgeMask = !showEdgeMask
    ? undefined
    : canScrollLeft && canScrollRight
      ? "linear-gradient(to right, transparent 0px, black 48px, black calc(100% - 72px), transparent 100%)"
      : canScrollRight
        ? "linear-gradient(to right, black 0px, black calc(100% - 72px), transparent 100%)"
        : canScrollLeft
          ? "linear-gradient(to right, transparent 0px, black 48px, black 100%)"
          : undefined;

  return (
    <section className="tv-content-section relative mx-auto w-full max-w-[1540px] px-4 pt-3 pb-10 sm:px-8 sm:pt-9 sm:pb-14 lg:px-14 xl:px-20">
      <div className="relative z-20 mb-4 flex flex-wrap items-end justify-between gap-3 sm:mb-6 sm:gap-4">
        <div>
          <h2 className="font-[family-name:var(--font-poppins)] text-[22px] font-extrabold leading-none tracking-[-0.04em] text-white sm:text-[38px]">
            Top 10 today
          </h2>
          <p className="mt-1.5 sm:mt-2 text-xs text-slate-400 sm:text-sm">
            The most watched on ArvlFlix right now.
          </p>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5">
          <div
            role="tablist"
            aria-label="Top 10 category"
            className="inline-flex items-center rounded-[var(--arvl-radius-md)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#111c43]/75 p-1 backdrop-blur-md"
          >
            {(["movies", "series", "anime"] as const).map((category) => (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={activeCategory === category}
                onClick={() => handleSwitchCategory(category)}
                className={`rounded-[var(--arvl-radius-sm)] border-[1.7px] border-transparent px-3 py-1.5 text-[11px] font-semibold capitalize transition-all duration-200 sm:px-5 sm:py-2 sm:text-[13px] ${
                  activeCategory === category
                    ? "bg-[#3568FF] text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {category}
              </button>
            ))}
          </div>

          <div className="hidden items-center gap-2 sm:flex">
            <button
              type="button"
              onClick={() => scrollByAmount("left")}
              aria-label="Scroll Top 10 left"
              disabled={!canScrollLeft}
              className="flex h-10 w-10 items-center justify-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#111c43]/65 text-slate-300 transition-all duration-200 hover:border-transparent hover:bg-[#3568FF] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => scrollByAmount("right")}
              aria-label="Scroll Top 10 right"
              disabled={!canScrollRight}
              className="flex h-10 w-10 items-center justify-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] text-white transition-all duration-200 hover:bg-[#4778FF] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-start gap-3.5 sm:gap-6 overflow-hidden py-2 sm:py-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="w-[144px] shrink-0 sm:w-[240px]">
              <div className="arvl-shimmer aspect-[3/4] w-full rounded-[var(--arvl-radius-md)]" />
              <div className="mt-3 sm:mt-4 pl-[40px] sm:pl-[74px]">
                <div className="flex items-center justify-between gap-2">
                  <div className="h-3.5 sm:h-4 w-20 sm:w-28 rounded bg-white/10" />
                  <div className="h-3 w-8 sm:w-9 rounded bg-white/[0.07]" />
                </div>
                <div className="mt-2 sm:mt-2.5 flex items-center justify-between gap-2">
                  <div className="h-4 sm:h-5 w-12 sm:w-16 rounded-full bg-white/[0.07]" />
                  <div className="h-3 w-10 sm:w-14 rounded bg-white/[0.06]" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : !hasItems ? (
        <div className="rounded-[var(--arvl-radius-lg)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#101424]/80 px-6 py-10 text-center text-sm text-slate-400">
          {activeCategory === "movies"
            ? "No top movies available right now."
            : activeCategory === "series"
              ? "No top TV series available right now."
              : "No top anime available right now."}
        </div>
      ) : (
        <div
          className="relative -mt-4 -mb-4 sm:-mt-[52px] sm:-mb-7"
          style={
            edgeMask
              ? {
                  maskImage: edgeMask,
                  WebkitMaskImage: edgeMask,
                }
              : undefined
          }
        >
          <div
            ref={scrollerRef}
            onScroll={updateScrollState}
            className="tv-scroll-row no-scrollbar flex items-start gap-3.5 overflow-x-auto scroll-smooth pt-6 pb-6 sm:gap-6 sm:pt-16 sm:pb-10"
          >
            {activeCategory === "movies"
              ? movies.slice(0, 10).map((movie, index) => {
                  const rank = index + 1;
                  const bestTorrent = pickBestTorrent(movie.torrents);
                  const seeds = bestTorrent?.seeds;
                  const canPlay = Boolean(movie.imdb_code || bestTorrent);
                  const loadingThisMovie = streamLoading && playingMovieId === movie.id;
                  const resolutionSources = resolveMovieResolutionSources(movie);
                  const yearGenre = [
                    movie.year > 0 ? String(movie.year) : null,
                    movie.genres?.[0] || "Movie",
                  ]
                    .filter(Boolean)
                    .join(" · ");

                  return (
                    <article
                      key={movie.id}
                      className="tv-top-ten-card group relative w-[144px] shrink-0 transition-transform duration-300 ease-out hover:-translate-y-1.5 sm:w-[240px]"
                    >
                      {/* Uniform Poster Container */}
                      <div className="arvl-poster-hover relative aspect-[3/4] w-full overflow-hidden rounded-[var(--arvl-radius-md)] bg-[#0d142b]">
                        <PosterImage
                          src={movie.medium_cover_image || movie.large_cover_image || ""}
                          alt={movie.title_english}
                          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]"
                        />

                        {/* Subtle vignette + hover darken */}
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050b1f]/85 via-transparent to-black/25 transition-opacity duration-300 group-hover:from-[#050b1f]/90" />

                        {/* Full-card play trigger */}
                        <button
                          type="button"
                          disabled={!canPlay || streamLoading}
                          onClick={() => onPlayMovie(movie)}
                          aria-label={`Play ${movie.title_english}`}
                          className="absolute inset-0 z-10 cursor-pointer rounded-[var(--arvl-radius-md)] focus-visible:outline-none disabled:cursor-default"
                        >
                          <span className="sr-only">Play {movie.title_english}</span>
                        </button>

                        {/* Top-right resolution badge */}
                        <ResolutionBadge
                          torrentQuality={resolutionSources.torrent}
                          embeddedQuality={resolutionSources.embedded}
                          variant="poster"
                          size="sm"
                          className="pointer-events-none absolute right-2 top-2 sm:right-2.5 sm:top-2.5 z-20"
                        />

                        {/* Hover Play Button */}
                        <span
                          className={`arvl-play-disc pointer-events-none absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 transition-all duration-300 ease-out ${
                            loadingThisMovie
                              ? "scale-100 opacity-100"
                              : "scale-90 opacity-0 group-hover:scale-100 group-hover:opacity-100"
                          }`}
                        >
                          {loadingThisMovie ? (
                            <span className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                          ) : (
                            <PlayIcon />
                          )}
                        </span>
                      </div>

                      {/* Rank + 3-row left-aligned Metadata */}
                      <div className="mt-2.5 sm:mt-3.5 flex items-center gap-2 sm:gap-3">
                        <RankNumber rank={rank} compact />
                        <div className="min-w-0 flex-1 text-left">
                          <h3
                            title={movie.title_english}
                            className="truncate font-[family-name:var(--font-poppins)] text-[12.5px] font-bold leading-[1.25] tracking-[-0.015em] text-white transition-colors duration-200 group-hover:text-blue-200 sm:text-[15px]"
                          >
                            {movie.title_english}
                          </h3>
                          {yearGenre && (
                            <p className="mt-0.5 truncate text-[10px] font-medium text-slate-400 tabular-nums sm:text-[12px]">
                              {yearGenre}
                            </p>
                          )}
                          <div className="mt-0.5 flex items-center gap-2 text-[10px] sm:text-[12px]">
                            {movie.rating > 0 ? (
                              <span className="inline-flex items-center gap-1 font-bold text-white tabular-nums shrink-0">
                                <span className="text-amber-400" aria-hidden="true">&#9733;</span>
                                {movie.rating.toFixed(1)}
                              </span>
                            ) : (
                              <span className="font-semibold text-slate-500">N/A</span>
                            )}
                            {typeof seeds === "number" && seeds > 0 && (
                              <span className="inline-flex items-center gap-1 text-slate-400 tabular-nums shrink-0">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.7)]" />
                                {seeds} seeds
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })
              : cardShows.slice(0, 10).map((show, index) => {
                  const rank = index + 1;

                  return (
                    <article
                      key={show.id}
                      className="tv-top-ten-card group relative w-[144px] shrink-0 transition-transform duration-300 ease-out hover:-translate-y-1.5 sm:w-[240px]"
                    >
                      {/* Uniform Poster Container */}
                      <div className="arvl-poster-hover relative aspect-[3/4] w-full overflow-hidden rounded-[var(--arvl-radius-md)] bg-[#0d142b]">
                        {show.poster ? (
                          <PosterImage
                            src={show.poster}
                            alt={show.name}
                            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-[#161b30] px-4 text-center text-xs sm:text-sm text-slate-400">
                            {show.name}
                          </div>
                        )}

                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050b1f]/85 via-transparent to-black/25 transition-opacity duration-300 group-hover:from-[#050b1f]/90" />

                        <button
                          type="button"
                          onClick={() => openShow(show.id)}
                          aria-label={`Open ${show.name}`}
                          className="absolute inset-0 z-10 cursor-pointer rounded-[var(--arvl-radius-md)] focus-visible:outline-none"
                        >
                          <span className="sr-only">Open {show.name}</span>
                        </button>

                        <ResolutionBadge
                          torrentQuality={show.resolutionSources.torrent}
                          embeddedQuality={show.resolutionSources.embedded}
                          variant="poster"
                          size="sm"
                          className="pointer-events-none absolute right-2 top-2 sm:right-2.5 sm:top-2.5 z-20"
                        />

                        {/* Hover Play Button */}
                        <span className="arvl-play-disc pointer-events-none absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 scale-90 opacity-0 transition-all duration-300 ease-out group-hover:scale-100 group-hover:opacity-100">
                          <PlayIcon />
                        </span>
                      </div>

                      {/* Rank + 3-row left-aligned Metadata */}
                      <div className="mt-2.5 sm:mt-3.5 flex items-center gap-2 sm:gap-3">
                        <RankNumber rank={rank} compact />
                        <div className="min-w-0 flex-1 text-left">
                          <h3
                            title={show.name}
                            className="truncate font-[family-name:var(--font-poppins)] text-[12.5px] font-bold leading-[1.25] tracking-[-0.015em] text-white transition-colors duration-200 group-hover:text-blue-200 sm:text-[15px]"
                          >
                            {show.name}
                          </h3>
                          <p className="mt-0.5 truncate text-[10px] font-medium text-slate-400 tabular-nums sm:text-[12px]">
                            {[
                              show.year > 0 ? String(show.year) : null,
                              show.genres?.[0] || (isAnime ? "Anime" : "Series"),
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                          <div className="mt-0.5 flex items-center gap-2 text-[10px] sm:text-[12px]">
                            {show.rating > 0 ? (
                              <span className="inline-flex items-center gap-1 font-bold text-white tabular-nums shrink-0">
                                <span className="text-amber-400" aria-hidden="true">&#9733;</span>
                                {show.rating.toFixed(1)}
                              </span>
                            ) : (
                              <span className="font-semibold text-slate-500">N/A</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
          </div>
        </div>
      )}
    </section>
  );
}

export default memo(TopTenRow);
