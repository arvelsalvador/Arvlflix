"use client";

import { memo, useCallback, useEffect, useRef, useState } from "react";
import type { Movie } from "@/types/movie";
import type { SeriesShow } from "@/types/series";
import { pickBestTorrent } from "@/lib/torrent";
import PosterImage from "@/components/PosterImage";

type TopTenCategory = "movies" | "series";

interface TopTenRowProps {
  movies: Movie[];
  series: SeriesShow[];
  moviesLoading: boolean;
  seriesLoading: boolean;
  playingMovieId: number | null;
  streamLoading: boolean;
  isInMyList: (movieId: number) => boolean;
  onPlayMovie: (movie: Movie) => void;
  onOpenSeries: (show: SeriesShow) => void;
  onToggleMyList: (movie: Movie) => void;
}

function BookmarkIcon({ saved }: { saved: boolean }) {
  return saved ? (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M5 4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v18l-7-4-7 4V4z" />
    </svg>
  ) : (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg className="h-12 w-12 fill-current" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 3.6c0-.78.86-1.26 1.53-.86l14.08 8.4a1 1 0 0 1 0 1.72l-14.08 8.4A1 1 0 0 1 6 20.4V3.6z" />
    </svg>
  );
}

function RankNumber({ rank }: { rank: number }) {
  const isDoubleDigit = rank >= 10;

  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none select-none font-[family-name:var(--font-rank)] font-extrabold leading-[0.76] tabular-nums bg-gradient-to-b from-[#b8ceff] via-[#6d9bff] to-[#2f6bff] bg-clip-text text-transparent drop-shadow-[0_10px_22px_rgba(4,10,32,0.85)] transition-all duration-300 ease-out group-hover:-translate-y-1 group-hover:brightness-110 ${
        isDoubleDigit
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
  isInMyList,
  onPlayMovie,
  onOpenSeries,
  onToggleMyList,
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
  }, [updateScrollState, activeCategory, movies.length, series.length, moviesLoading, seriesLoading]);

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

  const isLoading = activeCategory === "movies" ? moviesLoading : seriesLoading;
  const hasItems = activeCategory === "movies" ? movies.length > 0 : series.length > 0;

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
            className="inline-flex items-center rounded-full border border-blue-300/15 bg-[#111c43]/75 p-0.5 sm:p-1 backdrop-blur-md"
          >
            {(["movies", "series"] as const).map((category) => (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={activeCategory === category}
                onClick={() => handleSwitchCategory(category)}
                className={`rounded-full px-3 py-1.5 text-[11px] font-semibold capitalize transition-all duration-200 sm:px-5 sm:py-2 sm:text-[13px] ${
                  activeCategory === category
                    ? "bg-[#2f6bff] text-white shadow-[0_4px_18px_rgba(47,107,255,0.45)]"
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
              className="flex h-10 w-10 items-center justify-center rounded-full border border-blue-300/15 bg-[#111c43]/65 text-slate-300 transition-all duration-200 hover:bg-blue-500/20 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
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
              className="flex h-10 w-10 items-center justify-center rounded-full border border-blue-300/20 bg-[#2f6bff] text-white shadow-[0_5px_18px_rgba(47,107,255,0.35)] transition-all duration-200 hover:bg-[#4b7eff] disabled:cursor-not-allowed disabled:opacity-40"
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
              <div className="arvl-shimmer aspect-[3/4] w-full rounded-xl sm:rounded-2xl border border-white/10" />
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
        <div className="rounded-2xl border border-white/[0.08] bg-[#101424]/80 px-6 py-10 text-center text-sm text-slate-400">
          {activeCategory === "movies"
            ? "No top movies available right now."
            : "No top TV series available right now."}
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
                  const canPlay = Boolean(movie.imdb_code || pickBestTorrent(movie.torrents));
                  const saved = isInMyList(movie.id);
                  const loadingThisMovie = streamLoading && playingMovieId === movie.id;

                  return (
                    <article
                      key={movie.id}
                      className="tv-top-ten-card group relative w-[144px] shrink-0 transition-transform duration-300 ease-out hover:-translate-y-1.5 sm:w-[240px]"
                    >
                      {/* Uniform Poster Container */}
                      <div className="arvl-poster-hover relative aspect-[3/4] w-full overflow-hidden rounded-xl sm:rounded-2xl border border-white/10 bg-[#0d142b]">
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
                          className="absolute inset-0 z-10 cursor-pointer rounded-xl sm:rounded-2xl focus-visible:outline-none disabled:cursor-default"
                        >
                          <span className="sr-only">Play {movie.title_english}</span>
                        </button>

                        {/* Bookmark button */}
                        <button
                          type="button"
                          onClick={() => onToggleMyList(movie)}
                          aria-label={saved ? "Remove from My List" : "Add to My List"}
                          className={`absolute right-2 top-2 sm:right-3 sm:top-3 z-20 flex h-7 w-7 sm:h-9 sm:w-9 cursor-pointer items-center justify-center rounded-full border backdrop-blur-md transition-all duration-200 hover:scale-105 ${
                            saved
                              ? "border-blue-300/60 bg-[#2f6bff] text-white shadow-[0_4px_14px_rgba(47,107,255,0.5)]"
                              : "border-white/15 bg-[#0a1024]/65 text-white/90 hover:border-white/30 hover:bg-[#0a1024]/90"
                          }`}
                        >
                          <BookmarkIcon saved={saved} />
                        </button>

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

                      {/* Rank + Metadata Row */}
                      <div className="relative mt-2.5 sm:mt-3.5 min-h-[48px] sm:min-h-[64px]">
                        <div className="absolute -left-1 -top-[24px] z-20 sm:-left-1.5 sm:-top-[46px]">
                          <RankNumber rank={rank} />
                        </div>

                        <div
                          className={
                            rank >= 10
                              ? "pl-[48px] sm:pl-[86px]"
                              : "pl-[38px] sm:pl-[68px]"
                          }
                        >
                          <div className="flex items-start justify-between gap-1.5 sm:gap-2">
                            <h3
                              title={movie.title_english}
                              className="min-w-0 flex-1 line-clamp-2 font-[family-name:var(--font-poppins)] text-[12.5px] font-bold leading-[1.25] tracking-[-0.015em] text-white transition-colors duration-200 group-hover:text-blue-200 sm:text-[16px]"
                            >
                              {movie.title_english}
                            </h3>
                            {movie.year > 0 && (
                              <span className="hidden sm:inline shrink-0 pt-[3px] text-[12px] font-medium leading-[1.28] tabular-nums text-slate-400/90">
                                {movie.year}
                              </span>
                            )}
                          </div>

                          <div className="mt-1 sm:mt-2 flex items-center justify-between gap-1.5 sm:gap-2">
                            <span className="min-w-0 truncate rounded-full border border-[#3b6cff]/35 bg-[#13224d]/85 px-2 py-0.5 text-[10px] sm:px-2.5 sm:text-[11px] font-medium text-blue-100/95">
                              {movie.genres?.[0] || "Movie"}
                            </span>
                            <Rating rating={movie.rating} />
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })
              : series.slice(0, 10).map((show, index) => {
                  const rank = index + 1;

                  return (
                    <article
                      key={show.id}
                      className="tv-top-ten-card group relative w-[144px] shrink-0 transition-transform duration-300 ease-out hover:-translate-y-1.5 sm:w-[240px]"
                    >
                      {/* Uniform Poster Container */}
                      <div className="arvl-poster-hover relative aspect-[3/4] w-full overflow-hidden rounded-xl sm:rounded-2xl border border-white/10 bg-[#0d142b]">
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
                          onClick={() => onOpenSeries(show)}
                          aria-label={`Open ${show.name}`}
                          className="absolute inset-0 z-10 cursor-pointer rounded-xl sm:rounded-2xl focus-visible:outline-none"
                        >
                          <span className="sr-only">Open {show.name}</span>
                        </button>

                        <span className="pointer-events-none absolute right-2 top-2 sm:right-3 sm:top-3 z-20 rounded-full border border-white/15 bg-[#0a1024]/65 px-2 py-0.5 sm:px-2.5 sm:py-1 text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider text-white/95 backdrop-blur-md">
                          TV
                        </span>

                        {/* Hover Play Button */}
                        <span className="arvl-play-disc pointer-events-none absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 scale-90 opacity-0 transition-all duration-300 ease-out group-hover:scale-100 group-hover:opacity-100">
                          <PlayIcon />
                        </span>
                      </div>

                      {/* Rank + Metadata Row */}
                      <div className="relative mt-2.5 sm:mt-3.5 min-h-[48px] sm:min-h-[64px]">
                        <div className="absolute -left-1 -top-[24px] z-20 sm:-left-1.5 sm:-top-[46px]">
                          <RankNumber rank={rank} />
                        </div>

                        <div
                          className={
                            rank >= 10
                              ? "pl-[48px] sm:pl-[86px]"
                              : "pl-[38px] sm:pl-[68px]"
                          }
                        >
                          <div className="flex items-start justify-between gap-1.5 sm:gap-2">
                            <h3
                              title={show.name}
                              className="min-w-0 flex-1 line-clamp-2 font-[family-name:var(--font-poppins)] text-[12.5px] font-bold leading-[1.25] tracking-[-0.015em] text-white transition-colors duration-200 group-hover:text-blue-200 sm:text-[16px]"
                            >
                              {show.name}
                            </h3>
                            {show.year > 0 && (
                              <span className="hidden sm:inline shrink-0 pt-[3px] text-[12px] font-medium leading-[1.28] tabular-nums text-slate-400/90">
                                {show.year}
                              </span>
                            )}
                          </div>

                          <div className="mt-1 sm:mt-2 flex items-center justify-between gap-1.5 sm:gap-2">
                            <span className="min-w-0 truncate rounded-full border border-[#3b6cff]/35 bg-[#13224d]/85 px-2 py-0.5 text-[10px] sm:px-2.5 sm:text-[11px] font-medium text-blue-100/95">
                              {show.genres?.[0] || "Series"}
                            </span>
                            <Rating rating={show.rating} />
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
