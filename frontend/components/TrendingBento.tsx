"use client";

import type { Movie } from "@/types/movie";
import { formatRuntime, pickBestTorrent } from "@/lib/torrent";
import RatingBadge from "@/components/RatingBadge";
import PosterImage from "@/components/PosterImage";

interface TrendingBentoProps {
  movies: Movie[];
  loading: boolean;
  playingMovieId: number | null;
  streamLoading: boolean;
  isInMyList: (movieId: number) => boolean;
  onPlay: (movie: Movie) => void;
  onToggleMyList: (movie: Movie) => void;
}

export default function TrendingBento({
  movies,
  loading,
  playingMovieId,
  streamLoading,
  isInMyList,
  onPlay,
  onToggleMyList,
}: TrendingBentoProps) {
  if (loading) {
    return (
      <section className="w-full max-w-[1540px] mx-auto px-5 sm:px-8 lg:px-14 xl:px-20 pt-2 pb-10">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white mb-5">
          Trending this week
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="relative lg:col-span-6 min-h-[300px] sm:min-h-[340px] lg:min-h-[420px] rounded-md overflow-hidden arvl-shimmer border border-white/[0.08]">
            <div className="absolute top-4 left-4 h-6 w-24 rounded-full bg-white/[0.1]" />
            <div className="absolute inset-x-5 bottom-5 space-y-2">
              <div className="h-7 w-2/3 rounded bg-white/[0.12]" />
              <div className="h-4 w-1/3 rounded bg-white/[0.08]" />
            </div>
          </div>
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="relative min-h-[195px] lg:min-h-[202px] rounded-md overflow-hidden arvl-shimmer border border-white/[0.08]"
              >
                <div className="absolute top-3 left-3 h-4 w-12 rounded-full bg-white/[0.08]" />
                <div className="absolute inset-x-3.5 bottom-3.5 space-y-1.5">
                  <div className="h-4 w-3/4 rounded bg-white/[0.1]" />
                  <div className="h-3 w-1/2 rounded bg-white/[0.07]" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (movies.length === 0) return null;

  const [featured, ...supporting] = movies;
  const featuredCanPlay = Boolean(
    featured.imdb_code || pickBestTorrent(featured.torrents)
  );
  const featuredRuntime = formatRuntime(featured.runtime);
  const featuredMeta = [
    featured.genres?.[0] || "Featured",
    featured.year,
    featuredRuntime,
  ]
    .filter(Boolean)
    .join(" · ");
  const featuredSaved = isInMyList(featured.id);
  const featuredLoading = streamLoading && playingMovieId === featured.id;

  return (
    <section className="w-full max-w-[1540px] mx-auto px-5 sm:px-8 lg:px-14 xl:px-20 pt-2 pb-12 sm:pb-14">
      <div className="flex items-end justify-between gap-4 mb-5">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            Trending this week
          </h2>
          <p className="text-xs sm:text-[13px] text-slate-400 mt-1">
            Spotlight picks gaining momentum across ArvlFlix.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Featured #1 Trending Card */}
        <article
          onClick={() => featuredCanPlay && !streamLoading && onPlay(featured)}
          className="lg:col-span-6 relative min-h-[340px] sm:min-h-[380px] lg:min-h-[424px] rounded-md overflow-hidden border border-white/[0.08] bg-[#0B0F1E] group cursor-pointer will-change-transform transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1.5 shadow-[0_18px_50px_rgba(0,0,0,0.5)] hover:shadow-[0_28px_64px_rgba(0,0,0,0.85)]"
        >
          {/* Sharp movie poster artwork */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={featured.large_cover_image || featured.medium_cover_image}
            alt={featured.title_english}
            className="absolute inset-0 h-full w-full object-cover object-[center_20%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-108"
          />

          {/* Subtle specular sheen sweep on hover */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/[0.1] to-transparent skew-x-[-20deg] transition-transform duration-700 ease-out group-hover:translate-x-full"
          />

          {/* Cinematic bottom scrim for text readability */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#050814] via-[#050814]/40 to-transparent" />

          {/* Top row: #1 Trending badge + My List toggle */}
          <div className="relative z-10 flex items-center justify-between p-5 sm:p-6">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#2F6BFF]/90 backdrop-blur-md border border-white/15 text-white text-[11px] font-semibold tracking-wide shadow-[0_4px_18px_rgba(47,107,255,0.45)]">
              <span className="h-1.5 w-1.5 rounded-full bg-white" />
              #1 Trending
            </span>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleMyList(featured);
              }}
              aria-label={
                featuredSaved ? "Remove from My List" : "Add to My List"
              }
              className={`h-9 w-9 rounded-full backdrop-blur-md border flex items-center justify-center transition-all duration-200 cursor-pointer ${
                featuredSaved
                  ? "bg-[#2F6BFF] border-[#5B8EFF] text-white"
                  : "bg-black/40 border-white/15 text-white/85 hover:bg-black/70 hover:text-white"
              }`}
            >
              {featuredSaved ? (
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M5 4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v18l-7-4-7 4V4z" />
                </svg>
              ) : (
                <svg
                  className="h-4 w-4"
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

          {/* Bottom info + Play CTA */}
          <div className="absolute inset-x-0 bottom-0 z-10 p-5 sm:p-6 flex items-end justify-between gap-4">
            <div className="min-w-0">
              <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white drop-shadow line-clamp-2">
                {featured.title_english}
              </h3>
              <div className="mt-2 flex flex-wrap items-center gap-2.5 text-xs sm:text-sm text-slate-300/90 font-medium">
                <span>{featuredMeta}</span>
                {featured.rating > 0 && (
                  <RatingBadge rating={featured.rating} size="sm" />
                )}
              </div>
            </div>

            {featuredCanPlay && (
              <button
                type="button"
                disabled={streamLoading}
                onClick={(e) => {
                  e.stopPropagation();
                  onPlay(featured);
                }}
                className="shrink-0 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#2F6BFF] hover:bg-[#3B76FF] active:scale-[0.97] text-white text-xs sm:text-sm font-semibold shadow-[0_8px_24px_rgba(47,107,255,0.45)] transition-all duration-200 disabled:opacity-60 cursor-pointer"
              >
                <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
                <span>{featuredLoading ? "Loading..." : "Watch"}</span>
              </button>
            )}
          </div>
        </article>

        {/* Right 2x2 Bento Grid (swipeable row on mobile) */}
        <div className="lg:col-span-6 flex gap-3.5 overflow-x-auto snap-x snap-mandatory pb-2 no-scrollbar sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:pb-0">
          {supporting.slice(0, 4).map((movie) => {
            const canPlay = Boolean(
              movie.imdb_code || pickBestTorrent(movie.torrents)
            );
            const saved = isInMyList(movie.id);
            const isLoadingThis = streamLoading && playingMovieId === movie.id;

            return (
              <article
                key={movie.id}
                onClick={() => canPlay && !streamLoading && onPlay(movie)}
                className="relative shrink-0 snap-start w-[248px] sm:w-auto min-h-[188px] sm:min-h-[196px] lg:min-h-[204px] rounded-md overflow-hidden border border-white/[0.08] bg-[#0B0F1E] group cursor-pointer will-change-transform transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1.5 shadow-[0_14px_35px_rgba(0,0,0,0.45)] hover:shadow-[0_24px_50px_rgba(0,0,0,0.85)]"
              >
                {/* Sharp movie poster artwork */}
                <PosterImage
                  src={movie.large_cover_image || movie.medium_cover_image || ""}
                  alt={movie.title_english}
                  className="absolute inset-0 h-full w-full object-cover object-[center_20%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110"
                />

                {/* Subtle specular sheen sweep on hover */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/[0.12] to-transparent skew-x-[-20deg] transition-transform duration-700 ease-out group-hover:translate-x-full"
                />

                {/* Neutral dark bottom scrim for text readability */}
                <div className="absolute inset-0 bg-gradient-to-t from-[#050814] via-[#050814]/45 to-transparent" />

                {/* Top-right controls */}
                <div className="relative z-10 flex items-center justify-between p-3.5">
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
                    className={`h-8 w-8 rounded-full backdrop-blur-md border flex items-center justify-center transition-all duration-200 cursor-pointer ${
                      saved
                        ? "bg-[#2F6BFF] border-[#5B8EFF] text-white"
                        : "bg-black/40 border-white/15 text-white/85 hover:bg-black/70 hover:text-white"
                    }`}
                  >
                    {saved ? (
                      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M5 4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v18l-7-4-7 4V4z" />
                      </svg>
                    ) : (
                      <svg
                        className="h-3.5 w-3.5"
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

                {/* Bottom title + year + play */}
                <div className="absolute inset-x-0 bottom-0 z-10 p-3.5 flex items-end justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <h3 className="text-sm sm:text-[15px] font-bold text-white leading-snug line-clamp-1 drop-shadow">
                        {movie.title_english}
                      </h3>
                      {movie.year > 0 && (
                        <span className="shrink-0 text-[11px] font-medium text-slate-300 tabular-nums">
                          {movie.year}
                        </span>
                      )}
                    </div>
                  </div>

                  {canPlay && (
                    <span className="shrink-0 h-8 w-8 rounded-full bg-white/15 backdrop-blur-md border border-white/20 flex items-center justify-center text-white opacity-90 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110 group-hover:bg-[#2F6BFF] group-hover:border-[#5B8EFF] group-hover:shadow-[0_0_20px_rgba(47,107,255,0.55)]">
                      {isLoadingThis ? (
                        <span className="h-3 w-3 rounded-full border-2 border-white border-t-transparent animate-spin" />
                      ) : (
                        <svg className="h-3.5 w-3.5 fill-current ml-0.5" viewBox="0 0 24 24">
                          <path d="M8 5v14l11-7z" />
                        </svg>
                      )}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
