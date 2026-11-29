"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Movie } from "@/types/movie";
import type { SeriesShow } from "@/types/series";
import { pickBestTorrent } from "@/lib/torrent";
import RatingBadge from "@/components/RatingBadge";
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

export default function TopTenRow({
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
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  const updateScrollState = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    const maxScrollLeft = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(maxScrollLeft - el.scrollLeft > 4);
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
    const el = scrollerRef.current;
    if (!el) return;
    const distance = Math.max(320, el.clientWidth * 0.72);
    el.scrollBy({
      left: direction === "left" ? -distance : distance,
      behavior: "smooth",
    });
  };

  const isLoading =
    activeCategory === "movies" ? moviesLoading : seriesLoading;
  const hasItems =
    activeCategory === "movies" ? movies.length > 0 : series.length > 0;

  return (
    <section className="w-full max-w-[1540px] mx-auto px-5 sm:px-8 lg:px-14 xl:px-20 pt-6 sm:pt-8 pb-12 sm:pb-14">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-4">
        <div>
          <h2 className="text-[22px] sm:text-[26px] font-bold tracking-tight text-white">
            Top 10 today
          </h2>
          <p className="text-[13px] sm:text-sm text-slate-400 mt-1">
            The most watched on ArvlFlix right now.
          </p>
        </div>

        {/* Movies / Series segmented pill + Carousel arrow buttons */}
        <div className="flex items-center gap-2.5">
          <div
            role="tablist"
            aria-label="Top 10 category"
            className="inline-flex items-center rounded-full bg-white/[0.04] backdrop-blur-md border border-white/[0.09] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeCategory === "movies"}
              onClick={() => handleSwitchCategory("movies")}
              className={`px-4 py-2 rounded-full text-[13px] font-semibold transition-all duration-200 cursor-pointer ${
                activeCategory === "movies"
                  ? "bg-[#2F6BFF] text-white shadow-[0_4px_16px_rgba(47,107,255,0.45)]"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Movies
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeCategory === "series"}
              onClick={() => handleSwitchCategory("series")}
              className={`px-4 py-2 rounded-full text-[13px] font-semibold transition-all duration-200 cursor-pointer ${
                activeCategory === "series"
                  ? "bg-[#2F6BFF] text-white shadow-[0_4px_16px_rgba(47,107,255,0.45)]"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Series
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollByAmount("left")}
              aria-label="Scroll Top 10 left"
              className="h-10 w-10 rounded-full bg-white/[0.04] backdrop-blur-md border border-white/[0.09] flex items-center justify-center text-slate-300 hover:bg-white/[0.12] hover:text-white active:scale-95 transition-all duration-200 cursor-pointer"
            >
              <svg
                className="h-[18px] w-[18px]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => scrollByAmount("right")}
              aria-label="Scroll Top 10 right"
              className="h-10 w-10 rounded-full bg-white/[0.04] backdrop-blur-md border border-white/[0.09] flex items-center justify-center text-slate-300 hover:bg-white/[0.12] hover:text-white active:scale-95 transition-all duration-200 cursor-pointer"
            >
              <svg
                className="h-[18px] w-[18px]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-end gap-2 sm:gap-2.5 overflow-hidden pl-1 py-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="shrink-0 flex items-end">
              <span
                aria-hidden="true"
                className="relative z-0 shrink-0 -mr-3 sm:-mr-4 -mb-[2px] font-black leading-[0.8] text-[110px] sm:text-[130px] lg:text-[142px] opacity-30"
                style={{
                  color: "transparent",
                  WebkitTextStroke: "2.4px #2F6BFF",
                }}
              >
                {i + 1}
              </span>
              <div className="relative z-10 w-[164px] sm:w-[186px] md:w-[196px] lg:w-[204px] xl:w-[212px] aspect-[2/3] rounded-md overflow-hidden arvl-shimmer border border-white/[0.08]">
                <div className="absolute top-2.5 left-2.5 h-4 w-12 rounded-full bg-white/[0.08]" />
                <div className="absolute inset-x-2.5 bottom-3 space-y-1.5">
                  <div className="h-3.5 w-4/5 rounded bg-white/[0.1]" />
                  <div className="h-2.5 w-1/2 rounded bg-white/[0.07]" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : !hasItems ? (
        <div className="rounded-2xl bg-[#101424]/80 border border-white/[0.08] px-6 py-10 text-center text-sm text-slate-400">
          {activeCategory === "movies"
            ? "No top movies available right now."
            : "No top TV series available right now."}
        </div>
      ) : (
        <div className="relative">
          <div
            ref={scrollerRef}
            onScroll={updateScrollState}
            style={
              canScrollLeft || canScrollRight
                ? {
                    maskImage: `linear-gradient(to right, ${
                      canScrollLeft ? "transparent 0%, black 44px" : "black 0%"
                    }, ${
                      canScrollRight
                        ? "black calc(100% - 64px), transparent 100%"
                        : "black 100%"
                    })`,
                    WebkitMaskImage: `linear-gradient(to right, ${
                      canScrollLeft ? "transparent 0%, black 44px" : "black 0%"
                    }, ${
                      canScrollRight
                        ? "black calc(100% - 64px), transparent 100%"
                        : "black 100%"
                    })`,
                  }
                : undefined
            }
            className="flex items-end gap-2 sm:gap-2.5 overflow-x-auto overflow-y-hidden snap-x snap-mandatory scroll-pl-1 pl-1 pr-8 sm:pr-12 pb-5 pt-3 scroll-smooth no-scrollbar"
          >
          {activeCategory === "movies"
            ? movies.slice(0, 10).map((movie, idx) => {
                const rank = idx + 1;
                const canPlay = Boolean(
                  movie.imdb_code || pickBestTorrent(movie.torrents)
                );
                const saved = isInMyList(movie.id);
                const isLoadingThis =
                  streamLoading && playingMovieId === movie.id;

                return (
                  <div
                    key={movie.id}
                    onClick={() => canPlay && !streamLoading && onPlayMovie(movie)}
                    className="group relative shrink-0 snap-start flex items-end cursor-pointer select-none"
                  >
                    {/* Outlined royal-blue rank number positioned to the left with slight poster overlap */}
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none relative z-0 shrink-0 -mr-3 sm:-mr-4 -mb-[2px] font-black leading-[0.8] origin-bottom transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1.5 group-hover:scale-105 ${
                        rank === 10
                          ? "text-[92px] sm:text-[108px] lg:text-[118px] tracking-[-0.08em]"
                          : "text-[110px] sm:text-[130px] lg:text-[142px] tracking-[-0.04em]"
                      }`}
                      style={{
                        color: "transparent",
                        WebkitTextStroke: "2.4px #2F6BFF",
                      }}
                    >
                      {rank}
                    </span>

                    {/* Compact Poster Card */}
                    <article className="relative z-10 w-[164px] sm:w-[186px] md:w-[196px] lg:w-[204px] xl:w-[212px] aspect-[2/3] rounded-md overflow-hidden bg-[#101424] border border-white/[0.08] will-change-transform transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-2 group-hover:scale-[1.04] group-hover:z-20 shadow-[0_14px_34px_rgba(0,0,0,0.5)] group-hover:shadow-[0_24px_50px_rgba(0,0,0,0.85)]">
                      <PosterImage
                        src={movie.large_cover_image || movie.medium_cover_image || ""}
                        alt={movie.title_english}
                        className="h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110"
                      />

                      {/* Subtle specular sheen sweep on hover */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/[0.12] to-transparent skew-x-[-20deg] transition-transform duration-700 ease-out group-hover:translate-x-full"
                      />

                      <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/30 to-transparent" />

                      {/* Top badges */}
                      <div className="absolute top-2 inset-x-2 z-20 flex items-center justify-between">
                        {movie.rating > 0 ? (
                          <RatingBadge rating={movie.rating} />
                        ) : (
                          <span />
                        )}

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleMyList(movie);
                          }}
                          aria-label={
                            saved ? "Remove from My List" : "Add to My List"
                          }
                          className={`h-6 w-6 rounded-full backdrop-blur-md border flex items-center justify-center transition cursor-pointer ${
                            saved
                              ? "bg-[#2F6BFF] border-[#5B8EFF] text-white"
                              : "bg-black/45 border-white/15 text-white/80 hover:bg-black/75 hover:text-white"
                          }`}
                        >
                          {saved ? (
                            <svg
                              className="h-3 w-3"
                              viewBox="0 0 24 24"
                              fill="currentColor"
                            >
                              <path d="M5 4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v18l-7-4-7 4V4z" />
                            </svg>
                          ) : (
                            <svg
                              className="h-3 w-3"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                            >
                              <path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                            </svg>
                          )}
                        </button>
                      </div>

                      {/* Default bottom title (2-line max with ellipsis) */}
                      <div className="absolute inset-x-0 bottom-0 p-2.5 transition-all duration-200 ease-out group-hover:opacity-0 group-hover:-translate-y-1">
                        <h3 className="text-sm font-bold text-white leading-snug line-clamp-2 drop-shadow">
                          {movie.title_english}
                        </h3>
                        <p className="text-xs text-slate-200 mt-0.5 line-clamp-1">
                          {movie.genres?.[0] || "Movie"} · {movie.year}
                        </p>
                      </div>

                      {/* Modern hover overlay with staggered slide-up title, year, and Play button */}
                      <div className="absolute inset-0 z-10 flex flex-col justify-end p-3 bg-gradient-to-t from-[#050814] via-[#050814]/70 to-transparent opacity-0 transition-opacity duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:opacity-100">
                        <div className="flex items-baseline justify-between gap-2 translate-y-3 opacity-0 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-y-0 group-hover:opacity-100">
                          <h3 className="text-sm font-bold text-white leading-snug drop-shadow min-w-0">
                            {movie.title_english}
                          </h3>
                          {movie.year > 0 && (
                            <span className="shrink-0 text-xs font-medium text-slate-300 tabular-nums">
                              {movie.year}
                            </span>
                          )}
                        </div>

                        {canPlay && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!streamLoading) onPlayMovie(movie);
                            }}
                            disabled={streamLoading}
                            className="mt-2.5 w-full py-1.5 px-3 rounded-lg bg-[#2F6BFF] hover:bg-[#3f77ff] active:scale-[0.97] text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-[0_8px_24px_rgba(47,107,255,0.45)] translate-y-4 opacity-0 transition-all duration-300 delay-75 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-y-0 group-hover:opacity-100 cursor-pointer disabled:opacity-60"
                          >
                            {isLoadingThis ? (
                              <span className="h-3.5 w-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                            ) : (
                              <>
                                <svg
                                  className="h-3.5 w-3.5 fill-current"
                                  viewBox="0 0 24 24"
                                >
                                  <path d="M8 5v14l11-7z" />
                                </svg>
                                <span>Play</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </article>
                  </div>
                );
              })
            : series.slice(0, 10).map((show, idx) => {
                const rank = idx + 1;

                return (
                  <div
                    key={show.id}
                    onClick={() => onOpenSeries(show)}
                    className="group relative shrink-0 snap-start flex items-end cursor-pointer select-none"
                  >
                    {/* Outlined royal-blue rank number positioned to the left with slight poster overlap */}
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none relative z-0 shrink-0 -mr-3 sm:-mr-4 -mb-[2px] font-black leading-[0.8] origin-bottom transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1.5 group-hover:scale-105 ${
                        rank === 10
                          ? "text-[92px] sm:text-[108px] lg:text-[118px] tracking-[-0.08em]"
                          : "text-[110px] sm:text-[130px] lg:text-[142px] tracking-[-0.04em]"
                      }`}
                      style={{
                        color: "transparent",
                        WebkitTextStroke: "2.4px #2F6BFF",
                      }}
                    >
                      {rank}
                    </span>

                    {/* Compact Poster Card */}
                    <article className="relative z-10 w-[164px] sm:w-[186px] md:w-[196px] lg:w-[204px] xl:w-[212px] aspect-[2/3] rounded-md overflow-hidden bg-[#101424] border border-white/[0.08] will-change-transform transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-2 group-hover:scale-[1.04] group-hover:z-20 shadow-[0_14px_34px_rgba(0,0,0,0.5)] group-hover:shadow-[0_24px_50px_rgba(0,0,0,0.85)]">
                      {show.poster ? (
                        <PosterImage
                          src={show.poster}
                          alt={show.name}
                          className="h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110"
                        />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center bg-[#161B30] text-slate-500 text-xs px-3 text-center">
                          {show.name}
                        </div>
                      )}

                      {/* Subtle specular sheen sweep on hover */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/[0.12] to-transparent skew-x-[-20deg] transition-transform duration-700 ease-out group-hover:translate-x-full"
                      />

                      <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/30 to-transparent" />

                      {/* Top badges */}
                      <div className="absolute top-2 inset-x-2 z-20 flex items-center justify-between">
                        {show.rating > 0 ? (
                          <RatingBadge rating={show.rating} />
                        ) : (
                          <span />
                        )}

                        <span className="px-1.5 py-0.5 rounded-full bg-[#2F6BFF]/85 backdrop-blur-md border border-[#5B8EFF]/40 text-[9px] font-semibold uppercase tracking-wide text-white">
                          TV
                        </span>
                      </div>

                      {/* Default bottom title (2-line max with ellipsis) */}
                      <div className="absolute inset-x-0 bottom-0 p-2.5 transition-all duration-200 ease-out group-hover:opacity-0 group-hover:-translate-y-1">
                        <h3 className="text-sm font-bold text-white leading-snug line-clamp-2 drop-shadow">
                          {show.name}
                        </h3>
                        <p className="text-xs text-slate-200 mt-0.5 line-clamp-1">
                          {show.genres?.[0] || "Series"}
                          {show.year ? ` · ${show.year}` : ""}
                        </p>
                      </div>

                      {/* Modern hover overlay with staggered slide-up title, year, and Play button */}
                      <div className="absolute inset-0 z-10 flex flex-col justify-end p-3 bg-gradient-to-t from-[#050814] via-[#050814]/70 to-transparent opacity-0 transition-opacity duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:opacity-100">
                        <div className="flex items-baseline justify-between gap-2 translate-y-3 opacity-0 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-y-0 group-hover:opacity-100">
                          <h3 className="text-sm font-bold text-white leading-snug drop-shadow min-w-0">
                            {show.name}
                          </h3>
                          {show.year > 0 && (
                            <span className="shrink-0 text-xs font-medium text-slate-300 tabular-nums">
                              {show.year}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenSeries(show);
                          }}
                          className="mt-2.5 w-full py-1.5 px-3 rounded-lg bg-[#2F6BFF] hover:bg-[#3f77ff] active:scale-[0.97] text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-[0_8px_24px_rgba(47,107,255,0.45)] translate-y-4 opacity-0 transition-all duration-300 delay-75 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-y-0 group-hover:opacity-100 cursor-pointer"
                        >
                          <svg
                            className="h-3.5 w-3.5 fill-current"
                            viewBox="0 0 24 24"
                          >
                            <path d="M8 5v14l11-7z" />
                          </svg>
                          <span>Play</span>
                        </button>
                      </div>
                    </article>
                  </div>
                );
              })}
          </div>
        </div>
      )}
    </section>
  );
}
