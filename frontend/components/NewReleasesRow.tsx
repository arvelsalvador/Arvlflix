"use client";

import type { Movie } from "@/types/movie";
import { pickBestTorrent } from "@/lib/torrent";
import PosterImage from "@/components/PosterImage";

interface NewReleasesRowProps {
  movies: Movie[];
  loading: boolean;
  playingMovieId: number | null;
  streamLoading: boolean;
  isInMyList: (movieId: number) => boolean;
  onPlay: (movie: Movie) => void;
  onToggleMyList: (movie: Movie) => void;
}

export default function NewReleasesRow({
  movies,
  loading,
  streamLoading,
  onPlay,
}: NewReleasesRowProps) {
  if (loading) {
    return (
      <section className="w-full max-w-[1540px] mx-auto px-5 sm:px-8 lg:px-14 xl:px-20 pt-2 pb-16">
        <div className="mb-5">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            New releases
          </h2>
          <p className="text-xs sm:text-[13px] text-slate-400 mt-1">
            Freshly added titles ready to stream in HD.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-5 gap-y-8">
          {Array.from({ length: 18 }).map((_, i) => (
            <div key={i} className="flex flex-col">
              <div className="relative aspect-[2/3] w-full rounded-md overflow-hidden arvl-shimmer border border-white/[0.06]" />
              <div className="mt-3 space-y-2">
                <div className="h-3.5 w-4/5 rounded arvl-shimmer" />
                <div className="flex items-center justify-between">
                  <div className="h-3 w-10 rounded arvl-shimmer" />
                  <div className="h-3 w-16 rounded arvl-shimmer" />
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
    <section className="w-full max-w-[1540px] mx-auto px-5 sm:px-8 lg:px-14 xl:px-20 pt-2 pb-14 sm:pb-16">
      <div className="flex items-end justify-between gap-4 mb-5">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            New releases
          </h2>
          <p className="text-xs sm:text-[13px] text-slate-400 mt-1">
            Freshly added titles ready to stream in HD.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-5 gap-y-8">
        {movies.map((movie) => {
          const canPlay = Boolean(
            movie.imdb_code || pickBestTorrent(movie.torrents)
          );

          return (
            <article
              key={movie.id}
              onClick={() => canPlay && !streamLoading && onPlay(movie)}
              className="group flex flex-col cursor-pointer select-none"
            >
              {/* Clean unobstructed poster */}
              <div className="relative aspect-[2/3] w-full rounded-md overflow-hidden bg-[#0B0F1E] will-change-transform transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1.5 shadow-[0_10px_28px_rgba(0,0,0,0.45)] group-hover:shadow-[0_22px_44px_rgba(0,0,0,0.8)]">
                <PosterImage
                  src={movie.large_cover_image || movie.medium_cover_image || ""}
                  alt={movie.title_english}
                  className="h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-106"
                />

                {/* Subtle specular sheen sweep on hover */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/[0.12] to-transparent skew-x-[-20deg] transition-transform duration-700 ease-out group-hover:translate-x-full"
                />
              </div>

              {/* Clean metadata below poster */}
              <div className="mt-3">
                <h3 className="text-[13px] sm:text-sm font-medium text-white/95 group-hover:text-white leading-snug truncate transition-colors">
                  {movie.title_english}
                </h3>

                <div className="mt-1.5 flex items-center justify-between gap-2 text-xs">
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
