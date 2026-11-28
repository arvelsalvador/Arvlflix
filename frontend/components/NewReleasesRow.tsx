"use client";

import type { Movie } from "@/types/movie";
import { pickBestTorrent } from "@/lib/torrent";

interface NewReleasesRowProps {
  movies: Movie[];
  loading: boolean;
  playingMovieId: number | null;
  streamLoading: boolean;
  isInMyList: (movieId: number) => boolean;
  onPlay: (movie: Movie) => void;
  onToggleMyList: (movie: Movie) => void;
}

const ACCENT_TOPS = [
  "from-[#2F6BFF] to-[#60A5FA]",
  "from-[#A3E635] to-[#4ADE80]",
  "from-[#06B6D4] to-[#38BDF8]",
  "from-[#F97316] to-[#FBBF24]",
  "from-[#A855F7] to-[#EC4899]",
];

export default function NewReleasesRow({
  movies,
  loading,
  playingMovieId,
  streamLoading,
  isInMyList,
  onPlay,
  onToggleMyList,
}: NewReleasesRowProps) {
  if (loading) {
    return (
      <section className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-16">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white mb-5">
          New releases
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="aspect-[2/3] rounded-2xl bg-[#13182B] animate-pulse border border-white/[0.06]"
            />
          ))}
        </div>
      </section>
    );
  }

  if (movies.length === 0) return null;

  return (
    <section className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-16">
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
          New releases
        </h2>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {movies.map((movie, idx) => {
          const torrent = pickBestTorrent(movie.torrents);
          const saved = isInMyList(movie.id);
          const isLoadingThis = streamLoading && playingMovieId === movie.id;
          const accent = ACCENT_TOPS[idx % ACCENT_TOPS.length];

          return (
            <article
              key={movie.id}
              onClick={() => torrent && !streamLoading && onPlay(movie)}
              className="group relative rounded-2xl overflow-hidden bg-[#101424] border border-white/[0.08] hover:border-white/20 transition-all duration-300 cursor-pointer flex flex-col shadow-[0_12px_30px_rgba(0,0,0,0.38)]"
            >
              {/* Colorful top highlight bar echoing the mockup */}
              <div className={`h-1.5 w-full bg-gradient-to-r ${accent}`} />

              <div className="relative aspect-[2/3] w-full overflow-hidden bg-[#161B30]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={movie.large_cover_image || movie.medium_cover_image}
                  alt={movie.title_english}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />

                <div className="absolute inset-0 bg-gradient-to-t from-[#0B0E1A] via-transparent to-black/30 opacity-90" />

                {/* Top badges */}
                <div className="absolute top-2.5 inset-x-2.5 flex items-center justify-between">
                  {movie.rating > 0 ? (
                    <span className="px-2 py-0.5 rounded-full bg-black/55 backdrop-blur-md border border-white/10 text-[11px] font-semibold text-amber-300">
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
                    className={`h-7 w-7 rounded-full backdrop-blur-md border flex items-center justify-center transition cursor-pointer ${
                      saved
                        ? "bg-[#2F6BFF] border-[#5B8EFF] text-white"
                        : "bg-black/45 border-white/15 text-white/80 hover:bg-black/75 hover:text-white"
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

                {/* Hover play button */}
                {torrent && (
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                    <span className="h-12 w-12 rounded-full bg-[#2F6BFF]/95 text-white flex items-center justify-center shadow-[0_0_28px_rgba(47,107,255,0.65)]">
                      {isLoadingThis ? (
                        <span className="h-5 w-5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                      ) : (
                        <svg className="h-5 w-5 fill-current ml-0.5" viewBox="0 0 24 24">
                          <path d="M8 5v14l11-7z" />
                        </svg>
                      )}
                    </span>
                  </div>
                )}

                {/* Bottom info overlay */}
                <div className="absolute inset-x-0 bottom-0 p-3">
                  <h3 className="text-sm font-bold text-white line-clamp-1">
                    {movie.title_english}
                  </h3>
                  <p className="text-[11px] text-slate-300/80 mt-0.5 line-clamp-1">
                    {movie.genres?.[0] || "Movie"} · {movie.year}
                  </p>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
