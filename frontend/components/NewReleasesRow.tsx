"use client";

import { memo } from "react";
import type { Movie } from "@/types/movie";
import { pickBestTorrent } from "@/lib/torrent";
import { shouldActivateTvCard } from "@/lib/tvNavigation";
import PosterImage from "@/components/PosterImage";
import Link from "next/link";

interface NewReleasesRowProps {
  movies: Movie[];
  loading: boolean;
  playingMovieId: number | null;
  streamLoading: boolean;
  isInMyList: (movieId: number) => boolean;
  onPlay: (movie: Movie) => void;
  onToggleMyList: (movie: Movie) => void;
}

function NewReleasesRow({
  movies,
  loading,
  streamLoading,
  onPlay,
}: NewReleasesRowProps) {
  if (loading) {
    return (
      <section className="w-full max-w-[1540px] mx-auto px-3.5 sm:px-8 lg:px-14 xl:px-20 pt-2 pb-10 sm:pb-16">
        <div className="mb-3.5 sm:mb-5">
          <h2 className="font-[family-name:var(--font-poppins)] text-[22px] font-extrabold leading-none tracking-[-0.04em] text-white sm:text-[38px]">
            New releases
          </h2>
          <p className="mt-1.5 sm:mt-2 text-xs text-slate-400 sm:text-sm">
            Freshly added titles ready to stream in HD.
          </p>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-2.5 gap-y-5 sm:gap-x-5 sm:gap-y-8">
          {Array.from({ length: 18 }).map((_, i) => (
            <div key={i} className="flex flex-col">
              <div className="relative aspect-[2/3] w-full rounded-[var(--arvl-radius-md)] overflow-hidden arvl-shimmer" />
              <div className="mt-2 sm:mt-3 space-y-1.5 sm:space-y-2">
                <div className="h-3 sm:h-3.5 w-4/5 rounded arvl-shimmer" />
                <div className="flex items-center justify-between">
                  <div className="h-2.5 sm:h-3 w-8 sm:w-10 rounded arvl-shimmer" />
                  <div className="h-2.5 sm:h-3 w-10 sm:w-16 rounded arvl-shimmer" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (movies.length === 0) return null;

  return (
    <section className="tv-content-section w-full max-w-[1540px] mx-auto px-3.5 sm:px-8 lg:px-14 xl:px-20 pt-2 pb-10 sm:pb-16">
      <div className="flex items-end justify-between gap-3 sm:gap-4 mb-3.5 sm:mb-5">
        <div>
          <h2 className="font-[family-name:var(--font-poppins)] text-[22px] font-extrabold leading-none tracking-[-0.04em] text-white sm:text-[38px]">
            New releases
          </h2>
          <p className="mt-1.5 sm:mt-2 text-xs text-slate-400 sm:text-sm">
            Freshly added titles ready to stream in HD.
          </p>
        </div>
        <Link href="/movies?sort=latest" className="shrink-0 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0A1330]/80 px-3 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm font-semibold text-white/85 transition hover:border-transparent hover:bg-[#3568FF] hover:text-white">
          View more
        </Link>
      </div>

      <div className="tv-new-release-grid grid grid-cols-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-2.5 gap-y-5 sm:gap-x-5 sm:gap-y-8">
        {movies.map((movie) => {
          const canPlay = Boolean(
            movie.imdb_code || pickBestTorrent(movie.torrents)
          );
          const canActivate = canPlay && !streamLoading;

          return (
            <article
              key={movie.id}
              role="button"
              tabIndex={canActivate ? 0 : -1}
              aria-disabled={!canActivate}
              aria-label={`Play ${movie.title_english}`}
              onClick={() => canActivate && onPlay(movie)}
              onKeyDown={(event) => {
                if (shouldActivateTvCard(event.key, canActivate)) {
                  event.preventDefault();
                  onPlay(movie);
                }
              }}
              className="tv-new-release-card group flex flex-col cursor-pointer select-none"
            >
              {/* Clean unobstructed poster */}
              <div className="arvl-poster-hover relative aspect-[2/3] w-full rounded-[var(--arvl-radius-md)] overflow-hidden bg-[#0B0F1E] shadow-[0_10px_28px_rgba(0,0,0,0.45)]">
                <PosterImage
                  src={movie.medium_cover_image || movie.large_cover_image || ""}
                  alt={movie.title_english}
                  className="h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-106"
                />

                <span
                  aria-hidden="true"
                  className="arvl-play-disc pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 scale-90 opacity-0 transition-all duration-300 ease-out group-hover:scale-100 group-hover:opacity-100"
                >
                  <svg className="h-12 w-12 fill-current" viewBox="0 0 24 24">
                    <path d="M6 3.6c0-.78.86-1.26 1.53-.86l14.08 8.4a1 1 0 0 1 0 1.72l-14.08 8.4A1 1 0 0 1 6 20.4V3.6z" />
                  </svg>
                </span>

                {/* Subtle specular sheen sweep on hover */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/[0.12] to-transparent skew-x-[-20deg] transition-transform duration-700 ease-out group-hover:translate-x-full"
                />
              </div>

              {/* Clean metadata below poster */}
              <div className="mt-2 sm:mt-3">
                <h3 className="text-xs sm:text-sm font-medium text-white/95 group-hover:text-white leading-snug truncate transition-colors">
                  {movie.title_english}
                </h3>

                <div className="mt-1 sm:mt-1.5 flex items-center justify-between gap-1.5 sm:gap-2 text-[11px] sm:text-xs">
                  <span className="text-slate-400 tabular-nums">
                    {movie.year > 0 ? movie.year : "—"}
                  </span>

                  {/* Gold star rating */}
                  {movie.rating > 0 && (
                    <span className="inline-flex items-center gap-1 text-[#F5B942] font-semibold tabular-nums shrink-0">
                      <svg
                        className="h-3 w-3 fill-current"
                        viewBox="0 0 24 24"
                      >
                        <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                      </svg>
                      <span>{movie.rating.toFixed(1)}</span>
                    </span>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default memo(NewReleasesRow);
