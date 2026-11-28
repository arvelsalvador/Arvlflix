"use client";

import { useRef, useState } from "react";
import type { Movie } from "@/types/movie";
import type { SeriesShow } from "@/types/series";
import { pickBestTorrent } from "@/lib/torrent";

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
  const scrollerRef = useRef<HTMLDivElement | null>(null);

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
    <section className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-9">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            Top 10 today
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            The most watched on ArvlFlix right now.
          </p>
        </div>

        {/* Movies / Series segmented pill + Carousel arrow buttons */}
        <div className="flex items-center gap-3">
          <div
            role="tablist"
            aria-label="Top 10 category"
            className="inline-flex items-center rounded-full bg-white/[0.05] border border-white/[0.1] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeCategory === "movies"}
              onClick={() => handleSwitchCategory("movies")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                activeCategory === "movies"
                  ? "bg-[#2F6BFF] text-white shadow-[0_0_16px_rgba(47,107,255,0.45)]"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Movies
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeCategory === "series"}
              onClick={() => handleSwitchCategory("series")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                activeCategory === "series"
                  ? "bg-[#2F6BFF] text-white shadow-[0_0_16px_rgba(47,107,255,0.45)]"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Series
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollByAmount("left")}
              aria-label="Scroll Top 10 left"
              className="h-9 w-9 rounded-full bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-slate-300 hover:bg-white/[0.14] hover:text-white transition cursor-pointer"
            >
              <svg
                className="h-4 w-4"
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
              className="h-9 w-9 rounded-full bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-slate-300 hover:bg-white/[0.14] hover:text-white transition cursor-pointer"
            >
              <svg
                className="h-4 w-4"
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
        <div className="flex gap-4 sm:gap-5 overflow-hidden py-1">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="shrink-0 w-[180px] sm:w-[206px] h-[222px] sm:h-[249px] rounded-2xl bg-[#13182B] animate-pulse border border-white/[0.06]"
            />
          ))}
        </div>
      ) : !hasItems ? (
        <div className="rounded-2xl bg-[#101424]/80 border border-white/[0.08] px-6 py-10 text-center text-sm text-slate-400">
          {activeCategory === "movies"
            ? "No top movies available right now."
            : "No top TV series available right now."}
        </div>
      ) : (
        <div
          ref={scrollerRef}
          className="flex items-end gap-3.5 sm:gap-5 overflow-x-auto overflow-y-hidden pb-3 pt-1 scroll-smooth no-scrollbar"
        >
          {activeCategory === "movies"
            ? movies.slice(0, 10).map((movie, idx) => {
                const rank = idx + 1;
                const torrent = pickBestTorrent(movie.torrents);
                const saved = isInMyList(movie.id);
                const isLoadingThis =
                  streamLoading && playingMovieId === movie.id;

                return (
                  <div
                    key={movie.id}
                    onClick={() => torrent && !streamLoading && onPlayMovie(movie)}
                    className="group relative shrink-0 flex items-end pl-8 sm:pl-10 cursor-pointer select-none"
                  >
                    {/* Outlined royal-blue rank number peeking behind the left edge */}
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute left-0 bottom-[-2px] z-0 font-black leading-[0.82] transition-transform duration-300 group-hover:scale-105 ${
                        rank === 10
                          ? "text-[96px] sm:text-[112px] tracking-[-0.1em]"
                          : "text-[122px] sm:text-[144px] tracking-[-0.04em]"
                      }`}
                      style={{
                        color: "transparent",
                        WebkitTextStroke: "2.2px #2F6BFF",
                      }}
                    >
                      {rank}
                    </span>

                    {/* Compact Poster Card */}
                    <article className="relative z-10 w-[148px] sm:w-[166px] aspect-[2/3] rounded-2xl overflow-hidden bg-[#101424] border border-white/[0.1] group-hover:border-white/25 shadow-[0_14px_34px_rgba(0,0,0,0.5)] transition-all duration-300">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={movie.large_cover_image || movie.medium_cover_image}
                        alt={movie.title_english}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />

                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />

                      {/* Top badges */}
                      <div className="absolute top-2 inset-x-2 flex items-center justify-between">
                        {movie.rating > 0 ? (
                          <span className="px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-[10px] font-semibold text-amber-300">
                            ★ {movie.rating.toFixed(1)}
                          </span>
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

                      {/* Hover Play button */}
                      {torrent && (
                        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                          <span className="h-11 w-11 rounded-full bg-[#2F6BFF]/95 text-white flex items-center justify-center shadow-[0_0_24px_rgba(47,107,255,0.65)]">
                            {isLoadingThis ? (
                              <span className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                            ) : (
                              <svg
                                className="h-4 w-4 fill-current ml-0.5"
                                viewBox="0 0 24 24"
                              >
                                <path d="M8 5v14l11-7z" />
                              </svg>
                            )}
                          </span>
                        </div>
                      )}

                      {/* Bottom title */}
                      <div className="absolute inset-x-0 bottom-0 p-2.5">
                        <h3 className="text-[13px] font-bold text-white line-clamp-1 drop-shadow">
                          {movie.title_english}
                        </h3>
                        <p className="text-[10px] text-slate-300/80 mt-0.5 line-clamp-1">
                          {movie.genres?.[0] || "Movie"} · {movie.year}
                        </p>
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
                    className="group relative shrink-0 flex items-end pl-8 sm:pl-10 cursor-pointer select-none"
                  >
                    {/* Outlined royal-blue rank number peeking behind the left edge */}
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute left-0 bottom-[-2px] z-0 font-black leading-[0.82] transition-transform duration-300 group-hover:scale-105 ${
                        rank === 10
                          ? "text-[96px] sm:text-[112px] tracking-[-0.1em]"
                          : "text-[122px] sm:text-[144px] tracking-[-0.04em]"
                      }`}
                      style={{
                        color: "transparent",
                        WebkitTextStroke: "2.2px #2F6BFF",
                      }}
                    >
                      {rank}
                    </span>

                    {/* Compact Poster Card */}
                    <article className="relative z-10 w-[148px] sm:w-[166px] aspect-[2/3] rounded-2xl overflow-hidden bg-[#101424] border border-white/[0.1] group-hover:border-white/25 shadow-[0_14px_34px_rgba(0,0,0,0.5)] transition-all duration-300">
                      {show.poster ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={show.poster}
                          alt={show.name}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center bg-[#161B30] text-slate-500 text-xs px-3 text-center">
                          {show.name}
                        </div>
                      )}

                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />

                      {/* Top badges */}
                      <div className="absolute top-2 inset-x-2 flex items-center justify-between">
                        {show.rating > 0 ? (
                          <span className="px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-[10px] font-semibold text-amber-300">
                            ★ {show.rating.toFixed(1)}
                          </span>
                        ) : (
                          <span />
                        )}

                        <span className="px-1.5 py-0.5 rounded-full bg-[#2F6BFF]/85 backdrop-blur-md border border-[#5B8EFF]/40 text-[9px] font-semibold uppercase tracking-wide text-white">
                          TV
                        </span>
                      </div>

                      {/* Hover Play button */}
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                        <span className="h-11 w-11 rounded-full bg-[#2F6BFF]/95 text-white flex items-center justify-center shadow-[0_0_24px_rgba(47,107,255,0.65)]">
                          <svg
                            className="h-4 w-4 fill-current ml-0.5"
                            viewBox="0 0 24 24"
                          >
                            <path d="M8 5v14l11-7z" />
                          </svg>
                        </span>
                      </div>

                      {/* Bottom title */}
                      <div className="absolute inset-x-0 bottom-0 p-2.5">
                        <h3 className="text-[13px] font-bold text-white line-clamp-1 drop-shadow">
                          {show.name}
                        </h3>
                        <p className="text-[10px] text-slate-300/80 mt-0.5 line-clamp-1">
                          {show.genres?.[0] || "Series"}
                          {show.year ? ` · ${show.year}` : ""}
                        </p>
                      </div>
                    </article>
                  </div>
                );
              })}
        </div>
      )}
    </section>
  );
}
